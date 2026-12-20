import { describe, expect, it } from 'vitest';
import {
  planJsonSchema,
  planRequestSchema,
  planSchema,
  summarizeRequestSchema,
  understandingJsonSchema,
  understandingSchema,
  understandRequestSchema,
  writeRequestSchema,
} from '@/lib/schema';

const understanding = {
  languageName: 'Hindi (Hinglish)',
  languageCode: 'hi',
  intent: 'meeting',
  summary: 'Team agreed to launch on Dec 28.',
  topics: ['launch'],
  keyPoints: ['Launch date fixed'],
  people: [{ name: 'Priya', role: 'PM' }],
  decisions: ['Launch on Dec 28'],
  actionItems: [{ task: 'Finalize pricing', owner: 'Priya', due: 'Tuesday' }],
  questions: ['Who owns the pricing page?'],
  tone: 'collaborative',
};

const plan = {
  title: 'Product Launch Meeting Minutes',
  documentType: 'Meeting minutes',
  audience: 'Product team',
  language: 'English',
  tone: 'professional',
  outline: [{ heading: 'Decisions', points: ['Launch Dec 28'] }],
};

const turns = [{ text: 'We launch on Dec 28.' }];

describe('understandingSchema', () => {
  it('accepts valid understanding', () => {
    expect(understandingSchema.parse(understanding)).toEqual(understanding);
  });

  it('rejects unknown intent', () => {
    expect(() => understandingSchema.parse({ ...understanding, intent: 'party' })).toThrow();
  });

  it('rejects action item with missing fields', () => {
    expect(() =>
      understandingSchema.parse({ ...understanding, actionItems: [{ task: 'x' }] }),
    ).toThrow();
  });
});

describe('planSchema', () => {
  it('accepts valid plan', () => {
    expect(planSchema.parse(plan)).toEqual(plan);
  });

  it('rejects missing outline', () => {
    const { outline: _outline, ...rest } = plan;
    expect(() => planSchema.parse(rest)).toThrow();
  });
});

describe('request schemas', () => {
  it('understandRequest rejects empty turns', () => {
    expect(understandRequestSchema.safeParse({ turns: [] }).success).toBe(false);
  });

  it('understandRequest rejects whitespace-only turn', () => {
    expect(
      understandRequestSchema.safeParse({ turns: [{ text: '  ' }] }).success,
    ).toBe(false);
  });

  it('understandRequest accepts an optional contextSummary', () => {
    expect(
      understandRequestSchema.safeParse({
        turns,
        contextSummary: 'Earlier they agreed on a budget.',
      }).success,
    ).toBe(true);
  });

  it('understandRequest rejects transcripts over the hard cap', () => {
    expect(
      understandRequestSchema.safeParse({
        turns: [{ text: 'x'.repeat(200_001) }],
      }).success,
    ).toBe(false);
  });

  it('summarizeRequest rejects empty turns', () => {
    expect(summarizeRequestSchema.safeParse({ turns: [] }).success).toBe(false);
  });

  it('planRequest accepts valid body', () => {
    expect(
      planRequestSchema.safeParse({ turns, understanding, templateId: 'meeting', outputLanguage: 'en' })
        .success,
    ).toBe(true);
  });

  it('planRequest rejects bad templateId', () => {
    expect(
      planRequestSchema.safeParse({
        turns,
        understanding,
        templateId: 'clinical',
        outputLanguage: 'en',
      }).success,
    ).toBe(false);
  });

  it('writeRequest accepts an optional adjustment instruction', () => {
    expect(
      writeRequestSchema.safeParse({
        turns,
        understanding,
        plan,
        templateId: 'auto',
        outputLanguage: 'auto',
        adjustment: 'Make it shorter',
      }).success,
    ).toBe(true);
  });

  it('writeRequest requires plan', () => {
    expect(
      writeRequestSchema.safeParse({ turns, understanding, templateId: 'auto', outputLanguage: 'auto' })
        .success,
    ).toBe(false);
    expect(
      writeRequestSchema.safeParse({
        turns,
        understanding,
        plan,
        templateId: 'auto',
        outputLanguage: 'auto',
      }).success,
    ).toBe(true);
  });
});

describe('strict JSON schemas', () => {
  const walk = (n: Record<string, unknown>) => {
    if (!n || typeof n !== 'object') return;
    if (n.type === 'object') expect(n.additionalProperties).toBe(false);
    Object.values((n.properties ?? {}) as Record<string, unknown>).forEach((v) =>
      walk(v as Record<string, unknown>),
    );
    if (n.items) walk(n.items as Record<string, unknown>);
    if (Array.isArray(n.anyOf)) (n.anyOf as Record<string, unknown>[]).forEach(walk);
  };

  it('understandingJsonSchema is strict everywhere', () => {
    walk(understandingJsonSchema as unknown as Record<string, unknown>);
  });

  it('planJsonSchema is strict everywhere', () => {
    walk(planJsonSchema as unknown as Record<string, unknown>);
  });
});
