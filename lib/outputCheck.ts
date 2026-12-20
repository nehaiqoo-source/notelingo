const PII_PATTERNS: { label: string; pattern: RegExp }[] = [
  { label: 'email', pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/ },
  { label: 'card number', pattern: /\b(?:\d[ -]?){12,18}\d\b/ },
  { label: 'phone number', pattern: /\b(?:\+\d{1,3}[\s-]?)?(?:\d[\s-]?){9}\d\b/ },
];

const META_PHRASE = /\bas an ai\b|\blanguage model\b|\bi cannot (help|assist)\b/i;
const STOCK_AI_WORDS =
  /\b(delve|showcase|showcases|showcasing|pivotal|crucial|robust|seamless|seamlessly|leverage|leveraging|tapestry|testament|underscore|underscores|meticulous|meticulously|vibrant|landscape|enhance|enhances|enhancing|intricate|intricacies|foster|fostering|navigate|unlock|elevate|game-changer|cutting-edge)\b/i;
const CHATBOT_RESIDUE =
  /\b(i hope this helps|hope this helps|here is a summary|here's a summary|let me know if|great question|feel free to ask|happy to help)\b/i;
const DASHES = /[—–]| -- /;

export interface OutputCheckResult {
  ok: boolean;
  warnings: string[];
}

export function checkOutput(markdown: string, opts: { redactionOn: boolean }): OutputCheckResult {
  const warnings: string[] = [];
  const trimmed = markdown.trim();

  if (trimmed.length === 0) {
    warnings.push('Output is empty.');
  } else if (trimmed.length < 20) {
    warnings.push('Output is very short. Review it before sharing.');
  }

  if (opts.redactionOn) {
    const leaked = PII_PATTERNS.filter((p) => p.pattern.test(trimmed)).map((p) => p.label);
    if (leaked.length > 0) {
      warnings.push(`Possible PII leak in output (${leaked.join(', ')}) even though redaction was on.`);
    }
  }

  if (META_PHRASE.test(trimmed)) {
    warnings.push('Output contains AI meta-commentary instead of document content.');
  }

  if (DASHES.test(trimmed)) {
    warnings.push('Writing check: em or en dashes found. Use periods, commas or parentheses.');
  }

  const stock = trimmed.match(STOCK_AI_WORDS);
  if (stock) {
    warnings.push(`Writing check: stock AI wording found ("${stock[0]}"). Use plainer words.`);
  }

  if (CHATBOT_RESIDUE.test(trimmed)) {
    warnings.push('Writing check: chatbot-style phrase found. Remove the wrapper.');
  }

  if (/[“”‘’]/.test(trimmed)) {
    warnings.push('Writing check: curly quotes found. Use straight quotes.');
  }

  const fences = trimmed.match(/```/g)?.length ?? 0;
  if (fences % 2 === 1) {
    warnings.push('Unclosed code fence in markdown.');
  }

  return { ok: warnings.length === 0, warnings };
}
