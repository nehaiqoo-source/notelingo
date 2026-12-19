import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const generate = vi.fn();

vi.mock('@/lib/fireworks', async (orig) => {
  const actual = await orig<typeof import('@/lib/fireworks')>();
  return {
    ...actual,
    generateConsultNote: (...args: unknown[]) => generate(...args),
  };
});

import { POST } from '@/app/api/notes/route';
import { NoteGenerationError } from '@/lib/fireworks';

const body = {
  turns: [{ role: 'doctor', text: 'Fever, paracetamol 500mg' }],
  regionId: 'us',
  consultLanguage: 'en-US',
  patientLanguage: 'en',
};

const post = (b: unknown) =>
  POST(
    new Request('http://localhost/api/notes', {
      method: 'POST',
      body: typeof b === 'string' ? b : JSON.stringify(b),
    }),
  );

const okResponse = {
  result: { chiefComplaint: 'Fever' },
  meta: {
    servedModel: 'glm-5p3',
    latencyMs: 900,
    usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 },
    regionId: 'us',
    generatedAt: '2026-12-19T00:00:00.000Z',
  },
};

describe('POST /api/notes', () => {
  beforeEach(() => {
    process.env.FIREWORKS_API_KEY = 'fw_test';
    generate.mockReset();
  });

  afterEach(() => {
    delete process.env.FIREWORKS_API_KEY;
  });

  it('returns 400 for invalid JSON', async () => {
    expect((await post('{oops')).status).toBe(400);
  });

  it('returns 400 for empty turns', async () => {
    expect((await post({ ...body, turns: [] })).status).toBe(400);
  });

  it('returns 500 when key is missing', async () => {
    delete process.env.FIREWORKS_API_KEY;
    const res = await post(body);
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/FIREWORKS_API_KEY/);
  });

  it('returns 200 with result and meta', async () => {
    generate.mockResolvedValue(okResponse);
    const res = await post(body);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(okResponse);
  });

  it('maps invalid_output to 502 with friendly message', async () => {
    generate.mockRejectedValue(new NoteGenerationError('invalid_output'));
    const res = await post(body);
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/invalid note/i);
  });

  it('returns 400 with details array for an invalid region', async () => {
    const res = await post({ ...body, regionId: 'mars' });
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(Array.isArray(data.details)).toBe(true);
    expect(data.details.length).toBeGreaterThan(0);
  });

  it('returns 500 for unexpected errors', async () => {
    generate.mockRejectedValue(new Error('kaboom'));
    const res = await post(body);
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/unexpected/i);
  });

  it('maps upstream to 502', async () => {
    generate.mockRejectedValue(new NoteGenerationError('upstream'));
    const res = await post(body);
    expect(res.status).toBe(502);
  });
});
