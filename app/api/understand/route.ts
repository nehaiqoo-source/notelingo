import { NextResponse } from 'next/server';
import { generateUnderstanding } from '@/lib/fireworks';
import {
  generationErrorResponse,
  parseJsonBody,
  requireApiKey,
  validationErrorResponse,
} from '@/lib/http';
import { understandRequestSchema } from '@/lib/schema';

// Allow slow Fireworks routes (e.g. summarization) on Vercel serverless functions.
export const maxDuration = 60;

export async function POST(request: Request): Promise<NextResponse> {
  const parsedBody = await parseJsonBody(request);
  if (!parsedBody.ok) return parsedBody.response;

  const parsed = understandRequestSchema.safeParse(parsedBody.body);
  if (!parsed.success) return validationErrorResponse(parsed.error.issues);

  const keyError = requireApiKey();
  if (keyError) return keyError;

  try {
    const response = await generateUnderstanding(parsed.data);
    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    return generationErrorResponse(error);
  }
}
