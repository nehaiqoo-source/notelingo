'use client';

import { useEffect, useState } from 'react';
import { SAMPLE_CONSULTS } from '@/lib/samples';
import { parsePastedTranscript } from '@/lib/transcript';
import type { SampleConsult, Turn, TurnRole } from '@/lib/types';
import type { SpeechRole } from '@/hooks/useSpeechRecognition';
import type { InputMode } from './RegionBar';

export interface TranscriptPaneProps {
  mode: InputMode;
  turns: Turn[];
  pasteText: string;
  interimText: string;
  listeningRole: SpeechRole | null;
  micSupported: boolean;
  micError: string | null;
  onStartRole: (r: SpeechRole) => void;
  onStopMic: () => void;
  onAddTurn: (t: { role: TurnRole; text: string }) => void;
  onUpdateTurn: (id: string, text: string) => void;
  onDeleteTurn: (id: string) => void;
  onLoadSample: (s: SampleConsult) => void;
  onPasteChange: (text: string) => void;
}

const ROLE_STYLE: Record<TurnRole, string> = {
  doctor: 'bg-teal-50 border-teal-200 text-teal-950',
  patient: 'bg-amber-50 border-amber-200 text-amber-950',
  unknown: 'bg-slate-50 border-slate-200 text-slate-800',
};

const ROLE_LABEL: Record<TurnRole, string> = {
  doctor: 'Doctor',
  patient: 'Patient',
  unknown: 'Speaker',
};

export function TranscriptPane({
  mode,
  turns,
  pasteText,
  interimText,
  listeningRole,
  micSupported,
  micError,
  onStartRole,
  onStopMic,
  onAddTurn,
  onUpdateTurn,
  onDeleteTurn,
  onLoadSample,
  onPasteChange,
}: TranscriptPaneProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!listeningRole) return;
    const id = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [listeningRole]);

  const addPasted = () => {
    for (const t of parsePastedTranscript(pasteText)) {
      onAddTurn({ role: t.role, text: t.text });
    }
    onPasteChange('');
  };

  const mm = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
  const ss = String(elapsedSeconds % 60).padStart(2, '0');
  const showTimer = listeningRole !== null || elapsedSeconds > 0;

  return (
    <section className="flex h-full flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      {mode === 'mic' && (
        <div className="space-y-3">
          {!micSupported && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Speech recognition is not supported in this browser. Use Paste Transcript instead (Chrome or Edge works best).
            </p>
          )}

          <div className="grid grid-cols-2 gap-2">
            {(['doctor', 'patient'] as SpeechRole[]).map((role) => {
              const active = listeningRole === role;
              return (
                <button
                  key={role}
                  type="button"
                  data-testid={`mic-${role}`}
                  disabled={!micSupported}
                  onClick={() => (active ? onStopMic() : onStartRole(role))}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                    role === 'doctor'
                      ? active
                        ? 'border-teal-500 bg-teal-600 text-white shadow'
                        : 'border-teal-200 bg-teal-50 text-teal-900 hover:bg-teal-100'
                      : active
                        ? 'border-amber-500 bg-amber-500 text-white shadow'
                        : 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  }`}
                >
                  <span aria-hidden>{active ? '⏹' : '🎙'}</span>
                  {active ? `Stop ${role}` : role === 'doctor' ? 'Doctor speaks' : 'Patient speaks'}
                </button>
              );
            })}
          </div>

          {showTimer && (
            <p data-testid="consult-timer" className="text-xs font-medium text-slate-500">
              ⏱ {mm}:{ss}
            </p>
          )}

          {micError && (
            <p data-testid="mic-error" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {micError}
            </p>
          )}

          {interimText && (
            <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-sm italic text-slate-600">
              {listeningRole ? `${ROLE_LABEL[listeningRole]}: ` : ''}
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
            rows={6}
            placeholder={'Doctor: How long is the fever?\nPatient: Two days'}
            className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100"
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
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-left text-sm font-medium text-slate-800 hover:border-teal-300 hover:bg-teal-50"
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
          <p className="text-sm text-slate-400">No turns yet. Speak with the mic, paste a transcript, or load a sample consult.</p>
        )}
        {turns.map((turn) => (
          <div key={turn.id} className={`rounded-xl border px-3 py-2 ${ROLE_STYLE[turn.role]}`}>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide opacity-70">{ROLE_LABEL[turn.role]}</span>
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
