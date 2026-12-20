'use client';

import type { Understanding } from '@/lib/types';

const INTENT_LABEL: Record<string, string> = {
  meeting: 'Meeting',
  lecture: 'Lecture',
  interview: 'Interview',
  call: 'Call',
  idea: 'Idea',
  note: 'Note',
  other: 'Other',
};

function EmptyLine() {
  return <p className="text-xs text-mist/60">None mentioned.</p>;
}

export function UnderstandingCard({ understanding }: { understanding: Understanding }) {
  return (
    <div className="animate-rise space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span
          data-testid="intent-badge"
          className="rounded-full bg-gradient-to-r from-violet-glow to-cyan-glow px-3 py-1 text-[11px] font-semibold text-white"
        >
          {INTENT_LABEL[understanding.intent] ?? understanding.intent}
        </span>
        <span
          data-testid="language-chip"
          className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[11px] font-medium text-fog"
        >
          {understanding.languageName}
        </span>
        <span className="rounded-full border border-mint/20 bg-mint/[0.08] px-3 py-1 text-[11px] font-medium text-mint">
          Tone: {understanding.tone}
        </span>
      </div>

      <p data-testid="understanding-summary" className="max-w-[68ch] text-[15px] leading-relaxed text-fog">
        {understanding.summary}
      </p>

      {understanding.topics.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {understanding.topics.map((topic, i) => (
            <span
              key={i}
              className="rounded-lg border border-violet-glow/20 bg-violet-glow/[0.08] px-2.5 py-1 text-xs text-violet-100"
            >
              {topic}
            </span>
          ))}
        </div>
      )}

      <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
        <div>
          <h3 className="text-xs font-semibold text-mist">Key points</h3>
          {understanding.keyPoints.length === 0 ? (
            <EmptyLine />
          ) : (
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm leading-relaxed text-fog marker:text-violet-glow/60">
              {understanding.keyPoints.map((point, i) => (
                <li key={i}>{point}</li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-xs font-semibold text-mist">People</h3>
          {understanding.people.length === 0 ? (
            <EmptyLine />
          ) : (
            <ul className="mt-1.5 flex flex-wrap gap-1.5 text-sm text-fog">
              {understanding.people.map((person, i) => (
                <li
                  key={i}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-xs"
                >
                  {person.role ? `${person.name} · ${person.role}` : person.name}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-xs font-semibold text-mist">Decisions</h3>
          {understanding.decisions.length === 0 ? (
            <EmptyLine />
          ) : (
            <ul className="mt-1.5 space-y-1.5 text-sm leading-relaxed text-fog">
              {understanding.decisions.map((decision, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-mint" aria-hidden />
                  <span>{decision}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-xs font-semibold text-mist">Open questions</h3>
          {understanding.questions.length === 0 ? (
            <EmptyLine />
          ) : (
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm leading-relaxed text-fog marker:text-cyan-glow/70">
              {understanding.questions.map((question, i) => (
                <li key={i}>{question}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-semibold text-mist">Action items</h3>
        {understanding.actionItems.length === 0 ? (
          <EmptyLine />
        ) : (
          <ul data-testid="action-items" className="mt-1.5 space-y-1.5">
            {understanding.actionItems.map((item, i) => (
              <li
                key={i}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-glow/20 bg-amber-glow/[0.06] px-3 py-2 text-sm"
              >
                <span className="font-medium text-amber-50">{item.task}</span>
                <span className="ml-auto flex items-center gap-1.5">
                  <span className="rounded-full border border-cyan-glow/25 bg-cyan-glow/10 px-2.5 py-0.5 text-[11px] font-medium text-cyan-100">
                    {item.owner ?? '—'}
                  </span>
                  <span className="rounded-full border border-amber-glow/30 bg-amber-glow/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-100">
                    {item.due ?? '—'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
