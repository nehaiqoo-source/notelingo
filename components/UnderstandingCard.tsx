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

function Chip({ children, tone = 'slate' }: { children: React.ReactNode; tone?: string }) {
  const styles: Record<string, string> = {
    slate: 'bg-slate-100 text-slate-700',
    indigo: 'bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200',
    emerald: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
  };
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${styles[tone] ?? styles.slate}`}>{children}</span>;
}

function EmptyLine() {
  return <p className="text-xs text-slate-400">None mentioned.</p>;
}

export function UnderstandingCard({ understanding }: { understanding: Understanding }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span
          data-testid="intent-badge"
          className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-semibold text-white"
        >
          {INTENT_LABEL[understanding.intent] ?? understanding.intent}
        </span>
        <span data-testid="language-chip" className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
          {understanding.languageName}
        </span>
        <Chip tone="emerald">Tone: {understanding.tone}</Chip>
      </div>

      <p data-testid="understanding-summary" className="text-sm leading-relaxed text-slate-800">
        {understanding.summary}
      </p>

      {understanding.topics.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {understanding.topics.map((topic, i) => (
            <Chip key={i} tone="indigo">
              {topic}
            </Chip>
          ))}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Key points</h3>
          {understanding.keyPoints.length === 0 ? (
            <EmptyLine />
          ) : (
            <ul className="mt-1 list-disc space-y-1 pl-4 text-sm text-slate-700">
              {understanding.keyPoints.map((point, i) => (
                <li key={i}>{point}</li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">People</h3>
          {understanding.people.length === 0 ? (
            <EmptyLine />
          ) : (
            <ul className="mt-1 space-y-1 text-sm text-slate-700">
              {understanding.people.map((person, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="font-medium text-slate-900">
                    {person.role ? `${person.name} · ${person.role}` : person.name}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Decisions</h3>
          {understanding.decisions.length === 0 ? (
            <EmptyLine />
          ) : (
            <ul className="mt-1 list-disc space-y-1 pl-4 text-sm text-slate-700">
              {understanding.decisions.map((decision, i) => (
                <li key={i}>{decision}</li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Open questions</h3>
          {understanding.questions.length === 0 ? (
            <EmptyLine />
          ) : (
            <ul className="mt-1 list-disc space-y-1 pl-4 text-sm text-slate-700">
              {understanding.questions.map((question, i) => (
                <li key={i}>{question}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div>
        <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Action items</h3>
        {understanding.actionItems.length === 0 ? (
          <EmptyLine />
        ) : (
          <ul data-testid="action-items" className="mt-1 space-y-1.5">
            {understanding.actionItems.map((item, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 text-sm">
                <span className="font-medium text-slate-900">{item.task}</span>
                <span className="ml-auto flex items-center gap-1.5">
                  <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-800 ring-1 ring-sky-200">
                    {item.owner ?? '—'}
                  </span>
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">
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
