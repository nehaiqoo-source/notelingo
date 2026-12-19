'use client';

import { useEffect, useState } from 'react';
import { PlanCard } from './PlanCard';
import { RoutingReceipt, type ReceiptMeta } from './RoutingReceipt';
import { StageCard } from './StageCard';
import { UnderstandingCard } from './UnderstandingCard';
import { WriteCard } from './WriteCard';
import type {
  Plan,
  SpeakerRole,
  StageKey,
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
}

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
          <p className="text-sm text-slate-600">
            {listeningRole
              ? 'Listening… keep speaking, the transcript updates live.'
              : turnsCount > 0
                ? `Transcript ready — ${turnsCount} turns.`
                : 'Speak with the mic, paste a transcript, or load a sample to begin.'}
          </p>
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
            />
          )}
        </StageCard>

        {hasMetas && <RoutingReceipt meta={metas} />}
      </div>
    </div>
  );
}
