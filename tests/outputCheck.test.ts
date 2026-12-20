import { describe, expect, it } from 'vitest';
import { checkOutput } from '@/lib/outputCheck';

describe('checkOutput', () => {
  it('passes a clean markdown document', () => {
    const r = checkOutput('# Meeting Minutes\n\n- Decided to launch on Dec 28.\n- Arjun will fix the bug.', {
      redactionOn: false,
    });
    expect(r).toEqual({ ok: true, warnings: [] });
  });

  it('warns when output is empty or too short', () => {
    expect(checkOutput('   ', { redactionOn: false }).ok).toBe(false);
    expect(checkOutput('hi', { redactionOn: false }).ok).toBe(false);
  });

  it('warns on leaked email or phone when redaction was on', () => {
    const r = checkOutput('# Notes\n\nContact priya@example.com or 9876543210 for details.', {
      redactionOn: true,
    });
    expect(r.ok).toBe(false);
    expect(r.warnings.join(' ')).toMatch(/PII|email|phone/i);
  });

  it('does not warn on emails when redaction was off', () => {
    const r = checkOutput('# Notes\n\nContact priya@example.com for the deck and more details here.', {
      redactionOn: false,
    });
    expect(r.ok).toBe(true);
  });

  it('warns on AI meta phrases', () => {
    const r = checkOutput('As an AI language model, I cannot help with that request.', {
      redactionOn: false,
    });
    expect(r.ok).toBe(false);
    expect(r.warnings.join(' ')).toMatch(/meta/i);
  });

  it('warns on AI-writing tells: dashes, stock AI words, chatbot residue and curly quotes', () => {
    const dash = checkOutput('# Notes\n\nWe launch soon — maybe next week, once the build is green.', {
      redactionOn: false,
    });
    expect(dash.ok).toBe(false);
    expect(dash.warnings.join(' ')).toMatch(/dashes/i);

    const stock = checkOutput('# Notes\n\nWe will delve into the pivotal launch plan and showcase the results.', {
      redactionOn: false,
    });
    expect(stock.ok).toBe(false);
    expect(stock.warnings.join(' ')).toMatch(/stock AI wording/i);

    const residue = checkOutput('# Notes\n\nHere is a summary of the meeting. We picked Friday for launch.', {
      redactionOn: false,
    });
    expect(residue.ok).toBe(false);
    expect(residue.warnings.join(' ')).toMatch(/chatbot-style/i);

    const curly = checkOutput('# Notes\n\nShe said “ship it” on Friday after the tests passed.', {
      redactionOn: false,
    });
    expect(curly.ok).toBe(false);
    expect(curly.warnings.join(' ')).toMatch(/curly quotes/i);
  });

  it('passes plain human-sounding text with straight quotes', () => {
    const r = checkOutput(
      '# Notes\n\nShe said "ship it" on Friday. The team agreed to fix the onboarding bug first, then launch.',
      { redactionOn: false },
    );
    expect(r.ok).toBe(true);
  });

  it('warns on an unclosed code fence', () => {
    const r = checkOutput('# Doc\n\n```js\nconst a = 1;\n\nLots of text here to be long enough.', {
      redactionOn: false,
    });
    expect(r.ok).toBe(false);
    expect(r.warnings.join(' ')).toMatch(/code fence/i);
  });
});
