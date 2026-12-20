import { describe, expect, it } from 'vitest';
import { redactText, redactTurns } from '@/lib/redact';

describe('redactText', () => {
  it('masks emails and counts them', () => {
    const r = redactText('Mail priya@example.com or arjun.k@corp.co.in');
    expect(r.text).not.toContain('priya@example.com');
    expect(r.text).not.toContain('arjun.k@corp.co.in');
    expect(r.text).toContain('[EMAIL]');
    expect(r.count).toBe(2);
  });

  it('masks phone numbers including international format', () => {
    const intl = redactText('Call +91 98765 43210 tomorrow');
    expect(intl.text).not.toMatch(/98765/);
    expect(intl.text).toContain('[PHONE]');
    expect(intl.count).toBe(1);
    const local = redactText('Phone 9876543210 please');
    expect(local.text).not.toContain('9876543210');
    expect(local.count).toBe(1);
  });

  it('masks card-like and long id numbers', () => {
    const r = redactText('Card 4111 1111 1111 1111 and Aadhaar 1234 5678 9012');
    expect(r.text).not.toContain('4111');
    expect(r.text).not.toContain('9012');
    expect(r.text).toContain('[CARD]');
    expect(r.text).toContain('[ID]');
    expect(r.count).toBe(2);
  });

  it('leaves dates, times, prices, short numbers and normal words alone', () => {
    const s = 'Meeting on 28/12/2026 at 10:30, budget Rs 2,00,000 for 3 weeks, room 402';
    const r = redactText(s);
    expect(r.text).toBe(s);
    expect(r.count).toBe(0);
  });

  it('does not double count when patterns overlap', () => {
    const r = redactText('+91 98765 43210');
    expect(r.count).toBe(1);
  });
});

describe('redactTurns', () => {
  it('returns redacted turns and total masked', () => {
    const out = redactTurns([
      { speaker: 'A', text: 'mail a@b.com' },
      { speaker: 'B', text: 'call 9876543210' },
    ]);
    expect(out.masked).toBe(2);
    expect(out.turns[0].text).not.toContain('a@b.com');
    expect(out.turns[0].speaker).toBe('A');
  });
});
