const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const CARD = /\b(?:\d[ -]?){12,18}\d\b/g;
const ID = /\b\d{4}[ -]\d{4}[ -]\d{4}\b|\b\d{12}\b/g;
const PHONE = /\b(?:\+\d{1,3}[\s-]?)?(?:\d[\s-]?){9}\d\b/g;

export interface RedactResult {
  text: string;
  count: number;
}

export function redactText(text: string): RedactResult {
  let count = 0;
  let out = text;
  const apply = (pattern: RegExp, replacement: string) => {
    out = out.replace(pattern, () => {
      count += 1;
      return replacement;
    });
  };
  apply(EMAIL, '[EMAIL]');
  apply(CARD, '[CARD]');
  apply(ID, '[ID]');
  apply(PHONE, '[PHONE]');
  return { text: out, count };
}

export function redactTurns<T extends { speaker: string; text: string }>(
  turns: T[],
): { turns: T[]; masked: number } {
  let masked = 0;
  const redacted = turns.map((turn) => {
    const r = redactText(turn.text);
    masked += r.count;
    return { ...turn, text: r.text };
  });
  return { turns: redacted, masked };
}
