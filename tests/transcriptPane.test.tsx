// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TranscriptPane, type TranscriptPaneProps } from '@/components/TranscriptPane';

const baseProps = (overrides: Partial<TranscriptPaneProps> = {}): TranscriptPaneProps => ({
  mode: 'mic',
  turns: [],
  pasteText: '',
  interimText: '',
  listeningRole: null,
  micSupported: true,
  micError: null,
  onStartRole: vi.fn(),
  onStopMic: vi.fn(),
  onAddTurn: vi.fn(),
  onUpdateTurn: vi.fn(),
  onDeleteTurn: vi.fn(),
  onLoadSample: vi.fn(),
  onPasteChange: vi.fn(),
  ...overrides,
});

describe('TranscriptPane', () => {
  afterEach(cleanup);

  it('renders role-tagged turns', () => {
    render(
      <TranscriptPane
        {...baseProps({
          turns: [
            { id: 't1', role: 'doctor', text: 'How long is the fever?' },
            { id: 't2', role: 'patient', text: 'Two days' },
          ],
        })}
      />,
    );
    expect(screen.getByText('How long is the fever?')).toBeTruthy();
    expect(screen.getByText('Two days')).toBeTruthy();
    expect(screen.getAllByText(/Doctor/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Patient/).length).toBeGreaterThan(0);
  });

  it('parses pasted transcript and emits role-tagged turns', () => {
    const onAddTurn = vi.fn();
    render(
      <TranscriptPane
        {...baseProps({ mode: 'paste', pasteText: 'Doctor: fever\nPatient: 2 days', onAddTurn })}
      />,
    );
    fireEvent.click(screen.getByTestId('add-pasted'));
    expect(onAddTurn).toHaveBeenCalledWith({ role: 'doctor', text: 'fever' });
    expect(onAddTurn).toHaveBeenCalledWith({ role: 'patient', text: '2 days' });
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
    expect(screen.getByText(/Paste Transcript/)).toBeTruthy();
  });

  it('starts the mic for the pressed role', () => {
    const onStartRole = vi.fn();
    render(<TranscriptPane {...baseProps({ onStartRole })} />);
    fireEvent.click(screen.getByTestId('mic-doctor'));
    fireEvent.click(screen.getByTestId('mic-patient'));
    expect(onStartRole).toHaveBeenNthCalledWith(1, 'doctor');
    expect(onStartRole).toHaveBeenNthCalledWith(2, 'patient');
  });
});
