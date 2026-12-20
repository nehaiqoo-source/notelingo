import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const genUnderstand = vi.fn();
const genPlan = vi.fn();
const genStream = vi.fn();
const genSummarize = vi.fn();

vi.mock('@/lib/fireworks', async (orig) => {
  const actual = await orig<typeof import('@/lib/fireworks')>();
  return {
    ...actual,
    generateUnderstanding: (...args: unknown[]) => genUnderstand(...args),
    generatePlan: (...args: unknown[]) => genPlan(...args),
    streamDocument: (...args: unknown[]) => genStream(...args),
    summarizeTranscript: (...args: unknown[]) => genSummarize(...args),
  };
});

import { POST as postUnderstand } from '@/app/api/understand/route';
import { POST as postPlan } from '@/app/api/plan/route';
import { POST as postWrite } from '@/app/api/write/route';
import { POST as postSummarize } from '@/app/api/summarize/route';
import { NoteGenerationError } from '@/lib/fireworks';

const turns = [{ speaker: 'Priya', text: 'We launch on December 28.' }];
const understanding = {
  languageName: 'English',
  languageCode: 'en',
  intent: 'meeting',
  summary: 'Team fixed the launch date.',
  topics: ['launch'],
  keyPoints: ['Launch Dec 28'],
  people: [{ name: 'Priya', role: null }],
  decisions: ['Launch on Dec 28'],
  actionItems: [{ task: 'Finalize pricing', owner: 'Priya', due: 'Tuesday' }],
  questions: [],
  tone: 'collaborative',
};
const plan = {
  title: 'Launch Minutes',
  documentType: 'Meeting minutes',
  audience: 'Team',
  language: 'English',
  tone: 'professional',
  outline: [{ heading: 'Decisions', points: ['Launch Dec 28'] }],
};
const meta = {
  servedModel: 'glm-5p3',
  latencyMs: 800,
  usage: { promptTokens: 10, completionTokens: 10, totalTokens: 20 },
};

const req = (body: unknown) =>
  new Request('http://localhost/api/test', {
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

describe('POST /api/understand', () => {
  beforeEach(() => {
    process.env = process.env;
    process.env.FIREWORKS_API_KEY = 'fw_test';
    genUnderstand.mockReset();
  });
  afterEach(() => {
    delete process.env.FIREWORKS_API_KEY;
  });

  it('returns 400 for invalid JSON', async () => {
    expect((await postUnderstand(req('{oops'))).status).toBe(400);
  });

  it('returns 400 with details for empty turns', async () => {
    const res = await postUnderstand(req({ turns: [] }));
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toMatch(/invalid request/i);
    expect(Array.isArray(data.details)).toBe(true);
  });

  it('returns 500 when the API key is missing', async () => {
    delete process.env.FIREWORKS_API_KEY;
    const res = await postUnderstand(req({ turns }));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/FIREWORKS_API_KEY/);
  });

  it('returns 200 with understanding and meta', async () => {
    genUnderstand.mockResolvedValue({ understanding, meta });
    const res = await postUnderstand(req({ turns }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ understanding, meta });
  });

  it('maps invalid_output and upstream to 502', async () => {
    genUnderstand.mockRejectedValue(new NoteGenerationError('invalid_output'));
    let res = await postUnderstand(req({ turns }));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/invalid result/i);

    genUnderstand.mockRejectedValue(new NoteGenerationError('upstream'));
    res = await postUnderstand(req({ turns }));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/unavailable/i);
  });

  it('returns 500 for unexpected errors', async () => {
    genUnderstand.mockRejectedValue(new Error('kaboom'));
    const res = await postUnderstand(req({ turns }));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/unexpected/i);
  });
});

describe('POST /api/plan', () => {
  beforeEach(() => {
    process.env.FIREWORKS_API_KEY = 'fw_test';
    genPlan.mockReset();
  });
  afterEach(() => {
    delete process.env.FIREWORKS_API_KEY;
  });

  it('returns 200 with plan and meta', async () => {
    genPlan.mockResolvedValue({ plan, meta });
    const res = await postPlan(
      req({ turns, understanding, templateId: 'meeting', outputLanguage: 'en' }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ plan, meta });
  });

  it('returns 400 for a bad template id', async () => {
    const res = await postPlan(
      req({ turns, understanding, templateId: 'clinical', outputLanguage: 'en' }),
    );
    expect(res.status).toBe(400);
  });
});

describe('POST /api/summarize', () => {
  beforeEach(() => {
    process.env.FIREWORKS_API_KEY = 'fw_test';
    genSummarize.mockReset();
  });
  afterEach(() => {
    delete process.env.FIREWORKS_API_KEY;
  });

  it('returns 200 with summary and meta', async () => {
    genSummarize.mockResolvedValue({ summary: 'Earlier context summary.', meta });
    const res = await postSummarize(req({ turns }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ summary: 'Earlier context summary.', meta });
  });

  it('returns 400 for empty turns and 500 when key is missing', async () => {
    expect((await postSummarize(req({ turns: [] }))).status).toBe(400);
    delete process.env.FIREWORKS_API_KEY;
    const res = await postSummarize(req({ turns }));
    expect(res.status).toBe(500);
  });

  it('maps upstream failures to 502', async () => {
    genSummarize.mockRejectedValue(new NoteGenerationError('upstream'));
    const res = await postSummarize(req({ turns }));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/unavailable/i);
  });
});

describe('POST /api/write', () => {
  const writeBody = { turns, understanding, plan, templateId: 'meeting', outputLanguage: 'en' };

  beforeEach(() => {
    process.env.FIREWORKS_API_KEY = 'fw_test';
    genStream.mockReset();
  });
  afterEach(() => {
    delete process.env.FIREWORKS_API_KEY;
  });

  it('streams NDJSON delta and meta events in order', async () => {
    genStream.mockImplementation(() =>
      (async function* () {
        yield { type: 'delta', text: '# Launch Minutes' };
        yield { type: 'delta', text: '\n- Launch Dec 28' };
        yield { type: 'meta', meta };
      })(),
    );
    const res = await postWrite(req(writeBody));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toMatch(/application\/x-ndjson/);
    const lines = (await res.text())
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    expect(lines).toEqual([
      { type: 'delta', text: '# Launch Minutes' },
      { type: 'delta', text: '\n- Launch Dec 28' },
      { type: 'meta', meta },
    ]);
  });

  it('stops streaming when the client aborts the request', async () => {
    const controller = new AbortController();
    let release: (() => void) | null = null;
    genStream.mockImplementation(() =>
      (async function* () {
        yield { type: 'delta', text: 'first' };
        await new Promise<void>((resolve) => {
          release = resolve;
        });
        yield { type: 'delta', text: 'second' };
      })(),
    );
    const abortableRequest = new Request('http://localhost/api/write', {
      method: 'POST',
      body: JSON.stringify(writeBody),
      signal: controller.signal,
    });
    const res = await postWrite(abortableRequest);
    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    const first = await reader.read();
    expect(decoder.decode(first.value)).toContain('first');

    controller.abort();
    release?.();
    let rest = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      rest += decoder.decode(value);
    }
    expect(rest).not.toContain('second');
  });

  it('emits an error event when streaming fails', async () => {
    genStream.mockImplementation(() => {
      throw new NoteGenerationError('upstream');
    });
    const res = await postWrite(req(writeBody));
    expect(res.status).toBe(200);
    const lines = (await res.text())
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    expect(lines).toHaveLength(1);
    expect(lines[0].type).toBe('error');
    expect(lines[0].error).toMatch(/unavailable/i);
  });

  it('returns 400 for invalid body and 500 when key is missing', async () => {
    expect((await postWrite(req({ turns }))).status).toBe(400);
    delete process.env.FIREWORKS_API_KEY;
    const res = await postWrite(req(writeBody));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/FIREWORKS_API_KEY/);
  });
});
