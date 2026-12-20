import { describe, expect, it } from 'vitest';
import {
  formatTranscriptForPrompt,
  hasContent,
  parsePastedTranscript,
  splitTranscriptText,
  truncateTurns,
} from '@/lib/transcript';

describe('parsePastedTranscript', () => {
  it('turns every non-empty line into a plain turn', () => {
    const turns = parsePastedTranscript('We launch on Dec 28.\nBudget is two lakh.\nA: yes');
    expect(turns.map((t) => t.text)).toEqual(['We launch on Dec 28.', 'Budget is two lakh.', 'A: yes']);
    expect(turns[0].id).toBe('turn-0');
  });

  it('skips blank lines and trims whitespace', () => {
    const turns = parsePastedTranscript('\n  just talking  \n\n  second line');
    expect(turns.map((t) => t.text)).toEqual(['just talking', 'second line']);
  });

  it('returns empty for whitespace input', () => {
    expect(parsePastedTranscript('   \n  ')).toEqual([]);
  });
});

describe('splitTranscriptText', () => {
  it('splits transcribed text into sentence turns', () => {
    expect(
      splitTranscriptText('We launch on December 28. Arjun fixes the bug by Friday.\nThank you!'),
    ).toEqual(['We launch on December 28.', 'Arjun fixes the bug by Friday.', 'Thank you!']);
  });

  it('returns an empty list for blank text', () => {
    expect(splitTranscriptText('   \n  ')).toEqual([]);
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
    const out = truncateTurns([{ text: 'hello' }], 100);
    expect(out.truncated).toBe(false);
    expect(out.turns).toHaveLength(1);
  });

  it('keeps newest turns within the limit', () => {
    const turns = [{ text: 'a'.repeat(60) }, { text: 'b'.repeat(60) }, { text: 'c'.repeat(60) }];
    const out = truncateTurns(turns, 130);
    expect(out.truncated).toBe(true);
    expect(out.turns.map((t) => t.text[0])).toEqual(['b', 'c']);
  });

  it('slices a single oversized turn from the end', () => {
    const out = truncateTurns([{ text: 'x'.repeat(50) + 'TAIL' }], 10);
    expect(out.truncated).toBe(true);
    expect(out.turns[0].text).toBe('xxxxxxTAIL');
  });
});

describe('formatTranscriptForPrompt', () => {
  it('joins non-empty turn texts as plain lines', () => {
    expect(
      formatTranscriptForPrompt([{ text: 'Hi' }, { text: '  ' }, { text: ' Hmm ' }]),
    ).toBe('Hi\nHmm');
  });
});
