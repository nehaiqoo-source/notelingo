'use client';

import { useEffect, useState } from 'react';
import NotesAssistant from './NotesAssistant';
import type { AssistantState } from '@/lib/types';

export const ASSISTANT_TEXT: Record<AssistantState, string> = {
  idle: 'Hover, tap or pull her face while you record, or press Start speaking.',
  listening: 'Listening with you. Keep talking and she writes as you speak.',
  thinking: 'Thinking about what you said…',
  writing: 'Writing your note on her tablet…',
  done: 'Done. Review it, edit it, or ask her to adjust the note.',
  error: 'Something went wrong. Retry when you are ready.',
};

export interface MinaAgentProps {
  state: AssistantState;
  speakTick: number;
  listening: boolean;
  micSupported: boolean;
  onToggleMic: () => void;
}

export default function MinaAgent({
  state,
  speakTick,
  listening,
  micSupported,
  onToggleMic,
}: MinaAgentProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!listening) return;
    const id = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [listening]);

  const mm = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
  const ss = String(elapsedSeconds % 60).padStart(2, '0');
  const showTimer = listening || elapsedSeconds > 0;

  return (
    <div className="mina-agent" data-state={state}>
      <div className="mina-stage">
        <div className="mina-glow" aria-hidden="true" />

        {state === 'listening' && (
          <div className="mina-rings" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        )}

        {state === 'thinking' && (
          <div className="mina-think" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        )}

        {state === 'done' && (
          <div className="mina-sparkles" aria-hidden="true">
            <span>✦</span>
            <span>✧</span>
            <span>✦</span>
          </div>
        )}

        <svg className="mina-body" viewBox="0 0 260 470" aria-hidden="true">
          <defs>
            <linearGradient id="mina-skin" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f6d6c2" />
              <stop offset="1" stopColor="#dfa98f" />
            </linearGradient>
            <linearGradient id="mina-blazer" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#2c2340" />
              <stop offset="0.55" stopColor="#1d172c" />
              <stop offset="1" stopColor="#13101d" />
            </linearGradient>
            <linearGradient id="mina-lapel" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#45355f" />
              <stop offset="1" stopColor="#271f3a" />
            </linearGradient>
            <linearGradient id="mina-cream" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f7f2ea" />
              <stop offset="1" stopColor="#d6cbc0" />
            </linearGradient>
            <linearGradient id="mina-pants" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#232838" />
              <stop offset="1" stopColor="#0e111a" />
            </linearGradient>
            <linearGradient id="mina-tablet" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#1f2740" />
              <stop offset="1" stopColor="#0c101b" />
            </linearGradient>
          </defs>

          {/* floor shadow */}
          <ellipse cx="130" cy="458" rx="66" ry="9" fill="#000" opacity="0.55" />

          {/* legs */}
          <path d="M96 342 L126 348 L120 446 L100 446 Z" fill="url(#mina-pants)" />
          <path d="M164 342 L134 348 L140 446 L160 446 Z" fill="url(#mina-pants)" />
          <path d="M128 348 L132 348 L130 446 L126 446 Z" fill="#07090f" opacity="0.6" />

          {/* shoes */}
          <path d="M98 444 h22 v6 q0 8 -10 8 h-16 q-6 0 -6 -5 q0 -4 4 -6 z" fill="#0b0e15" />
          <path d="M162 444 h-22 v6 q0 8 10 8 h16 q6 0 6 -5 q0 -4 -4 -6 z" fill="#0b0e15" />
          <path d="M94 448 q10 4 22 1" stroke="#7c6cff" strokeOpacity="0.5" strokeWidth="1.2" fill="none" />
          <path d="M166 448 q-10 4 -22 1" stroke="#4cc9f0" strokeOpacity="0.45" strokeWidth="1.2" fill="none" />

          {/* hips */}
          <path d="M92 318 Q130 330 168 318 L172 356 Q130 372 88 356 Z" fill="url(#mina-pants)" />

          {/* torso blazer */}
          <path d="M80 170 Q130 152 180 170 L196 214 L184 322 Q130 338 76 322 L64 214 Z" fill="url(#mina-blazer)" />
          <path d="M80 170 Q68 190 64 214 L76 322" stroke="#7c6cff" strokeOpacity="0.55" strokeWidth="2" fill="none" />
          <path d="M180 170 Q192 190 196 214 L184 322" stroke="#4cc9f0" strokeOpacity="0.45" strokeWidth="2" fill="none" />

          {/* cream inner top */}
          <path d="M112 162 L148 162 L152 310 Q130 318 108 310 Z" fill="url(#mina-cream)" />
          <path d="M130 168 L130 314" stroke="#c9bcae" strokeOpacity="0.6" strokeWidth="1" />

          {/* lapels */}
          <path d="M112 160 L94 178 L110 268 L124 236 Z" fill="url(#mina-lapel)" />
          <path d="M148 160 L166 178 L150 268 L136 236 Z" fill="url(#mina-lapel)" />
          <path d="M110 268 L124 236 L112 300" stroke="#7c6cff" strokeOpacity="0.35" strokeWidth="1.4" fill="none" />
          <path d="M150 268 L136 236 L148 300" stroke="#4cc9f0" strokeOpacity="0.3" strokeWidth="1.4" fill="none" />

          {/* neck + turtleneck collar */}
          <path d="M114 116 L146 116 L146 152 Q130 164 114 152 Z" fill="url(#mina-skin)" />
          <path d="M116 122 Q130 136 144 122 L144 132 Q130 144 116 132 Z" fill="#b9826c" opacity="0.45" />
          <path d="M108 148 Q130 168 152 148 L156 172 Q130 186 104 172 Z" fill="url(#mina-cream)" />
          <path d="M108 156 Q130 172 152 156" stroke="#c9bcae" strokeOpacity="0.7" strokeWidth="1" fill="none" />

          {/* upper arms */}
          <path d="M72 180 Q54 224 44 284 L68 290 Q84 232 94 192 Z" fill="#221a33" />
          <path d="M188 180 Q206 224 216 284 L192 290 Q176 232 166 192 Z" fill="#221a33" />
          <path d="M72 180 Q54 224 44 284" stroke="#7c6cff" strokeOpacity="0.5" strokeWidth="2" fill="none" />
          <path d="M188 180 Q206 224 216 284" stroke="#4cc9f0" strokeOpacity="0.4" strokeWidth="2" fill="none" />

          {/* tablet */}
          <g transform="rotate(-6 130 300)">
            <rect x="86" y="262" width="92" height="76" rx="10" fill="url(#mina-tablet)" stroke="#7c6cff" strokeOpacity="0.7" strokeWidth="1.6" />
            <rect x="92" y="268" width="80" height="64" rx="6" fill="#0d1322" />
            <circle cx="100" cy="276" r="2.2" fill="#4cc9f0" />
            <rect className="mina-line mina-line-1" x="106" y="274" width="34" height="4" rx="2" fill="#7c6cff" opacity="0.9" />
            <rect className="mina-line mina-line-2" x="98" y="284" width="60" height="3.4" rx="1.7" fill="#c6cde0" opacity="0.75" />
            <rect className="mina-line mina-line-3" x="98" y="292" width="48" height="3.4" rx="1.7" fill="#c6cde0" opacity="0.6" />
            <rect className="mina-line mina-line-4" x="98" y="300" width="56" height="3.4" rx="1.7" fill="#4cc9f0" opacity="0.7" />
            <rect className="mina-line mina-line-5" x="98" y="308" width="38" height="3.4" rx="1.7" fill="#c6cde0" opacity="0.55" />
            <rect className="mina-line mina-line-6" x="98" y="316" width="50" height="3.4" rx="1.7" fill="#c6cde0" opacity="0.5" />
            <rect className="mina-caret" x="150" y="314" width="2.4" height="8" rx="1.2" fill="#7c6cff" />
          </g>

          {/* left forearm + hand holding the tablet */}
          <path d="M44 284 Q58 304 96 306 L98 328 Q56 324 36 298 Z" fill="#1d1630" />
          <path d="M44 284 Q58 304 96 306" stroke="#7c6cff" strokeOpacity="0.45" strokeWidth="1.8" fill="none" />
          <ellipse cx="102" cy="316" rx="12" ry="9" fill="url(#mina-skin)" />
          <path d="M96 310 q6 4 12 1" stroke="#b9826c" strokeOpacity="0.5" strokeWidth="1" fill="none" />

          {/* right forearm + hand + pen (animates while writing) */}
          <g className="mina-pen-arm">
            <path d="M216 284 Q200 302 168 300 L166 322 Q206 324 224 298 Z" fill="#1d1630" />
            <path d="M216 284 Q200 302 168 300" stroke="#4cc9f0" strokeOpacity="0.4" strokeWidth="1.8" fill="none" />
            <ellipse cx="162" cy="310" rx="11" ry="8.5" fill="url(#mina-skin)" />
            <path d="M160 308 L136 278" stroke="#0d111a" strokeWidth="5" strokeLinecap="round" />
            <path d="M160 308 L154 300" stroke="#7c6cff" strokeOpacity="0.8" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="136" cy="278" r="2.2" fill="#4cc9f0" />
          </g>
        </svg>

        <div className="mina-head">
          <NotesAssistant state={state} speakTick={speakTick} />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          data-testid="mic-toggle"
          disabled={!micSupported}
          onClick={onToggleMic}
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
            listening
              ? 'border-rose-glow/50 bg-rose-glow/15 text-rose-100 hover:bg-rose-glow/25'
              : 'border-violet-glow/40 bg-gradient-to-r from-violet-glow/25 to-cyan-glow/20 text-white hover:from-violet-glow/35 hover:to-cyan-glow/30'
          }`}
        >
          <span aria-hidden>{listening ? '⏹' : '🎙'}</span>
          {listening ? 'Stop listening' : 'Start speaking'}
        </button>
        {showTimer && (
          <p data-testid="consult-timer" className="font-mono text-xs font-semibold text-fog">
            {mm}:{ss}
          </p>
        )}
      </div>

      <p data-testid="assistant-status" className="max-w-[260px] text-center text-xs leading-relaxed text-mist">
        {ASSISTANT_TEXT[state]}
      </p>

      {!micSupported && (
        <p
          data-testid="mic-unsupported"
          className="rounded-xl border border-amber-glow/25 bg-amber-glow/[0.08] px-3.5 py-2.5 text-sm text-amber-100"
        >
          Speech recognition is not supported in this browser. Use Paste Transcript instead (Chrome or Edge works best).
        </p>
      )}

      <p data-testid="consent-notice" className="border-l-2 border-white/10 pl-3 text-[11px] leading-relaxed text-mist/80">
        AI transcription: audio stays in your browser and only text is sent to Fireworks. Make sure everyone in the room
        consents before recording. Language is detected automatically.
      </p>
    </div>
  );
}
