// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TranscriptPane, type TranscriptPaneProps } from '@/components/TranscriptPane';
import { SAMPLE_CONSULTS } from '@/lib/samples';

const baseProps = (overrides: Partial<TranscriptPaneProps> = {}): TranscriptPaneProps => ({
  mode: 'mic',
  turns: [],
  pasteText: '',
  interimText: '',
  listeningRole: null,
  micSupported: true,
  micError: null,
  micLanguage: 'en-US',
  onStartRole: vi.fn(),
  onStopMic: vi.fn(),
  onAddTurn: vi.fn(),
  onUpdateTurn: vi.fn(),
  onDeleteTurn: vi.fn(),
  onLoadSample: vi.fn(),
  onPasteChange: vi.fn(),
  onMicLanguageChange: vi.fn(),
  onModeChange: vi.fn(),
  ...overrides,
});

describe('TranscriptPane', () => {
  afterEach(cleanup);

  it('renders speaker-tagged turns', () => {
    render(
      <TranscriptPane
        {...baseProps({
          turns: [
            { id: 't1', speaker: 'Priya', text: 'We launch Dec 28.' },
            { id: 't2', speaker: 'Arjun', text: 'I will fix the bug.' },
          ],
        })}
      />,
    );
    expect(screen.getByText('Priya')).toBeTruthy();
    expect(screen.getByText('Arjun')).toBeTruthy();
    expect(screen.getByDisplayValue('We launch Dec 28.')).toBeTruthy();
  });

  it('parses pasted transcript, emits speaker-tagged turns and clears the textarea', () => {
    const onAddTurn = vi.fn();
    const onPasteChange = vi.fn();
    render(
      <TranscriptPane
        {...baseProps({
          mode: 'paste',
          pasteText: 'Priya: fever\nSpeaker B: 2 days',
          onAddTurn,
          onPasteChange,
        })}
      />,
    );
    fireEvent.click(screen.getByTestId('add-pasted'));
    expect(onAddTurn).toHaveBeenCalledWith({ speaker: 'Priya', text: 'fever' });
    expect(onAddTurn).toHaveBeenCalledWith({ speaker: 'Speaker B', text: '2 days' });
    expect(onPasteChange).toHaveBeenCalledWith('');
  });

  it('shows a consult timer while the mic is listening', () => {
    vi.useFakeTimers();
    try {
      const { rerender } = render(<TranscriptPane {...baseProps({ listeningRole: null })} />);
      expect(screen.queryByTestId('consult-timer')).toBeNull();
      rerender(<TranscriptPane {...baseProps({ listeningRole: 'a' })} />);
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(screen.getByTestId('consult-timer').textContent).toMatch(/00:02/);
      rerender(<TranscriptPane {...baseProps({ listeningRole: null })} />);
      expect(screen.getByTestId('consult-timer').textContent).toMatch(/00:02/);
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows the AI/consent disclosure notice in mic mode', () => {
    render(<TranscriptPane {...baseProps()} />);
    const notice = screen.getByTestId('consent-notice').textContent ?? '';
    expect(notice).toMatch(/AI/i);
    expect(notice).toMatch(/consent/i);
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

  it('starts the mic for the pressed speaker and changes mic language', () => {
    const onStartRole = vi.fn();
    const onMicLanguageChange = vi.fn();
    render(<TranscriptPane {...baseProps({ onStartRole, onMicLanguageChange })} />);
    fireEvent.click(screen.getByTestId('mic-a'));
    fireEvent.click(screen.getByTestId('mic-b'));
    expect(onStartRole).toHaveBeenNthCalledWith(1, 'a');
    expect(onStartRole).toHaveBeenNthCalledWith(2, 'b');
    fireEvent.change(screen.getByTestId('mic-lang'), { target: { value: 'hi-IN' } });
    expect(onMicLanguageChange).toHaveBeenCalledWith('hi-IN');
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
