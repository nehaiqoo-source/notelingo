'use client';

import { useEffect, useState } from 'react';
import { SAMPLE_CONSULTS } from '@/lib/samples';
import { parsePastedTranscript } from '@/lib/transcript';
import type { InputMode, SampleTranscript, Turn } from '@/lib/types';

export interface TranscriptPaneProps {
  mode: InputMode;
  turns: Turn[];
  pasteText: string;
  interimText: string;
  listening: boolean;
  micSupported: boolean;
  micError: string | null;
  onToggleMic: () => void;
  onAddTurn: (t: { text: string }) => void;
  onUpdateTurn: (id: string, text: string) => void;
  onDeleteTurn: (id: string) => void;
  onLoadSample: (s: SampleTranscript) => void;
  onPasteChange: (text: string) => void;
  onModeChange: (m: InputMode) => void;
}

export function TranscriptPane({
  mode,
  turns,
  pasteText,
  interimText,
  listening,
  micSupported,
  micError,
  onToggleMic,
  onAddTurn,
  onUpdateTurn,
  onDeleteTurn,
  onLoadSample,
  onPasteChange,
  onModeChange,
}: TranscriptPaneProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!listening) return;
    const id = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [listening]);

  const addPasted = () => {
    for (const t of parsePastedTranscript(pasteText)) {
      onAddTurn({ text: t.text });
    }
    onPasteChange('');
  };

  const mm = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
  const ss = String(elapsedSeconds % 60).padStart(2, '0');
  const showTimer = listening || elapsedSeconds > 0;

  return (
    <section className="flex h-full min-h-[28rem] flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Input mode">
        {(
          [
            ['mic', '🎙 Live Mic'],
            ['paste', '📋 Paste Transcript'],
            ['samples', '📚 Samples'],
          ] as [InputMode, string][]
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            data-testid={`mode-${m}`}
            aria-pressed={mode === m}
            onClick={() => onModeChange(m)}
            className={`rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
              mode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === 'mic' && (
        <div className="space-y-3">
          {!micSupported && (
            <p
              data-testid="mic-unsupported"
              className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
            >
              Speech recognition is not supported in this browser. Use Paste Transcript instead (Chrome or Edge works best).
            </p>
          )}

          <p
            data-testid="consent-notice"
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] leading-snug text-slate-600"
          >
            AI transcription: audio stays in your browser and only text is sent to Fireworks. Make sure everyone in the
            room consents before recording. Language is detected automatically.
          </p>

          <div className="flex items-center gap-3">
            <button
              type="button"
              data-testid="mic-toggle"
              disabled={!micSupported}
              onClick={onToggleMic}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                listening
                  ? 'border-rose-500 bg-rose-600 text-white shadow'
                  : 'border-teal-200 bg-teal-50 text-teal-900 hover:bg-teal-100'
              }`}
            >
              <span aria-hidden>{listening ? '⏹' : '🎙'}</span>
              {listening ? 'Stop listening' : 'Start speaking'}
            </button>
            {showTimer && (
              <p data-testid="consult-timer" className="text-sm font-semibold text-slate-500">
                ⏱ {mm}:{ss}
              </p>
            )}
          </div>

          {micError && (
            <p data-testid="mic-error" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {micError}
            </p>
          )}

          {interimText && (
            <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-sm italic text-slate-600">
              {interimText}
              <span className="ml-1 inline-block h-3 w-1.5 animate-pulse bg-slate-400 align-middle" />
            </p>
          )}
        </div>
      )}

      {mode === 'paste' && (
        <div className="space-y-2">
          <textarea
            data-testid="paste-input"
            value={pasteText}
            onChange={(e) => onPasteChange(e.target.value)}
            rows={5}
            placeholder={'Paste or type what was said — one line per sentence or paragraph.\nWe will detect the language and understand it for you.'}
            className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
          />
          <button
            type="button"
            data-testid="add-pasted"
            onClick={addPasted}
            className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Add to transcript
          </button>
        </div>
      )}

      {mode === 'samples' && (
        <div className="space-y-2">
          {SAMPLE_CONSULTS.map((s) => (
            <button
              key={s.id}
              type="button"
              data-testid={`load-${s.id}`}
              onClick={() => onLoadSample(s)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-left text-sm font-medium text-slate-800 hover:border-indigo-300 hover:bg-indigo-50"
            >
              {s.title}
            </button>
          ))}
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Transcript {turns.length > 0 && <span className="text-slate-400">· {turns.length} turns</span>}
        </h2>
        {turns.length === 0 && (
          <p className="text-sm text-slate-400">
            No transcript yet. Start speaking, paste text, or load a sample.
          </p>
        )}
        {turns.map((turn) => (
          <div key={turn.id} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <div className="mb-1 flex items-center justify-end">
              <button
                type="button"
                data-testid={`delete-${turn.id}`}
                aria-label="Delete turn"
                onClick={() => onDeleteTurn(turn.id)}
                className="rounded px-1 text-xs text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>
            <textarea
              data-testid={`turn-text-${turn.id}`}
              value={turn.text}
              onChange={(e) => onUpdateTurn(turn.id, e.target.value)}
              rows={Math.max(1, Math.ceil(turn.text.length / 48))}
              className="w-full resize-none bg-transparent text-sm leading-snug text-slate-800 outline-none"
            />
          </div>
        ))}
      </div>
    </section>
  );
}
