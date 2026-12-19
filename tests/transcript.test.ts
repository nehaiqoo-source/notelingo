import { describe, expect, it } from 'vitest';
import {
  formatTranscriptForPrompt,
  hasContent,
  parsePastedTranscript,
  truncateTurns,
} from '@/lib/transcript';

describe('parsePastedTranscript', () => {
  it('tags speaker prefixes', () => {
    const turns = parsePastedTranscript('Priya: We launch Dec 28.\nSpeaker B : Agreed\nA: yes');
    expect(turns.map((t) => [t.speaker, t.text])).toEqual([
      ['Priya', 'We launch Dec 28.'],
      ['Speaker B', 'Agreed'],
      ['A', 'yes'],
    ]);
  });

  it('marks unprefixed lines as Speaker and skips blanks', () => {
    const turns = parsePastedTranscript('\n  just talking  \n\nArjun.: fix by Friday');
    expect(turns.map((t) => [t.speaker, t.text])).toEqual([
      ['Speaker', 'just talking'],
      ['Arjun.', 'fix by Friday'],
    ]);
  });

  it('returns empty for whitespace input', () => {
    expect(parsePastedTranscript('   \n  ')).toEqual([]);
  });
});

describe('hasContent', () => {
  it('is false for empty or whitespace turns', () => {
    expect(hasContent([])).toBe(false);
    expect(hasContent([{ text: '  ' }])).toBe(false);
    expect(hasContent([{ text: 'x' }])).toBe(true);
  });
});

describe('truncateTurns', () => {
  it('keeps everything under the limit', () => {
    const out = truncateTurns([{ speaker: 'A', text: 'hello' }], 100);
    expect(out.truncated).toBe(false);
    expect(out.turns).toHaveLength(1);
  });

  it('keeps newest turns within the limit', () => {
    const turns = [
      { speaker: 'A', text: 'a'.repeat(60) },
      { speaker: 'B', text: 'b'.repeat(60) },
      { speaker: 'A', text: 'c'.repeat(60) },
    ];
    const out = truncateTurns(turns, 130);
    expect(out.truncated).toBe(true);
    expect(out.turns.map((t) => t.text[0])).toEqual(['b', 'c']);
  });

  it('slices a single oversized turn from the end', () => {
    const out = truncateTurns([{ speaker: 'A', text: 'x'.repeat(50) + 'TAIL' }], 10);
    expect(out.truncated).toBe(true);
    expect(out.turns[0].text).toBe('xxxxxxTAIL');
  });
});

describe('formatTranscriptForPrompt', () => {
  it('labels speakers and skips blanks', () => {
    expect(
      formatTranscriptForPrompt([
        { speaker: 'Priya', text: 'Hi' },
        { speaker: 'Arjun', text: '  ' },
        { speaker: 'Speaker', text: 'Hmm' },
      ]),
    ).toBe('Priya: Hi\nSpeaker: Hmm');
  });
});
