import { NextResponse } from 'next/server';
import { NoteGenerationError, streamDocument } from '@/lib/fireworks';
import {
  friendlyGenerationMessage,
  parseJsonBody,
  requireApiKey,
  validationErrorResponse,
} from '@/lib/http';
import { writeRequestSchema } from '@/lib/schema';

// Allow slow Fireworks routes (e.g. summarization) on Vercel serverless functions.
export const maxDuration = 60;

export async function POST(request: Request): Promise<NextResponse> {
  const parsedBody = await parseJsonBody(request);
  if (!parsedBody.ok) return parsedBody.response;

  const parsed = writeRequestSchema.safeParse(parsedBody.body);
  if (!parsed.success) return validationErrorResponse(parsed.error.issues);

  const keyError = requireApiKey();
  if (keyError) return keyError;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const safeEnqueue = (line: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(line));
        } catch {
          closed = true;
        }
      };

      try {
        for await (const event of streamDocument(parsed.data)) {
          if (request.signal.aborted) break;
          safeEnqueue(`${JSON.stringify(event)}\n`);
        }
      } catch (error) {
        if (!request.signal.aborted) {
          const message =
            error instanceof NoteGenerationError
              ? friendlyGenerationMessage(error)
              : 'Unexpected server error';
          safeEnqueue(`${JSON.stringify({ type: 'error', error: message })}\n`);
        }
      } finally {
        if (!closed) {
          try {
            controller.close();
          } catch {
            // stream was cancelled by the client
          }
        }
      }
    },
    cancel() {
      // Client cancelled the stream (e.g. a newer run started) — the for-await loop is torn down.
    },
  });

  return new NextResponse(stream, {
    status: 200,
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-cache',
    },
  });
}
