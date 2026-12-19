// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PrintNote } from '@/components/PrintNote';
import { REGIONS } from '@/lib/regions';
import type { ConsultResult, NotesMeta } from '@/lib/types';

const result: ConsultResult = {
  patient: { name: 'Max Mustermann', age: '45', sex: 'male' },
  chiefComplaint: 'Halsschmerzen seit drei Tagen',
  note: { format: 'Arztbrief', sections: [{ heading: 'Befund', body: 'Rachen gerötet' }] },
  vitals: [{ label: 'Temperatur', value: '38.2', unit: '°C' }],
  medications: [
    {
      genericName: 'Amoxicillin',
      dose: '500mg',
      route: 'oral',
      frequency: 'TID',
      duration: '7 Tage',
      quantity: null,
      refills: null,
      instructions: 'Nach dem Essen',
    },
  ],
  codes: {
    system: 'ICD-10-GM',
    items: [{ code: 'J02.9', description: 'Akute Pharyngitis', confidence: 'high' }],
    billingHints: [],
  },
  doctorRegNo: null,
  patientHandout: {
    language: 'de',
    summary: 'Sie haben eine Rachenentzündung.',
    medicationInstructions: ['Amoxicillin dreimal täglich'],
    warningSigns: ['Atemnot'],
    followUp: 'In 7 Tagen',
  },
  redFlags: ['Penicillin-Allergie prüfen'],
  followUp: 'Kontrolle in 7 Tagen',
  disclaimer: 'Nur Demo — keine medizinische Beratung.',
};

const meta: NotesMeta = {
  servedModel: 'glm-5p3',
  latencyMs: 1200,
  usage: { promptTokens: 10, completionTokens: 10, totalTokens: 20 },
  regionId: 'germany',
  generatedAt: '2026-12-19T10:00:00.000Z',
};

describe('PrintNote', () => {
  afterEach(cleanup);

  it('uses localized labels and includes vitals, red flags, follow-up and disclaimer once', () => {
    render(<PrintNote result={result} meta={meta} region={REGIONS.germany} doctorName="Dr. Müller" />);
    expect(screen.getByTestId('print-note')).toBeTruthy();
    expect(screen.getByText('Vitalwerte')).toBeTruthy();
    expect(screen.getByText('Vom Arzt zu prüfen')).toBeTruthy();
    expect(screen.getByText('Patienteninformation')).toBeTruthy();
    expect(screen.getByText('Nachsorge')).toBeTruthy();
    expect(screen.getByText(/Geprüft und freigegeben von Dr\. Müller/)).toBeTruthy();
    expect(screen.getByText(/38\.2/)).toBeTruthy();
    expect(screen.getByText('Penicillin-Allergie prüfen')).toBeTruthy();
    expect(screen.getByText('Kontrolle in 7 Tagen')).toBeTruthy();
    const disclaimerMatches = screen.getAllByText(/keine medizinische Beratung/);
    expect(disclaimerMatches).toHaveLength(1);
    expect(screen.queryByText('Chief complaint')).toBeNull();
  });

  it('renders English labels for the US pack', () => {
    render(
      <PrintNote
        result={{ ...result, disclaimer: 'Demo only — not medical advice.' }}
        meta={{ ...meta, regionId: 'us' }}
        region={REGIONS.us}
        doctorName="Dr. Miller"
      />,
    );
    expect(screen.getByText('Vitals')).toBeTruthy();
    expect(screen.getByText('For doctor to verify')).toBeTruthy();
    expect(screen.getByText(/Reviewed & approved by Dr\. Miller/)).toBeTruthy();
  });
});
