import { describe, expect, it } from 'vitest';
import {
  formatTranscriptForPrompt,
  hasContent,
  parsePastedTranscript,
  truncateTurns,
} from '@/lib/transcript';

describe('parsePastedTranscript', () => {
  it('tags doctor and patient prefixes case-insensitively', () => {
    const turns = parsePastedTranscript('Doctor: How long is the fever?\npatient : Two days\nPT: 101 F');
    expect(turns.map((t) => [t.role, t.text])).toEqual([
      ['doctor', 'How long is the fever?'],
      ['patient', 'Two days'],
      ['patient', '101 F'],
    ]);
  });

  it('marks unprefixed lines as unknown and skips blanks', () => {
    const turns = parsePastedTranscript('\n  just talking  \n\nDr.: follow up in 2 days');
    expect(turns.map((t) => [t.role, t.text])).toEqual([
      ['unknown', 'just talking'],
      ['doctor', 'follow up in 2 days'],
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
  it('keeps everything when under the limit', () => {
    const out = truncateTurns([{ role: 'doctor', text: 'hello' }], 100);
    expect(out.truncated).toBe(false);
    expect(out.turns).toHaveLength(1);
  });

  it('keeps the newest turns within the limit and reports truncation', () => {
    const turns = [
      { role: 'doctor' as const, text: 'a'.repeat(60) },
      { role: 'patient' as const, text: 'b'.repeat(60) },
      { role: 'doctor' as const, text: 'c'.repeat(60) },
    ];
    const out = truncateTurns(turns, 130);
    expect(out.truncated).toBe(true);
    expect(out.turns.map((t) => t.text[0])).toEqual(['b', 'c']);
  });

  it('slices a single oversized turn from the end', () => {
    const out = truncateTurns([{ role: 'doctor', text: 'x'.repeat(50) + 'TAIL' }], 10);
    expect(out.truncated).toBe(true);
    expect(out.turns).toHaveLength(1);
    expect(out.turns[0].text).toBe('xxxxxxTAIL');
  });
});

describe('formatTranscriptForPrompt', () => {
  it('labels roles', () => {
    expect(
      formatTranscriptForPrompt([
        { role: 'doctor', text: 'Hi' },
        { role: 'patient', text: 'Hello' },
        { role: 'unknown', text: 'Hmm' },
      ]),
    ).toBe('Doctor: Hi\nPatient: Hello\nSpeaker: Hmm');
  });
});
