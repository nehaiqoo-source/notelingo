'use client';

import { getRegion } from '@/lib/regions';
import type { NotesMeta } from '@/lib/types';

export interface RoutingReceiptProps {
  meta: NotesMeta;
}

export function RoutingReceipt({ meta }: RoutingReceiptProps) {
  const region = getRegion(meta.regionId);
  return (
    <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs text-indigo-950">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white">
          Served via Nexus Auto
        </span>
        <span className="font-mono text-[12px] font-semibold">{meta.servedModel}</span>
        <span className="text-indigo-700">· {meta.latencyMs} ms</span>
        <span className="text-indigo-700">
          · {meta.usage.totalTokens} tokens ({meta.usage.promptTokens} in / {meta.usage.completionTokens} out)
        </span>
        <span className="text-indigo-700">
          · {region.flag} {region.label}
        </span>
        <span className="ml-auto text-indigo-500">{new Date(meta.generatedAt).toLocaleTimeString()}</span>
      </div>
    </div>
  );
}
