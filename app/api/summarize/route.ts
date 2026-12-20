import { NextResponse } from 'next/server';
import { summarizeTranscript } from '@/lib/fireworks';
import {
  generationErrorResponse,
  parseJsonBody,
  requireApiKey,
  validationErrorResponse,
} from '@/lib/http';
import { summarizeRequestSchema } from '@/lib/schema';

export async function POST(request: Request): Promise<NextResponse> {
  const parsedBody = await parseJsonBody(request);
  if (!parsedBody.ok) return parsedBody.response;

  const parsed = summarizeRequestSchema.safeParse(parsedBody.body);
  if (!parsed.success) return validationErrorResponse(parsed.error.issues);

  const keyError = requireApiKey();
  if (keyError) return keyError;

  try {
    const response = await summarizeTranscript(parsed.data);
    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    return generationErrorResponse(error);
  }
}
