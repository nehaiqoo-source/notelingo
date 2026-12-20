export const MAX_RECENT_CHARS = 12000;

/**
 * Splits a transcript into the recent tail (sent verbatim) and older turns
 * (summarized first) so long conversations keep their context instead of
 * silently losing the beginning.
 */
export function splitTranscriptForContext<T extends { text: string }>(
  turns: T[],
  maxRecentChars: number = MAX_RECENT_CHARS,
): { recent: T[]; older: T[] } {
  const recent: T[] = [];
  let total = 0;
  for (let i = turns.length - 1; i >= 0; i--) {
    const len = turns[i].text.length;
    if (total + len <= maxRecentChars) {
      recent.unshift(turns[i]);
      total += len;
      continue;
    }
    if (recent.length === 0) {
      return {
        recent: [{ ...turns[i], text: turns[i].text.slice(-maxRecentChars) }],
        older: turns.slice(0, i),
      };
    }
    return { recent, older: turns.slice(0, i + 1) };
  }
  return { recent, older: [] };
}
