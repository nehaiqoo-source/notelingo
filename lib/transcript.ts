import type { Turn } from './types';

export function parsePastedTranscript(text: string): Turn[] {
  const turns: Turn[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    turns.push({ id: `turn-${turns.length}`, text: line });
  }
  return turns;
}

/** Splits a block of transcribed text into short turns (lines, then sentences). */
export function splitTranscriptText(text: string): string[] {
  const lines = text
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const parts: string[] = [];
  for (const line of lines) {
    const sentences = line
      .split(/(?<=[.!?।])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const sentence of sentences) {
      parts.push(sentence.charAt(0).toUpperCase() + sentence.slice(1));
    }
  }
  return parts;
}

export function hasContent(turns: { text: string }[]): boolean {
  return turns.some((t) => t.text.trim().length > 0);
}

export const MAX_TRANSCRIPT_CHARS = 12000;

export function truncateTurns<T extends { text: string }>(
  turns: T[],
  maxChars: number = MAX_TRANSCRIPT_CHARS,
): { turns: T[]; truncated: boolean } {
  let total = 0;
  const kept: T[] = [];
  for (let i = turns.length - 1; i >= 0; i--) {
    const turn = turns[i];
    const len = turn.text.length;
    if (total + len <= maxChars) {
      kept.unshift(turn);
      total += len;
      continue;
    }
    if (kept.length === 0) {
      kept.unshift({ ...turn, text: turn.text.slice(-maxChars) });
    }
    return { turns: kept, truncated: true };
  }
  return { turns: kept, truncated: false };
}

export function formatTranscriptForPrompt(turns: { text: string }[]): string {
  return turns
    .map((t) => t.text.trim())
    .filter((text) => text.length > 0)
    .join('\n');
}
