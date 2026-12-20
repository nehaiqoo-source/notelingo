// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';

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

const resultEvent = (transcript: string, isFinal: boolean) => ({
  resultIndex: 0,
  results: [Object.assign([{ transcript }], { isFinal })],
});

describe('useSpeechRecognition', () => {
  afterEach(() => {
    cleanup();
    FakeRecognition.instances = [];
    delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
  });

  it('reports unsupported when constructor is missing', () => {
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-US', onFinal: vi.fn() }));
    expect(result.current.supported).toBe(false);
  });

  it('emits final and interim text and tracks listening state', () => {
    (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
    const onFinal = vi.fn();
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'hi-IN', onFinal }));
    act(() => result.current.start());
    const rec = FakeRecognition.instances[0];
    expect(rec.lang).toBe('hi-IN');
    expect(rec.continuous).toBe(true);
    expect(rec.interimResults).toBe(true);
    expect(result.current.listening).toBe(true);

    act(() => rec.onresult?.(resultEvent('bukhar hai', false)));
    expect(result.current.interimText).toBe('bukhar hai');

    act(() => rec.onresult?.(resultEvent('do din se', true)));
    expect(onFinal).toHaveBeenCalledWith('do din se');
    expect(result.current.listening).toBe(true);
  });

  it('stops when stop() is called', () => {
    (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-US', onFinal: vi.fn() }));
    act(() => result.current.start());
    act(() => result.current.stop());
    expect(result.current.listening).toBe(false);
    expect(FakeRecognition.instances[0].stop).toHaveBeenCalled();
  });

  it('maps permission errors to a friendly message', () => {
    (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-US', onFinal: vi.fn() }));
    act(() => result.current.start());
    act(() => FakeRecognition.instances[0].onerror?.({ error: 'not-allowed' }));
    expect(result.current.error).toMatch(/permission/i);
    expect(result.current.listening).toBe(false);
  });

  it('stops on fatal audio-capture error and does not restart on end', () => {
    (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-US', onFinal: vi.fn() }));
    act(() => result.current.start());
    const rec = FakeRecognition.instances[0];
    act(() => rec.onerror?.({ error: 'audio-capture' }));
    expect(result.current.error).toMatch(/microphone/i);
    expect(result.current.listening).toBe(false);
    rec.start.mockClear();
    act(() => rec.onend?.());
    expect(rec.start).not.toHaveBeenCalled();
    expect(FakeRecognition.instances).toHaveLength(1);
  });

  it('reports an error if recognition.start throws', () => {
    class ThrowingRecognition extends FakeRecognition {
      start = vi.fn(() => {
        throw new Error('boom');
      });
    }
    (window as unknown as Record<string, unknown>).webkitSpeechRecognition = ThrowingRecognition;
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-US', onFinal: vi.fn() }));
    act(() => result.current.start());
    expect(result.current.error).toMatch(/could not start/i);
    expect(result.current.listening).toBe(false);
  });

  it('maps network errors to a friendly message', () => {
    (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-US', onFinal: vi.fn() }));
    act(() => result.current.start());
    act(() => FakeRecognition.instances[0].onerror?.({ error: 'network' }));
    expect(result.current.error).toMatch(/internet/i);
    expect(result.current.listening).toBe(false);
  });

  it('auto-restarts on end while still listening', () => {
    (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-US', onFinal: vi.fn() }));
    act(() => result.current.start());
    const rec = FakeRecognition.instances[0];
    expect(rec.start).toHaveBeenCalledTimes(1);
    act(() => rec.onend?.());
    expect(rec.start).toHaveBeenCalledTimes(2);
    expect(result.current.listening).toBe(true);
  });

  it('restarts with the new language when lang changes while listening', () => {
    (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
    const { result, rerender } = renderHook(
      ({ lang }: { lang: string }) => useSpeechRecognition({ lang, onFinal: vi.fn() }),
      { initialProps: { lang: 'en-US' } },
    );
    act(() => result.current.start());
    expect(FakeRecognition.instances[0].lang).toBe('en-US');
    rerender({ lang: 'hi-IN' });
    expect(FakeRecognition.instances).toHaveLength(2);
    expect(FakeRecognition.instances[1].lang).toBe('hi-IN');
    expect(result.current.listening).toBe(true);
  });
});
