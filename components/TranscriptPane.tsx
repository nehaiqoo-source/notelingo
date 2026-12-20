'use client';

import { useState } from 'react';
import { useAudioTranscription } from '@/hooks/useAudioTranscription';
import MinaAgent from './MinaAgent';
import { SAMPLE_CONSULTS } from '@/lib/samples';
import { parsePastedTranscript } from '@/lib/transcript';
import type { AssistantState, InputMode, SampleTranscript, Turn } from '@/lib/types';

export interface TranscriptPaneProps {
  mode: InputMode;
  turns: Turn[];
  pasteText: string;
  interimText: string;
  listening: boolean;
  micSupported: boolean;
  micError: string | null;
  assistantState?: AssistantState;
  speakTick?: number;
  onToggleMic: () => void;
  onAddTurn: (t: { text: string }) => void;
  onUpdateTurn: (id: string, text: string) => void;
  onDeleteTurn: (id: string) => void;
  onLoadSample: (s: SampleTranscript) => void;
  onPasteChange: (text: string) => void;
  onModeChange: (m: InputMode) => void;
  onAudioTranscript?: (text: string) => void;
}

export function TranscriptPane({
  mode,
  turns,
  pasteText,
  interimText,
  listening,
  micSupported,
  micError,
  assistantState = 'idle',
  speakTick = 0,
  onToggleMic,
  onAddTurn,
  onUpdateTurn,
  onDeleteTurn,
  onLoadSample,
  onPasteChange,
  onModeChange,
  onAudioTranscript,
}: TranscriptPaneProps) {
  const audio = useAudioTranscription();
  const [audioFile, setAudioFile] = useState<File | null>(null);

  const audioBusy =
    audio.phase === 'decoding' || audio.phase === 'loading' || audio.phase === 'transcribing';

  const audioStatus =
    audio.phase === 'decoding'
      ? 'Opening your audio file…'
      : audio.phase === 'loading'
        ? `Loading the speech model… ${audio.progress}%`
        : audio.phase === 'transcribing'
          ? 'Listening to your recording and writing it down…'
          : null;

  const handleTranscribe = async () => {
    if (!audioFile || audioBusy) return;
    const text = await audio.transcribe(audioFile);
    if (text && onAudioTranscript) {
      setAudioFile(null);
      onAudioTranscript(text);
    }
  };

  const addPasted = () => {
    for (const t of parsePastedTranscript(pasteText)) {
      onAddTurn({ text: t.text });
    }
    onPasteChange('');
  };

  return (
    <section className="flex h-full min-h-[30rem] w-full min-w-0 flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-full bg-slate-100 p-1 ring-1 ring-slate-200" role="group" aria-label="Input mode">
          {(
            [
              ['mic', 'Live Mic'],
              ['upload', 'Upload Audio'],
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
                mode === m ? 'bg-slate-900 text-white shadow' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Full-body living-portrait agent */}
      <MinaAgent
        state={audioBusy ? 'listening' : assistantState}
        speakTick={speakTick}
        listening={listening}
        micSupported={micSupported}
        onToggleMic={onToggleMic}
        statusOverride={audioStatus}
      />

      {micError && (
        <p
          data-testid="mic-error"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
        >
          {micError}
        </p>
      )}

      {mode === 'upload' && (
        <div className="space-y-2.5">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition hover:border-violet-400 hover:bg-violet-50/50">
            <input
              data-testid="audio-input"
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setAudioFile(file);
                audio.reset();
              }}
            />
            <span className="text-sm font-medium text-slate-800">
              {audioFile ? audioFile.name : 'Choose an audio file'}
            </span>
            <span className="text-xs text-slate-500">
              mp3, wav, m4a or webm. Transcribed in your browser, then written into the note tab.
            </span>
          </label>
          {audioFile && (
            <button
              type="button"
              data-testid="transcribe-button"
              disabled={audioBusy}
              onClick={() => void handleTranscribe()}
              className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {audioBusy ? 'Transcribing…' : 'Transcribe & write note'}
            </button>
          )}
          {audioStatus && (
            <p data-testid="audio-progress" className="text-xs text-slate-500">
              {audioStatus}
            </p>
          )}
          {audio.error && (
            <p
              data-testid="audio-error"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              {audio.error}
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
            placeholder={'Paste or type what was said, one line per sentence or paragraph.\nWe detect the language and understand it for you.'}
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
          />
          <button
            type="button"
            data-testid="add-pasted"
            onClick={addPasted}
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700"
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
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-medium text-slate-700 transition hover:border-violet-300 hover:bg-violet-50 hover:text-slate-900"
            >
              {s.title}
            </button>
          ))}
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          Transcript
          {turns.length > 0 && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-500">
              {turns.length}
            </span>
          )}
        </h2>
        {turns.length === 0 && !interimText && (
          <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center">
            <p className="text-sm text-slate-500">No transcript yet.</p>
            <p className="mt-1 text-xs text-slate-400">Start speaking, upload audio, paste text, or load a sample.</p>
          </div>
        )}
        {turns.map((turn) => (
          <div
            key={turn.id}
            className="group rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 transition focus-within:border-violet-300 hover:border-slate-300"
          >
            <div className="mb-0.5 flex items-center justify-end">
              <button
                type="button"
                data-testid={`delete-${turn.id}`}
                aria-label="Delete turn"
                onClick={() => onDeleteTurn(turn.id)}
                className="rounded-full px-1.5 text-xs text-slate-400 transition hover:text-rose-500"
              >
                ✕
              </button>
            </div>
            <textarea
              data-testid={`turn-text-${turn.id}`}
              value={turn.text}
              onChange={(e) => onUpdateTurn(turn.id, e.target.value)}
              rows={Math.max(1, Math.ceil(turn.text.length / 48))}
              className="w-full resize-none bg-transparent text-sm leading-relaxed text-slate-800 outline-none"
            />
          </div>
        ))}
        {interimText && (
          <div
            data-testid="live-interim"
            className="rounded-2xl border border-violet-300 bg-violet-50 px-4 py-2.5"
          >
            <p className="text-sm leading-relaxed text-slate-700">
              {interimText}
              <span className="animate-caret ml-1 inline-block h-3.5 w-[2px] translate-y-[2px] bg-violet-500 align-middle" />
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
