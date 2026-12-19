import { describe, expect, it } from 'vitest';
import { SAMPLE_CONSULTS } from '@/lib/samples';
import { understandRequestSchema } from '@/lib/schema';

describe('SAMPLE_CONSULTS', () => {
  it('has 3 samples with at least two speakers each', () => {
    expect(SAMPLE_CONSULTS).toHaveLength(3);
    for (const s of SAMPLE_CONSULTS) {
      expect(new Set(s.turns.map((t) => t.speaker)).size).toBeGreaterThanOrEqual(2);
      expect(understandRequestSchema.safeParse({ turns: s.turns }).success).toBe(true);
    }
  });
});
