import { z } from 'zod';

export const templateIdSchema = z.enum([
  'auto',
  'meeting',
  'actions',
  'lecture',
  'interview',
  'email',
  'clean',
]);

export const outputLanguageSchema = z.enum([
  'auto',
  'en',
  'hi',
  'hinglish',
  'es',
  'pt',
  'de',
  'fr',
]);

export const intentSchema = z.enum([
  'meeting',
  'lecture',
  'interview',
  'call',
  'idea',
  'note',
  'other',
]);

const nullableString = z.string().nullable();

export const understandingSchema = z.object({
  languageName: z.string(),
  languageCode: z.string(),
  intent: intentSchema,
  summary: z.string(),
  topics: z.array(z.string()),
  keyPoints: z.array(z.string()),
  people: z.array(z.object({ name: z.string(), role: nullableString })),
  decisions: z.array(z.string()),
  actionItems: z.array(
    z.object({ task: z.string(), owner: nullableString, due: nullableString }),
  ),
  questions: z.array(z.string()),
  tone: z.string(),
});

export const planSchema = z.object({
  title: z.string(),
  documentType: z.string(),
  audience: z.string(),
  language: z.string(),
  tone: z.string(),
  outline: z.array(z.object({ heading: z.string(), points: z.array(z.string()) })),
});

export const understandRequestSchema = z.object({
  turns: z
    .array(
      z.object({
        speaker: z.string().trim().min(1),
        text: z.string().trim().min(1),
      }),
    )
    .min(1),
});

export const planRequestSchema = understandRequestSchema.extend({
  understanding: understandingSchema,
  templateId: templateIdSchema,
  outputLanguage: outputLanguageSchema,
});

export const writeRequestSchema = planRequestSchema.extend({
  plan: planSchema,
});

// ---- Strict JSON schemas for Fireworks structured outputs ----

type JsonSchema = Record<string, unknown>;

const str = (): JsonSchema => ({ type: 'string' });
const nullableStr = (): JsonSchema => ({ anyOf: [{ type: 'string' }, { type: 'null' }] });
const arr = (items: JsonSchema): JsonSchema => ({ type: 'array', items });
const obj = (properties: Record<string, JsonSchema>): JsonSchema => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

export const understandingJsonSchema: JsonSchema = obj({
  languageName: str(),
  languageCode: str(),
  intent: { type: 'string', enum: ['meeting', 'lecture', 'interview', 'call', 'idea', 'note', 'other'] },
  summary: str(),
  topics: arr(str()),
  keyPoints: arr(str()),
  people: arr(obj({ name: str(), role: nullableStr() })),
  decisions: arr(str()),
  actionItems: arr(obj({ task: str(), owner: nullableStr(), due: nullableStr() })),
  questions: arr(str()),
  tone: str(),
});

export const planJsonSchema: JsonSchema = obj({
  title: str(),
  documentType: str(),
  audience: str(),
  language: str(),
  tone: str(),
  outline: arr(obj({ heading: str(), points: arr(str()) })),
});
