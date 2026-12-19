import OpenAI from 'openai';
import type {
  ChatCompletionCreateParamsNonStreaming,
  ChatCompletionMessageParam,
} from 'openai/resources/chat/completions';
import { buildMessages } from './prompt';
import { getRegion } from './regions';
import { consultResultJsonSchema, consultResultSchema, notesRequestSchema } from './schema';
import type {
  ChatCompleter,
  ChatCompletionLike,
  ChatMessage,
  NotesRequest,
  NotesResponse,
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
const REQUEST_TIMEOUT_MS = 30_000;

function createDefaultCompleter(apiKey: string, baseURL: string): ChatCompleter {
  const client = new OpenAI({ apiKey, baseURL });
  return (params) =>
    client.chat.completions.create(params as unknown as ChatCompletionCreateParamsNonStreaming, {
      timeout: REQUEST_TIMEOUT_MS,
    }) as unknown as Promise<ChatCompletionLike>;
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

export interface GenerateDeps {
  complete?: ChatCompleter;
  model?: string;
}

export async function generateConsultNote(
  input: NotesRequest,
  deps: GenerateDeps = {},
): Promise<NotesResponse> {
  const request = notesRequestSchema.parse(input);

  let complete = deps.complete;
  if (!complete) {
    const apiKey = process.env.FIREWORKS_API_KEY;
    if (!apiKey) {
      throw new NoteGenerationError('not_configured', 'Missing FIREWORKS_API_KEY');
    }
    complete = createDefaultCompleter(apiKey, process.env.FIREWORKS_BASE_URL ?? DEFAULT_BASE_URL);
  }

  const model = deps.model ?? process.env.FIREWORKS_MODEL ?? 'auto';
  const region = getRegion(request.regionId);
  let messages: ChatMessage[] = buildMessages({
    turns: request.turns,
    region,
    consultLanguage: request.consultLanguage,
    patientLanguage: request.patientLanguage,
  });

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
          name: 'consult_note',
          strict: true,
          schema: consultResultJsonSchema as Record<string, unknown>,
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
      const parsed = consultResultSchema.safeParse(json);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        throw new Error(`${issue?.path.join('.') || 'root'}: ${issue?.message || 'schema mismatch'}`);
      }

      const latencyMs = Math.round(performance.now() - started);
      const usage = completion.usage;
      return {
        result: parsed.data,
        meta: {
          servedModel: completion.model || 'auto',
          latencyMs,
          usage: {
            promptTokens: usage?.prompt_tokens ?? 0,
            completionTokens: usage?.completion_tokens ?? 0,
            totalTokens: usage?.total_tokens ?? 0,
          },
          regionId: request.regionId,
          generatedAt: new Date().toISOString(),
        },
      };
    } catch (error) {
      lastReason = error instanceof Error ? error.message : String(error);
      if (attempt === 0) {
        const retryMessages: ChatMessage[] = [...messages];
        if (raw.trim().length > 0) {
          retryMessages.push({ role: 'assistant', content: raw });
        }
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
