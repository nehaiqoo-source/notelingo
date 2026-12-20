'use client';

import { useEffect, useState } from 'react';
import { SAMPLE_CONSULTS } from '@/lib/samples';
import { parsePastedTranscript } from '@/lib/transcript';
import type { InputMode, SampleTranscript, SpeakerRole, Turn } from '@/lib/types';

export interface TranscriptPaneProps {
  mode: InputMode;
  turns: Turn[];
  pasteText: string;
  interimText: string;
  listeningRole: SpeakerRole | null;
  micSupported: boolean;
  micError: string | null;
  micLanguage: string;
  onStartRole: (r: SpeakerRole) => void;
  onStopMic: () => void;
  onAddTurn: (t: { speaker: string; text: string }) => void;
  onUpdateTurn: (id: string, text: string) => void;
  onDeleteTurn: (id: string) => void;
  onLoadSample: (s: SampleTranscript) => void;
  onPasteChange: (text: string) => void;
  onMicLanguageChange: (lang: string) => void;
  onModeChange: (m: InputMode) => void;
}

const MIC_LANGUAGES = [
  { code: 'en-US', label: 'English' },
  { code: 'hi-IN', label: 'हिन्दी' },
  { code: 'es-ES', label: 'Español' },
  { code: 'pt-BR', label: 'Português' },
  { code: 'de-DE', label: 'Deutsch' },
];

const SPEAKER_LABEL: Record<SpeakerRole, string> = {
  a: 'Speaker A',
  b: 'Speaker B',
};

const speakerColor = (speaker: string, index: number) => {
  const palette = [
    'bg-teal-50 border-teal-200 text-teal-950',
    'bg-amber-50 border-amber-200 text-amber-950',
    'bg-violet-50 border-violet-200 text-violet-950',
    'bg-sky-50 border-sky-200 text-sky-950',
  ];
  const key = `${speaker}-${index}`;
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) % 997;
  return palette[hash % palette.length];
};

export function TranscriptPane({
  mode,
  turns,
  pasteText,
  interimText,
  listeningRole,
  micSupported,
  micError,
  micLanguage,
  onStartRole,
  onStopMic,
  onAddTurn,
  onUpdateTurn,
  onDeleteTurn,
  onLoadSample,
  onPasteChange,
  onMicLanguageChange,
  onModeChange,
}: TranscriptPaneProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!listeningRole) return;
    const id = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [listeningRole]);

  const addPasted = () => {
    for (const t of parsePastedTranscript(pasteText)) {
      onAddTurn({ speaker: t.speaker, text: t.text });
    }
    onPasteChange('');
  };

  const mm = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
  const ss = String(elapsedSeconds % 60).padStart(2, '0');
  const showTimer = listeningRole !== null || elapsedSeconds > 0;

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
            room consents before recording.
          </p>

          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-xs text-slate-600">
              <span>Mic language (hint)</span>
              <select
                data-testid="mic-lang"
                value={micLanguage}
                onChange={(e) => onMicLanguageChange(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm text-slate-800"
              >
                {MIC_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            {showTimer && (
              <p data-testid="consult-timer" className="text-xs font-semibold text-slate-500">
                ⏱ {mm}:{ss}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(['a', 'b'] as SpeakerRole[]).map((role) => {
              const active = listeningRole === role;
              return (
                <button
                  key={role}
                  type="button"
                  data-testid={`mic-${role}`}
                  disabled={!micSupported}
                  onClick={() => (active ? onStopMic() : onStartRole(role))}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                    role === 'a'
                      ? active
                        ? 'border-teal-500 bg-teal-600 text-white shadow'
                        : 'border-teal-200 bg-teal-50 text-teal-900 hover:bg-teal-100'
                      : active
                        ? 'border-amber-500 bg-amber-500 text-white shadow'
                        : 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  }`}
                >
                  <span aria-hidden>{active ? '⏹' : '🎙'}</span>
                  {active ? `Stop ${SPEAKER_LABEL[role]}` : `${SPEAKER_LABEL[role]} speaks`}
                </button>
              );
            })}
          </div>

          {micError && (
            <p data-testid="mic-error" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {micError}
            </p>
          )}

          {interimText && (
            <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-sm italic text-slate-600">
              {listeningRole ? `${SPEAKER_LABEL[listeningRole]}: ` : ''}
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
            placeholder={'Priya: Let us launch on December 28.\nArjun: I will fix the onboarding bug by Friday.'}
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
            No turns yet. Speak with the mic, paste a transcript, or load a sample.
          </p>
        )}
        {turns.map((turn, index) => (
          <div key={turn.id} className={`rounded-xl border px-3 py-2 ${speakerColor(turn.speaker, index)}`}>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide opacity-70">{turn.speaker}</span>
              <button
                type="button"
                data-testid={`delete-${turn.id}`}
                aria-label="Delete turn"
                onClick={() => onDeleteTurn(turn.id)}
                className="rounded px-1 text-xs opacity-50 hover:opacity-100"
              >
                ✕
              </button>
            </div>
            <textarea
              data-testid={`turn-text-${turn.id}`}
              value={turn.text}
              onChange={(e) => onUpdateTurn(turn.id, e.target.value)}
              rows={Math.max(1, Math.ceil(turn.text.length / 48))}
              className="w-full resize-none bg-transparent text-sm leading-snug outline-none"
            />
          </div>
        ))}
      </div>
    </section>
  );
}
