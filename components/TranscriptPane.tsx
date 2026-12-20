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
    <section className="flex h-full min-h-[30rem] w-full min-w-0 flex-col gap-4 rounded-3xl border border-white/10 bg-panel/50 p-5 backdrop-blur-xl">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-full bg-white/[0.04] p-1 ring-1 ring-white/10" role="group" aria-label="Input mode">
          {(
            [
              ['mic', 'Live Mic'],
              ['paste', 'Paste'],
              ['samples', 'Samples'],
            ] as [InputMode, string][]
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              data-testid={`mode-${m}`}
              aria-pressed={mode === m}
              onClick={() => onModeChange(m)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                mode === m ? 'bg-white text-ink shadow' : 'text-mist hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {showTimer && (
          <p data-testid="consult-timer" className="font-mono text-xs font-semibold text-fog">
            {mm}:{ss}
          </p>
        )}
      </div>

      {mode === 'mic' && (
        <div className="space-y-3">
          {!micSupported && (
            <p
              data-testid="mic-unsupported"
              className="rounded-xl border border-amber-glow/25 bg-amber-glow/[0.08] px-3.5 py-2.5 text-sm text-amber-100"
            >
              Speech recognition is not supported in this browser. Use Paste Transcript instead (Chrome or Edge works best).
            </p>
          )}

          <button
            type="button"
            data-testid="mic-toggle"
            disabled={!micSupported}
            onClick={onToggleMic}
            className={`group relative flex w-full items-center gap-3.5 overflow-hidden rounded-2xl border px-4 py-3.5 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
              listening
                ? 'border-rose-glow/40 bg-rose-glow/[0.08] hover:bg-rose-glow/[0.12]'
                : 'border-white/10 bg-white/[0.03] hover:border-violet-glow/40 hover:bg-violet-glow/[0.07]'
            }`}
          >
            <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
              {listening && (
                <>
                  <span className="animate-pulse-ring absolute inset-0 rounded-full border border-rose-glow/70" />
                  <span className="absolute inset-0 rounded-full bg-rose-glow/25" />
                </>
              )}
              <span
                className={`relative flex h-11 w-11 items-center justify-center rounded-full transition ${
                  listening
                    ? 'bg-rose-glow text-white'
                    : 'bg-gradient-to-br from-violet-glow to-cyan-glow text-white shadow-[0_6px_24px_-8px_rgba(124,108,255,0.9)]'
                }`}
              >
                {listening ? (
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
                    <rect x="3" y="3" width="10" height="10" rx="2" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                    <rect x="9" y="3" width="6" height="11" rx="3" />
                    <path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3" strokeLinecap="round" />
                  </svg>
                )}
              </span>
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-white">
                {listening ? 'Stop listening' : 'Start speaking'}
              </span>
              <span className="block text-xs text-mist">
                {listening ? 'Recording — pause or tap to finish' : 'One tap. Language is detected for you.'}
              </span>
            </span>
          </button>

          <p
            data-testid="consent-notice"
            className="border-l-2 border-white/10 pl-3 text-[11px] leading-relaxed text-mist/80"
          >
            AI transcription: audio stays in your browser and only text is sent to Fireworks. Make sure everyone in the
            room consents before recording. Language is detected automatically.
          </p>

          {micError && (
            <p
              data-testid="mic-error"
              className="rounded-xl border border-rose-glow/30 bg-rose-glow/10 px-3.5 py-2.5 text-sm text-rose-100"
            >
              {micError}
            </p>
          )}

          {interimText && (
            <p className="rounded-xl border border-dashed border-violet-glow/30 bg-violet-glow/[0.05] px-3.5 py-2.5 text-sm italic text-fog">
              {interimText}
              <span className="animate-caret ml-1 inline-block h-3.5 w-[2px] translate-y-[2px] bg-cyan-glow align-middle" />
            </p>
          )}
        </div>
      )}

      {mode === 'paste' && (
        <div className="space-y-2.5">
          <textarea
            data-testid="paste-input"
            value={pasteText}
            onChange={(e) => onPasteChange(e.target.value)}
            rows={5}
            placeholder={'Paste or type what was said — one line per sentence or paragraph.\nWe detect the language and understand it for you.'}
            className="w-full rounded-2xl border border-white/10 bg-black/25 p-4 text-sm leading-relaxed text-fog outline-none transition placeholder:text-mist/50 focus:border-violet-glow/50 focus:ring-2 focus:ring-violet-glow/20"
          />
          <button
            type="button"
            data-testid="add-pasted"
            onClick={addPasted}
            className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:bg-fog"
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
              className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-left text-sm font-medium text-fog transition hover:border-violet-glow/40 hover:bg-violet-glow/[0.08] hover:text-white"
            >
              {s.title}
            </button>
          ))}
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
          Transcript
          {turns.length > 0 && (
            <span className="rounded-full bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] font-medium text-mist">
              {turns.length}
            </span>
          )}
        </h2>
        {turns.length === 0 && (
          <div className="rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center">
            <p className="text-sm text-mist">No transcript yet.</p>
            <p className="mt-1 text-xs text-mist/60">Start speaking, paste text, or load a sample.</p>
          </div>
        )}
        {turns.map((turn) => (
          <div
            key={turn.id}
            className="group rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-2.5 transition focus-within:border-violet-glow/40 hover:border-white/15"
          >
            <div className="mb-0.5 flex items-center justify-end">
              <button
                type="button"
                data-testid={`delete-${turn.id}`}
                aria-label="Delete turn"
                onClick={() => onDeleteTurn(turn.id)}
                className="rounded-full px-1.5 text-xs text-mist/40 transition hover:text-rose-300"
              >
                ✕
              </button>
            </div>
            <textarea
              data-testid={`turn-text-${turn.id}`}
              value={turn.text}
              onChange={(e) => onUpdateTurn(turn.id, e.target.value)}
              rows={Math.max(1, Math.ceil(turn.text.length / 48))}
              className="w-full resize-none bg-transparent text-sm leading-relaxed text-fog outline-none"
            />
          </div>
        ))}
      </div>
    </section>
  );
}
