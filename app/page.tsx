'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { MarkdownView } from '@/components/MarkdownView';
import { NotesSidebar } from '@/components/NotesSidebar';
import { PipelinePane } from '@/components/PipelinePane';
import { TranscriptPane } from '@/components/TranscriptPane';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { splitTranscriptForContext } from '@/lib/context';
import { OUTPUT_LANGUAGES } from '@/lib/languages';
import { checkOutput } from '@/lib/outputCheck';
import { redactTurns } from '@/lib/redact';
import { createRequestGate } from '@/lib/requestGate';
import { TEMPLATE_LIST } from '@/lib/templates';
import { hasContent, splitTranscriptText } from '@/lib/transcript';
import type {
  AssistantState,
  InputMode,
  OutputCheck,
  OutputLanguage,
  PipelineEvent,
  Plan,
  SampleTranscript,
  SavedNote,
  StageKey,
  StageMeta,
  StageStatus,
  TemplateId,
  Turn,
  Understanding,
  WriteStreamEvent,
} from '@/lib/types';

type ReceiptMeta = Partial<Record<StageKey, StageMeta>>;
type PipelineError = { stage: StageKey; message: string } | null;

function detectBrowserLanguage(): string {
  if (typeof navigator !== 'undefined' && navigator.language) return navigator.language;
  return 'en-US';
}

const INITIAL_STATUS: Record<StageKey, StageStatus> = {
  understand: 'pending',
  plan: 'pending',
  write: 'pending',
};

// After the speaker pauses (or stops the mic), wait this long for silence and then
// automatically write the corrected note in the right tab.
const AUTO_RUN_SILENCE_MS = 1400;

export default function Home() {
  // Render the interactive workspace only after hydration so browser extensions that
  // rewrite the SSR HTML (e.g. injecting bis_skin_checked) cannot cause hydration mismatches.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const [mode, setMode] = useState<InputMode>('mic');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [pasteText, setPasteText] = useState('');
  const [autoLang] = useState(detectBrowserLanguage);
  const [templateId, setTemplateId] = useState<TemplateId>('auto');
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguage>('auto');
  const [redactPii, setRedactPii] = useState(false);

  const [status, setStatus] = useState<Record<StageKey, StageStatus>>(INITIAL_STATUS);
  const [understanding, setUnderstanding] = useState<Understanding | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [documentText, setDocumentText] = useState('');
  const [metas, setMetas] = useState<ReceiptMeta>({});
  const [pipelineError, setPipelineError] = useState<PipelineError>(null);
  const [resultStale, setResultStale] = useState(false);

  const [piiMaskedCount, setPiiMaskedCount] = useState(0);
  const [contextSummary, setContextSummary] = useState<string | null>(null);
  const [summaryMeta, setSummaryMeta] = useState<StageMeta | null>(null);
  const [contextWarning, setContextWarning] = useState<string | null>(null);
  const [ttftMs, setTtftMs] = useState<number | null>(null);
  const [outputCheck, setOutputCheck] = useState<OutputCheck | null>(null);
  const [events, setEvents] = useState<PipelineEvent[]>([]);
  const [printMode, setPrintMode] = useState(false);

  const [notes, setNotes] = useState<SavedNote[]>([]);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [speakTick, setSpeakTick] = useState(0);

  const gateRef = useRef(createRequestGate());
  const abortRef = useRef<AbortController | null>(null);
  const turnSeqRef = useRef(0);
  const lastRunSignatureRef = useRef<string | null>(null);
  const runningRef = useRef(false);
  const pendingAutoRunRef = useRef(false);

  const nextTurnId = () => {
    turnSeqRef.current += 1;
    return `turn-${turnSeqRef.current}`;
  };

  const addTurn = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setTurns((prev) => [...prev, { id: `turn-${Date.now()}-${prev.length}`, text: trimmed }]);
    setResultStale(true);
  }, []);

  const speech = useSpeechRecognition({
    lang: autoLang,
    onFinal: (text) => addTurn(text),
  });

  // Pulse the living-portrait assistant whenever the user is speaking (interim text / new turns).
  useEffect(() => {
    if (!speech.listening) return;
    setSpeakTick((t) => t + 1);
  }, [speech.listening, speech.interimText, turns.length]);

  const handleAddTurn = useCallback((t: { text: string }) => addTurn(t.text), [addTurn]);

  const handleUpdateTurn = useCallback((id: string, text: string) => {
    setTurns((prev) => prev.map((t) => (t.id === id ? { ...t, text } : t)));
    setResultStale(true);
  }, []);

  const handleDeleteTurn = useCallback((id: string) => {
    setTurns((prev) => prev.filter((t) => t.id !== id));
    setResultStale(true);
  }, []);

  const applyStreamEvent = useCallback((event: WriteStreamEvent) => {
    if (event.type === 'delta') {
      setDocumentText((prev) => prev + event.text);
    } else if (event.type === 'meta') {
      setMetas((prev) => ({ ...prev, write: event.meta }));
    }
  }, []);

  const saveNote = useCallback((note: SavedNote) => {
    setNotes((prev) => {
      const exists = prev.some((n) => n.id === note.id);
      return exists ? prev.map((n) => (n.id === note.id ? note : n)) : [note, ...prev];
    });
    setActiveNoteId(note.id);
  }, []);

  const streamWriteResponse = useCallback(
    async (args: {
      writeRes: Response;
      signal: AbortSignal;
      isLatest: () => boolean;
      record: (type: string, detail?: string) => void;
      writeStartedAt: number;
    }): Promise<{
      aborted: boolean;
      ok: boolean;
      fullText: string;
      meta: StageMeta | null;
      error: string | null;
      ttft: number | null;
    }> => {
      const { writeRes, signal, isLatest, record, writeStartedAt } = args;
      const reader = writeRes.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let streamError: string | null = null;
      let sawMeta = false;
      let fullText = '';
      let writeMeta: StageMeta | null = null;
      let firstTokenRecorded = false;
      let ttft: number | null = null;

      const processLine = (line: string) => {
        if (streamError) return;
        const trimmed = line.trim();
        if (!trimmed) return;
        let event: WriteStreamEvent;
        try {
          event = JSON.parse(trimmed) as WriteStreamEvent;
        } catch {
          return;
        }
        if (event.type === 'error') {
          streamError = event.error;
          return;
        }
        if (event.type === 'delta') {
          if (!firstTokenRecorded) {
            firstTokenRecorded = true;
            ttft = Date.now() - writeStartedAt;
            setTtftMs(ttft);
            record('write.first_token', `${ttft}ms`);
          }
          fullText += event.text;
        }
        if (event.type === 'meta') {
          sawMeta = true;
          writeMeta = event.meta;
        }
        applyStreamEvent(event);
      };

      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (!isLatest() || signal.aborted) {
            try {
              await reader.cancel();
            } catch {
              // ignore
            }
            return { aborted: true, ok: false, fullText, meta: writeMeta, error: null, ttft };
          }
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let newlineIndex = buffer.indexOf('\n');
          while (newlineIndex !== -1) {
            const line = buffer.slice(0, newlineIndex);
            buffer = buffer.slice(newlineIndex + 1);
            if (!isLatest()) {
              return { aborted: true, ok: false, fullText, meta: writeMeta, error: null, ttft };
            }
            processLine(line);
            newlineIndex = buffer.indexOf('\n');
          }
        }
        buffer += decoder.decode();
        if (buffer.trim() && isLatest()) processLine(buffer);
      } catch {
        if (!isLatest() || signal.aborted) {
          return { aborted: true, ok: false, fullText, meta: writeMeta, error: null, ttft };
        }
        streamError = 'The connection was interrupted. Please try again.';
      }

      if (!isLatest()) {
        return { aborted: true, ok: false, fullText, meta: writeMeta, error: null, ttft };
      }
      if (!streamError && !sawMeta) {
        streamError = 'The connection was interrupted. Please try again.';
      }
      if (streamError) {
        return { aborted: false, ok: false, fullText, meta: writeMeta, error: streamError, ttft };
      }
      return { aborted: false, ok: true, fullText, meta: writeMeta, error: null, ttft };
    },
    [applyStreamEvent],
  );

  const runPipeline = useCallback(
    async (
      reuseUnderstanding: boolean,
      overrides?: { templateId?: TemplateId; outputLanguage?: OutputLanguage },
    ) => {
      const cleaned = turns.map(({ text }) => ({ text: text.trim() })).filter((t) => t.text.length > 0);
      if (cleaned.length === 0) return;
      lastRunSignatureRef.current = cleaned.map((t) => t.text).join('\n');

      const existingUnderstanding = understanding;
      const canReuse =
        reuseUnderstanding && existingUnderstanding !== null && status.understand === 'done' && !resultStale;

      const template = overrides?.templateId ?? templateId;
      const language = overrides?.outputLanguage ?? outputLanguage;

      // Barge-in: cancel any in-flight run immediately (guide: interruption-first).
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const signal = controller.signal;

      const requestId = gateRef.current.next();
      const isLatest = () => gateRef.current.isLatest(requestId);

      const runEvents: PipelineEvent[] = [];
      const record = (type: string, detail?: string) => {
        runEvents.push({ at: Date.now(), type, detail });
        setEvents([...runEvents]);
      };
      setEvents([]);
      record('run.started', canReuse ? 'reusing understanding' : 'full pipeline');

      setPipelineError(null);
      setResultStale(false);
      setOutputCheck(null);
      setTtftMs(null);

      const { turns: safeTurns, masked } = redactPii
        ? redactTurns(cleaned)
        : { turns: cleaned, masked: 0 };
      setPiiMaskedCount(masked);

      let payloadTurns: { text: string }[];
      let summaryForRun: string | undefined;
      let summaryMetaForRun: StageMeta | null = canReuse ? summaryMeta : null;

      if (canReuse) {
        payloadTurns = safeTurns;
        summaryForRun = contextSummary ?? undefined;
      } else {
        const { recent, older } = splitTranscriptForContext(safeTurns);
        payloadTurns = recent;
        summaryForRun = undefined;
        summaryMetaForRun = null;
        setContextSummary(null);
        setSummaryMeta(null);
        setContextWarning(null);

        if (older.length > 0) {
          record('summarize.started', `${older.length} earlier turns`);
          try {
            const summaryRes = await fetch('/api/summarize', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ turns: older }),
              signal,
            });
            const summaryData = (await summaryRes.json().catch(() => ({}))) as {
              summary?: string;
              meta?: StageMeta;
              error?: string;
            };
            if (!isLatest()) return;
            if (summaryRes.ok && summaryData.summary && summaryData.meta) {
              summaryForRun = summaryData.summary;
              summaryMetaForRun = summaryData.meta;
              setContextSummary(summaryData.summary);
              setSummaryMeta(summaryData.meta);
              record('summarize.done', `${summaryData.meta.servedModel} · ${summaryData.meta.latencyMs}ms`);
            } else {
              setContextWarning('Earlier context could not be summarized. Using the recent transcript only.');
              record('summarize.failed', summaryData.error ?? 'unknown error');
            }
          } catch {
            if (!isLatest() || signal.aborted) return;
            setContextWarning('Earlier context could not be summarized. Using the recent transcript only.');
            record('summarize.failed', 'network error');
          }
        }
      }

      let currentUnderstanding: Understanding;
      let understandMeta: StageMeta | undefined = canReuse ? metas.understand : undefined;
      let planMeta: StageMeta | undefined = canReuse ? metas.plan : undefined;

      if (!canReuse) {
        setUnderstanding(null);
        setPlan(null);
        setDocumentText('');
        setMetas({});
        setStatus({ understand: 'running', plan: 'pending', write: 'pending' });

        let res: Response;
        try {
          res = await fetch('/api/understand', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ turns: payloadTurns, contextSummary: summaryForRun }),
            signal,
          });
        } catch {
          if (!isLatest() || signal.aborted) return;
          setStatus((prev) => ({ ...prev, understand: 'error' }));
          setPipelineError({ stage: 'understand', message: 'Could not reach the server. Please try again.' });
          record('understand.error', 'network error');
          return;
        }
        const data = (await res.json().catch(() => ({}))) as {
          understanding?: Understanding;
          meta?: StageMeta;
          error?: string;
        };
        if (!isLatest()) return;
        if (!res.ok || !data.understanding || !data.meta) {
          setStatus((prev) => ({ ...prev, understand: 'error' }));
          setPipelineError({
            stage: 'understand',
            message: data.error ?? 'Could not understand the transcript. Please try again.',
          });
          record('understand.error', data.error ?? 'invalid response');
          return;
        }
        currentUnderstanding = data.understanding;
        understandMeta = data.meta;
        setUnderstanding(currentUnderstanding);
        setMetas((prev) => ({ ...prev, understand: data.meta }));
        setStatus((prev) => ({ ...prev, understand: 'done', plan: 'running' }));
        record('understand.done', `${data.meta.servedModel} · ${data.meta.latencyMs}ms`);
      } else {
        currentUnderstanding = existingUnderstanding;
        setPlan(null);
        setDocumentText('');
        setMetas((prev) => ({ understand: prev.understand }));
        setStatus((prev) => ({ ...prev, plan: 'running', write: 'pending' }));
      }

      let planRes: Response;
      try {
        planRes = await fetch('/api/plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            turns: payloadTurns,
            understanding: currentUnderstanding,
            templateId: template,
            outputLanguage: language,
            contextSummary: summaryForRun,
          }),
          signal,
        });
      } catch {
        if (!isLatest() || signal.aborted) return;
        setStatus((prev) => ({ ...prev, plan: 'error' }));
        setPipelineError({ stage: 'plan', message: 'Could not reach the server. Please try again.' });
        record('plan.error', 'network error');
        return;
      }
      const planData = (await planRes.json().catch(() => ({}))) as {
        plan?: Plan;
        meta?: StageMeta;
        error?: string;
      };
      if (!isLatest()) return;
      if (!planRes.ok || !planData.plan || !planData.meta) {
        setStatus((prev) => ({ ...prev, plan: 'error' }));
        setPipelineError({
          stage: 'plan',
          message: planData.error ?? 'Could not plan the document. Please try again.',
        });
        record('plan.error', planData.error ?? 'invalid response');
        return;
      }
      const currentPlan = planData.plan;
      planMeta = planData.meta;
      setPlan(currentPlan);
      setMetas((prev) => ({ ...prev, plan: planData.meta }));
      setStatus((prev) => ({ ...prev, plan: 'done', write: 'running' }));
      record('plan.done', `${planData.meta.servedModel} · ${planData.meta.latencyMs}ms`);

      const writeStartedAt = Date.now();
      let writeRes: Response;
      try {
        writeRes = await fetch('/api/write', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            turns: payloadTurns,
            understanding: currentUnderstanding,
            plan: currentPlan,
            templateId: template,
            outputLanguage: language,
            contextSummary: summaryForRun,
          }),
          signal,
        });
      } catch {
        if (!isLatest() || signal.aborted) return;
        setStatus((prev) => ({ ...prev, write: 'error' }));
        setPipelineError({ stage: 'write', message: 'Could not reach the server. Please try again.' });
        record('write.error', 'network error');
        return;
      }
      if (!isLatest()) return;
      if (!writeRes.ok || !writeRes.body) {
        const data = (await writeRes.json().catch(() => ({}))) as { error?: string };
        if (!isLatest()) return;
        setStatus((prev) => ({ ...prev, write: 'error' }));
        setPipelineError({
          stage: 'write',
          message: data.error ?? 'Could not write the document. Please try again.',
        });
        record('write.error', data.error ?? 'invalid response');
        return;
      }

      const result = await streamWriteResponse({ writeRes, signal, isLatest, record, writeStartedAt });
      if (result.aborted || !isLatest()) return;

      if (!result.ok) {
        setStatus((prev) => ({ ...prev, write: 'error' }));
        setPipelineError({ stage: 'write', message: result.error ?? 'Could not write the document. Please try again.' });
        record('write.error', result.error ?? 'unknown error');
        return;
      }

      setStatus((prev) => ({ ...prev, write: 'done' }));
      const check = checkOutput(result.fullText, { redactionOn: redactPii });
      setOutputCheck(check);
      record(
        'write.done',
        `${result.meta?.servedModel ?? 'auto'} · ${result.meta?.latencyMs ?? 0}ms · ${
          result.meta?.usage.totalTokens ?? 0
        } tokens${check.ok ? '' : ` · ${check.warnings.length} warning(s)`}`,
      );

      const noteId = activeNoteId ?? `note-${Date.now()}`;
      saveNote({
        id: noteId,
        title: currentPlan.title,
        templateId: template,
        outputLanguage: language,
        createdAt: Date.now(),
        turns: payloadTurns,
        understanding: currentUnderstanding,
        plan: currentPlan,
        documentText: result.fullText,
        metas: { understand: understandMeta, plan: planMeta, write: result.meta ?? undefined },
        ttftMs: result.ttft,
        outputCheck: check,
        events: [...runEvents],
        contextSummary: summaryForRun ?? null,
        summaryMeta: summaryMetaForRun,
        piiMaskedCount: masked,
      });
    },
    [
      turns,
      understanding,
      status.understand,
      templateId,
      outputLanguage,
      resultStale,
      redactPii,
      contextSummary,
      summaryMeta,
      metas.understand,
      metas.plan,
      activeNoteId,
      applyStreamEvent,
      streamWriteResponse,
      saveNote,
    ],
  );

  const runAdjust = useCallback(
    async (instruction: string) => {
      if (!understanding || !plan) return;
      const cleaned = turns.map(({ text }) => ({ text: text.trim() })).filter((t) => t.text.length > 0);
      if (cleaned.length === 0) return;

      const safeTurns = redactPii ? redactTurns(cleaned).turns : cleaned;
      const { recent: payloadTurns } = splitTranscriptForContext(safeTurns);

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const signal = controller.signal;
      const requestId = gateRef.current.next();
      const isLatest = () => gateRef.current.isLatest(requestId);

      const newEvents: PipelineEvent[] = [];
      const record = (type: string, detail?: string) => {
        const event = { at: Date.now(), type, detail };
        newEvents.push(event);
        setEvents((prev) => [...prev, event]);
      };
      record('adjust.started', instruction);

      setPipelineError(null);
      setResultStale(false);
      setOutputCheck(null);
      setTtftMs(null);
      setDocumentText('');
      setStatus((prev) => ({ ...prev, write: 'running' }));

      const writeStartedAt = Date.now();
      let writeRes: Response;
      try {
        writeRes = await fetch('/api/write', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            turns: payloadTurns,
            understanding,
            plan,
            templateId,
            outputLanguage,
            contextSummary: contextSummary ?? undefined,
            adjustment: instruction,
          }),
          signal,
        });
      } catch {
        if (!isLatest() || signal.aborted) return;
        setStatus((prev) => ({ ...prev, write: 'error' }));
        setPipelineError({ stage: 'write', message: 'Could not reach the server. Please try again.' });
        record('write.error', 'network error');
        return;
      }
      if (!isLatest()) return;
      if (!writeRes.ok || !writeRes.body) {
        const data = (await writeRes.json().catch(() => ({}))) as { error?: string };
        if (!isLatest()) return;
        setStatus((prev) => ({ ...prev, write: 'error' }));
        setPipelineError({
          stage: 'write',
          message: data.error ?? 'Could not write the document. Please try again.',
        });
        record('write.error', data.error ?? 'invalid response');
        return;
      }

      const result = await streamWriteResponse({ writeRes, signal, isLatest, record, writeStartedAt });
      if (result.aborted || !isLatest()) return;
      if (!result.ok) {
        setStatus((prev) => ({ ...prev, write: 'error' }));
        setPipelineError({ stage: 'write', message: result.error ?? 'Could not write the document. Please try again.' });
        record('write.error', result.error ?? 'unknown error');
        return;
      }

      setStatus((prev) => ({ ...prev, write: 'done' }));
      const check = checkOutput(result.fullText, { redactionOn: redactPii });
      setOutputCheck(check);
      record(
        'write.done',
        `${result.meta?.servedModel ?? 'auto'} · ${result.meta?.latencyMs ?? 0}ms · ${
          result.meta?.usage.totalTokens ?? 0
        } tokens${check.ok ? '' : ` · ${check.warnings.length} warning(s)`}`,
      );

      const noteId = activeNoteId ?? `note-${Date.now()}`;
      saveNote({
        id: noteId,
        title: plan.title,
        templateId,
        outputLanguage,
        createdAt: Date.now(),
        turns: payloadTurns,
        understanding,
        plan,
        documentText: result.fullText,
        metas: { ...metas, write: result.meta ?? metas.write },
        ttftMs: result.ttft,
        outputCheck: check,
        events: [...events, ...newEvents],
        contextSummary,
        summaryMeta,
        piiMaskedCount,
      });
    },
    [
      understanding,
      plan,
      turns,
      redactPii,
      templateId,
      outputLanguage,
      contextSummary,
      summaryMeta,
      metas,
      events,
      activeNoteId,
      piiMaskedCount,
      streamWriteResponse,
      saveNote,
    ],
  );

  // Auto-write: when the speaker pauses while the mic is still on, wait for silence
  // and then write the corrected note in the right tab automatically.
  useEffect(() => {
    runningRef.current =
      status.understand === 'running' || status.plan === 'running' || status.write === 'running';
  }, [status]);

  useEffect(() => {
    if (!speech.listening) return;
    const sig = turns
      .map((t) => t.text.trim())
      .filter(Boolean)
      .join('\n');
    if (!sig || lastRunSignatureRef.current === sig) return;
    const timer = setTimeout(() => {
      if (!speech.listening || runningRef.current) return;
      const currentSig = turns
        .map((t) => t.text.trim())
        .filter(Boolean)
        .join('\n');
      if (!currentSig || lastRunSignatureRef.current === currentSig) return;
      void runPipeline(false);
    }, AUTO_RUN_SILENCE_MS);
    return () => clearTimeout(timer);
  }, [speech.listening, speech.interimText, turns, runPipeline]);

  const handleToggleMic = useCallback(() => {
    if (speech.listening) {
      speech.stop();
      const sig = turns
        .map((t) => t.text.trim())
        .filter(Boolean)
        .join('\n');
      if (sig && lastRunSignatureRef.current !== sig) {
        void runPipeline(false);
      }
    } else {
      speech.start();
    }
  }, [speech, turns, runPipeline]);

  const handleRun = useCallback(() => {
    void runPipeline(false);
  }, [runPipeline]);

  const handleTemplateChange = useCallback(
    (next: TemplateId) => {
      setTemplateId(next);
      if (understanding && status.understand === 'done') {
        void runPipeline(!resultStale, { templateId: next });
      }
    },
    [understanding, status.understand, resultStale, runPipeline],
  );

  const handleOutputLanguageChange = useCallback(
    (next: OutputLanguage) => {
      setOutputLanguage(next);
      if (understanding && status.understand === 'done') {
        void runPipeline(!resultStale, { outputLanguage: next });
      }
    },
    [understanding, status.understand, resultStale, runPipeline],
  );

  const handleLoadSample = useCallback((sample: SampleTranscript) => {
    abortRef.current?.abort();
    gateRef.current.next();
    lastRunSignatureRef.current = null;
    setActiveNoteId(null);
    setTurns(sample.turns.map((t) => ({ ...t, id: nextTurnId() })));
    setUnderstanding(null);
    setPlan(null);
    setDocumentText('');
    setMetas({});
    setStatus(INITIAL_STATUS);
    setPipelineError(null);
    setResultStale(false);
    setPiiMaskedCount(0);
    setContextSummary(null);
    setSummaryMeta(null);
    setContextWarning(null);
    setTtftMs(null);
    setOutputCheck(null);
    setEvents([]);
  }, []);

  const handleNewNote = useCallback(() => {
    if (speech.listening) speech.stop();
    abortRef.current?.abort();
    gateRef.current.next();
    lastRunSignatureRef.current = null;
    setActiveNoteId(null);
    setTurns([]);
    setPasteText('');
    setUnderstanding(null);
    setPlan(null);
    setDocumentText('');
    setMetas({});
    setStatus(INITIAL_STATUS);
    setPipelineError(null);
    setResultStale(false);
    setPiiMaskedCount(0);
    setContextSummary(null);
    setSummaryMeta(null);
    setContextWarning(null);
    setTtftMs(null);
    setOutputCheck(null);
    setEvents([]);
  }, [speech]);

  const handleSelectNote = useCallback(
    (id: string) => {
      const note = notes.find((n) => n.id === id);
      if (!note) return;
      if (speech.listening) speech.stop();
      abortRef.current?.abort();
      gateRef.current.next();
      lastRunSignatureRef.current = note.turns.map((t) => t.text.trim()).filter(Boolean).join('\n');
      setActiveNoteId(note.id);
      setTurns(note.turns.map((t, i) => ({ id: `turn-${Date.now()}-${i}`, text: t.text })));
      setUnderstanding(note.understanding);
      setPlan(note.plan);
      setDocumentText(note.documentText);
      setMetas(note.metas);
      setStatus({ understand: 'done', plan: 'done', write: 'done' });
      setPipelineError(null);
      setResultStale(false);
      setTemplateId(note.templateId);
      setOutputLanguage(note.outputLanguage);
      setTtftMs(note.ttftMs);
      setOutputCheck(note.outputCheck);
      setEvents(note.events);
      setContextSummary(note.contextSummary);
      setSummaryMeta(note.summaryMeta);
      setContextWarning(null);
      setPiiMaskedCount(note.piiMaskedCount);
    },
    [notes, speech],
  );

  const handleAudioTranscript = useCallback(
    (text: string) => {
      const parts = splitTranscriptText(text);
      if (parts.length === 0) return;
      if (speech.listening) speech.stop();
      abortRef.current?.abort();
      gateRef.current.next();
      lastRunSignatureRef.current = null;
      setActiveNoteId(null);
      setTurns(parts.map((part, i) => ({ id: `turn-${Date.now()}-${i}`, text: part })));
      setUnderstanding(null);
      setPlan(null);
      setDocumentText('');
      setMetas({});
      setStatus(INITIAL_STATUS);
      setPipelineError(null);
      setResultStale(false);
      setPiiMaskedCount(0);
      setContextSummary(null);
      setSummaryMeta(null);
      setContextWarning(null);
      setTtftMs(null);
      setOutputCheck(null);
      setEvents([]);
      pendingAutoRunRef.current = true;
    },
    [speech],
  );

  // Audio upload: once the transcript turns are in state, write the corrected note automatically.
  useEffect(() => {
    if (!pendingAutoRunRef.current) return;
    if (turns.length === 0) return;
    pendingAutoRunRef.current = false;
    void runPipeline(false);
  }, [turns, runPipeline]);

  const handleModeChange = useCallback(
    (next: InputMode) => {
      if (speech.listening) speech.stop();
      setMode(next);
    },
    [speech],
  );

  const handleRetry = useCallback(() => {
    if (pipelineError?.stage === 'understand') {
      void runPipeline(false);
    } else {
      void runPipeline(Boolean(understanding) && !resultStale);
    }
  }, [pipelineError, understanding, resultStale, runPipeline]);

  const handlePrint = useCallback(() => {
    setPrintMode(true);
    window.setTimeout(() => {
      window.print();
      setPrintMode(false);
    }, 50);
  }, []);

  const running = status.understand === 'running' || status.plan === 'running' || status.write === 'running';
  const canRun = hasContent(turns) && !running;
  const showPrintNote = printMode && status.write === 'done' && documentText.trim().length > 0;

  const pipelineHasError =
    status.understand === 'error' || status.plan === 'error' || status.write === 'error';
  const assistantState: AssistantState = speech.listening
    ? 'listening'
    : status.understand === 'running' || status.plan === 'running'
      ? 'thinking'
      : status.write === 'running'
        ? 'writing'
        : pipelineHasError
          ? 'error'
          : status.write === 'done'
            ? 'done'
            : 'idle';

  if (!mounted) {
    // Keep the SSR shell to a single childless element: suppressHydrationWarning only
    // covers the element it sits on, so browser extensions that inject attributes
    // (bis_skin_checked) into nested nodes cannot trigger a hydration mismatch.
    return <div suppressHydrationWarning className="studio-bg min-h-screen" />;
  }

  return (
    <div className="studio-bg min-h-screen text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <NotesSidebar
          notes={notes}
          activeNoteId={activeNoteId}
          onNewNote={handleNewNote}
          onSelectNote={handleSelectNote}
        />

        <div className="flex min-w-0 flex-1 flex-col gap-5 px-4 py-5 md:px-8 md:py-6 print:hidden">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-violet-glow via-[#8f7bff] to-cyan-glow shadow-[0_10px_30px_-10px_rgba(124,108,255,0.9)]">
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                  <path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 10v4" />
                </svg>
              </span>
              <div>
                <h1 className="text-[19px] font-semibold leading-tight tracking-tight text-slate-900">NoteLingo</h1>
                <p className="text-xs text-mist">Speak anything. Watch it understand. Get something great.</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-500 shadow-sm transition focus-within:border-violet-400 hover:border-slate-300">
                <span>Template</span>
                <select
                  data-testid="template-select"
                  value={templateId}
                  onChange={(e) => handleTemplateChange(e.target.value as TemplateId)}
                  className="cursor-pointer bg-transparent text-xs font-medium text-slate-800 outline-none [&>option]:bg-white [&>option]:text-slate-800"
                >
                  {TEMPLATE_LIST.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-500 shadow-sm transition focus-within:border-violet-400 hover:border-slate-300">
                <span>Write in</span>
                <select
                  data-testid="output-language-select"
                  value={outputLanguage}
                  onChange={(e) => handleOutputLanguageChange(e.target.value as OutputLanguage)}
                  className="cursor-pointer bg-transparent text-xs font-medium text-slate-800 outline-none [&>option]:bg-white [&>option]:text-slate-800"
                >
                  {OUTPUT_LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </label>
              <label
                className="flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition hover:border-slate-300"
                title="Mask emails, phone numbers, card and ID numbers before text is sent to the model"
              >
                <input
                  type="checkbox"
                  data-testid="pii-toggle"
                  checked={redactPii}
                  onChange={(e) => setRedactPii(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#7c6cff]"
                />
                Redact PII before sending
              </label>
            </div>
          </header>

          <main className="grid min-h-0 min-w-0 flex-1 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <TranscriptPane
              mode={mode}
              turns={turns}
              pasteText={pasteText}
              interimText={speech.interimText}
              listening={speech.listening}
              micSupported={speech.supported}
              micError={speech.error}
              assistantState={assistantState}
              speakTick={speakTick}
              onToggleMic={handleToggleMic}
              onAddTurn={handleAddTurn}
              onUpdateTurn={handleUpdateTurn}
              onDeleteTurn={handleDeleteTurn}
              onLoadSample={handleLoadSample}
              onPasteChange={setPasteText}
              onModeChange={handleModeChange}
              onAudioTranscript={handleAudioTranscript}
            />

            <div className="flex min-h-0 min-w-0 flex-col gap-3">
              <PipelinePane
                turnsCount={turns.filter((t) => t.text.trim().length > 0).length}
                listening={speech.listening}
                running={running}
                status={status}
                understanding={understanding}
                plan={plan}
                documentText={documentText}
                metas={metas}
                error={pipelineError}
                stale={resultStale && Boolean(understanding)}
                canRun={canRun}
                onRun={handleRun}
                onRetry={handleRetry}
                onPrint={handlePrint}
                onTextChange={setDocumentText}
                onAdjust={(instruction) => void runAdjust(instruction)}
                redactionOn={redactPii}
                piiMaskedCount={piiMaskedCount}
                contextSummary={contextSummary}
                summaryMeta={summaryMeta}
                contextWarning={contextWarning}
                ttftMs={ttftMs}
                outputCheck={outputCheck}
                events={events}
              />
            </div>
          </main>

          <footer className="pb-1 text-center text-[11px] text-slate-400">
            <p className="font-medium text-slate-500">Demo only. AI can make mistakes, so review before sharing.</p>
            <p>Transcripts are sent to Fireworks for processing and are not stored by this app.</p>
          </footer>
        </div>
      </div>

      {showPrintNote && (
        <div data-testid="print-note" className="hidden p-8 print:block">
          <div className="mb-6 border-b border-black/15 pb-3">
            <h1 className="font-serif text-2xl text-black">{plan?.title ?? 'NoteLingo document'}</h1>
            <p className="text-sm text-black/60">{new Date().toLocaleString()}</p>
          </div>
          <MarkdownView markdown={documentText} />
        </div>
      )}
    </div>
  );
}
