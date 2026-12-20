'use client';

import type { Plan } from '@/lib/types';

export function PlanCard({ plan }: { plan: Plan }) {
  return (
    <div className="animate-rise space-y-4">
      <div>
        <h3 data-testid="plan-title" className="text-[17px] font-semibold tracking-tight text-white">
          {plan.title}
        </h3>
        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-medium">
          <span className="rounded-full border border-violet-glow/25 bg-violet-glow/10 px-2.5 py-0.5 text-violet-100">
            {plan.documentType}
          </span>
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-fog">
            For: {plan.audience}
          </span>
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-fog">
            Language: {plan.language}
          </span>
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-fog">
            Tone: {plan.tone}
          </span>
        </div>
      </div>

      <ol className="relative space-y-3 border-l border-white/10 pl-5">
        {plan.outline.map((section, i) => (
          <li key={i} className="relative">
            <span
              aria-hidden
              className="absolute -left-[25px] top-1 flex h-2.5 w-2.5 items-center justify-center rounded-full bg-ink-2 ring-2 ring-violet-glow/50"
            />
            <p className="font-mono text-[11px] text-mist">
              <span>{String(i + 1).padStart(2, '0')}</span>
            </p>
            <p className="text-sm font-semibold text-fog">
              <span>{section.heading}</span>
            </p>
            {section.points.length > 0 && (
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm leading-relaxed text-mist marker:text-white/25">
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
