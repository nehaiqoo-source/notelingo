'use client';

import { useEffect, useState } from 'react';
import { REGION_LIST } from '@/lib/regions';
import type { ConsultResult, NotesMeta, RegionId, RegionPack } from '@/lib/types';

type Tab = 'note' | 'rx' | 'codes' | 'handout';

export interface OutputPaneProps {
  result: ConsultResult | null;
  meta: NotesMeta | null;
  status: 'idle' | 'generating' | 'error';
  region: RegionPack;
  onRerenderRegion: (id: RegionId) => void;
}

const REGION_TOP_BORDER: Record<RegionId, string> = {
  us: 'border-t-blue-500',
  india: 'border-t-orange-500',
  brazil: 'border-t-emerald-600',
  germany: 'border-t-slate-700',
};

const CONFIDENCE_STYLE: Record<string, string> = {
  high: 'bg-emerald-100 text-emerald-800',
  medium: 'bg-amber-100 text-amber-800',
  low: 'bg-slate-100 text-slate-600',
};

export function OutputPane({ result, meta, status, region, onRerenderRegion }: OutputPaneProps) {
  const [tab, setTab] = useState<Tab>('note');
  const [genSeconds, setGenSeconds] = useState(0);

  useEffect(() => {
    if (status !== 'generating') {
      setGenSeconds(0);
      return;
    }
    setGenSeconds(0);
    const id = setInterval(() => setGenSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [status]);

  const showQty =
    region.rxShowsQuantity &&
    Boolean(result?.medications.some((m) => m.quantity !== null || m.refills !== null));

  return (
    <section
      className={`flex h-full flex-col gap-4 rounded-2xl border border-t-4 border-slate-200 bg-white p-4 shadow-sm ${REGION_TOP_BORDER[region.id]}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Re-render for</span>
        {REGION_LIST.map((r) => (
          <button
            key={r.id}
            type="button"
            data-testid={`rerender-${r.id}`}
            onClick={() => onRerenderRegion(r.id)}
            className={`rounded-lg border px-2 py-1 text-sm transition ${
              region.id === r.id
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
            }`}
          >
            <span aria-hidden>{r.flag}</span> {r.label}
          </button>
        ))}
        {meta && (
          <span
            data-testid="speed-chip"
            className="ml-auto rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800"
          >
            Note ready in {(meta.latencyMs / 1000).toFixed(1)}s
          </span>
        )}
      </div>

      {status === 'generating' && (
        <div data-testid="output-skeleton" className="animate-pulse space-y-3">
          <div className="h-8 w-40 rounded-lg bg-slate-200" />
          <div className="h-24 rounded-xl bg-slate-100" />
          <div className="h-24 rounded-xl bg-slate-100" />
          <p className="text-sm text-slate-500">Drafting the note with Nexus Auto… {genSeconds}s</p>
        </div>
      )}

      {status !== 'generating' && !result && (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
          Your country-correct note, prescription, codes and patient handout will appear here.
        </div>
      )}

      {status !== 'generating' && result && (
        <>
          <div className="flex gap-1 border-b border-slate-200" role="tablist">
            {(
              [
                ['note', 'Note'],
                ['rx', 'Prescription'],
                ['codes', 'Codes'],
                ['handout', 'Patient Handout'],
              ] as [Tab, string][]
            ).map(([t, label]) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                data-testid={`tab-${t}`}
                onClick={() => setTab(t)}
                className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition ${
                  tab === t
                    ? 'border-teal-600 text-teal-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            {tab === 'note' && (
              <div className="space-y-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900">{result.note.format}</h3>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {region.privacyLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    <span className="font-medium text-slate-700">Chief complaint:</span> {result.chiefComplaint}
                  </p>
                  {(result.patient.name || result.patient.age || result.patient.sex) && (
                    <p className="mt-1 text-xs text-slate-500">
                      {[result.patient.name, result.patient.age, result.patient.sex].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>

                {result.vitals.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {result.vitals.map((v, i) => (
                      <span key={i} className="rounded-lg bg-slate-50 px-2.5 py-1 text-xs text-slate-700 ring-1 ring-slate-200">
                        <span className="font-medium">{v.label}:</span> {v.value} {v.unit}
                      </span>
                    ))}
                  </div>
                )}

                {result.note.sections.map((s, i) => (
                  <div key={i} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{s.heading}</h4>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{s.body}</p>
                  </div>
                ))}

                {result.redFlags.length > 0 && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-rose-700">For doctor to verify</h4>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-rose-900">
                      {result.redFlags.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {tab === 'rx' && (
              <div className="space-y-3">
                {result.doctorRegNo && (
                  <p className="text-xs text-slate-500">
                    Doctor registration: <span>{result.doctorRegNo}</span>
                  </p>
                )}
                {result.medications.length === 0 ? (
                  <p className="text-sm text-slate-500">No medications were prescribed in this consultation.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="text-[11px] uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="py-2 pr-3">Generic name</th>
                          <th className="py-2 pr-3">Dose</th>
                          <th className="py-2 pr-3">Route</th>
                          <th className="py-2 pr-3">Frequency</th>
                          <th className="py-2 pr-3">Duration</th>
                          {showQty && <th className="py-2 pr-3">Quantity</th>}
                          {showQty && <th className="py-2 pr-3">Refills</th>}
                          <th className="py-2">Instructions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {result.medications.map((m, i) => (
                          <tr key={i}>
                            <td className="py-2 pr-3 font-medium text-slate-900">{m.genericName}</td>
                            <td className="py-2 pr-3 text-slate-700">{m.dose}</td>
                            <td className="py-2 pr-3 text-slate-700">{m.route}</td>
                            <td className="py-2 pr-3 text-slate-700">{m.frequency}</td>
                            <td className="py-2 pr-3 text-slate-700">{m.duration}</td>
                            {showQty && <td className="py-2 pr-3 text-slate-700">{m.quantity ?? '—'}</td>}
                            {showQty && <td className="py-2 pr-3 text-slate-700">{m.refills ?? '—'}</td>}
                            <td className="py-2 text-slate-700">{m.instructions}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {tab === 'codes' && (
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{result.codes.system}</p>
                {result.codes.items.length === 0 ? (
                  <p className="text-sm text-slate-500">No codes suggested.</p>
                ) : (
                  <ul className="space-y-2">
                    {result.codes.items.map((c, i) => (
                      <li key={i} className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                        <code className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-semibold text-white">
                          {c.code}
                        </code>
                        <span className="flex-1 text-sm text-slate-800">{c.description}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${CONFIDENCE_STYLE[c.confidence]}`}>
                          {c.confidence}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {region.includeCptHints && result.codes.billingHints.length > 0 && (
                  <div className="rounded-xl border border-sky-200 bg-sky-50 p-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-sky-700">CPT billing hints</h4>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-sky-900">
                      {result.codes.billingHints.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {tab === 'handout' && (
              <div className="space-y-4">
                <p className="text-xs text-slate-500">
                  Written for the patient in <span className="font-semibold text-slate-700">{result.patientHandout.language}</span>
                </p>
                <p className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-sm leading-relaxed text-slate-800">
                  {result.patientHandout.summary}
                </p>
                {result.patientHandout.medicationInstructions.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Medicines</h4>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-800">
                      {result.patientHandout.medicationInstructions.map((m, i) => (
                        <li key={i}>{m}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {result.patientHandout.warningSigns.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-amber-700">Come back immediately if</h4>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-amber-900">
                      {result.patientHandout.warningSigns.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="text-sm text-slate-700">
                  <span className="font-medium">Follow-up:</span> {result.patientHandout.followUp}
                </p>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
