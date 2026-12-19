import { describe, expect, it } from 'vitest';
import { formatTranscriptForPrompt, hasContent, parsePastedTranscript } from '@/lib/transcript';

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
