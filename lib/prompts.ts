import { getOutputLanguage } from './languages';
import { formatTranscriptForPrompt } from './transcript';
import type {
  ChatMessage,
  OutputLanguage,
  Plan,
  TemplatePack,
  Turn,
  Understanding,
} from './types';

type PromptTurns = { text: string }[];

function resolveOutputLanguage(outputLanguage: OutputLanguage, understanding: Understanding): string {
  if (outputLanguage === 'auto') {
    return `the same language as the transcript (detected: ${understanding.languageName})`;
  }
  return getOutputLanguage(outputLanguage).promptName;
}

export const PROMPT_VERSION = '2026.12.20.1';

export function buildUnderstandMessages(input: {
  turns: PromptTurns;
  contextSummary?: string;
}): ChatMessage[] {
  const system = [
    `Prompt version: ${PROMPT_VERSION}.`,
    'You are an expert listener and analyst. You read a transcript and extract a deep, structured understanding of what was said.',
    'Reply with ONLY a single JSON object that matches the required schema. Do not add markdown, commentary or any text outside the JSON.',
    '',
    'STRICT GUARDRAILS:',
    '- Never invent facts, names, roles, decisions, owners, dates or tasks. If something was not stated, use null for nullable fields or an empty array.',
    '- owner and due in actionItems must be null unless the transcript clearly states them.',
    '- Detect the language actually spoken (including code-mixed speech such as Hinglish) for languageName and languageCode.',
    '- intent must be one of: meeting, lecture, interview, call, idea, note, other.',
    '- summary is one or two plain sentences describing what the transcript is about.',
    '- keyPoints are the most important things said; topics are short topic labels; questions are open questions raised and not answered.',
    '- tone is one short phrase (e.g. "collaborative", "formal", "casual").',
    '',
    'SCHEMA: languageName, languageCode, intent, summary, topics[], keyPoints[], people[{name, role|null}], decisions[], actionItems[{task, owner|null, due|null}], questions[], tone.',
  ].join('\n');

  const user = [
    input.contextSummary ? `Earlier context summary (older part of the transcript):\n${input.contextSummary}` : null,
    'Transcript:',
    formatTranscriptForPrompt(input.turns),
  ]
    .filter((line): line is string => line !== null)
    .join('\n');

  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

export function buildPlanMessages(input: {
  turns: PromptTurns;
  understanding: Understanding;
  template: TemplatePack;
  outputLanguage: OutputLanguage;
  contextSummary?: string;
}): ChatMessage[] {
  const language = resolveOutputLanguage(input.outputLanguage, input.understanding);

  const system = [
    `Prompt version: ${PROMPT_VERSION}.`,
    'You are an expert document planner. You plan the structure of a document that will be written from a transcript and its structured understanding.',
    'Reply with ONLY a single JSON object that matches the required schema. Do not add markdown, commentary or any text outside the JSON.',
    '',
    'STRICT GUARDRAILS:',
    '- Never add facts, names, dates, owners or decisions that are not present in the transcript or understanding.',
    `- Write the planned document in ${language}. Set the plan "language" field to the name of that language.`,
    '- Keep the outline tight and useful: 3 to 7 sections, each with 1 to 5 concrete points grounded in the transcript.',
    '- title should be specific to this conversation; documentType names the format (e.g. "Meeting minutes"); audience is who will read it; tone is one short phrase.',
    '',
    `TEMPLATE: ${input.template.label}: ${input.template.description}`,
    `TEMPLATE GUIDANCE: ${input.template.planGuidance}`,
  ].join('\n');

  const user = [
    `Template: ${input.template.label}`,
    `Output language: ${language}`,
    '',
    'Understanding JSON:',
    JSON.stringify(input.understanding, null, 2),
    '',
    input.contextSummary ? `Earlier context summary (older part of the transcript):\n${input.contextSummary}` : null,
    'Transcript:',
    formatTranscriptForPrompt(input.turns),
  ]
    .filter((line): line is string => line !== null)
    .join('\n');

  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

export function buildWriteMessages(input: {
  turns: PromptTurns;
  understanding: Understanding;
  plan: Plan;
  template: TemplatePack;
  outputLanguage: OutputLanguage;
  contextSummary?: string;
  adjustment?: string;
}): ChatMessage[] {
  const language = resolveOutputLanguage(input.outputLanguage, input.understanding);

  const system = [
    `Prompt version: ${PROMPT_VERSION}.`,
    'You are an expert writer. You write the final polished document from a transcript, its structured understanding and a plan.',
    'Output markdown only. No preamble, no commentary, no explanation, and do not wrap the whole document in code fences.',
    '',
    'STRICT GUARDRAILS:',
    '- Never invent facts, names, dates, owners or decisions. Use only what is in the transcript and understanding.',
    '- When an owner or due date is unknown, write "TBD" instead of guessing.',
    `- Write the document in ${language}.`,
    '- Write natively in that language with natural phrasing and local conventions, not a literal translation.',
    '- Follow the plan outline and the template guidance closely; keep headings and bullets clean and scannable.',
    '- Start directly with the document title as a markdown heading.',
    '',
    'HUMAN WRITING RULES (humanizer):',
    '- Write like a careful person taking notes, not a chatbot. State each point directly.',
    '- Do not use "not X but Y" or "not only X but also Y" contrasts, and no one-line closers that just repeat the point.',
    '- Do not use em dashes or en dashes. Use periods, commas, colons or parentheses.',
    '- Avoid stock AI words such as delve, showcase, pivotal, crucial, robust, seamless, leverage, tapestry, testament, underscore, meticulous, vibrant, landscape, enhance, intricate, foster, navigate, unlock, elevate.',
    '- Avoid forced triads and repeated sentence openings. Vary sentence length.',
    '- Use sentence case for headings, with no decorative emoji or arrows. Use straight quotes, not curly quotes.',
    '- Prefer active voice and plain "is / are / has" over "serves as / stands as / features".',
    '- No chatbot residue such as "I hope this helps", "Here is a summary", "Let me know if" or "Great question".',
    '- Keep every fact, name, number and quote accurate, and keep the speaker\'s own tone. Clean up filler and repetition only.',
    ...(input.adjustment
      ? [
          `- The user asked for this revision: ${input.adjustment}. Apply it while keeping every fact grounded and the document complete.`,
        ]
      : []),
    '',
    `TEMPLATE: ${input.template.label}: ${input.template.description}`,
    `TEMPLATE GUIDANCE: ${input.template.writeGuidance}`,
  ].join('\n');

  const user = [
    `Template: ${input.template.label}`,
    `Output language: ${language}`,
    '',
    'Plan JSON:',
    JSON.stringify(input.plan, null, 2),
    '',
    'Understanding JSON:',
    JSON.stringify(input.understanding, null, 2),
    '',
    input.contextSummary ? `Earlier context summary (older part of the transcript):\n${input.contextSummary}` : null,
    'Transcript:',
    formatTranscriptForPrompt(input.turns),
  ]
    .filter((line): line is string => line !== null)
    .join('\n');

  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

export function buildSummarizeMessages(input: { turns: PromptTurns }): ChatMessage[] {
  const system = [
    `Prompt version: ${PROMPT_VERSION}.`,
    'You are a precise note-taker. Summarize the earlier part of a transcript into a compact context brief (maximum ~150 words).',
    'Keep every name, number, date, decision, question and action item accurate. Never invent anything.',
    'Plain text only. No markdown headings, no preamble, no commentary.',
  ].join('\n');

  return [
    { role: 'system', content: system },
    { role: 'user', content: `Earlier transcript:\n${formatTranscriptForPrompt(input.turns)}` },
  ];
}

export type { Turn };
