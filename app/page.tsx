'use client';

import { useCallback, useRef, useState } from 'react';
import { MarkdownView } from '@/components/MarkdownView';
import { PipelinePane } from '@/components/PipelinePane';
import { TranscriptPane } from '@/components/TranscriptPane';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { OUTPUT_LANGUAGES } from '@/lib/languages';
import { createRequestGate } from '@/lib/requestGate';
import { TEMPLATE_LIST } from '@/lib/templates';
import { hasContent, truncateTurns } from '@/lib/transcript';
import type {
  InputMode,
  OutputLanguage,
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

  const [status, setStatus] = useState<Record<StageKey, StageStatus>>(INITIAL_STATUS);
  const [understanding, setUnderstanding] = useState<Understanding | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [documentText, setDocumentText] = useState('');
  const [metas, setMetas] = useState<ReceiptMeta>({});
  const [pipelineError, setPipelineError] = useState<PipelineError>(null);
  const [resultStale, setResultStale] = useState(false);
  const [truncatedNotice, setTruncatedNotice] = useState(false);
  const [printMode, setPrintMode] = useState(false);

  const gateRef = useRef(createRequestGate());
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

      const { turns: payloadTurns, truncated } = truncateTurns(cleaned);
      setTruncatedNotice(truncated);

      const requestId = gateRef.current.next();
      const isLatest = () => gateRef.current.isLatest(requestId);

      setPipelineError(null);
      setResultStale(false);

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
            body: JSON.stringify({ turns: payloadTurns }),
          });
        } catch {
          if (!isLatest()) return;
          setStatus((prev) => ({ ...prev, understand: 'error' }));
          setPipelineError({ stage: 'understand', message: 'Could not reach the server. Please try again.' });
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
          return;
        }
        currentUnderstanding = data.understanding;
        setUnderstanding(currentUnderstanding);
        setMetas((prev) => ({ ...prev, understand: data.meta }));
        setStatus((prev) => ({ ...prev, understand: 'done', plan: 'running' }));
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
          }),
        });
      } catch {
        if (!isLatest()) return;
        setStatus((prev) => ({ ...prev, plan: 'error' }));
        setPipelineError({ stage: 'plan', message: 'Could not reach the server. Please try again.' });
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
        return;
      }
      const currentPlan = planData.plan;
      setPlan(currentPlan);
      setMetas((prev) => ({ ...prev, plan: planData.meta }));
      setStatus((prev) => ({ ...prev, plan: 'done', write: 'running' }));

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
          }),
        });
      } catch {
        if (!isLatest()) return;
        setStatus((prev) => ({ ...prev, write: 'error' }));
        setPipelineError({ stage: 'write', message: 'Could not reach the server. Please try again.' });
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
        return;
      }

      const reader = writeRes.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let streamError: string | null = null;
      let sawMeta = false;

      const processLine = (line: string) => {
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
        if (event.type === 'meta') sawMeta = true;
        applyStreamEvent(event);
      };

      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (!isLatest()) {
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
        if (!isLatest()) return;
        streamError = 'The connection was interrupted. Please try again.';
      }

      if (!isLatest()) return;
      if (!streamError && !sawMeta) {
        streamError = 'The connection was interrupted. Please try again.';
      }
      if (streamError) {
        setStatus((prev) => ({ ...prev, write: 'error' }));
        setPipelineError({ stage: 'write', message: streamError });
      } else {
        setStatus((prev) => ({ ...prev, write: 'done' }));
      }
    },
    [
      turns,
      understanding,
      status.understand,
      templateId,
      outputLanguage,
      resultStale,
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
    gateRef.current.next();
    setTurns(sample.turns.map((t) => ({ ...t, id: nextTurnId() })));
    setUnderstanding(null);
    setPlan(null);
    setDocumentText('');
    setMetas({});
    setStatus(INITIAL_STATUS);
    setPipelineError(null);
    setResultStale(false);
    setTruncatedNotice(false);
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
            {truncatedNotice && (
              <p
                data-testid="truncation-notice"
                className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
              >
                Transcript is very long — only the most recent ~12,000 characters were sent to the model.
              </p>
            )}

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
