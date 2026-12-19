import { describe, expect, it } from 'vitest';
import { buildMessages } from '@/lib/prompt';
import { REGIONS } from '@/lib/regions';

const turns = [
  { role: 'doctor' as const, text: 'Aapko bukhar hai' },
  { role: 'patient' as const, text: 'Haan do din se' },
];

describe('buildMessages', () => {
  it('returns system then user message with transcript and languages', () => {
    const msgs = buildMessages({ turns, region: REGIONS.us, consultLanguage: 'hi-IN', patientLanguage: 'hi' });
    expect(msgs.map((m) => m.role)).toEqual(['system', 'user']);
    expect(msgs[1].content).toContain('Doctor: Aapko bukhar hai');
    expect(msgs[1].content).toContain('Patient: Haan do din se');
    expect(msgs[1].content).toContain('hi-IN');
  });

  it('US + Hindi consult keeps clinical output English and handout Hindi, with CPT and qty allowed', () => {
    const sys = buildMessages({ turns, region: REGIONS.us, consultLanguage: 'hi-IN', patientLanguage: 'hi' })[0].content;
    expect(sys).toMatch(/English/);
    expect(sys).toContain('SOAP');
    expect(sys).toContain('Subjective');
    expect(sys).toContain('ICD-10');
    expect(sys).toMatch(/CPT/);
    expect(sys).toContain('hi');
  });

  it('India pack requires doctorRegNo placeholder and forbids CPT', () => {
    const sys = buildMessages({ turns, region: REGIONS.india, consultLanguage: 'hi-IN', patientLanguage: 'hi' })[0].content;
    expect(sys).toContain('[Doctor Reg. No.]');
    expect(sys).toMatch(/do not include CPT/i);
  });

  it('Germany pack uses Arztbrief and ICD-10-GM in German', () => {
    const sys = buildMessages({ turns, region: REGIONS.germany, consultLanguage: 'en-US', patientLanguage: 'de' })[0].content;
    expect(sys).toContain('Arztbrief');
    expect(sys).toContain('ICD-10-GM');
    expect(sys).toMatch(/German/);
  });

  it('injects the region disclaimer and explicit CPT/quantity rules', () => {
    const usSys = buildMessages({ turns, region: REGIONS.us, consultLanguage: 'en-US', patientLanguage: 'en' })[0].content;
    expect(usSys).toContain(REGIONS.us.disclaimer);
    expect(usSys).toMatch(/include CPT billing hints/i);
    expect(usSys).toMatch(/include quantity and refills/i);

    const indiaSys = buildMessages({ turns, region: REGIONS.india, consultLanguage: 'hi-IN', patientLanguage: 'hi' })[0].content;
    expect(indiaSys).toMatch(/set quantity and refills to null/i);
    expect(indiaSys).toContain(REGIONS.india.disclaimer);

    const deSys = buildMessages({ turns, region: REGIONS.germany, consultLanguage: 'de-DE', patientLanguage: 'de' })[0].content;
    expect(deSys).toContain(REGIONS.germany.disclaimer);
  });

  it('includes no-invention and JSON-only guardrails', () => {
    const sys = buildMessages({ turns, region: REGIONS.brazil, consultLanguage: 'pt-BR', patientLanguage: 'pt' })[0].content;
    expect(sys).toMatch(/only.*JSON|JSON only/i);
    expect(sys).toMatch(/never invent/i);
    expect(sys).toMatch(/generic/i);
  });
});
