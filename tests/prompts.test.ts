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
  { speaker: 'Priya', text: 'We will launch on December 28.' },
  { speaker: 'Arjun', text: 'Main onboarding bug Friday tak fix kar dunga.' },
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
    const msgs = buildUnderstandMessages({ turns, languageHint: 'hi-IN' });
    expect(msgs.map((m) => m.role)).toEqual(['system', 'user']);
    expect(msgs[1].content).toContain('Priya: We will launch on December 28.');
    expect(msgs[1].content).toContain('Arjun: Main onboarding bug Friday tak fix kar dunga.');
    expect(msgs[1].content).toContain('hi-IN');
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
    expect(msgs[1].content).toContain('Priya: We will launch');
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
      languageHint: 'hi-IN',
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
