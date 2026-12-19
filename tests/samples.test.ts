import { describe, expect, it } from 'vitest';
import { SAMPLE_CONSULTS } from '@/lib/samples';
import { notesRequestSchema } from '@/lib/schema';

describe('SAMPLE_CONSULTS', () => {
  it('has 3 samples covering 3 regions and languages', () => {
    expect(SAMPLE_CONSULTS).toHaveLength(3);
    expect(new Set(SAMPLE_CONSULTS.map((s) => s.regionId)).size).toBe(3);
    expect(new Set(SAMPLE_CONSULTS.map((s) => s.consultLanguage)).size).toBe(3);
  });

  it('every sample is a valid notes request with doctor and patient turns', () => {
    for (const s of SAMPLE_CONSULTS) {
      expect(
        notesRequestSchema.safeParse({
          turns: s.turns,
          regionId: s.regionId,
          consultLanguage: s.consultLanguage,
          patientLanguage: s.patientLanguage,
        }).success,
      ).toBe(true);
      expect(s.turns.some((t) => t.role === 'doctor')).toBe(true);
      expect(s.turns.some((t) => t.role === 'patient')).toBe(true);
    }
  });
});
