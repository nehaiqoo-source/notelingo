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
  SpeakerRole,
  StageKey,
  StageMeta,
  StageStatus,
  Understanding,
} from '@/lib/types';

export interface PipelinePaneProps {
  turnsCount: number;
  listeningRole: SpeakerRole | null;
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
  listeningRole,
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

  const captureStatus: StageStatus = listeningRole ? 'running' : turnsCount > 0 ? 'done' : 'pending';
  const hasMetas = Boolean(metas.understand || metas.plan || metas.write);
  const hasError = status.understand === 'error' || status.plan === 'error' || status.write === 'error';

  let liveStatus = 'Waiting for transcript';
  if (hasError) liveStatus = 'Error — review the message and retry';
  else if (status.understand === 'running') liveStatus = 'Understanding transcript';
  else if (status.plan === 'running') liveStatus = 'Planning document';
  else if (status.write === 'running') liveStatus = 'Writing document';
  else if (status.write === 'done') liveStatus = stale ? 'Transcript changed — ready to refresh' : 'Document ready';
  else if (listeningRole) liveStatus = 'Listening';
  else if (turnsCount > 0) liveStatus = 'Transcript ready — press Understand & Write';

  return (
    <div className="flex h-full min-h-[28rem] flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-slate-900">Process</h2>
          <p className="text-[11px] text-slate-500">Watch it understand, plan and write — live.</p>
        </div>
        {running && (
          <span data-testid="total-timer" className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
            ⏱ {totalSeconds}s
          </span>
        )}
        {running && totalSeconds >= SLOW_HINT_AFTER_SECONDS && (
          <span data-testid="slow-hint" className="text-xs text-slate-500">
            Still working — Nexus Auto is on it…
          </span>
        )}
        <button
          type="button"
          data-testid="run-button"
          disabled={!canRun || running}
          onClick={onRun}
          className="ml-auto rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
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
          className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900"
        >
          Transcript changed since this document was generated — press Understand &amp; Write to refresh it.
        </p>
      )}

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
        <StageCard step={1} title="Capture" status={captureStatus} testId="stage-capture">
          <div className="space-y-1.5">
            <p className="text-sm text-slate-600">
              {listeningRole
                ? 'Listening… keep speaking, the transcript updates live.'
                : turnsCount > 0
                  ? `Transcript ready — ${turnsCount} turns.`
                  : 'Speak with the mic, paste a transcript, or load a sample to begin.'}
            </p>
            {redactionOn && typeof piiMaskedCount === 'number' && piiMaskedCount > 0 && (
              <p data-testid="capture-pii" className="text-xs text-emerald-800">
                PII masked before sending: {piiMaskedCount} item{piiMaskedCount === 1 ? '' : 's'}.
              </p>
            )}
            {contextSummary && (
              <div data-testid="capture-context" className="rounded-lg border border-indigo-100 bg-indigo-50/60 px-2.5 py-2 text-xs text-indigo-900">
                <p className="font-semibold">
                  Earlier context summarized{summaryMeta ? ` by ${summaryMeta.servedModel}` : ''}
                </p>
                <p className="mt-0.5 leading-snug">{contextSummary}</p>
              </div>
            )}
            {contextWarning && (
              <p
                data-testid="context-warning"
                className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900"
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
            <p className="text-sm text-slate-400">Language, intent, people, decisions and action items will appear here.</p>
          )}
          {status.understand === 'running' && (
            <p className="flex items-center gap-2 text-sm text-slate-500">
              <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-500" />
              Reading between the lines…
            </p>
          )}
          {status.understand === 'done' && understanding && <UnderstandingCard understanding={understanding} />}
          {status.understand === 'error' && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              <span>{error?.stage === 'understand' ? error.message : 'Could not understand the transcript.'}</span>
              <button
                type="button"
                data-testid="retry-button"
                onClick={onRetry}
                className="rounded-lg border border-red-300 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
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
            <p className="text-sm text-slate-400">The document outline will appear here.</p>
          )}
          {status.plan === 'running' && (
            <p className="flex items-center gap-2 text-sm text-slate-500">
              <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-500" />
              Shaping the outline…
            </p>
          )}
          {status.plan === 'done' && plan && <PlanCard plan={plan} />}
          {status.plan === 'error' && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              <span>{error?.stage === 'plan' ? error.message : 'Could not plan the document.'}</span>
              <button
                type="button"
                data-testid="retry-button"
                onClick={onRetry}
                className="rounded-lg border border-red-300 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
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
        >
          {status.write === 'pending' && (
            <p className="text-sm text-slate-400">The polished document will stream here.</p>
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
            />
          )}
        </StageCard>

        {hasMetas && <RoutingReceipt meta={metas} />}

        {events && events.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Pipeline timeline</h3>
            <ol data-testid="pipeline-timeline" className="mt-1.5 space-y-1 font-mono text-[11px] text-slate-600">
              {events.map((event, i) => (
                <li key={i} className="flex gap-2">
                  <span className="w-12 shrink-0 text-slate-400">
                    +{((event.at - events[0].at) / 1000).toFixed(1)}s
                  </span>
                  <span className="font-semibold text-slate-700">{event.type}</span>
                  {event.detail && <span className="truncate text-slate-500">· {event.detail}</span>}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}
