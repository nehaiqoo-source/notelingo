import { describe, expect, it } from 'vitest';
import {
  PROMPT_VERSION,
  buildPlanMessages,
  buildUnderstandMessages,
  buildWriteMessages,
} from '@/lib/prompts';
import { getTemplate } from '@/lib/templates';
import type { Plan, Understanding } from '@/lib/types';

const turns = [
  { text: 'We will launch on December 28.' },
  { text: 'Main onboarding bug Friday tak fix kar dunga.' },
];

const understanding: Understanding = {
  languageName: 'Hindi (Hinglish)',
  languageCode: 'hi',
  intent: 'meeting',
  summary: 'Launch on Dec 28.',
  topics: ['launch'],
  keyPoints: ['Launch Dec 28'],
  people: [
    { name: 'Priya', role: null },
    { name: 'Arjun', role: null },
  ],
  decisions: ['Launch on Dec 28'],
  actionItems: [{ task: 'Fix onboarding bug', owner: 'Arjun', due: 'Friday' }],
  questions: [],
  tone: 'collaborative',
};

const plan: Plan = {
  title: 'Launch Minutes',
  documentType: 'Meeting minutes',
  audience: 'Team',
  language: 'English',
  tone: 'professional',
  outline: [{ heading: 'Decisions', points: ['Launch Dec 28'] }],
};

describe('buildUnderstandMessages', () => {
  it('returns system+user with transcript and guardrails', () => {
    const msgs = buildUnderstandMessages({ turns });
    expect(msgs.map((m) => m.role)).toEqual(['system', 'user']);
    expect(msgs[1].content).toContain('We will launch on December 28.');
    expect(msgs[1].content).toContain('Main onboarding bug Friday tak fix kar dunga.');
    expect(msgs[0].content).toMatch(/only.*JSON|JSON only/i);
    expect(msgs[0].content).toMatch(/never invent/i);
    expect(msgs[0].content).toMatch(/null/i);
  });
});

describe('buildPlanMessages', () => {
  it('includes template guidance and explicit output language', () => {
    const msgs = buildPlanMessages({
      turns,
      understanding,
      template: getTemplate('meeting'),
      outputLanguage: 'en',
    });
    expect(msgs[0].content).toContain(getTemplate('meeting').planGuidance);
    expect(msgs[0].content).toMatch(/English/);
    expect(msgs[0].content).toMatch(/never add facts/i);
    expect(msgs[1].content).toContain('"intent": "meeting"');
    expect(msgs[1].content).toContain('We will launch on December 28.');
  });

  it('auto output language resolves to transcript language', () => {
    const msgs = buildPlanMessages({
      turns,
      understanding,
      template: getTemplate('auto'),
      outputLanguage: 'auto',
    });
    expect(msgs[0].content).toMatch(/same language as the transcript/i);
    expect(msgs[0].content).toContain('Hindi (Hinglish)');
  });

  it('Hindi/Hinglish speech with English output requests English document', () => {
    const msgs = buildWriteMessages({
      turns,
      understanding,
      plan,
      template: getTemplate('clean'),
      outputLanguage: 'en',
    });
    expect(msgs[0].content).toMatch(/in English/);
    expect(msgs[0].content).not.toMatch(/in Hindi/);
  });
});

describe('buildWriteMessages', () => {
  it('stamps the prompt version and includes context summary when provided', () => {
    const understand = buildUnderstandMessages({
      turns,
      contextSummary: 'Earlier the team agreed on a two lakh budget.',
    });
    expect(understand[0].content).toContain(PROMPT_VERSION);
    expect(understand[1].content).toContain('Earlier the team agreed on a two lakh budget.');
    expect(
      buildPlanMessages({
        turns,
        understanding,
        template: getTemplate('meeting'),
        outputLanguage: 'en',
        contextSummary: 'Earlier context here.',
      })[1].content,
    ).toContain('Earlier context here.');
  });

  it('adds the adjustment instruction to the write prompt when provided', () => {
    const sys = buildWriteMessages({
      turns,
      understanding,
      plan,
      template: getTemplate('clean'),
      outputLanguage: 'en',
      adjustment: 'Make it shorter and tighter',
    })[0].content;
    expect(sys).toContain('Make it shorter and tighter');
    const plain = buildWriteMessages({
      turns,
      understanding,
      plan,
      template: getTemplate('clean'),
      outputLanguage: 'en',
    })[0].content;
    expect(plain).not.toMatch(/user asked for this revision/i);
  });

  it('asks for native phrasing instead of literal translation in write', () => {
    const sys = buildWriteMessages({
      turns,
      understanding,
      plan,
      template: getTemplate('clean'),
      outputLanguage: 'hi',
    })[0].content;
    expect(sys).toMatch(/not a literal translation/i);
  });

  it('carries the plain human writing rules in the write prompt', () => {
    const sys = buildWriteMessages({
      turns,
      understanding,
      plan,
      template: getTemplate('clean'),
      outputLanguage: 'en',
    })[0].content;
    expect(sys).toMatch(/human writing rules/i);
    expect(sys).toMatch(/not X but Y/i);
    expect(sys).toMatch(/em dashes/i);
    expect(sys).toMatch(/stock AI words/i);
    expect(sys).toMatch(/chatbot residue/i);
    expect(sys).toMatch(/sentence case for headings/i);
    expect(sys).toMatch(/straight quotes/i);
  });

  it('includes plan JSON, template write guidance and markdown-only rule', () => {
    const msgs = buildWriteMessages({
      turns,
      understanding,
      plan,
      template: getTemplate('email'),
      outputLanguage: 'en',
    });
    expect(msgs.map((m) => m.role)).toEqual(['system', 'user']);
    expect(msgs[0].content).toContain(getTemplate('email').writeGuidance);
    expect(msgs[0].content).toMatch(/markdown only/i);
    expect(msgs[0].content).toMatch(/never invent/i);
    expect(msgs[1].content).toContain('"title": "Launch Minutes"');
  });
});
