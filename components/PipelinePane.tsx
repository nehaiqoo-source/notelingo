'use client';

import { useEffect, useState } from 'react';
import { PlanCard } from './PlanCard';
import { RoutingReceipt, type ReceiptMeta } from './RoutingReceipt';
import { StageCard } from './StageCard';
import { UnderstandingCard } from './UnderstandingCard';
import { WriteCard, type OutputCheck } from './WriteCard';
import type {
  PipelineEvent,
  Plan,
  StageKey,
  StageMeta,
  StageStatus,
  Understanding,
} from '@/lib/types';

export interface PipelinePaneProps {
  turnsCount: number;
  listening: boolean;
  running: boolean;
  status: Record<StageKey, StageStatus>;
  understanding: Understanding | null;
  plan: Plan | null;
  documentText: string;
  metas: ReceiptMeta;
  error: { stage: StageKey; message: string } | null;
  stale: boolean;
  canRun: boolean;
  onRun: () => void;
  onRetry: () => void;
  onCopy?: () => void;
  onDownload?: () => void;
  onPrint?: () => void;
  onTextChange?: (text: string) => void;
  onAdjust?: (instruction: string) => void;
  redactionOn?: boolean;
  piiMaskedCount?: number;
  contextSummary?: string | null;
  summaryMeta?: StageMeta | null;
  contextWarning?: string | null;
  ttftMs?: number | null;
  outputCheck?: OutputCheck | null;
  events?: PipelineEvent[];
}

const SLOW_HINT_AFTER_SECONDS = 3;

const STEPS: { key: StageKey | 'capture'; label: string }[] = [
  { key: 'capture', label: 'Capture' },
  { key: 'understand', label: 'Understand' },
  { key: 'plan', label: 'Plan' },
  { key: 'write', label: 'Write' },
];

const STEP_DOT: Record<StageStatus, string> = {
  pending: 'bg-white/20',
  running: 'bg-cyan-glow animate-pulse',
  done: 'bg-mint',
  error: 'bg-rose-glow',
};

export function PipelinePane({
  turnsCount,
  listening,
  running,
  status,
  understanding,
  plan,
  documentText,
  metas,
  error,
  stale,
  canRun,
  onRun,
  onRetry,
  onCopy,
  onDownload,
  onPrint,
  onTextChange,
  onAdjust,
  redactionOn,
  piiMaskedCount,
  contextSummary,
  summaryMeta,
  contextWarning,
  ttftMs,
  outputCheck,
  events,
}: PipelinePaneProps) {
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [showProcess, setShowProcess] = useState(false);

  useEffect(() => {
    if (!running) {
      setTotalSeconds(0);
      return;
    }
    setTotalSeconds(0);
    const id = setInterval(() => setTotalSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  const captureStatus: StageStatus = listening ? 'running' : turnsCount > 0 ? 'done' : 'pending';
  const hasMetas = Boolean(metas.understand || metas.plan || metas.write);
  const hasError = status.understand === 'error' || status.plan === 'error' || status.write === 'error';
  const hasNote = status.write !== 'pending' || documentText.trim().length > 0;
  const wordCount = documentText.trim() ? documentText.trim().split(/\s+/).length : 0;

  const stepStatus = (key: StageKey | 'capture'): StageStatus =>
    key === 'capture' ? captureStatus : status[key];

  let liveStatus = 'Waiting for transcript';
  if (hasError) liveStatus = 'Error — review the message and retry';
  else if (status.understand === 'running') liveStatus = 'Understanding transcript';
  else if (status.plan === 'running') liveStatus = 'Planning document';
  else if (status.write === 'running') liveStatus = 'Writing document';
  else if (status.write === 'done') liveStatus = stale ? 'Transcript changed — ready to refresh' : 'Document ready';
  else if (listening) liveStatus = 'Listening';
  else if (turnsCount > 0) liveStatus = 'Transcript ready — press Understand & Write';

  return (
    <div className="flex h-full min-h-[30rem] w-full min-w-0 flex-col gap-4">
      {/* Note header + actions */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-panel/60 px-4 py-3 backdrop-blur-xl">
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-semibold tracking-tight text-white">
            {plan?.title ?? 'New note'}
          </h2>
          <p className="text-xs text-mist">
            {running
              ? 'Correcting and writing your note…'
              : status.write === 'done'
                ? `Corrected note${wordCount > 0 ? ` · ${wordCount} words` : ''}`
                : 'Your corrected note will appear here.'}
          </p>
        </div>
        {running && (
          <span
            data-testid="total-timer"
            className="rounded-full border border-amber-glow/25 bg-amber-glow/10 px-2.5 py-1 font-mono text-xs font-semibold text-amber-200"
          >
            {totalSeconds}s
          </span>
        )}
        {running && totalSeconds >= SLOW_HINT_AFTER_SECONDS && (
          <span data-testid="slow-hint" className="text-xs text-mist">
            Still working — Nexus Auto is on it…
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            data-testid="process-toggle"
            aria-expanded={showProcess}
            onClick={() => setShowProcess((v) => !v)}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              showProcess
                ? 'border-violet-glow/40 bg-violet-glow/[0.14] text-white'
                : 'border-white/10 bg-white/[0.04] text-fog hover:border-white/25 hover:bg-white/[0.08]'
            }`}
          >
            {showProcess ? 'Hide process' : 'Process'}
          </button>
          <button
            type="button"
            data-testid="run-button"
            disabled={!canRun || running}
            onClick={onRun}
            className="rounded-xl bg-gradient-to-r from-violet-glow to-cyan-glow px-4 py-2.5 text-sm font-semibold text-white shadow-[0_8px_30px_-10px_rgba(124,108,255,0.9)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-35 disabled:shadow-none"
          >
            {running ? 'Working…' : 'Understand & Write'}
          </button>
        </div>
      </div>

      {/* Slim live step strip */}
      <div className="flex flex-wrap items-center gap-2 px-1">
        {STEPS.map((step, i) => {
          const st = stepStatus(step.key);
          return (
            <div key={step.key} className="flex items-center gap-2">
              {i > 0 && <span className="h-px w-4 bg-white/10" aria-hidden />}
              <span
                data-testid={`step-${step.key}`}
                data-status={st}
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                  st === 'running'
                    ? 'border-violet-glow/40 bg-violet-glow/[0.12] text-white'
                    : st === 'done'
                      ? 'border-mint/20 bg-mint/[0.07] text-mint'
                      : st === 'error'
                        ? 'border-rose-glow/30 bg-rose-glow/10 text-rose-200'
                        : 'border-white/[0.07] bg-white/[0.02] text-mist'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${STEP_DOT[st]}`} aria-hidden />
                {step.label}
              </span>
            </div>
          );
        })}
      </div>

      <p data-testid="live-status" aria-live="polite" className="sr-only">
        {liveStatus}
      </p>

      {stale && (
        <p
          data-testid="stale-notice"
          className="rounded-xl border border-cyan-glow/25 bg-cyan-glow/[0.08] px-3.5 py-2 text-xs text-cyan-100"
        >
          Transcript changed since this note was generated — press Understand &amp; Write to refresh it.
        </p>
      )}

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1 pb-2 pr-1.5">
        {/* The corrected note — the hero of the right tab */}
        {!hasNote ? (
          <div className="flex min-h-[20rem] flex-1 flex-col items-center justify-center rounded-3xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-glow/30 to-cyan-glow/20 text-white ring-1 ring-white/10">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M5 4h9l5 5v11H5z" />
                <path d="M14 4v5h5M8.5 13h7M8.5 16.5h4.5" />
              </svg>
            </span>
            <p className="mt-4 text-[15px] font-semibold text-white">Your corrected note appears here</p>
            <p className="mt-1 max-w-[46ch] text-sm leading-relaxed text-mist">
              Record or paste on the left, then press Understand &amp; Write. Grammar, structure and clarity are fixed
              for you — and you can edit or ask AI to adjust it after.
            </p>
          </div>
        ) : (
          <WriteCard
            text={documentText}
            status={status.write}
            meta={metas.write ?? null}
            error={error?.stage === 'write' ? error.message : null}
            onRetry={onRetry}
            onCopy={onCopy}
            onDownload={onDownload}
            onPrint={onPrint}
            ttftMs={ttftMs}
            outputCheck={outputCheck}
            onTextChange={onTextChange}
            onAdjust={onAdjust}
          />
        )}

        {/* Process details — hidden by default, visible on demand */}
        <div data-testid="process-details" className={showProcess ? 'space-y-4' : 'hidden'}>
          <StageCard step={1} title="Capture" status={captureStatus} testId="stage-capture">
            <div className="space-y-2">
              <p className="text-sm text-fog">
                {listening
                  ? 'Listening… keep speaking, the transcript updates live.'
                  : turnsCount > 0
                    ? `Transcript ready — ${turnsCount} turns.`
                    : 'Speak with the mic, paste a transcript, or load a sample to begin.'}
              </p>
              {redactionOn && typeof piiMaskedCount === 'number' && piiMaskedCount > 0 && (
                <p data-testid="capture-pii" className="text-xs text-mint">
                  PII masked before sending: {piiMaskedCount} item{piiMaskedCount === 1 ? '' : 's'}.
                </p>
              )}
              {contextSummary && (
                <div
                  data-testid="capture-context"
                  className="rounded-xl border border-violet-glow/20 bg-violet-glow/[0.07] px-3 py-2.5 text-xs text-violet-100"
                >
                  <p className="font-semibold">
                    Earlier context summarized{summaryMeta ? ` by ${summaryMeta.servedModel}` : ''}
                  </p>
                  <p className="mt-0.5 leading-relaxed text-fog/90">{contextSummary}</p>
                </div>
              )}
              {contextWarning && (
                <p
                  data-testid="context-warning"
                  className="rounded-xl border border-amber-glow/25 bg-amber-glow/[0.08] px-3 py-2 text-xs text-amber-100"
                >
                  {contextWarning}
                </p>
              )}
            </div>
          </StageCard>

          <StageCard
            step={2}
            title="Understand"
            status={status.understand}
            elapsedMs={metas.understand?.latencyMs ?? null}
            testId="stage-understand"
          >
            {status.understand === 'pending' && (
              <p className="text-sm text-mist/70">Language, intent, people, decisions and action items will appear here.</p>
            )}
            {status.understand === 'running' && (
              <div className="space-y-2">
                <p className="flex items-center gap-2 text-sm text-fog">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-violet-glow opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-violet-glow" />
                  </span>
                  Reading between the lines…
                </p>
                <div className="h-1.5 w-1/2 overflow-hidden rounded-full bg-white/5">
                  <div className="animate-shimmer h-full w-full" />
                </div>
              </div>
            )}
            {status.understand === 'done' && understanding && <UnderstandingCard understanding={understanding} />}
            {status.understand === 'error' && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-glow/30 bg-rose-glow/10 px-4 py-2.5 text-sm text-rose-100">
                <span>{error?.stage === 'understand' ? error.message : 'Could not understand the transcript.'}</span>
                <button
                  type="button"
                  data-testid="retry-button"
                  onClick={onRetry}
                  className="rounded-full border border-rose-glow/40 bg-white/[0.06] px-3 py-1 text-xs font-semibold text-rose-100 transition hover:bg-white/[0.12]"
                >
                  Retry
                </button>
              </div>
            )}
          </StageCard>

          <StageCard
            step={3}
            title="Plan"
            status={status.plan}
            elapsedMs={metas.plan?.latencyMs ?? null}
            testId="stage-plan"
          >
            {status.plan === 'pending' && (
              <p className="text-sm text-mist/70">The document outline will appear here.</p>
            )}
            {status.plan === 'running' && (
              <div className="space-y-2">
                <p className="flex items-center gap-2 text-sm text-fog">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-violet-glow opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-violet-glow" />
                  </span>
                  Shaping the outline…
                </p>
                <div className="h-1.5 w-1/3 overflow-hidden rounded-full bg-white/5">
                  <div className="animate-shimmer h-full w-full" />
                </div>
              </div>
            )}
            {status.plan === 'done' && plan && <PlanCard plan={plan} />}
            {status.plan === 'error' && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-glow/30 bg-rose-glow/10 px-4 py-2.5 text-sm text-rose-100">
                <span>{error?.stage === 'plan' ? error.message : 'Could not plan the document.'}</span>
                <button
                  type="button"
                  data-testid="retry-button"
                  onClick={onRetry}
                  className="rounded-full border border-rose-glow/40 bg-white/[0.06] px-3 py-1 text-xs font-semibold text-rose-100 transition hover:bg-white/[0.12]"
                >
                  Retry
                </button>
              </div>
            )}
          </StageCard>

          <StageCard
            step={4}
            title="Write"
            status={status.write}
            elapsedMs={metas.write?.latencyMs ?? null}
            testId="stage-write"
            isLast
          >
            <p className="text-sm text-fog">
              {status.write === 'pending' && 'The polished document will stream into the note above.'}
              {status.write === 'running' && 'Streaming the corrected note above…'}
              {status.write === 'done' && 'Corrected note ready above — edit it, copy it, or ask AI to adjust it.'}
              {status.write === 'error' && 'The note could not be finished — retry from the note above.'}
            </p>
          </StageCard>

          {hasMetas && <RoutingReceipt meta={metas} />}

          {events && events.length > 0 && (
            <div className="animate-rise rounded-2xl border border-white/[0.07] bg-black/25 p-4 backdrop-blur-xl">
              <h3 className="text-xs font-semibold text-mist">Pipeline timeline</h3>
              <ol data-testid="pipeline-timeline" className="mt-2 space-y-1 font-mono text-[11px] text-fog/90">
                {events.map((event, i) => (
                  <li key={i} className="flex gap-2.5">
                    <span className="w-12 shrink-0 text-mist/60">
                      +{((event.at - events[0].at) / 1000).toFixed(1)}s
                    </span>
                    <span className="font-semibold text-cyan-100/90">{event.type}</span>
                    {event.detail && <span className="truncate text-mist">· {event.detail}</span>}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
