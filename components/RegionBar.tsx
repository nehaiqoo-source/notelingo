'use client';

import { REGION_LIST } from '@/lib/regions';
import type { ConsultLanguage, PatientLanguage, RegionId } from '@/lib/types';

export type InputMode = 'mic' | 'paste' | 'samples';

const CONSULT_LANGUAGES: { code: ConsultLanguage; label: string }[] = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'hi-IN', label: 'हिन्दी (Hindi)' },
  { code: 'es-ES', label: 'Español' },
  { code: 'pt-BR', label: 'Português (BR)' },
  { code: 'de-DE', label: 'Deutsch' },
];

const PATIENT_LANGUAGES: { code: PatientLanguage; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'es', label: 'Español' },
  { code: 'pt', label: 'Português' },
  { code: 'de', label: 'Deutsch' },
];

const REGION_ACTIVE: Record<RegionId, string> = {
  us: 'bg-blue-600 text-white shadow-sm',
  india: 'bg-orange-500 text-white shadow-sm',
  brazil: 'bg-emerald-600 text-white shadow-sm',
  germany: 'bg-slate-800 text-white shadow-sm',
};

export interface RegionBarProps {
  regionId: RegionId;
  consultLanguage: ConsultLanguage;
  patientLanguage: PatientLanguage;
  mode: InputMode;
  onRegionChange: (id: RegionId) => void;
  onConsultLanguageChange: (l: ConsultLanguage) => void;
  onPatientLanguageChange: (l: PatientLanguage) => void;
  onModeChange: (m: InputMode) => void;
}

export function RegionBar({
  regionId,
  consultLanguage,
  patientLanguage,
  mode,
  onRegionChange,
  onConsultLanguageChange,
  onPatientLanguageChange,
  onModeChange,
}: RegionBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Clinic region">
        {REGION_LIST.map((r) => (
          <button
            key={r.id}
            type="button"
            data-testid={`region-${r.id}`}
            aria-pressed={regionId === r.id}
            onClick={() => onRegionChange(r.id)}
            className={`rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
              regionId === r.id ? REGION_ACTIVE[r.id] : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span aria-hidden>{r.flag}</span> {r.label}
          </button>
        ))}
      </div>

      <label className="flex items-center gap-1.5 text-xs text-slate-600">
        <span>Consult</span>
        <select
          data-testid="consult-lang"
          value={consultLanguage}
          onChange={(e) => onConsultLanguageChange(e.target.value as ConsultLanguage)}
          className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-800"
        >
          {CONSULT_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-center gap-1.5 text-xs text-slate-600">
        <span>Patient handout</span>
        <select
          data-testid="patient-lang"
          value={patientLanguage}
          onChange={(e) => onPatientLanguageChange(e.target.value as PatientLanguage)}
          className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-800"
        >
          {PATIENT_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>
      </label>

      <div className="ml-auto flex items-center gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Input mode">
        {(
          [
            ['mic', '🎙 Live Mic'],
            ['paste', '📋 Paste Transcript'],
            ['samples', '📚 Sample Consults'],
          ] as [InputMode, string][]
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            data-testid={`mode-${m}`}
            aria-pressed={mode === m}
            onClick={() => onModeChange(m)}
            className={`rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
              mode === m ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
