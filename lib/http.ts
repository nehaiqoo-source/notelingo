import { NextResponse } from 'next/server';
import { NoteGenerationError } from './fireworks';

export function friendlyGenerationMessage(error: NoteGenerationError): string {
  if (error.code === 'invalid_output') {
    return 'The model returned an invalid result. Please try again.';
  }
  if (error.code === 'upstream') {
    return 'The model service is unavailable. Please try again.';
  }
  return 'Server not configured: missing FIREWORKS_API_KEY';
}

export function generationErrorResponse(error: unknown): NextResponse {
  if (error instanceof NoteGenerationError) {
    return NextResponse.json(
      { error: friendlyGenerationMessage(error) },
      { status: error.code === 'not_configured' ? 500 : 502 },
    );
  }
  return NextResponse.json({ error: 'Unexpected server error' }, { status: 500 });
}

export function requireApiKey(): NextResponse | null {
  if (!process.env.FIREWORKS_API_KEY) {
    return NextResponse.json(
      { error: 'Server not configured: missing FIREWORKS_API_KEY' },
      { status: 500 },
    );
  }
  return null;
}

export async function parseJsonBody(
  request: Request,
): Promise<{ ok: true; body: unknown } | { ok: false; response: NextResponse }> {
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 }),
    };
  }
}

export function validationErrorResponse(
  issues: { path: PropertyKey[]; message: string }[],
): NextResponse {
  return NextResponse.json(
    {
      error: 'Invalid request',
      details: issues.map((i) => `${i.path.map(String).join('.')}: ${i.message}`),
    },
    { status: 400 },
  );
}
