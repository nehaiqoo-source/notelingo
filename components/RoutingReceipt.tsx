'use client';

import { PROMPT_VERSION } from '@/lib/prompts';
import type { StageKey, StageMeta } from '@/lib/types';

export type ReceiptMeta = Partial<Record<StageKey, StageMeta>>;

const STAGE_LABEL: Record<StageKey, string> = {
  understand: 'Understand',
  plan: 'Plan',
  write: 'Write',
};

export function RoutingReceipt({ meta }: { meta: ReceiptMeta }) {
  const stages = (['understand', 'plan', 'write'] as StageKey[]).filter((k) => meta[k]);
  if (stages.length === 0) return null;

  const totals = stages.reduce(
    (acc, k) => {
      const m = meta[k]!;
      acc.latency += m.latencyMs;
      acc.tokens += m.usage.totalTokens;
      return acc;
    },
    { latency: 0, tokens: 0 },
  );

  return (
    <div
      data-testid="routing-receipt"
      className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs text-indigo-950"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white">
          Served via Nexus Auto
        </span>
        <span data-testid="receipt-totals" className="text-indigo-700">
          {totals.tokens} tokens · {(totals.latency / 1000).toFixed(1)}s total
        </span>
      </div>
      <div className="mt-2 grid gap-1.5 sm:grid-cols-3">
        {stages.map((k) => {
          const m = meta[k]!;
          return (
            <div key={k} className="rounded-lg bg-white/70 px-2.5 py-1.5 ring-1 ring-indigo-100">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-indigo-500">{STAGE_LABEL[k]}</p>
              <p className="font-mono text-[12px] font-semibold text-indigo-950">{m.servedModel}</p>
              <p className="text-[11px] text-indigo-700">
                {m.latencyMs} ms · {m.usage.totalTokens} tokens
              </p>
            </div>
          );
        })}
      </div>
      <p data-testid="prompt-version" className="mt-2 text-[10px] text-indigo-500">
        Prompt v{PROMPT_VERSION}
      </p>
    </div>
  );
}
