'use client';

import { useEffect, useRef } from 'react';
import type { AssistantState } from '@/lib/types';

const FALLBACK =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261031_040619_2f6f349e-a4a7-40db-8e9b-03b6acd8b99a.png&w=1024&q=92';

interface MinaWindow {
  __faceEngine?: boolean;
  __minaReact?: (state: AssistantState) => void;
  __minaSpeak?: () => void;
}

export interface NotesAssistantProps {
  className?: string;
  state?: AssistantState;
  speakTick?: number;
}

/**
 * The living portrait character (Mina), reused as NoteLingo's note assistant.
 * The engine is a singleton bound to #magnetWrap / #faceGl; the app drives her mood
 * through window.__minaReact (listening / thinking / writing / done / error) and
 * window.__minaSpeak (a speech pulse while the user is talking).
 */
export default function NotesAssistant({
  className = '',
  state = 'idle',
  speakTick = 0,
}: NotesAssistantProps) {
  const stateRef = useRef<AssistantState>(state);
  stateRef.current = state;

  useEffect(() => {
    const w = window as unknown as MinaWindow;
    if (w.__faceEngine) return;
    if (document.querySelector('script[data-living-portrait]')) return;
    const script = document.createElement('script');
    script.src = '/living-portrait.js';
    script.async = true;
    script.setAttribute('data-living-portrait', 'true');
    document.body.appendChild(script);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;
    const push = () => {
      const api = (window as unknown as MinaWindow).__minaReact;
      if (!api) return false;
      api(stateRef.current);
      return true;
    };
    if (!push()) {
      timer = setInterval(() => {
        if (cancelled || push()) {
          if (timer) clearInterval(timer);
          timer = null;
        }
      }, 150);
    }
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [state]);

  useEffect(() => {
    if (!speakTick) return;
    const fire = () => {
      const fn = (window as unknown as MinaWindow).__minaSpeak;
      if (!fn) return false;
      fn();
      return true;
    };
    if (fire()) return;
    let tries = 0;
    const timer = setInterval(() => {
      if (fire() || ++tries > 20) clearInterval(timer);
    }, 120);
    return () => clearInterval(timer);
  }, [speakTick]);

  return (
    <div
      className={`notes-portrait-wrap ${className}`}
      id="magnetWrap"
      title="Mina — your note assistant. Hover, tap or pull her face."
    >
      <div className="hero-portrait-inner" id="magnetInner">
        <img id="faceFallback" src={FALLBACK} alt="Mina, your note assistant" />
        <canvas id="faceGl" aria-hidden="true" />
        <div id="faceProps" aria-hidden="true">
          <svg id="faceFly" viewBox="0 0 32 32">
            <path
              className="wing"
              d="M15 15C12 9.500 4.500 8.500 2 13c2.500 4.500 10 4.500 13 2z"
            />
            <path
              className="wing r"
              d="M17 15c3-5.500 10.500-6.500 13-2-2.500 4.500-10 4.500-13 2z"
            />
            <ellipse cx="16" cy="19.500" rx="4" ry="6.500" />
            <circle cx="16" cy="11.500" r="3.300" />
          </svg>
          <svg id="faceHand" viewBox="0 0 32 32">
            <path
              className="open"
              d="M10.500 16.500V8.200a1.800 1.800 0 0 1 3.600 0V14v-8a1.800 1.800 0 0 1 3.600 0V14 7a1.800 1.800 0 0 1 3.600 0v8-5a1.800 1.800 0 0 1 3.600 0v10.500c0 5-3.400 8.500-8.400 8.500-3.600 0-5.700-1.600-7.600-4.600l-3.500-5.600c-.6-1 .1-2.200 1.200-2.400 1-.2 1.900.2 2.600 1z"
            />
            <path
              className="grab"
              d="M10.500 17v-3.300a1.800 1.800 0 0 1 3.600 0V14v-1.800a1.800 1.800 0 0 1 3.600 0V14v-1.300a1.800 1.800 0 0 1 3.600 0V14v-.3a1.800 1.800 0 0 1 3.600 0v6.800c0 5-3.400 8.500-8.400 8.500-3.600 0-5.700-1.600-7.600-4.600l-2.300-3.700c-.6-1 .1-2.200 1.200-2.400 1-.2 1.900.2 2.700 1z"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
