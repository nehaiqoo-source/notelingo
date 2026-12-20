'use client';

import { useCallback, useRef, useState } from 'react';
import { MarkdownView } from '@/components/MarkdownView';
import { PipelinePane } from '@/components/PipelinePane';
import { TranscriptPane } from '@/components/TranscriptPane';
import type { OutputCheck } from '@/components/WriteCard';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { splitTranscriptForContext } from '@/lib/context';
import { OUTPUT_LANGUAGES } from '@/lib/languages';
import { checkOutput } from '@/lib/outputCheck';
import { redactTurns } from '@/lib/redact';
import { createRequestGate } from '@/lib/requestGate';
import { TEMPLATE_LIST } from '@/lib/templates';
import { hasContent } from '@/lib/transcript';
import type {
  InputMode,
  OutputLanguage,
  PipelineEvent,
  Plan,
  SampleTranscript,
  SpeakerRole,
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

const SPEAKER_FOR_ROLE: Record<SpeakerRole, string> = {
  a: 'Speaker A',
  b: 'Speaker B',
};

const INITIAL_STATUS: Record<StageKey, StageStatus> = {
  understand: 'pending',
  plan: 'pending',
  write: 'pending',
};

export default function Home() {
  const [mode, setMode] = useState<InputMode>('mic');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [pasteText, setPasteText] = useState('');
  const [micLanguage, setMicLanguage] = useState('en-US');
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

  const gateRef = useRef(createRequestGate());
  const abortRef = useRef<AbortController | null>(null);
  const listeningRoleRef = useRef<SpeakerRole | null>(null);
  const turnSeqRef = useRef(0);

  const nextTurnId = () => {
    turnSeqRef.current += 1;
    return `turn-${turnSeqRef.current}`;
  };

  const addTurn = useCallback((speaker: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setTurns((prev) => [...prev, { id: `turn-${Date.now()}-${prev.length}`, speaker, text: trimmed }]);
    setResultStale(true);
  }, []);

  const speech = useSpeechRecognition({
    lang: micLanguage,
    onFinal: (text) => {
      const role = listeningRoleRef.current;
      addTurn(role ? SPEAKER_FOR_ROLE[role] : 'Speaker', text);
    },
  });
  listeningRoleRef.current = speech.listeningRole;

  const handleAddTurn = useCallback(
    (t: { speaker: string; text: string }) => addTurn(t.speaker, t.text),
    [addTurn],
  );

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

  const runPipeline = useCallback(
    async (
      reuseUnderstanding: boolean,
      overrides?: { templateId?: TemplateId; outputLanguage?: OutputLanguage },
    ) => {
      const cleaned = turns
        .map(({ speaker, text }) => ({ speaker, text: text.trim() }))
        .filter((t) => t.text.length > 0);
      if (cleaned.length === 0) return;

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

      let payloadTurns: { speaker: string; text: string }[];
      let summaryForRun: string | undefined;

      if (canReuse) {
        payloadTurns = safeTurns;
        summaryForRun = contextSummary ?? undefined;
      } else {
        const { recent, older } = splitTranscriptForContext(safeTurns);
        payloadTurns = recent;
        summaryForRun = undefined;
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
              setContextSummary(summaryData.summary);
              setSummaryMeta(summaryData.meta);
              record(
                'summarize.done',
                `${summaryData.meta.servedModel} · ${summaryData.meta.latencyMs}ms`,
              );
            } else {
              setContextWarning(
                'Earlier context could not be summarized — using the recent transcript only.',
              );
              record('summarize.failed', summaryData.error ?? 'unknown error');
            }
          } catch {
            if (!isLatest() || signal.aborted) return;
            setContextWarning(
              'Earlier context could not be summarized — using the recent transcript only.',
            );
            record('summarize.failed', 'network error');
          }
        }
      }

      let currentUnderstanding: Understanding;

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
            body: JSON.stringify({
              turns: payloadTurns,
              languageHint: micLanguage,
              contextSummary: summaryForRun,
            }),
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
      setPlan(currentPlan);
      setMetas((prev) => ({ ...prev, plan: planData.meta }));
      setStatus((prev) => ({ ...prev, plan: 'done', write: 'running' }));
      record('plan.done', `${planData.meta.servedModel} · ${planData.meta.latencyMs}ms`);

      const writeStartedAt = Date.now();
      let firstTokenRecorded = false;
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

      const reader = writeRes.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let streamError: string | null = null;
      let sawMeta = false;
      let fullText = '';
      let writeMeta: StageMeta | null = null;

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
            const ttft = Date.now() - writeStartedAt;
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
            return;
          }
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let newlineIndex = buffer.indexOf('\n');
          while (newlineIndex !== -1) {
            const line = buffer.slice(0, newlineIndex);
            buffer = buffer.slice(newlineIndex + 1);
            if (!isLatest()) return;
            processLine(line);
            newlineIndex = buffer.indexOf('\n');
          }
        }
        buffer += decoder.decode();
        if (buffer.trim() && isLatest()) processLine(buffer);
      } catch {
        if (!isLatest() || signal.aborted) return;
        streamError = 'The connection was interrupted. Please try again.';
      }

      if (!isLatest()) return;
      if (!streamError && !sawMeta) {
        streamError = 'The connection was interrupted. Please try again.';
      }
      if (streamError) {
        setStatus((prev) => ({ ...prev, write: 'error' }));
        setPipelineError({ stage: 'write', message: streamError });
        record('write.error', streamError);
      } else {
        setStatus((prev) => ({ ...prev, write: 'done' }));
        const check = checkOutput(fullText, { redactionOn: redactPii });
        setOutputCheck(check);
        const finalMeta = writeMeta as StageMeta | null;
        record(
          'write.done',
          `${finalMeta?.servedModel ?? 'auto'} · ${finalMeta?.latencyMs ?? 0}ms · ${
            finalMeta?.usage.totalTokens ?? 0
          } tokens${check.ok ? '' : ` · ${check.warnings.length} warning(s)`}`,
        );
      }
    },
    [
      turns,
      understanding,
      status.understand,
      templateId,
      outputLanguage,
      resultStale,
      redactPii,
      micLanguage,
      contextSummary,
      applyStreamEvent,
    ],
  );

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

  const handleModeChange = useCallback(
    (next: InputMode) => {
      if (speech.listeningRole) speech.stop();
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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col gap-4 p-4 md:p-6 print:hidden">
        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                <span className="text-indigo-600">Note</span>Lingo
              </h1>
              <p className="text-sm text-slate-500">Speak anything. Watch it understand. Get something great.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-slate-600">
                <span>Template</span>
                <select
                  data-testid="template-select"
                  value={templateId}
                  onChange={(e) => handleTemplateChange(e.target.value as TemplateId)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-800"
                >
                  {TEMPLATE_LIST.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1.5 text-xs text-slate-600">
                <span>Output language</span>
                <select
                  data-testid="output-language-select"
                  value={outputLanguage}
                  onChange={(e) => handleOutputLanguageChange(e.target.value as OutputLanguage)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-800"
                >
                  {OUTPUT_LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </label>
              <label
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                title="Mask emails, phone numbers, card and ID numbers before text is sent to the model"
              >
                <input
                  type="checkbox"
                  data-testid="pii-toggle"
                  checked={redactPii}
                  onChange={(e) => setRedactPii(e.target.checked)}
                  className="h-3.5 w-3.5 accent-indigo-600"
                />
                Redact PII before sending
              </label>
            </div>
          </div>
        </header>

        <main className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <TranscriptPane
            mode={mode}
            turns={turns}
            pasteText={pasteText}
            interimText={speech.interimText}
            listeningRole={speech.listeningRole}
            micSupported={speech.supported}
            micError={speech.error}
            micLanguage={micLanguage}
            onStartRole={(r) => speech.start(r)}
            onStopMic={() => speech.stop()}
            onAddTurn={handleAddTurn}
            onUpdateTurn={handleUpdateTurn}
            onDeleteTurn={handleDeleteTurn}
            onLoadSample={handleLoadSample}
            onPasteChange={setPasteText}
            onMicLanguageChange={setMicLanguage}
            onModeChange={handleModeChange}
          />

          <div className="flex min-h-0 flex-col gap-3">
            <PipelinePane
              turnsCount={turns.filter((t) => t.text.trim().length > 0).length}
              listeningRole={speech.listeningRole}
              running={running}
              status={status}
              understanding={understanding}
              plan={plan}
              documentText={documentText}
              metas={metas}
              error={pipelineError}
              stale={resultStale && Boolean(understanding)}
              canRun={canRun}
              onRun={() => void runPipeline(false)}
              onRetry={handleRetry}
              onPrint={handlePrint}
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

        <footer className="pb-2 text-center text-xs text-slate-400">
          <p className="font-medium text-slate-500">Demo only — AI can make mistakes. Review before sharing.</p>
          <p>Transcripts are sent to Fireworks for processing and are not stored by this app.</p>
        </footer>
      </div>

      {showPrintNote && (
        <div data-testid="print-note" className="hidden p-8 print:block">
          <div className="mb-6 border-b border-slate-300 pb-3">
            <h1 className="text-xl font-bold">{plan?.title ?? 'NoteLingo document'}</h1>
            <p className="text-sm text-slate-600">{new Date().toLocaleString()}</p>
          </div>
          <MarkdownView markdown={documentText} />
        </div>
      )}
    </div>
  );
}
