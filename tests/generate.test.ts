import { describe, expect, it, vi } from 'vitest';
import { generateConsultNote, NoteGenerationError } from '@/lib/fireworks';
import type { ChatCompleter, ChatCompletionLike, NotesRequest } from '@/lib/types';

const req: NotesRequest = {
  turns: [{ role: 'doctor', text: 'Fever for 2 days, take paracetamol 500mg TDS' }],
  regionId: 'india',
  consultLanguage: 'en-US',
  patientLanguage: 'hi',
};

const validResult = {
  patient: { name: null, age: null, sex: null },
  chiefComplaint: 'Fever',
  note: { format: 'NMC-style consultation record', sections: [{ heading: 'Chief Complaint', body: 'Fever' }] },
  vitals: [],
  medications: [
    {
      genericName: 'paracetamol',
      dose: '500mg',
      route: 'oral',
      frequency: 'TDS',
      duration: '3 days',
      quantity: null,
      refills: null,
      instructions: 'खाने के बाद',
    },
  ],
  codes: {
    system: 'ICD-10',
    items: [{ code: 'R50.9', description: 'Fever', confidence: 'medium' }],
    billingHints: [],
  },
  doctorRegNo: '[Doctor Reg. No.]',
  patientHandout: {
    language: 'hi',
    summary: 's',
    medicationInstructions: ['i'],
    warningSigns: ['w'],
    followUp: 'f',
  },
  redFlags: [],
  followUp: '3 days',
  disclaimer: 'Not medical advice.',
};

const reply = (content: string, model = 'glm-5p3'): ChatCompletionLike => ({
  model,
  choices: [{ message: { content } }],
  usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
});

describe('generateConsultNote', () => {
  it('returns validated result and routing meta', async () => {
    const complete = vi.fn<ChatCompleter>().mockResolvedValue(reply(JSON.stringify(validResult)));
    const out = await generateConsultNote(req, { complete });
    expect(out.result.chiefComplaint).toBe('Fever');
    expect(out.meta).toMatchObject({
      servedModel: 'glm-5p3',
      regionId: 'india',
      usage: { promptTokens: 100, completionTokens: 50, totalTokens: 150 },
    });
    expect(out.meta.latencyMs).toBeGreaterThanOrEqual(0);
    const params = complete.mock.calls[0][0] as Record<string, any>;
    expect(params.model).toBe('auto');
    expect(params.temperature).toBe(0.2);
    expect(params.response_format.json_schema.strict).toBe(true);
    expect(params.response_format.json_schema.name).toBe('consult_note');
  });

  it('extracts JSON wrapped in markdown fences', async () => {
    const complete = vi
      .fn<ChatCompleter>()
      .mockResolvedValue(reply('```json\n' + JSON.stringify(validResult) + '\n```'));
    const out = await generateConsultNote(req, { complete });
    expect(out.result.patientHandout.language).toBe('hi');
  });

  it('retries once with validation feedback, then succeeds', async () => {
    const complete = vi
      .fn<ChatCompleter>()
      .mockResolvedValueOnce(reply('{"oops": true}'))
      .mockResolvedValueOnce(reply(JSON.stringify(validResult)));
    const out = await generateConsultNote(req, { complete });
    expect(complete).toHaveBeenCalledTimes(2);
    const secondMessages = (complete.mock.calls[1][0] as Record<string, any>).messages as {
      role: string;
      content: string;
    }[];
    expect(secondMessages.at(-2)?.role).toBe('assistant');
    expect(secondMessages.at(-1)?.content).toMatch(/invalid/i);
    expect(out.result.chiefComplaint).toBe('Fever');
  });

  it('retries on empty content without sending an empty assistant message', async () => {
    const complete = vi
      .fn<ChatCompleter>()
      .mockResolvedValueOnce(reply(''))
      .mockResolvedValueOnce(reply(JSON.stringify(validResult)));
    const out = await generateConsultNote(req, { complete });
    expect(out.result.chiefComplaint).toBe('Fever');
    const secondMessages = (complete.mock.calls[1][0] as Record<string, any>).messages as {
      role: string;
      content: string;
    }[];
    expect(secondMessages.some((m) => m.role === 'assistant')).toBe(false);
    expect(secondMessages.at(-1)?.role).toBe('user');
    expect(secondMessages.at(-1)?.content).toMatch(/invalid/i);
  });

  it('throws invalid_output after two bad replies', async () => {
    const complete = vi.fn<ChatCompleter>().mockResolvedValue(reply('not json at all'));
    await expect(generateConsultNote(req, { complete })).rejects.toMatchObject({ code: 'invalid_output' });
    expect(complete).toHaveBeenCalledTimes(2);
  });

  it('wraps upstream errors', async () => {
    const complete = vi.fn<ChatCompleter>().mockRejectedValue(new Error('boom'));
    const err = await generateConsultNote(req, { complete }).catch((e) => e);
    expect(err).toBeInstanceOf(NoteGenerationError);
    expect(err.code).toBe('upstream');
  });

  it('throws not_configured when no key and no injected completer', async () => {
    delete process.env.FIREWORKS_API_KEY;
    await expect(generateConsultNote(req)).rejects.toMatchObject({ code: 'not_configured' });
  });
});
