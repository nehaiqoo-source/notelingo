import { describe, expect, it, vi } from 'vitest';
import {
  NoteGenerationError,
  extractJsonObject,
  generatePlan,
  generateUnderstanding,
  streamDocument,
  summarizeTranscript,
} from '@/lib/fireworks';
import type {
  ChatCompleter,
  ChatCompletionLike,
  ChatStreamChunk,
  ChatStreamer,
  Plan,
  PlanRequest,
  Understanding,
  UnderstandRequest,
  WriteRequest,
} from '@/lib/types';

const turns = [
  { speaker: 'Priya', text: 'We launch on December 28.' },
  { speaker: 'Arjun', text: 'I will fix the onboarding bug by Friday.' },
];

const understanding: Understanding = {
  languageName: 'English',
  languageCode: 'en',
  intent: 'meeting',
  summary: 'Team fixed the launch date.',
  topics: ['launch', 'bug'],
  keyPoints: ['Launch on Dec 28', 'Onboarding bug fix by Friday'],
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
  title: 'Launch Meeting Minutes',
  documentType: 'Meeting minutes',
  audience: 'Product team',
  language: 'English',
  tone: 'professional',
  outline: [{ heading: 'Decisions', points: ['Launch on Dec 28'] }],
};

const understandReq: UnderstandRequest = { turns };
const planReq: PlanRequest = {
  turns,
  understanding,
  templateId: 'meeting',
  outputLanguage: 'en',
};
const writeReq: WriteRequest = { ...planReq, plan };

const reply = (content: string, model = 'glm-5p3'): ChatCompletionLike => ({
  model,
  choices: [{ message: { content } }],
  usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
});

async function* streamOf(chunks: ChatStreamChunk[]): AsyncGenerator<ChatStreamChunk> {
  for (const chunk of chunks) yield chunk;
}

describe('extractJsonObject', () => {
  it('extracts JSON from prose and fences with braces inside strings', () => {
    expect(extractJsonObject('```json\n{"a":"x } y"}\n```')).toEqual({ a: 'x } y' });
  });
});

describe('generateUnderstanding', () => {
  it('returns validated understanding and routing meta with strict schema params', async () => {
    const complete = vi.fn<ChatCompleter>().mockResolvedValue(reply(JSON.stringify(understanding)));
    const out = await generateUnderstanding(understandReq, { complete });
    expect(out.understanding).toEqual(understanding);
    expect(out.meta).toMatchObject({
      servedModel: 'glm-5p3',
      usage: { promptTokens: 100, completionTokens: 50, totalTokens: 150 },
    });
    expect(out.meta.latencyMs).toBeGreaterThanOrEqual(0);
    const params = complete.mock.calls[0][0] as Record<string, any>;
    expect(params.model).toBe('auto');
    expect(params.temperature).toBe(0.2);
    expect(params.max_tokens).toBe(4096);
    expect(params.response_format.type).toBe('json_schema');
    expect(params.response_format.json_schema).toMatchObject({ name: 'understanding', strict: true });
    expect(params.response_format.json_schema.schema.required).toContain('actionItems');
  });

  it('extracts JSON wrapped in markdown fences', async () => {
    const complete = vi
      .fn<ChatCompleter>()
      .mockResolvedValue(reply('```json\n' + JSON.stringify(understanding) + '\n```'));
    const out = await generateUnderstanding(understandReq, { complete });
    expect(out.understanding.intent).toBe('meeting');
  });

  it('retries once with validation feedback, then succeeds', async () => {
    const complete = vi
      .fn<ChatCompleter>()
      .mockResolvedValueOnce(reply('{"oops": true}'))
      .mockResolvedValueOnce(reply(JSON.stringify(understanding)));
    const out = await generateUnderstanding(understandReq, { complete });
    expect(complete).toHaveBeenCalledTimes(2);
    const second = (complete.mock.calls[1][0] as Record<string, any>).messages as {
      role: string;
      content: string;
    }[];
    expect(second.at(-2)?.role).toBe('assistant');
    expect(second.at(-1)?.content).toMatch(/invalid/i);
    expect(out.understanding.summary).toBe('Team fixed the launch date.');
  });

  it('retries on empty content without sending an empty assistant message', async () => {
    const complete = vi
      .fn<ChatCompleter>()
      .mockResolvedValueOnce(reply(''))
      .mockResolvedValueOnce(reply(JSON.stringify(understanding)));
    await generateUnderstanding(understandReq, { complete });
    const second = (complete.mock.calls[1][0] as Record<string, any>).messages as { role: string }[];
    expect(second.some((m) => m.role === 'assistant')).toBe(false);
  });

  it('throws invalid_output after two bad replies', async () => {
    const complete = vi.fn<ChatCompleter>().mockResolvedValue(reply('not json'));
    await expect(generateUnderstanding(understandReq, { complete })).rejects.toMatchObject({
      code: 'invalid_output',
    });
    expect(complete).toHaveBeenCalledTimes(2);
  });

  it('wraps upstream errors', async () => {
    const complete = vi.fn<ChatCompleter>().mockRejectedValue(new Error('boom'));
    const err = await generateUnderstanding(understandReq, { complete }).catch((e) => e);
    expect(err).toBeInstanceOf(NoteGenerationError);
    expect(err.code).toBe('upstream');
  });

  it('throws not_configured without a key or injected completer', async () => {
    delete process.env.FIREWORKS_API_KEY;
    await expect(generateUnderstanding(understandReq)).rejects.toMatchObject({
      code: 'not_configured',
    });
  });
});

describe('generatePlan', () => {
  it('returns validated plan and meta with plan schema params', async () => {
    const complete = vi.fn<ChatCompleter>().mockResolvedValue(reply(JSON.stringify(plan)));
    const out = await generatePlan(planReq, { complete });
    expect(out.plan).toEqual(plan);
    expect(out.meta.servedModel).toBe('glm-5p3');
    const params = complete.mock.calls[0][0] as Record<string, any>;
    expect(params.response_format.json_schema).toMatchObject({ name: 'plan', strict: true });
    expect(params.response_format.json_schema.schema.required).toContain('outline');
  });
});

describe('summarizeTranscript', () => {
  it('returns a trimmed plain-text summary with routing meta', async () => {
    const complete = vi
      .fn<ChatCompleter>()
      .mockResolvedValue(reply('  The team agreed on a budget and deadline.  ', 'deepseek-ultrafast'));
    const out = await summarizeTranscript({ turns }, { complete });
    expect(out.summary).toBe('The team agreed on a budget and deadline.');
    expect(out.meta.servedModel).toBe('deepseek-ultrafast');
    const params = complete.mock.calls[0][0] as Record<string, any>;
    expect(params.temperature).toBe(0.2);
    expect(params.max_tokens).toBe(600);
    expect(params.response_format).toBeUndefined();
    expect(params.model).toBe('auto');
  });

  it('throws invalid_output on empty summary and upstream on failure', async () => {
    const empty = vi.fn<ChatCompleter>().mockResolvedValue(reply('   '));
    await expect(summarizeTranscript({ turns }, { complete: empty })).rejects.toMatchObject({
      code: 'invalid_output',
    });
    const failing = vi.fn<ChatCompleter>().mockRejectedValue(new Error('boom'));
    await expect(summarizeTranscript({ turns }, { complete: failing })).rejects.toMatchObject({
      code: 'upstream',
    });
  });

  it('throws not_configured without a key or completer', async () => {
    delete process.env.FIREWORKS_API_KEY;
    await expect(summarizeTranscript({ turns })).rejects.toMatchObject({ code: 'not_configured' });
  });
});

describe('streamDocument', () => {
  it('yields deltas in order then meta with served model and usage', async () => {
    const stream = vi.fn<ChatStreamer>().mockReturnValue(
      streamOf([
        { model: 'deepseek-ultrafast', choices: [{ delta: { content: '# Title' } }] },
        { choices: [{ delta: { content: '\nBody' } }] },
        {
          choices: [{ delta: {} }],
          usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
        },
      ]),
    );
    const events = [];
    for await (const event of streamDocument(writeReq, { stream })) events.push(event);

    expect(events.slice(0, 2)).toEqual([
      { type: 'delta', text: '# Title' },
      { type: 'delta', text: '\nBody' },
    ]);
    const metaEvent = events.at(-1);
    expect(metaEvent?.type).toBe('meta');
    if (metaEvent?.type === 'meta') {
      expect(metaEvent.meta.servedModel).toBe('deepseek-ultrafast');
      expect(metaEvent.meta.usage).toEqual({ promptTokens: 10, completionTokens: 5, totalTokens: 15 });
      expect(metaEvent.meta.latencyMs).toBeGreaterThanOrEqual(0);
    }
    const params = stream.mock.calls[0][0] as Record<string, any>;
    expect(params.stream).toBe(true);
    expect(params.temperature).toBe(0.4);
    expect(params.model).toBe('auto');
    expect(params.stream_options).toEqual({ include_usage: true });
  });

  it('awaits a streamer that returns a promise of an async iterable', async () => {
    const stream = vi.fn<ChatStreamer>().mockResolvedValue(
      streamOf([
        { model: 'glm-5p3', choices: [{ delta: { content: 'Hello doc' } }] },
        { choices: [{ delta: {} }] },
      ]),
    );
    const events = [];
    for await (const event of streamDocument(writeReq, { stream })) events.push(event);
    expect(events[0]).toEqual({ type: 'delta', text: 'Hello doc' });
    expect(events.at(-1)?.type).toBe('meta');
  });

  it('throws invalid_output when the stream is empty', async () => {
    const stream = vi.fn<ChatStreamer>().mockReturnValue(streamOf([{ choices: [{ delta: {} }] }]));
    const err = await (async () => {
      for await (const _event of streamDocument(writeReq, { stream })) {
        // consume
      }
    })().catch((e) => e);
    expect(err).toMatchObject({ code: 'invalid_output' });
  });

  it('wraps streamer failures as upstream', async () => {
    const stream = vi.fn<ChatStreamer>().mockImplementation(() => {
      throw new Error('network down');
    });
    const err = await (async () => {
      for await (const _event of streamDocument(writeReq, { stream })) {
        // consume
      }
    })().catch((e) => e);
    expect(err).toMatchObject({ code: 'upstream' });
  });

  it('throws not_configured without a key or injected streamer', async () => {
    delete process.env.FIREWORKS_API_KEY;
    const err = await (async () => {
      for await (const _event of streamDocument(writeReq)) {
        // consume
      }
    })().catch((e) => e);
    expect(err).toMatchObject({ code: 'not_configured' });
  });
});
