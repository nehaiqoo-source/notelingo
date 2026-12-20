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
      className="animate-rise rounded-2xl border border-violet-200 bg-violet-50/60 p-4"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="rounded-full bg-gradient-to-r from-violet-glow to-cyan-glow px-3 py-1 text-[11px] font-semibold text-white">
          Served via Nexus Auto
        </span>
        <span data-testid="receipt-totals" className="font-mono text-xs text-slate-700">
          {totals.tokens} tokens · {(totals.latency / 1000).toFixed(1)}s total
        </span>
        <p data-testid="prompt-version" className="ml-auto font-mono text-[10px] text-slate-400">
          Prompt v{PROMPT_VERSION}
        </p>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {stages.map((k) => {
          const m = meta[k]!;
          return (
            <div key={k} className="rounded-xl border border-violet-100 bg-white px-3 py-2">
              <p className="text-[11px] font-medium text-slate-500">{STAGE_LABEL[k]}</p>
              <p className="truncate font-mono text-[12px] font-semibold text-cyan-700">{m.servedModel}</p>
              <p className="font-mono text-[11px] text-slate-500">
                {m.latencyMs} ms · {m.usage.totalTokens} tokens
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
