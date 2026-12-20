// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Home from '@/app/page';
import type { Plan, StageMeta, Understanding } from '@/lib/types';

const transcribeMock = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useAudioTranscription', () => ({
  useAudioTranscription: () => ({
    phase: 'idle',
    progress: 0,
    error: null,
    transcribe: transcribeMock,
    reset: vi.fn(),
  }),
}));

const understanding: Understanding = {
  languageName: 'English',
  languageCode: 'en',
  intent: 'meeting',
  summary: 'Team fixed the launch date.',
  topics: ['launch'],
  keyPoints: ['Launch Dec 28'],
  people: [{ name: 'Priya', role: null }],
  decisions: ['Launch on Dec 28'],
  actionItems: [{ task: 'Finalize pricing', owner: 'Priya', due: 'Tuesday' }],
  questions: [],
  tone: 'collaborative',
};

const plan: Plan = {
  title: 'Launch Meeting Minutes',
  documentType: 'Meeting minutes',
  audience: 'Team',
  language: 'English',
  tone: 'professional',
  outline: [{ heading: 'Decisions', points: ['Launch Dec 28'] }],
};

const meta = (model: string, latencyMs = 800): StageMeta => ({
  servedModel: model,
  latencyMs,
  usage: { promptTokens: 100, completionTokens: 50, totalTokens: 150 },
});

const jsonRes = (status: number, body: unknown) =>
  Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response);

const encoder = new TextEncoder();
const ndjsonRes = (events: unknown[]) => {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const event of events) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      controller.close();
    },
  });
  return Promise.resolve(new Response(stream, { status: 200 }));
};

function standardFetch(overrides?: {
  write?: () => Promise<Response>;
  summarize?: () => Promise<Response>;
}) {
  const calls: { url: string; body: Record<string, unknown>; signal: AbortSignal | null }[] = [];
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    calls.push({ url: String(url), body, signal: init?.signal ?? null });
    if (String(url).includes('/api/summarize')) {
      if (overrides?.summarize) return overrides.summarize();
      return jsonRes(200, { summary: 'Earlier summary text.', meta: meta('glm-5p3', 300) });
    }
    if (String(url).includes('/api/understand')) {
      return jsonRes(200, { understanding, meta: meta('deepseek-ultrafast', 900) });
    }
    if (String(url).includes('/api/plan')) {
      return jsonRes(200, { plan, meta: meta('glm-5p3', 700) });
    }
    if (String(url).includes('/api/write')) {
      if (overrides?.write) return overrides.write();
      return ndjsonRes([
        { type: 'delta', text: '# Launch Minutes\n\n' },
        { type: 'delta', text: 'Document body sentence.' },
        { type: 'meta', meta: meta('glm-5p3', 1200) },
      ]);
    }
    return jsonRes(404, { error: 'not found' });
  });
  vi.stubGlobal('fetch', fetchMock);
  return { fetchMock, calls };
}

class FakeRecognition {
  static instances: FakeRecognition[] = [];
  lang = '';
  continuous = false;
  interimResults = false;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  constructor() {
    FakeRecognition.instances.push(this);
  }
}

const speechEvent = (transcript: string, isFinal: boolean) => ({
  resultIndex: 0,
  results: [Object.assign([{ transcript }], { isFinal })],
});

async function loadSampleAndRun() {
  fireEvent.click(screen.getByTestId('mode-samples'));
  fireEvent.click(screen.getByTestId('load-en-product-meeting'));
  fireEvent.click(screen.getByTestId('run-button'));
}

describe('Home page', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });
  afterEach(() => {
    cleanup();
    delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    FakeRecognition.instances = [];
  });

  it('disables the run button on empty transcript and enables after loading a sample', () => {
    render(<Home />);
    expect((screen.getByTestId('run-button') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('mode-samples'));
    fireEvent.click(screen.getByTestId('load-en-product-meeting'));
    expect((screen.getByTestId('run-button') as HTMLButtonElement).disabled).toBe(false);
  });

  it('runs understand, plan and write in order and shows every stage output', async () => {
    const { calls } = standardFetch();
    render(<Home />);
    await loadSampleAndRun();

    await screen.findByText('Document body sentence.');
    expect(calls.map((c) => c.url)).toEqual(['/api/understand', '/api/plan', '/api/write']);
    expect(screen.getByTestId('understanding-summary').textContent).toContain('launch date');
    expect(screen.getByTestId('plan-title').textContent).toBe('Launch Meeting Minutes');
    expect(screen.getByTestId('routing-receipt')).toBeTruthy();
    expect(screen.getByText('Document ready in 1.2s')).toBeTruthy();
  });

  it('changing template after a run reuses understanding and only calls plan and write', async () => {
    const { calls } = standardFetch();
    render(<Home />);
    await loadSampleAndRun();
    await screen.findByText('Document body sentence.');

    fireEvent.change(screen.getByTestId('template-select'), { target: { value: 'email' } });
    await waitFor(() => expect(calls.filter((c) => c.url === '/api/write')).toHaveLength(2));

    expect(calls.filter((c) => c.url === '/api/understand')).toHaveLength(1);
    expect(calls.filter((c) => c.url === '/api/plan')).toHaveLength(2);
    const secondPlan = calls.filter((c) => c.url === '/api/plan')[1];
    expect(secondPlan.body.templateId).toBe('email');
    expect(secondPlan.body.understanding).toMatchObject({ intent: 'meeting' });
  });

  it('changing output language after a run regenerates with the new language', async () => {
    const { calls } = standardFetch();
    render(<Home />);
    await loadSampleAndRun();
    await screen.findByText('Document body sentence.');

    fireEvent.change(screen.getByTestId('output-language-select'), { target: { value: 'hi' } });
    await waitFor(() => expect(calls.filter((c) => c.url === '/api/plan')).toHaveLength(2));
    const secondPlan = calls.filter((c) => c.url === '/api/plan')[1];
    expect(secondPlan.body.outputLanguage).toBe('hi');
    expect(calls.filter((c) => c.url === '/api/understand')).toHaveLength(1);
  });

  it('ignores stale stream output after a newer run starts', async () => {
    let firstWriteController: ReadableStreamDefaultController<Uint8Array> | null = null;
    let writeCount = 0;
    standardFetch({
      write: () => {
        writeCount += 1;
        if (writeCount === 1) {
          const stream = new ReadableStream<Uint8Array>({
            start(controller) {
              firstWriteController = controller;
            },
          });
          return Promise.resolve(new Response(stream, { status: 200 }));
        }
        return ndjsonRes([
          { type: 'delta', text: 'Second run document.' },
          { type: 'meta', meta: meta('glm-5p3', 600) },
        ]);
      },
    });
    render(<Home />);
    await loadSampleAndRun();
    await waitFor(() => expect(firstWriteController).not.toBeNull());

    fireEvent.change(screen.getByTestId('template-select'), { target: { value: 'actions' } });
    await screen.findByText('Second run document.');

    await act(async () => {
      firstWriteController?.enqueue(encoder.encode(JSON.stringify({ type: 'delta', text: 'Old run document.' }) + '\n'));
      firstWriteController?.enqueue(
        encoder.encode(JSON.stringify({ type: 'meta', meta: meta('old-model', 9999) }) + '\n'),
      );
      firstWriteController?.close();
      await Promise.resolve();
    });

    expect(screen.getByText('Second run document.')).toBeTruthy();
    expect(screen.queryByText('Old run document.')).toBeNull();
    expect(screen.queryByText('old-model')).toBeNull();
  });

  it('shows a write error with retry, keeps partial text and retries plan+write', async () => {
    let writeCount = 0;
    const { calls } = standardFetch({
      write: () => {
        writeCount += 1;
        if (writeCount === 1) {
          return ndjsonRes([
            { type: 'delta', text: '# Partial heading' },
            { type: 'error', error: 'The model service is unavailable. Please try again.' },
          ]);
        }
        return ndjsonRes([
          { type: 'delta', text: '# Recovered document' },
          { type: 'meta', meta: meta('glm-5p3', 500) },
        ]);
      },
    });
    render(<Home />);
    await loadSampleAndRun();

    await waitFor(() => expect(screen.getByTestId('write-error').textContent).toMatch(/unavailable/i));
    expect(screen.getByRole('heading', { name: 'Partial heading' })).toBeTruthy();

    fireEvent.click(screen.getByTestId('retry-button'));
    await screen.findByRole('heading', { name: 'Recovered document' });
    expect(calls.filter((c) => c.url === '/api/understand')).toHaveLength(1);
    expect(calls.filter((c) => c.url === '/api/plan')).toHaveLength(2);
    expect(calls.filter((c) => c.url === '/api/write')).toHaveLength(2);
  });

  it('refreshes understanding instead of reusing it when the transcript changed after a run', async () => {
    const { calls } = standardFetch();
    render(<Home />);
    await loadSampleAndRun();
    await screen.findByText('Document body sentence.');

    const firstTurn = screen.getAllByTestId(/^turn-text-/)[0] as HTMLTextAreaElement;
    fireEvent.change(firstTurn, { target: { value: 'Changed text' } });
    expect(screen.getByTestId('stale-notice')).toBeTruthy();

    fireEvent.change(screen.getByTestId('template-select'), { target: { value: 'email' } });
    await waitFor(() => expect(calls.filter((c) => c.url === '/api/write')).toHaveLength(2));
    await waitFor(() =>
      expect(screen.getByTestId('stage-write').getAttribute('data-status')).toBe('done'),
    );

    expect(calls.filter((c) => c.url === '/api/understand')).toHaveLength(2);
    expect(calls.filter((c) => c.url === '/api/plan')).toHaveLength(2);
    const secondPlan = calls.filter((c) => c.url === '/api/plan')[1];
    expect(secondPlan.body.templateId).toBe('email');
    expect(screen.queryByTestId('stale-notice')).toBeNull();
  });

  it('treats a write stream ending without meta as an interrupted stream', async () => {
    standardFetch({ write: () => ndjsonRes([{ type: 'delta', text: '# Partial without meta' }]) });
    render(<Home />);
    await loadSampleAndRun();

    await waitFor(() => expect(screen.getByTestId('write-error').textContent).toMatch(/interrupted/i));
    expect(screen.getByRole('heading', { name: 'Partial without meta' })).toBeTruthy();
    expect(screen.getByTestId('retry-button')).toBeTruthy();
  });

  it('reassembles multi-byte UTF-8 and NDJSON lines split across chunks', async () => {
    const lines = [
      JSON.stringify({ type: 'delta', text: 'नमस्ते ' }) + '\n',
      JSON.stringify({ type: 'delta', text: 'world' }) + '\n',
      JSON.stringify({ type: 'meta', meta: meta('glm-5p3', 500) }) + '\n',
    ];
    const bytes = encoder.encode(lines.join(''));
    const hindiStart = encoder.encode(lines[0].slice(0, lines[0].indexOf('न'))).length;
    const cuts = [5, hindiStart + 1, bytes.length - 3];
    const chunks: Uint8Array[] = [];
    let prev = 0;
    for (const cut of cuts) {
      chunks.push(bytes.slice(prev, cut));
      prev = cut;
    }
    chunks.push(bytes.slice(prev));

    standardFetch({
      write: () =>
        Promise.resolve(
          new Response(
            new ReadableStream<Uint8Array>({
              start(controller) {
                for (const chunk of chunks) controller.enqueue(chunk);
                controller.close();
              },
            }),
            { status: 200 },
          ),
        ),
    });
    render(<Home />);
    await loadSampleAndRun();

    await screen.findByText('नमस्ते world');
    expect(screen.getByText('Document ready in 0.5s')).toBeTruthy();
  });

  it('redacts PII before sending when the toggle is on', async () => {
    const { calls } = standardFetch();
    render(<Home />);
    fireEvent.click(screen.getByTestId('mode-paste'));
    fireEvent.change(screen.getByTestId('paste-input'), {
      target: { value: 'Priya: mail priya@example.com or call 9876543210 about the launch.' },
    });
    fireEvent.click(screen.getByTestId('add-pasted'));
    fireEvent.click(screen.getByTestId('pii-toggle'));
    fireEvent.click(screen.getByTestId('run-button'));
    await screen.findByText('Document body sentence.');

    const understandCall = calls.find((c) => c.url === '/api/understand')!;
    const sentText = (understandCall.body.turns as { text: string }[])[0].text;
    expect(sentText).toContain('[EMAIL]');
    expect(sentText).toContain('[PHONE]');
    expect(sentText).not.toContain('priya@example.com');
    expect(sentText).not.toContain('9876543210');
    expect(screen.getByTestId('capture-pii').textContent).toMatch(/2/);
  });


  it('summarizes older turns of a long transcript and passes the summary through', async () => {
    const { calls } = standardFetch();
    render(<Home />);
    fireEvent.click(screen.getByTestId('mode-paste'));
    const longText = ['a'.repeat(6000), 'b'.repeat(6000), 'c'.repeat(6000)].join('\n');
    fireEvent.change(screen.getByTestId('paste-input'), { target: { value: longText } });
    fireEvent.click(screen.getByTestId('add-pasted'));
    fireEvent.click(screen.getByTestId('run-button'));
    await screen.findByText('Document body sentence.');

    expect(calls.map((c) => c.url)).toEqual([
      '/api/summarize',
      '/api/understand',
      '/api/plan',
      '/api/write',
    ]);
    const summarizeCall = calls[0];
    expect((summarizeCall.body.turns as unknown[]).length).toBe(1);
    const understandCall = calls[1];
    expect((understandCall.body.turns as unknown[]).length).toBe(2);
    expect(understandCall.body.contextSummary).toBe('Earlier summary text.');
    expect(screen.getByTestId('capture-context').textContent).toContain('Earlier summary text.');
  });

  it('falls back to recent turns with a warning when summarization fails', async () => {
    const { calls } = standardFetch({
      summarize: () => jsonRes(502, { error: 'The model service is unavailable. Please try again.' }),
    });
    render(<Home />);
    fireEvent.click(screen.getByTestId('mode-paste'));
    const longText = ['a'.repeat(6000), 'b'.repeat(6000), 'c'.repeat(6000)].join('\n');
    fireEvent.change(screen.getByTestId('paste-input'), { target: { value: longText } });
    fireEvent.click(screen.getByTestId('add-pasted'));
    fireEvent.click(screen.getByTestId('run-button'));
    await screen.findByText('Document body sentence.');

    expect(screen.getByTestId('context-warning').textContent).toMatch(/recent transcript/i);
    const understandCall = calls.find((c) => c.url === '/api/understand')!;
    expect(understandCall.body.contextSummary).toBeUndefined();
  });

  it('aborts the previous run when a newer run starts', async () => {
    let firstWriteController: ReadableStreamDefaultController<Uint8Array> | null = null;
    let writeCount = 0;
    const { calls } = standardFetch({
      write: () => {
        writeCount += 1;
        if (writeCount === 1) {
          return Promise.resolve(
            new Response(
              new ReadableStream<Uint8Array>({
                start(controller) {
                  firstWriteController = controller;
                },
              }),
              { status: 200 },
            ),
          );
        }
        return ndjsonRes([
          { type: 'delta', text: 'Second run document.' },
          { type: 'meta', meta: meta('glm-5p3', 600) },
        ]);
      },
    });
    render(<Home />);
    await loadSampleAndRun();
    await waitFor(() => expect(firstWriteController).not.toBeNull());

    fireEvent.change(screen.getByTestId('template-select'), { target: { value: 'actions' } });
    await screen.findByText('Second run document.');

    const firstWriteCall = calls.find((c) => c.url === '/api/write')!;
    expect(firstWriteCall.signal?.aborted).toBe(true);
    try {
      firstWriteController?.close();
    } catch {
      // already cancelled
    }
  });

  it('shows output-check result and pipeline timeline after a run', async () => {
    standardFetch({
      write: () =>
        ndjsonRes([
          { type: 'delta', text: 'As an AI language model, I cannot help with that request.' },
          { type: 'meta', meta: meta('glm-5p3', 500) },
        ]),
    });
    render(<Home />);
    await loadSampleAndRun();
    await waitFor(() => expect(screen.getByTestId('output-check').textContent).toMatch(/meta/i));
    const timeline = screen.getByTestId('pipeline-timeline').textContent ?? '';
    expect(timeline).toContain('run.started');
    expect(timeline).toContain('understand.done');
    expect(timeline).toContain('plan.done');
    expect(timeline).toContain('write.done');
    expect(screen.getByTestId('live-status').textContent).toMatch(/ready/i);
  });

  it('saves completed notes in the sidebar, supports new note and restoring a note', async () => {
    standardFetch();
    render(<Home />);
    await loadSampleAndRun();
    await screen.findByText('Document body sentence.');

    const list = screen.getByTestId('notes-list');
    expect(list.textContent).toContain('Launch Meeting Minutes');

    fireEvent.click(screen.getByTestId('new-note'));
    expect(screen.queryByText('Document body sentence.')).toBeNull();
    expect((screen.getByTestId('run-button') as HTMLButtonElement).disabled).toBe(true);

    const noteButton = list.querySelector('button') as HTMLButtonElement;
    fireEvent.click(noteButton);
    expect(screen.getByText('Document body sentence.')).toBeTruthy();
    expect(screen.getByTestId('stage-write').getAttribute('data-status')).toBe('done');
  });

  it('adjusts the document with AI by re-running only the write stage', async () => {
    let writeCount = 0;
    const { calls } = standardFetch({
      write: () => {
        writeCount += 1;
        if (writeCount === 1) {
          return ndjsonRes([
            { type: 'delta', text: '# Launch Minutes\n\nDocument body sentence.' },
            { type: 'meta', meta: meta('glm-5p3', 1200) },
          ]);
        }
        return ndjsonRes([
          { type: 'delta', text: '# Short version\n\nShort document.' },
          { type: 'meta', meta: meta('glm-5p3', 600) },
        ]);
      },
    });
    render(<Home />);
    await loadSampleAndRun();
    await screen.findByText('Document body sentence.');

    fireEvent.click(screen.getByTestId('adjust-shorter'));
    await screen.findByText('Short document.');

    expect(calls.filter((c) => c.url === '/api/understand')).toHaveLength(1);
    expect(calls.filter((c) => c.url === '/api/plan')).toHaveLength(1);
    const writes = calls.filter((c) => c.url === '/api/write');
    expect(writes).toHaveLength(2);
    expect(String(writes[1].body.adjustment)).toMatch(/shorter/i);
  });

  it('lets the user edit the generated note inline', async () => {
    standardFetch();
    render(<Home />);
    await loadSampleAndRun();
    await screen.findByText('Document body sentence.');

    fireEvent.click(screen.getByTestId('edit-button'));
    fireEvent.change(screen.getByTestId('note-editor'), {
      target: { value: '# Edited Title\n\nEdited body text.' },
    });
    fireEvent.click(screen.getByTestId('edit-button'));
    expect(screen.getByRole('heading', { name: 'Edited Title' })).toBeTruthy();
    expect(screen.getByText('Edited body text.')).toBeTruthy();
  });

  it('drives the living-portrait assistant with pipeline states', async () => {
    const react = vi.fn();
    (window as unknown as Record<string, unknown>).__minaReact = react;
    try {
      standardFetch();
      render(<Home />);
      await loadSampleAndRun();
      await screen.findByText('Document body sentence.');
      const states = react.mock.calls.map((c) => c[0]);
      expect(states).toContain('done');
      expect(screen.getByTestId('assistant-status').textContent).toMatch(/done/i);
    } finally {
      delete (window as unknown as Record<string, unknown>).__minaReact;
    }
  });

  it('streams live interim text below the transcript while speaking', async () => {
    (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
    standardFetch();
    render(<Home />);
    fireEvent.click(screen.getByTestId('mic-toggle'));
    const rec = FakeRecognition.instances[0];

    act(() => rec.onresult?.(speechEvent('We will launch', false)));
    expect(screen.getByTestId('live-interim').textContent).toContain('We will launch');

    act(() => rec.onresult?.(speechEvent('We will launch on December 28.', true)));
    expect(screen.queryByTestId('live-interim')).toBeNull();
    expect(await screen.findByDisplayValue('We will launch on December 28.')).toBeTruthy();
  });

  it('auto-writes the corrected note when the mic is stopped', async () => {
    (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
    const { calls } = standardFetch();
    render(<Home />);
    fireEvent.click(screen.getByTestId('mic-toggle'));
    const rec = FakeRecognition.instances[0];
    act(() => rec.onresult?.(speechEvent('We will launch on December 28.', true)));
    await screen.findByDisplayValue('We will launch on December 28.');

    fireEvent.click(screen.getByTestId('mic-toggle'));
    await screen.findByText('Document body sentence.');
    expect(calls.map((c) => c.url)).toEqual(['/api/understand', '/api/plan', '/api/write']);
  });

  it('auto-writes the corrected note after a silence pause while listening', async () => {
    (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
    const { calls } = standardFetch();
    render(<Home />);
    fireEvent.click(screen.getByTestId('mic-toggle'));
    const rec = FakeRecognition.instances[0];
    act(() => rec.onresult?.(speechEvent('We will launch on December 28.', true)));
    await screen.findByDisplayValue('We will launch on December 28.');

    await waitFor(() => expect(calls.some((c) => c.url === '/api/understand')).toBe(true), {
      timeout: 4000,
    });
    await screen.findByText('Document body sentence.');
    expect(calls.filter((c) => c.url === '/api/understand')).toHaveLength(1);
  });

  it('transcribes an uploaded audio file and auto-writes the corrected note', async () => {
    transcribeMock.mockReset();
    transcribeMock.mockResolvedValue('We launch on December 28. Arjun fixes the bug by Friday.');
    const { calls } = standardFetch();
    render(<Home />);
    fireEvent.click(screen.getByTestId('mode-upload'));
    const file = new File(['fake-audio'], 'meeting.mp3', { type: 'audio/mpeg' });
    fireEvent.change(screen.getByTestId('audio-input'), { target: { files: [file] } });
    fireEvent.click(screen.getByTestId('transcribe-button'));

    await screen.findByDisplayValue('We launch on December 28.');
    expect(screen.getByDisplayValue('Arjun fixes the bug by Friday.')).toBeTruthy();
    await screen.findByText('Document body sentence.');
    expect(calls.map((c) => c.url)).toEqual(['/api/understand', '/api/plan', '/api/write']);
  });

  it('shows a stale notice after a turn is edited post-run', async () => {
    standardFetch();
    render(<Home />);
    await loadSampleAndRun();
    await screen.findByText('Document body sentence.');
    expect(screen.queryByTestId('stale-notice')).toBeNull();

    const firstTurn = screen.getAllByTestId(/^turn-text-/)[0] as HTMLTextAreaElement;
    fireEvent.change(firstTurn, { target: { value: 'Changed text' } });
    expect(screen.getByTestId('stale-notice')).toBeTruthy();
  });
});
