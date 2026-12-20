// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlanCard } from '@/components/PlanCard';
import { PipelinePane, type PipelinePaneProps } from '@/components/PipelinePane';
import { RoutingReceipt } from '@/components/RoutingReceipt';
import { UnderstandingCard } from '@/components/UnderstandingCard';
import { WriteCard } from '@/components/WriteCard';
import { PROMPT_VERSION } from '@/lib/prompts';
import type { Plan, StageMeta, Understanding } from '@/lib/types';

const understanding: Understanding = {
  languageName: 'Hindi (Hinglish)',
  languageCode: 'hi',
  intent: 'meeting',
  summary: 'Team agreed to launch on Dec 28.',
  topics: ['launch', 'pricing'],
  keyPoints: ['Launch date fixed for Dec 28'],
  people: [
    { name: 'Priya', role: 'PM' },
    { name: 'Arjun', role: null },
  ],
  decisions: ['Launch on Dec 28'],
  actionItems: [
    { task: 'Finalize pricing', owner: 'Priya', due: 'Tuesday' },
    { task: 'Fix onboarding bug', owner: null, due: null },
  ],
  questions: ['Who owns the pricing page?'],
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

const meta = (model: string, latencyMs = 800): StageMeta => ({
  servedModel: model,
  latencyMs,
  usage: { promptTokens: 100, completionTokens: 50, totalTokens: 150 },
});

describe('UnderstandingCard', () => {
  afterEach(cleanup);

  it('renders summary, intent, language, topics, decisions and action items with owner/due fallbacks', () => {
    render(<UnderstandingCard understanding={understanding} />);
    expect(screen.getByTestId('understanding-summary').textContent).toContain('launch on Dec 28');
    expect(screen.getByTestId('intent-badge').textContent).toMatch(/meeting/i);
    expect(screen.getByTestId('language-chip').textContent).toContain('Hindi');
    expect(screen.getByText('pricing')).toBeTruthy();
    expect(screen.getByText('Launch on Dec 28')).toBeTruthy();
    expect(screen.getByText('Finalize pricing')).toBeTruthy();
    expect(screen.getByText('Priya')).toBeTruthy();
    expect(screen.getByText('Tuesday')).toBeTruthy();
    expect(screen.getByText('Fix onboarding bug')).toBeTruthy();
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(2);
  });
});

describe('PlanCard', () => {
  afterEach(cleanup);

  it('renders plan title, metadata and outline', () => {
    render(<PlanCard plan={plan} />);
    expect(screen.getByTestId('plan-title').textContent).toBe('Launch Meeting Minutes');
    expect(screen.getByText(/Meeting minutes/)).toBeTruthy();
    expect(screen.getByText('Decisions')).toBeTruthy();
    expect(screen.getByText('Launch on Dec 28')).toBeTruthy();
  });
});

describe('WriteCard', () => {
  afterEach(cleanup);

  it('renders markdown, speed chip and action buttons', () => {
    render(
      <WriteCard
        text={'# Launch Minutes\n\n- Launch on Dec 28'}
        status="done"
        meta={meta('glm-5p3', 800)}
        error={null}
        onRetry={vi.fn()}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Launch Minutes' })).toBeTruthy();
    expect(screen.getByText('Document ready in 0.8s')).toBeTruthy();
    expect((screen.getByTestId('copy-button') as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByTestId('download-button') as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByTestId('print-button') as HTMLButtonElement).disabled).toBe(false);
  });

  it('shows error state with retry and keeps partial text', () => {
    const onRetry = vi.fn();
    render(
      <WriteCard
        text="# Partial"
        status="error"
        meta={null}
        error="The model service is unavailable. Please try again."
        onRetry={onRetry}
      />,
    );
    expect(screen.getByTestId('write-error').textContent).toMatch(/unavailable/i);
    expect(screen.getByRole('heading', { name: 'Partial' })).toBeTruthy();
    fireEvent.click(screen.getByTestId('retry-button'));
    expect(onRetry).toHaveBeenCalled();
  });

  it('shows a blinking cursor while streaming', () => {
    render(<WriteCard text="# Streaming" status="running" meta={null} error={null} onRetry={vi.fn()} />);
    expect(screen.getByTestId('stream-cursor')).toBeTruthy();
  });

  it('toggles markdown editing and reports text changes', () => {
    const onTextChange = vi.fn();
    render(
      <WriteCard
        text={'# Launch Minutes\n\nBody text.'}
        status="done"
        meta={meta('glm-5p3', 800)}
        error={null}
        onRetry={vi.fn()}
        onTextChange={onTextChange}
      />,
    );
    fireEvent.click(screen.getByTestId('edit-button'));
    const editor = screen.getByTestId('note-editor') as HTMLTextAreaElement;
    expect(editor.value).toBe('# Launch Minutes\n\nBody text.');
    fireEvent.change(editor, { target: { value: '# New title' } });
    expect(onTextChange).toHaveBeenCalledWith('# New title');
    fireEvent.click(screen.getByTestId('edit-button'));
    expect(screen.queryByTestId('note-editor')).toBeNull();
  });

  it('offers AI adjust actions when onAdjust is provided', () => {
    const onAdjust = vi.fn();
    render(
      <WriteCard
        text="# Launch Minutes"
        status="done"
        meta={meta('glm-5p3', 800)}
        error={null}
        onRetry={vi.fn()}
        onAdjust={onAdjust}
      />,
    );
    fireEvent.click(screen.getByTestId('adjust-shorter'));
    expect(onAdjust).toHaveBeenCalledWith(expect.stringMatching(/shorter/i));
    expect(screen.getByTestId('adjust-formal')).toBeTruthy();
    expect(screen.getByTestId('adjust-bullets')).toBeTruthy();
    expect(screen.getByTestId('adjust-grammar')).toBeTruthy();
  });

  it('shows time-to-first-words and output check chips', () => {
    const { rerender } = render(
      <WriteCard
        text="# Launch Minutes\n\nClean document body."
        status="done"
        meta={meta('glm-5p3', 1300)}
        ttftMs={420}
        outputCheck={{ ok: true, warnings: [] }}
        error={null}
        onRetry={vi.fn()}
      />,
    );
    expect(screen.getByText('First words in 0.4s')).toBeTruthy();
    expect(screen.getByTestId('output-check').textContent).toMatch(/passed/i);

    rerender(
      <WriteCard
        text="# Launch Minutes\n\nClean document body."
        status="done"
        meta={meta('glm-5p3', 1300)}
        ttftMs={420}
        outputCheck={{ ok: false, warnings: ['Unclosed code fence in markdown.'] }}
        error={null}
        onRetry={vi.fn()}
      />,
    );
    expect(screen.getByTestId('output-check').textContent).toMatch(/unclosed code fence/i);
  });
});

describe('RoutingReceipt', () => {
  afterEach(cleanup);

  it('shows each stage model, badge and totals', () => {
    render(
      <RoutingReceipt
        meta={{
          understand: meta('deepseek-ultrafast', 900),
          plan: meta('glm-5p3', 700),
          write: meta('glm-5p3', 1500),
        }}
      />,
    );
    expect(screen.getByText('Served via Nexus Auto')).toBeTruthy();
    expect(screen.getByText('deepseek-ultrafast')).toBeTruthy();
    expect(screen.getAllByText('glm-5p3').length).toBe(2);
    expect(screen.getByTestId('receipt-totals').textContent).toMatch(/450/);
    expect(screen.getByTestId('prompt-version').textContent).toContain(PROMPT_VERSION);
  });
});

describe('PipelinePane', () => {
  afterEach(cleanup);

  const baseProps = (overrides: Partial<PipelinePaneProps> = {}): PipelinePaneProps => ({
    turnsCount: 0,
    listening: false,
    running: false,
    status: { understand: 'pending', plan: 'pending', write: 'pending' },
    understanding: null,
    plan: null,
    documentText: '',
    metas: {},
    error: null,
    stale: false,
    canRun: false,
    onRun: vi.fn(),
    onRetry: vi.fn(),
    ...overrides,
  });

  it('shows all four stages and disables run when transcript is empty', () => {
    render(<PipelinePane {...baseProps()} />);
    expect(screen.getByTestId('stage-capture')).toBeTruthy();
    expect(screen.getByTestId('stage-understand')).toBeTruthy();
    expect(screen.getByTestId('stage-plan')).toBeTruthy();
    expect(screen.getByTestId('stage-write')).toBeTruthy();
    expect((screen.getByTestId('run-button') as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows only the corrected-note canvas by default and reveals process details on toggle', () => {
    render(
      <PipelinePane
        {...baseProps({
          turnsCount: 4,
          canRun: true,
          status: { understand: 'done', plan: 'done', write: 'done' },
          understanding,
          plan,
          documentText: '# Launch Minutes\n\nCorrected body.',
          metas: { understand: meta('deepseek-ultrafast'), plan: meta('glm-5p3'), write: meta('glm-5p3') },
        })}
      />,
    );
    expect(screen.getByText('Corrected body.')).toBeTruthy();
    expect(screen.getByTestId('process-details').className).toContain('hidden');
    expect(screen.getByTestId('step-write').getAttribute('data-status')).toBe('done');

    fireEvent.click(screen.getByTestId('process-toggle'));
    expect(screen.getByTestId('process-details').className).not.toContain('hidden');
    expect(screen.getByTestId('understanding-summary')).toBeTruthy();
  });

  it('shows an empty note placeholder before any note exists', () => {
    render(<PipelinePane {...baseProps()} />);
    expect(screen.getByText(/Your corrected note appears here/i)).toBeTruthy();
  });

  it('shows context summary, PII masking, live status, slow hint and timeline', () => {
    vi.useFakeTimers();
    try {
      const { rerender } = render(
        <PipelinePane
          {...baseProps({
            turnsCount: 12,
            canRun: true,
            redactionOn: true,
            piiMaskedCount: 3,
            contextSummary: 'Earlier the team agreed on a two lakh budget.',
            summaryMeta: meta('deepseek-ultrafast', 400),
            events: [
              { at: 1000, type: 'run.started' },
              { at: 1400, type: 'summarize.done', detail: 'deepseek-ultrafast' },
              { at: 2200, type: 'understand.done', detail: 'glm-5p3' },
            ],
          })}
        />,
      );
      expect(screen.getByTestId('capture-pii').textContent).toMatch(/3/);
      expect(screen.getByTestId('capture-context').textContent).toContain('two lakh budget');
      expect(screen.getByTestId('live-status').textContent).toMatch(/ready|idle|waiting/i);
      expect(screen.getByTestId('pipeline-timeline').textContent).toContain('understand.done');
      expect(screen.queryByTestId('slow-hint')).toBeNull();

      rerender(<PipelinePane {...baseProps({ turnsCount: 4, running: true, status: { understand: 'running', plan: 'pending', write: 'pending' } })} />);
      act(() => {
        vi.advanceTimersByTime(3200);
      });
      expect(screen.getByTestId('slow-hint').textContent).toMatch(/Nexus Auto/i);
      expect(screen.getByTestId('live-status').textContent).toMatch(/understanding/i);
    } finally {
      vi.useRealTimers();
    }
  });

  it('calls onRun, renders results, stale notice and ticking total timer', () => {
    vi.useFakeTimers();
    try {
      const onRun = vi.fn();
      const { rerender } = render(
        <PipelinePane
          {...baseProps({
            turnsCount: 4,
            canRun: true,
            onRun,
            status: { understand: 'done', plan: 'done', write: 'done' },
            understanding,
            plan,
            documentText: '# Launch Minutes',
            metas: { understand: meta('deepseek-ultrafast'), plan: meta('glm-5p3'), write: meta('glm-5p3') },
          })}
        />,
      );
      fireEvent.click(screen.getByTestId('run-button'));
      expect(onRun).toHaveBeenCalled();
      expect(screen.getByTestId('understanding-summary')).toBeTruthy();
      expect(screen.getByTestId('plan-title')).toBeTruthy();
      expect(screen.getByRole('heading', { name: 'Launch Minutes' })).toBeTruthy();
      expect(screen.getByTestId('routing-receipt')).toBeTruthy();

      rerender(<PipelinePane {...baseProps({ turnsCount: 4, running: true, stale: true })} />);
      expect(screen.getByTestId('stale-notice')).toBeTruthy();
      expect(screen.getByTestId('total-timer').textContent).toMatch(/0s/);
      act(() => {
        vi.advanceTimersByTime(3000);
      });
      expect(screen.getByTestId('total-timer').textContent).toMatch(/3s/);
    } finally {
      vi.useRealTimers();
    }
  });
});
