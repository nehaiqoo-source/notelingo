// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TranscriptPane, type TranscriptPaneProps } from '@/components/TranscriptPane';
import { SAMPLE_CONSULTS } from '@/lib/samples';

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

const baseProps = (overrides: Partial<TranscriptPaneProps> = {}): TranscriptPaneProps => ({
  mode: 'mic',
  turns: [],
  pasteText: '',
  interimText: '',
  listening: false,
  micSupported: true,
  micError: null,
  onToggleMic: vi.fn(),
  onAddTurn: vi.fn(),
  onUpdateTurn: vi.fn(),
  onDeleteTurn: vi.fn(),
  onLoadSample: vi.fn(),
  onPasteChange: vi.fn(),
  onModeChange: vi.fn(),
  onAudioTranscript: vi.fn(),
  ...overrides,
});

describe('TranscriptPane', () => {
  afterEach(cleanup);

  it('renders plain turns without speaker labels', () => {
    render(
      <TranscriptPane
        {...baseProps({
          turns: [
            { id: 't1', text: 'We launch Dec 28.' },
            { id: 't2', text: 'I will fix the bug.' },
          ],
        })}
      />,
    );
    expect(screen.getByDisplayValue('We launch Dec 28.')).toBeTruthy();
    expect(screen.getByDisplayValue('I will fix the bug.')).toBeTruthy();
    expect(screen.queryByText(/Speaker A|Speaker B/)).toBeNull();
  });

  it('parses pasted text into plain turns and clears the textarea', () => {
    const onAddTurn = vi.fn();
    const onPasteChange = vi.fn();
    render(
      <TranscriptPane
        {...baseProps({ mode: 'paste', pasteText: 'fever for two days\ncough at night', onAddTurn, onPasteChange })}
      />,
    );
    fireEvent.click(screen.getByTestId('add-pasted'));
    expect(onAddTurn).toHaveBeenCalledWith({ text: 'fever for two days' });
    expect(onAddTurn).toHaveBeenCalledWith({ text: 'cough at night' });
    expect(onPasteChange).toHaveBeenCalledWith('');
  });

  it('shows a consult timer while the mic is listening', () => {
    vi.useFakeTimers();
    try {
      const { rerender } = render(<TranscriptPane {...baseProps({ listening: false })} />);
      expect(screen.queryByTestId('consult-timer')).toBeNull();
      rerender(<TranscriptPane {...baseProps({ listening: true })} />);
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(screen.getByTestId('consult-timer').textContent).toMatch(/00:02/);
      rerender(<TranscriptPane {...baseProps({ listening: false })} />);
      expect(screen.getByTestId('consult-timer').textContent).toMatch(/00:02/);
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows live interim text at the end of the transcript with a caret', () => {
    render(<TranscriptPane {...baseProps({ interimText: 'hello wor' })} />);
    expect(screen.getByTestId('live-interim').textContent).toContain('hello wor');
    expect(screen.queryByText('No transcript yet.')).toBeNull();
  });

  it('shows the AI/consent disclosure notice in mic mode', () => {
    render(<TranscriptPane {...baseProps()} />);
    const notice = screen.getByTestId('consent-notice').textContent ?? '';
    expect(notice).toMatch(/AI/i);
    expect(notice).toMatch(/consent/i);
    expect(notice).toMatch(/detected automatically/i);
  });

  it('shows the mic error banner', () => {
    render(
      <TranscriptPane
        {...baseProps({ micError: 'Microphone permission was denied. Allow mic access or use Paste Transcript.' })}
      />,
    );
    expect(screen.getByTestId('mic-error').textContent).toMatch(/permission/i);
  });

  it('suggests Paste Transcript when speech recognition is unsupported', () => {
    render(<TranscriptPane {...baseProps({ micSupported: false })} />);
    expect(screen.getByTestId('mic-unsupported').textContent).toMatch(/Paste Transcript/);
  });

  it('toggles the single mic button and shows listening state', () => {
    const onToggleMic = vi.fn();
    const { rerender } = render(<TranscriptPane {...baseProps({ onToggleMic })} />);
    fireEvent.click(screen.getByTestId('mic-toggle'));
    expect(onToggleMic).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('mic-toggle').textContent).toMatch(/Start speaking/);

    rerender(<TranscriptPane {...baseProps({ onToggleMic, listening: true })} />);
    expect(screen.getByTestId('mic-toggle').textContent).toMatch(/Stop listening/);
    expect(screen.queryByTestId('mic-lang')).toBeNull();
  });

  it('transcribes an uploaded audio file and hands the text to the app', async () => {
    transcribeMock.mockReset();
    transcribeMock.mockResolvedValue('We launch on December 28. Arjun fixes the bug by Friday.');
    const onAudioTranscript = vi.fn();
    render(<TranscriptPane {...baseProps({ mode: 'upload', onAudioTranscript })} />);
    const file = new File(['fake-audio'], 'meeting.mp3', { type: 'audio/mpeg' });
    fireEvent.change(screen.getByTestId('audio-input'), { target: { files: [file] } });
    expect(screen.getByText('meeting.mp3')).toBeTruthy();
    fireEvent.click(screen.getByTestId('transcribe-button'));
    await waitFor(() =>
      expect(onAudioTranscript).toHaveBeenCalledWith(
        'We launch on December 28. Arjun fixes the bug by Friday.',
      ),
    );
    expect(transcribeMock).toHaveBeenCalledWith(file);
  });

  it('switches input modes and loads a sample', () => {
    const onModeChange = vi.fn();
    const onLoadSample = vi.fn();
    const { rerender } = render(<TranscriptPane {...baseProps({ onModeChange, onLoadSample })} />);
    fireEvent.click(screen.getByTestId('mode-paste'));
    expect(onModeChange).toHaveBeenCalledWith('paste');

    rerender(<TranscriptPane {...baseProps({ mode: 'samples', onLoadSample })} />);
    fireEvent.click(screen.getByTestId(`load-${SAMPLE_CONSULTS[0].id}`));
    expect(onLoadSample).toHaveBeenCalledWith(SAMPLE_CONSULTS[0]);
  });
});
