'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechResultItem {
  0: { transcript: string };
  isFinal: boolean;
  length: number;
}

interface SpeechResultEvent {
  resultIndex?: number;
  results: ArrayLike<SpeechResultItem>;
}

interface SpeechErrorEvent {
  error?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface UseSpeechRecognitionOptions {
  lang: string;
  onFinal: (text: string) => void;
}

export interface UseSpeechRecognitionResult {
  supported: boolean;
  listening: boolean;
  interimText: string;
  error: string | null;
  start: () => void;
  stop: () => void;
  clearError: () => void;
}

export function useSpeechRecognition({
  lang,
  onFinal,
}: UseSpeechRecognitionOptions): UseSpeechRecognitionResult {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;
  const langRef = useRef(lang);
  langRef.current = lang;
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const activeRef = useRef(false);

  useEffect(() => {
    setSupported(getCtor() !== null);
    return () => {
      activeRef.current = false;
      const rec = recRef.current;
      recRef.current = null;
      try {
        rec?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const halt = useCallback(() => {
    activeRef.current = false;
    setListening(false);
    setInterimText('');
    const rec = recRef.current;
    recRef.current = null;
    try {
      rec?.stop();
    } catch {
      // ignore
    }
  }, []);

  const startInstance = useCallback(() => {
    const Ctor = getCtor();
    if (!Ctor) return;

    const rec = new Ctor();
    rec.lang = langRef.current;
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (event) => {
      let interim = '';
      const startIndex = event.resultIndex ?? 0;
      for (let i = startIndex; i < event.results.length; i++) {
        const item = event.results[i];
        const transcript = item?.[0]?.transcript ?? '';
        if (item.isFinal) {
          const text = transcript.trim();
          if (text) onFinalRef.current(text);
        } else {
          interim += transcript;
        }
      }
      setInterimText(interim);
    };

    rec.onerror = (event) => {
      const code = event.error ?? 'unknown';
      if (code === 'no-speech' || code === 'aborted') return;
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setError('Microphone permission was denied. Allow mic access or use Paste Transcript.');
      } else if (code === 'network') {
        setError('Speech recognition needs an internet connection. Try Paste Transcript.');
      } else if (code === 'audio-capture') {
        setError('No microphone was found or it is busy. Check your microphone or use Paste Transcript.');
      } else if (code === 'language-not-supported') {
        setError('Speech recognition does not support your device language. Try Paste Transcript.');
      } else {
        setError(`Speech recognition error: ${code}`);
      }
      halt();
    };

    rec.onend = () => {
      if (activeRef.current && recRef.current === rec) {
        try {
          rec.start();
        } catch {
          // ignore restart failure
        }
      }
    };

    recRef.current = rec;
    activeRef.current = true;
    setListening(true);
    setError(null);
    try {
      rec.start();
    } catch {
      setError('Could not start speech recognition. Check your microphone or use Paste Transcript.');
      halt();
    }
  }, [halt]);

  const start = useCallback(() => {
    const previous = recRef.current;
    activeRef.current = false;
    if (previous) {
      try {
        previous.stop();
      } catch {
        // ignore
      }
    }
    recRef.current = null;
    setInterimText('');
    startInstance();
  }, [startInstance]);

  const stop = useCallback(() => {
    halt();
  }, [halt]);

  const clearError = useCallback(() => setError(null), []);

  useEffect(() => {
    const rec = recRef.current;
    if (!activeRef.current || !rec) return;
    activeRef.current = false;
    recRef.current = null;
    try {
      rec.stop();
    } catch {
      // ignore
    }
    setInterimText('');
    startInstance();
  }, [lang, startInstance]);

  return { supported, listening, interimText, error, start, stop, clearError };
}
