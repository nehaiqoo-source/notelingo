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
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-panel/60 px-4 py-3 backdrop-blur-xl">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-white">Process</h2>
          <p className="text-xs text-mist">Watch it understand, plan and write — live.</p>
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
        <button
          type="button"
          data-testid="run-button"
          disabled={!canRun || running}
          onClick={onRun}
          className="ml-auto rounded-xl bg-gradient-to-r from-violet-glow to-cyan-glow px-4 py-2.5 text-sm font-semibold text-white shadow-[0_8px_30px_-10px_rgba(124,108,255,0.9)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-35 disabled:shadow-none"
        >
          {running ? 'Working…' : 'Understand & Write'}
        </button>
      </div>

      <p data-testid="live-status" aria-live="polite" className="sr-only">
        {liveStatus}
      </p>

      {stale && (
        <p
          data-testid="stale-notice"
          className="rounded-xl border border-cyan-glow/25 bg-cyan-glow/[0.08] px-3.5 py-2 text-xs text-cyan-100"
        >
          Transcript changed since this document was generated — press Understand &amp; Write to refresh it.
        </p>
      )}

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1 pb-2 pr-1.5">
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
          {status.write === 'pending' && (
            <p className="text-sm text-mist/70">The polished document will stream here.</p>
          )}
          {status.write !== 'pending' && (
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
  );
}
