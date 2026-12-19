import type { Turn, TurnRole } from './types';

const PREFIX = /^\s*(doctor|dr\.?|patient|pt\.?)\s*:\s*(.*)$/i;

export function parsePastedTranscript(text: string): Turn[] {
  const turns: Turn[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = PREFIX.exec(line);
    let role: TurnRole = 'unknown';
    let body = line;
    if (match) {
      const tag = match[1].toLowerCase();
      role = tag.startsWith('doctor') || tag.startsWith('dr') ? 'doctor' : 'patient';
      body = match[2].trim();
    }
    if (!body) continue;
    turns.push({ id: `turn-${turns.length}`, role, text: body });
  }
  return turns;
}

export function hasContent(turns: { text: string }[]): boolean {
  return turns.some((t) => t.text.trim().length > 0);
}

export const MAX_TRANSCRIPT_CHARS = 12000;

export function truncateTurns<T extends { role: TurnRole; text: string }>(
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

const ROLE_LABEL: Record<TurnRole, string> = {
  doctor: 'Doctor',
  patient: 'Patient',
  unknown: 'Speaker',
};

export function formatTranscriptForPrompt(turns: { role: TurnRole; text: string }[]): string {
  return turns
    .filter((t) => t.text.trim().length > 0)
    .map((t) => `${ROLE_LABEL[t.role]}: ${t.text.trim()}`)
    .join('\n');
}
