import { NextResponse } from 'next/server';
import { NoteGenerationError, streamDocument } from '@/lib/fireworks';
import {
  friendlyGenerationMessage,
  parseJsonBody,
  requireApiKey,
  validationErrorResponse,
} from '@/lib/http';
import { writeRequestSchema } from '@/lib/schema';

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
      try {
        for await (const event of streamDocument(parsed.data)) {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        }
      } catch (error) {
        console.error('[api/write] stream failed:', error instanceof Error ? error.message : error);
        const message =
          error instanceof NoteGenerationError
            ? friendlyGenerationMessage(error)
            : 'Unexpected server error';
        controller.enqueue(encoder.encode(`${JSON.stringify({ type: 'error', error: message })}\n`));
      } finally {
        controller.close();
      }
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
