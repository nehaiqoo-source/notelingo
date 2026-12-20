import { describe, expect, it } from 'vitest';
import { splitTranscriptForContext } from '@/lib/context';

describe('splitTranscriptForContext', () => {
  it('keeps all turns as recent when under the limit', () => {
    const out = splitTranscriptForContext([{ text: 'hello' }, { text: 'world' }], 100);
    expect(out.recent).toHaveLength(2);
    expect(out.older).toHaveLength(0);
  });

  it('moves older turns to older when over the limit', () => {
    const turns = [
      { id: 'a', text: 'a'.repeat(60) },
      { id: 'b', text: 'b'.repeat(60) },
      { id: 'c', text: 'c'.repeat(60) },
    ];
    const out = splitTranscriptForContext(turns, 130);
    expect(out.recent.map((t) => t.id)).toEqual(['b', 'c']);
    expect(out.older.map((t) => t.id)).toEqual(['a']);
  });

  it('slices a single oversized turn into the recent tail', () => {
    const out = splitTranscriptForContext([{ id: 'a', text: 'x'.repeat(50) + 'TAIL' }], 10);
    expect(out.older).toHaveLength(0);
    expect(out.recent).toHaveLength(1);
    expect(out.recent[0].text).toBe('xxxxxxTAIL');
  });
});
