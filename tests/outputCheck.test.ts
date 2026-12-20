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

  it('warns on an unclosed code fence', () => {
    const r = checkOutput('# Doc\n\n```js\nconst a = 1;\n\nLots of text here to be long enough.', {
      redactionOn: false,
    });
    expect(r.ok).toBe(false);
    expect(r.warnings.join(' ')).toMatch(/code fence/i);
  });
});
