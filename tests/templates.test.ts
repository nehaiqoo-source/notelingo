import { describe, expect, it } from 'vitest';
import { OUTPUT_LANGUAGES, getOutputLanguage } from '@/lib/languages';
import { TEMPLATE_LIST, TEMPLATES, getTemplate } from '@/lib/templates';

describe('templates', () => {
  it('lists all seven templates in order', () => {
    expect(TEMPLATE_LIST.map((t) => t.id)).toEqual([
      'auto',
      'meeting',
      'actions',
      'lecture',
      'interview',
      'email',
      'clean',
    ]);
  });

  it('every pack has non-empty guidance', () => {
    for (const t of TEMPLATE_LIST) {
      expect(t.label.trim().length).toBeGreaterThan(0);
      expect(t.description.trim().length).toBeGreaterThan(0);
      expect(t.planGuidance.trim().length).toBeGreaterThan(0);
      expect(t.writeGuidance.trim().length).toBeGreaterThan(0);
    }
    expect(TEMPLATES.meeting.planGuidance).toMatch(/action/i);
    expect(TEMPLATES.actions.planGuidance).toMatch(/owner/i);
    expect(TEMPLATES.email.writeGuidance ?? TEMPLATES.email.writeGuidance).toMatch(/subject/i);
    expect(getTemplate('lecture').label).toBe('Lecture notes');
  });
});

describe('languages', () => {
  it('lists auto + 7 languages and resolves prompt names', () => {
    expect(OUTPUT_LANGUAGES.map((l) => l.id)).toEqual([
      'auto',
      'en',
      'hi',
      'hinglish',
      'es',
      'pt',
      'de',
      'fr',
    ]);
    expect(getOutputLanguage('auto').promptName).toMatch(/same language/i);
    expect(getOutputLanguage('en').promptName).toBe('English');
    expect(getOutputLanguage('hi').label).toBe('Hindi');
  });
});
