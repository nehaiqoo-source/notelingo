import { NextResponse } from 'next/server';
import { generateConsultNote, NoteGenerationError } from '@/lib/fireworks';
import { notesRequestSchema } from '@/lib/schema';

export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = notesRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Invalid request',
        details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      },
      { status: 400 },
    );
  }

  if (!process.env.FIREWORKS_API_KEY) {
    return NextResponse.json(
      { error: 'Server not configured: missing FIREWORKS_API_KEY' },
      { status: 500 },
    );
  }

  try {
    const response = await generateConsultNote(parsed.data);
    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    if (error instanceof NoteGenerationError) {
      const message =
        error.code === 'invalid_output'
          ? 'The model returned an invalid note. Please try again.'
          : error.code === 'not_configured'
            ? 'Server not configured: missing FIREWORKS_API_KEY'
            : 'The model service is unavailable. Please try again.';
      return NextResponse.json({ error: message }, { status: error.code === 'not_configured' ? 500 : 502 });
    }
    return NextResponse.json({ error: 'Unexpected server error' }, { status: 500 });
  }
}
