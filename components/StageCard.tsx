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
}

const DOT_STYLE: Record<StageStatus, string> = {
  pending: 'bg-slate-300',
  running: 'bg-amber-500 animate-pulse',
  done: 'bg-emerald-500',
  error: 'bg-red-500',
};

const STATUS_LABEL: Record<StageStatus, string> = {
  pending: 'Pending',
  running: 'Running',
  done: 'Done',
  error: 'Error',
};

export function StageCard({ step, title, status, elapsedMs, testId, children }: StageCardProps) {
  return (
    <section
      data-testid={testId}
      data-status={status}
      className={`relative rounded-2xl border bg-white p-4 shadow-sm transition ${
        status === 'running' ? 'border-indigo-300 ring-2 ring-indigo-100' : 'border-slate-200'
      }`}
    >
      <header className="flex items-center gap-2.5">
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
            status === 'done'
              ? 'bg-emerald-100 text-emerald-800'
              : status === 'running'
                ? 'bg-indigo-600 text-white'
                : status === 'error'
                  ? 'bg-red-100 text-red-700'
                  : 'bg-slate-100 text-slate-500'
          }`}
        >
          {status === 'done' ? '✓' : step}
        </span>
        <h2 className="text-sm font-semibold tracking-tight text-slate-900">{title}</h2>
        <span className={`h-2 w-2 rounded-full ${DOT_STYLE[status]}`} aria-hidden />
        <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
          {STATUS_LABEL[status]}
        </span>
        {typeof elapsedMs === 'number' && status === 'done' && (
          <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            {(elapsedMs / 1000).toFixed(1)}s
          </span>
        )}
      </header>
      <div className="mt-3">{children}</div>
    </section>
  );
}
