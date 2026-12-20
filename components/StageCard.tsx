'use client';

import type { ReactNode } from 'react';
import type { StageStatus } from '@/lib/types';

export interface StageCardProps {
  step: number;
  title: string;
  status: StageStatus;
  elapsedMs?: number | null;
  testId: string;
  children: ReactNode;
  isLast?: boolean;
}

const NODE_STYLE: Record<StageStatus, string> = {
  pending: 'border-slate-200 bg-white text-slate-500',
  running: 'border-transparent bg-gradient-to-br from-violet-glow to-cyan-glow text-white shadow-[0_0_22px_-4px_rgba(124,108,255,0.8)]',
  done: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  error: 'border-rose-200 bg-rose-50 text-rose-700',
};

const STATUS_TEXT: Record<StageStatus, string> = {
  pending: 'Pending',
  running: 'Running',
  done: 'Done',
  error: 'Error',
};

const STATUS_DOT: Record<StageStatus, string> = {
  pending: 'bg-white/20',
  running: 'bg-cyan-glow animate-pulse',
  done: 'bg-mint',
  error: 'bg-rose-glow',
};

const PANEL_STYLE: Record<StageStatus, string> = {
  pending: 'border-slate-200 bg-white',
  running:
    'border-violet-300 bg-violet-50/70 shadow-[0_10px_30px_-18px_rgba(109,93,252,0.45)]',
  done: 'border-slate-200 bg-white shadow-sm',
  error: 'border-rose-200 bg-rose-50/70',
};

export function StageCard({ step, title, status, elapsedMs, testId, children, isLast }: StageCardProps) {
  return (
    <section data-testid={testId} data-status={status} className="relative pl-11">
      {/* Relay rail */}
      {!isLast && (
        <span
          aria-hidden
          className={`absolute left-[15px] top-9 bottom-[-20px] w-px ${
            status === 'done'
              ? 'bg-gradient-to-b from-emerald-300 to-slate-200'
              : status === 'running'
                ? 'animate-shimmer'
                : 'bg-slate-200'
          }`}
        />
      )}

      {/* Step node */}
      <span
        aria-hidden
        className={`absolute left-0 top-0.5 flex h-8 w-8 items-center justify-center rounded-full border text-[12px] font-semibold ${NODE_STYLE[status]}`}
      >
        {status === 'done' ? (
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3.5 8.5l3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          step
        )}
      </span>

      <div
        className={`rounded-2xl border px-5 py-4 backdrop-blur-xl transition-colors ${PANEL_STYLE[status]}`}
      >
        <header className="flex items-center gap-2.5">
          <h2 className="text-[15px] font-semibold tracking-tight text-slate-900">{title}</h2>
          <span className="flex items-center gap-1.5 text-xs text-slate-500">
            <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[status]}`} aria-hidden />
            {STATUS_TEXT[status]}
          </span>
          {typeof elapsedMs === 'number' && status === 'done' && (
            <span className="ml-auto rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] text-slate-600">
              {(elapsedMs / 1000).toFixed(1)}s
            </span>
          )}
        </header>
        <div className="mt-3">{children}</div>
      </div>
    </section>
  );
}
