// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import NotesAssistant from '@/components/NotesAssistant';

type MinaWindow = {
  __faceEngine?: boolean;
  __minaReact?: (state: string) => void;
  __minaSpeak?: () => void;
};

describe('NotesAssistant', () => {
  afterEach(() => {
    cleanup();
    const w = window as unknown as MinaWindow;
    delete w.__minaReact;
    delete w.__minaSpeak;
    delete w.__faceEngine;
    document.querySelectorAll('script[data-living-portrait]').forEach((s) => s.remove());
  });

  it('renders the living-portrait markup and injects the engine script once', () => {
    render(<NotesAssistant />);
    expect(document.getElementById('magnetWrap')).toBeTruthy();
    expect(document.getElementById('faceGl')).toBeTruthy();
    expect(document.querySelectorAll('script[data-living-portrait]')).toHaveLength(1);
  });

  it('pushes mood states and speech pulses to the engine', () => {
    const w = window as unknown as MinaWindow;
    const react = vi.fn();
    const speak = vi.fn();
    w.__minaReact = react;
    w.__minaSpeak = speak;

    const { rerender } = render(<NotesAssistant state="listening" speakTick={0} />);
    expect(react).toHaveBeenCalledWith('listening');

    rerender(<NotesAssistant state="thinking" speakTick={0} />);
    expect(react).toHaveBeenLastCalledWith('thinking');

    rerender(<NotesAssistant state="thinking" speakTick={1} />);
    expect(speak).toHaveBeenCalledTimes(1);

    rerender(<NotesAssistant state="writing" speakTick={2} />);
    expect(react).toHaveBeenLastCalledWith('writing');
    expect(speak).toHaveBeenCalledTimes(2);

    rerender(<NotesAssistant state="done" speakTick={2} />);
    expect(react).toHaveBeenLastCalledWith('done');

    rerender(<NotesAssistant state="error" speakTick={2} />);
    expect(react).toHaveBeenLastCalledWith('error');
  });
});
