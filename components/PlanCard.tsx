'use client';

import type { Plan } from '@/lib/types';

export function PlanCard({ plan }: { plan: Plan }) {
  return (
    <div className="space-y-3">
      <div>
        <h3 data-testid="plan-title" className="text-base font-semibold text-slate-900">
          {plan.title}
        </h3>
        <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-medium">
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-800 ring-1 ring-indigo-200">
            {plan.documentType}
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">For: {plan.audience}</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">Language: {plan.language}</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">Tone: {plan.tone}</span>
        </div>
      </div>

      <ol className="space-y-2">
        {plan.outline.map((section, i) => (
          <li key={i} className="rounded-xl border border-slate-100 bg-slate-50/60 p-2.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              <span>{i + 1}.</span> <span>{section.heading}</span>
            </p>
            {section.points.length > 0 && (
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-slate-700">
                {section.points.map((point, j) => (
                  <li key={j}>{point}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
