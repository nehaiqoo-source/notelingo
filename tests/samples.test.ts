import { describe, expect, it } from 'vitest';
import { SAMPLE_CONSULTS } from '@/lib/samples';
import { understandRequestSchema } from '@/lib/schema';

describe('SAMPLE_CONSULTS', () => {
  it('has 3 plain-text samples that are valid requests', () => {
    expect(SAMPLE_CONSULTS).toHaveLength(3);
    for (const s of SAMPLE_CONSULTS) {
      expect(understandRequestSchema.safeParse({ turns: s.turns }).success).toBe(true);
      expect(s.turns.every((t) => t.text.trim().length > 0)).toBe(true);
    }
  });
});
