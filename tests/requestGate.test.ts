import { describe, expect, it } from 'vitest';
import { createRequestGate } from '@/lib/requestGate';

describe('createRequestGate', () => {
  it('tracks only the latest request', () => {
    const gate = createRequestGate();
    const a = gate.next();
    const b = gate.next();
    expect(gate.isLatest(a)).toBe(false);
    expect(gate.isLatest(b)).toBe(true);
  });
});
