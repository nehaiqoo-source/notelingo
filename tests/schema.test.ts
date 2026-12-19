import { describe, expect, it } from 'vitest';
import { consultResultJsonSchema, consultResultSchema, notesRequestSchema } from '@/lib/schema';

const valid = {
  patient: { name: 'Ramesh', age: '34', sex: 'male' },
  chiefComplaint: 'Fever for 2 days',
  note: { format: 'SOAP', sections: [{ heading: 'Subjective', body: '...' }] },
  vitals: [{ label: 'Temp', value: '101', unit: 'F' }],
  medications: [
    {
      genericName: 'paracetamol',
      dose: '500mg',
      route: 'oral',
      frequency: 'TDS',
      duration: '3 days',
      quantity: null,
      refills: null,
      instructions: 'खाने के बाद',
    },
  ],
  codes: {
    system: 'ICD-10',
    items: [{ code: 'R50.9', description: 'Fever, unspecified', confidence: 'high' }],
    billingHints: [],
  },
  doctorRegNo: null,
  patientHandout: {
    language: 'hi',
    summary: '...',
    medicationInstructions: ['...'],
    warningSigns: ['...'],
    followUp: '...',
  },
  redFlags: [],
  followUp: 'Review in 3 days',
  disclaimer: 'Not medical advice.',
};

describe('consultResultSchema', () => {
  it('accepts a valid result', () => {
    expect(consultResultSchema.parse(valid)).toEqual(valid);
  });

  it('rejects wrong confidence', () => {
    const bad = structuredClone(valid);
    (bad.codes.items[0] as { confidence: string }).confidence = 'certain';
    expect(() => consultResultSchema.parse(bad)).toThrow();
  });

  it('rejects missing disclaimer', () => {
    const { disclaimer: _disclaimer, ...rest } = valid as Record<string, unknown>;
    expect(() => consultResultSchema.parse(rest)).toThrow();
  });
});

describe('notesRequestSchema', () => {
  it('rejects empty turns', () => {
    expect(
      notesRequestSchema.safeParse({
        turns: [],
        regionId: 'us',
        consultLanguage: 'en-US',
        patientLanguage: 'en',
      }).success,
    ).toBe(false);
  });

  it('rejects whitespace-only turn text', () => {
    expect(
      notesRequestSchema.safeParse({
        turns: [{ role: 'doctor', text: '   ' }],
        regionId: 'us',
        consultLanguage: 'en-US',
        patientLanguage: 'en',
      }).success,
    ).toBe(false);
  });

  it('accepts a valid request', () => {
    expect(
      notesRequestSchema.safeParse({
        turns: [{ role: 'doctor', text: 'Hello' }],
        regionId: 'india',
        consultLanguage: 'hi-IN',
        patientLanguage: 'hi',
      }).success,
    ).toBe(true);
  });
});

describe('consultResultJsonSchema', () => {
  it('is strict everywhere', () => {
    const walk = (n: Record<string, unknown>) => {
      if (!n || typeof n !== 'object') return;
      if (n.type === 'object') expect(n.additionalProperties).toBe(false);
      Object.values((n.properties ?? {}) as Record<string, unknown>).forEach((v) =>
        walk(v as Record<string, unknown>),
      );
      if (n.items) walk(n.items as Record<string, unknown>);
      if (Array.isArray(n.anyOf)) (n.anyOf as Record<string, unknown>[]).forEach(walk);
    };
    walk(consultResultJsonSchema as unknown as Record<string, unknown>);
  });
});
