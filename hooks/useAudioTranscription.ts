'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type AudioPhase = 'idle' | 'decoding' | 'loading' | 'transcribing' | 'done' | 'error';

export interface UseAudioTranscriptionResult {
  phase: AudioPhase;
  progress: number;
  error: string | null;
  transcribe: (file: File) => Promise<string | null>;
  reset: () => void;
}

const TARGET_RATE = 16000;

async function decodeToMono16k(file: File): Promise<Float32Array> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) throw new Error('Web Audio is not supported in this browser');
  const ctx = new AudioCtx();
  const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
  try {
    await ctx.close();
  } catch {
    // ignore
  }

  const length = Math.max(1, Math.ceil(decoded.duration * TARGET_RATE));
  const Offline =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  if (!Offline) throw new Error('Offline audio rendering is not supported in this browser');
  const offline = new Offline(1, length, TARGET_RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start(0);
  const rendered = await offline.startRendering();
  return rendered.getChannelData(0).slice();
}

export function useAudioTranscription(): UseAudioTranscriptionResult {
  const workerRef = useRef<Worker | null>(null);
  const [phase, setPhase] = useState<AudioPhase>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const reset = useCallback(() => {
    setPhase('idle');
    setProgress(0);
    setError(null);
  }, []);

  const transcribe = useCallback(async (file: File): Promise<string | null> => {
    setError(null);
    setProgress(0);
    try {
      setPhase('decoding');
      const audio = await decodeToMono16k(file);

      if (!workerRef.current) {
        workerRef.current = new Worker('/whisper-worker.js', { type: 'module' });
      }
      const worker = workerRef.current;

      return await new Promise<string | null>((resolve) => {
        worker.onmessage = (event: MessageEvent) => {
          const msg = event.data as {
            type?: string;
            status?: string;
            text?: string;
            message?: string;
            data?: { progress?: number };
          };
          if (msg.type === 'status') {
            setPhase(msg.status === 'loading' ? 'loading' : 'transcribing');
          } else if (msg.type === 'progress') {
            if (typeof msg.data?.progress === 'number') {
              setProgress(Math.max(0, Math.min(100, Math.round(msg.data.progress))));
            }
          } else if (msg.type === 'result') {
            setPhase('done');
            resolve((msg.text ?? '').trim());
          } else if (msg.type === 'error') {
            setPhase('error');
            setError(msg.message || 'Audio transcription failed. Try a shorter clip or Paste instead.');
            resolve(null);
          }
        };
        worker.onerror = () => {
          setPhase('error');
          setError('Audio transcription could not load. Check your connection or use Paste instead.');
          resolve(null);
        };
        worker.postMessage({ type: 'transcribe', audio }, [audio.buffer]);
      });
    } catch {
      setPhase('error');
      setError('Could not read this audio file. Try an mp3, wav, m4a or webm file.');
      return null;
    }
  }, []);

  return { phase, progress, error, transcribe, reset };
}
