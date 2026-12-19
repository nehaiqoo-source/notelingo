'use client';

import type { ConsultResult, NotesMeta, RegionPack } from '@/lib/types';

export interface PrintNoteProps {
  result: ConsultResult;
  meta: NotesMeta;
  region: RegionPack;
  doctorName: string;
}

export function PrintNote({ result, meta, region, doctorName }: PrintNoteProps) {
  const L = region.printLabels;
  const patientLine = [result.patient.name, result.patient.age, result.patient.sex].filter(Boolean).join(' · ');

  return (
    <div data-testid="print-note" className="hidden p-8 print:block">
      <div className="mb-6 border-b border-slate-300 pb-3">
        <h1 className="text-xl font-bold">
          NoteLingo — {region.noteFormatLabel}
        </h1>
        <p className="text-sm text-slate-600">
          {`${region.flag} ${region.label} · ${region.privacyLabel} · ${new Date(meta.generatedAt).toLocaleString()}`}
        </p>
        <p className="mt-2 text-sm font-semibold">{`${L.reviewedBy} ${doctorName.trim() || '—'}`}</p>
      </div>

      <p className="text-sm">
        <strong>{L.chiefComplaint}:</strong> {result.chiefComplaint}
      </p>
      {patientLine && <p className="mt-1 text-xs text-slate-600">{patientLine}</p>}

      {result.vitals.length > 0 && (
        <div className="mt-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide">{L.vitals}</h2>
          <ul className="mt-1 list-disc pl-5 text-sm">
            {result.vitals.map((v, i) => (
              <li key={i}>{`${v.label}: ${v.value} ${v.unit}`.trim()}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-4 space-y-3">
        {result.note.sections.map((s, i) => (
          <div key={i}>
            <h2 className="text-sm font-semibold uppercase tracking-wide">{s.heading}</h2>
            <p className="whitespace-pre-wrap text-sm">{s.body}</p>
          </div>
        ))}
      </div>

      {result.redFlags.length > 0 && (
        <div className="mt-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide">{L.doctorVerify}</h2>
          <ul className="mt-1 list-disc pl-5 text-sm">
            {result.redFlags.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide">{L.followUp}</h2>
        <p className="text-sm">
          <span>{L.followUp}: </span>
          <span>{result.followUp}</span>
        </p>
      </div>

      <div className="mt-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide">{L.prescription}</h2>
        <ul className="mt-1 list-disc pl-5 text-sm">
          {result.medications.map((m, i) => (
            <li key={i}>
              {`${m.genericName} ${m.dose} — ${m.route}, ${m.frequency}, ${m.duration}`}
              {m.quantity ? `, qty ${m.quantity}` : ''}
              {m.refills !== null ? `, refills ${m.refills}` : ''}
              {` — ${m.instructions}`}
            </li>
          ))}
        </ul>
        {result.doctorRegNo && <p className="mt-1 text-xs">{result.doctorRegNo}</p>}
      </div>

      <div className="mt-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide">
          {`${L.codes} (${result.codes.system})`}
        </h2>
        <ul className="mt-1 list-disc pl-5 text-sm">
          {result.codes.items.map((c, i) => (
            <li key={i}>{`${c.code} — ${c.description} (${c.confidence})`}</li>
          ))}
        </ul>
        {region.includeCptHints && result.codes.billingHints.length > 0 && (
          <ul className="mt-1 list-disc pl-5 text-sm">
            {result.codes.billingHints.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide">
          <span>{L.patientHandout}</span> ({result.patientHandout.language})
        </h2>
        <p className="text-sm">{result.patientHandout.summary}</p>
        <ul className="mt-1 list-disc pl-5 text-sm">
          {result.patientHandout.medicationInstructions.map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ul>
        <h3 className="mt-2 text-sm font-semibold">{L.warningSigns}</h3>
        <ul className="list-disc pl-5 text-sm">
          {result.patientHandout.warningSigns.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
        <p className="mt-1 text-sm">{result.patientHandout.followUp}</p>
      </div>

      <p className="mt-6 text-xs text-slate-500">{result.disclaimer}</p>
    </div>
  );
}
