import type { Turn } from './types';

const SPEAKER_PREFIX = /^([A-Za-z][A-Za-z0-9 .'_-]{0,24}?)\s*:\s*(.*)$/;

export function parsePastedTranscript(text: string): Turn[] {
  const turns: Turn[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = SPEAKER_PREFIX.exec(line);
    let speaker = 'Speaker';
    let body = line;
    if (match) {
      speaker = match[1].trim();
      body = match[2].trim();
    }
    if (!body) continue;
    turns.push({ id: `turn-${turns.length}`, speaker, text: body });
  }
  return turns;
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

export function formatTranscriptForPrompt(turns: { speaker: string; text: string }[]): string {
  return turns
    .filter((t) => t.text.trim().length > 0)
    .map((t) => `${t.speaker.trim() || 'Speaker'}: ${t.text.trim()}`)
    .join('\n');
}
