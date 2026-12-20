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
      className="animate-rise rounded-2xl border border-violet-glow/20 bg-gradient-to-br from-violet-glow/[0.08] via-transparent to-cyan-glow/[0.06] p-4 backdrop-blur-xl"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="rounded-full bg-gradient-to-r from-violet-glow to-cyan-glow px-3 py-1 text-[11px] font-semibold text-white">
          Served via Nexus Auto
        </span>
        <span data-testid="receipt-totals" className="font-mono text-xs text-fog">
          {totals.tokens} tokens · {(totals.latency / 1000).toFixed(1)}s total
        </span>
        <p data-testid="prompt-version" className="ml-auto font-mono text-[10px] text-mist/70">
          Prompt v{PROMPT_VERSION}
        </p>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {stages.map((k) => {
          const m = meta[k]!;
          return (
            <div key={k} className="rounded-xl border border-white/[0.07] bg-ink/40 px-3 py-2">
              <p className="text-[11px] font-medium text-mist">{STAGE_LABEL[k]}</p>
              <p className="truncate font-mono text-[12px] font-semibold text-cyan-100">{m.servedModel}</p>
              <p className="font-mono text-[11px] text-mist">
                {m.latencyMs} ms · {m.usage.totalTokens} tokens
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
