import OpenAI from 'openai';
import type {
  ChatCompletionCreateParamsNonStreaming,
  ChatCompletionCreateParamsStreaming,
  ChatCompletionMessageParam,
} from 'openai/resources/chat/completions';
import type { z } from 'zod';
import {
  buildPlanMessages,
  buildSummarizeMessages,
  buildUnderstandMessages,
  buildWriteMessages,
} from './prompts';
import { getTemplate } from './templates';
import {
  planJsonSchema,
  planRequestSchema,
  planSchema,
  summarizeRequestSchema,
  understandingJsonSchema,
  understandRequestSchema,
  understandingSchema,
  writeRequestSchema,
} from './schema';
import type {
  ChatCompleter,
  ChatCompletionLike,
  ChatMessage,
  ChatStreamChunk,
  ChatStreamer,
  PlanRequest,
  PlanResponse,
  StageMeta,
  SummarizeRequest,
  SummarizeResponse,
  UnderstandRequest,
  UnderstandResponse,
  WriteRequest,
  WriteStreamEvent,
} from './types';

export type NoteGenerationErrorCode = 'invalid_output' | 'upstream' | 'not_configured';

export class NoteGenerationError extends Error {
  code: NoteGenerationErrorCode;

  constructor(code: NoteGenerationErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'NoteGenerationError';
    this.code = code;
  }
}

const DEFAULT_BASE_URL = 'https://api.fireworks.ai/inference/v1';
const STRUCTURED_TIMEOUT_MS = 30_000;
const STREAM_TIMEOUT_MS = 60_000;

function createOpenAI(apiKey: string): OpenAI {
  return new OpenAI({ apiKey, baseURL: process.env.FIREWORKS_BASE_URL ?? DEFAULT_BASE_URL });
}

function createDefaultCompleter(apiKey: string): ChatCompleter {
  const client = createOpenAI(apiKey);
  return (params) =>
    client.chat.completions.create(params as unknown as ChatCompletionCreateParamsNonStreaming, {
      timeout: STRUCTURED_TIMEOUT_MS,
    }) as unknown as Promise<ChatCompletionLike>;
}

function createDefaultStreamer(apiKey: string): ChatStreamer {
  const client = createOpenAI(apiKey);
  return (params) =>
    client.chat.completions.create(params as unknown as ChatCompletionCreateParamsStreaming, {
      timeout: STREAM_TIMEOUT_MS,
    }) as unknown as Promise<AsyncIterable<ChatStreamChunk>>;
}

/** Extract the first balanced JSON object from model text (handles markdown fences and prose). */
export function extractJsonObject(text: string): unknown {
  const start = text.indexOf('{');
  if (start === -1) throw new Error('No JSON object found in model reply');

  let depth = 0;
  let inString = false;
  let escaped = false;
  let end = -1;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }

  if (end === -1) throw new Error('Unterminated JSON object in model reply');
  return JSON.parse(text.slice(start, end + 1));
}

interface StructuredOptions<T> {
  name: string;
  zodSchema: z.ZodType<T>;
  jsonSchema: Record<string, unknown>;
  messages: ChatMessage[];
  complete?: ChatCompleter;
  model?: string;
}

async function runStructured<T>(options: StructuredOptions<T>): Promise<{ data: T; meta: StageMeta }> {
  let complete = options.complete;
  if (!complete) {
    const apiKey = process.env.FIREWORKS_API_KEY;
    if (!apiKey) throw new NoteGenerationError('not_configured', 'Missing FIREWORKS_API_KEY');
    complete = createDefaultCompleter(apiKey);
  }

  const model = options.model ?? process.env.FIREWORKS_MODEL ?? 'auto';
  let messages = options.messages;
  const started = performance.now();
  let lastReason = '';

  for (let attempt = 0; attempt < 2; attempt++) {
    const sdkParams: ChatCompletionCreateParamsNonStreaming = {
      model,
      messages: messages as ChatCompletionMessageParam[],
      temperature: 0.2,
      max_tokens: 4096,
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: options.name,
          strict: true,
          schema: options.jsonSchema,
        },
      },
    };

    let completion: ChatCompletionLike;
    try {
      completion = await complete(sdkParams as unknown as Record<string, unknown>);
    } catch (error) {
      throw new NoteGenerationError(
        'upstream',
        error instanceof Error ? error.message : 'Fireworks request failed',
      );
    }

    const raw = completion.choices?.[0]?.message?.content ?? '';
    try {
      const json = extractJsonObject(raw);
      const parsed = options.zodSchema.safeParse(json);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        throw new Error(`${issue?.path.join('.') || 'root'}: ${issue?.message || 'schema mismatch'}`);
      }

      const latencyMs = Math.round(performance.now() - started);
      const usage = completion.usage;
      return {
        data: parsed.data,
        meta: {
          servedModel: completion.model || 'auto',
          latencyMs,
          usage: {
            promptTokens: usage?.prompt_tokens ?? 0,
            completionTokens: usage?.completion_tokens ?? 0,
            totalTokens: usage?.total_tokens ?? 0,
          },
        },
      };
    } catch (error) {
      lastReason = error instanceof Error ? error.message : String(error);
      if (attempt === 0) {
        const retryMessages: ChatMessage[] = [...messages];
        if (raw.trim().length > 0) retryMessages.push({ role: 'assistant', content: raw });
        retryMessages.push({
          role: 'user',
          content: `Your previous reply was invalid: ${lastReason}. Reply with ONLY the corrected JSON object.`,
        });
        messages = retryMessages;
      }
    }
  }

  throw new NoteGenerationError('invalid_output', `Invalid model output: ${lastReason}`);
}

export interface StructuredDeps {
  complete?: ChatCompleter;
  model?: string;
}

export async function generateUnderstanding(
  input: UnderstandRequest,
  deps: StructuredDeps = {},
): Promise<UnderstandResponse> {
  const request = understandRequestSchema.parse(input);
  const { data, meta } = await runStructured({
    name: 'understanding',
    zodSchema: understandingSchema,
    jsonSchema: understandingJsonSchema,
    messages: buildUnderstandMessages({
      turns: request.turns,
      languageHint: request.languageHint,
      contextSummary: request.contextSummary,
    }),
    complete: deps.complete,
    model: deps.model,
  });
  return { understanding: data, meta };
}

export async function summarizeTranscript(
  input: SummarizeRequest,
  deps: StructuredDeps = {},
): Promise<SummarizeResponse> {
  const request = summarizeRequestSchema.parse(input);

  let complete = deps.complete;
  if (!complete) {
    const apiKey = process.env.FIREWORKS_API_KEY;
    if (!apiKey) throw new NoteGenerationError('not_configured', 'Missing FIREWORKS_API_KEY');
    complete = createDefaultCompleter(apiKey);
  }

  const model = deps.model ?? process.env.FIREWORKS_MODEL ?? 'auto';
  const sdkParams: ChatCompletionCreateParamsNonStreaming = {
    model,
    messages: buildSummarizeMessages({ turns: request.turns }) as ChatCompletionMessageParam[],
    temperature: 0.2,
    max_tokens: 600,
  };

  const started = performance.now();
  let completion: ChatCompletionLike;
  try {
    completion = await complete(sdkParams as unknown as Record<string, unknown>);
  } catch (error) {
    throw new NoteGenerationError(
      'upstream',
      error instanceof Error ? error.message : 'Fireworks request failed',
    );
  }

  const summary = (completion.choices?.[0]?.message?.content ?? '').trim();
  if (!summary) {
    throw new NoteGenerationError('invalid_output', 'The model returned an empty summary');
  }

  const usage = completion.usage;
  return {
    summary,
    meta: {
      servedModel: completion.model || 'auto',
      latencyMs: Math.round(performance.now() - started),
      usage: {
        promptTokens: usage?.prompt_tokens ?? 0,
        completionTokens: usage?.completion_tokens ?? 0,
        totalTokens: usage?.total_tokens ?? 0,
      },
    },
  };
}

export async function generatePlan(
  input: PlanRequest,
  deps: StructuredDeps = {},
): Promise<PlanResponse> {
  const request = planRequestSchema.parse(input);
  const { data, meta } = await runStructured({
    name: 'plan',
    zodSchema: planSchema,
    jsonSchema: planJsonSchema,
    messages: buildPlanMessages({
      turns: request.turns,
      understanding: request.understanding,
      template: getTemplate(request.templateId),
      outputLanguage: request.outputLanguage,
      contextSummary: request.contextSummary,
    }),
    complete: deps.complete,
    model: deps.model,
  });
  return { plan: data, meta };
}

export interface StreamDeps {
  stream?: ChatStreamer;
  model?: string;
}

export async function* streamDocument(
  input: WriteRequest,
  deps: StreamDeps = {},
): AsyncGenerator<WriteStreamEvent> {
  const request = writeRequestSchema.parse(input);

  let stream = deps.stream;
  if (!stream) {
    const apiKey = process.env.FIREWORKS_API_KEY;
    if (!apiKey) throw new NoteGenerationError('not_configured', 'Missing FIREWORKS_API_KEY');
    stream = createDefaultStreamer(apiKey);
  }

  const model = deps.model ?? process.env.FIREWORKS_MODEL ?? 'auto';
  const messages = buildWriteMessages({
    turns: request.turns,
    understanding: request.understanding,
    plan: request.plan,
    template: getTemplate(request.templateId),
    outputLanguage: request.outputLanguage,
    contextSummary: request.contextSummary,
  });

  const sdkParams: ChatCompletionCreateParamsStreaming = {
    model,
    messages: messages as ChatCompletionMessageParam[],
    temperature: 0.4,
    max_tokens: 4096,
    stream: true,
    stream_options: { include_usage: true },
  };

  const started = performance.now();
  let servedModel = 'auto';
  let usage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
  let fullText = '';

  try {
    const chunks = await stream(sdkParams as unknown as Record<string, unknown>);
    for await (const chunk of chunks) {
      if (chunk.model) servedModel = chunk.model;
      if (chunk.usage) {
        usage = {
          promptTokens: chunk.usage.prompt_tokens ?? 0,
          completionTokens: chunk.usage.completion_tokens ?? 0,
          totalTokens: chunk.usage.total_tokens ?? 0,
        };
      }
      const text = chunk.choices?.[0]?.delta?.content ?? '';
      if (text) {
        fullText += text;
        yield { type: 'delta', text };
      }
    }
  } catch (error) {
    if (error instanceof NoteGenerationError) throw error;
    throw new NoteGenerationError(
      'upstream',
      error instanceof Error ? error.message : 'Fireworks stream failed',
    );
  }

  if (fullText.trim().length === 0) {
    throw new NoteGenerationError('invalid_output', 'The model returned an empty document');
  }

  yield {
    type: 'meta',
    meta: {
      servedModel,
      latencyMs: Math.round(performance.now() - started),
      usage,
    },
  };
}
