'use client';

import { useEffect, useState } from 'react';
import { MarkdownView } from './MarkdownView';
import type { OutputCheck, StageMeta, StageStatus } from '@/lib/types';

export type { OutputCheck };

const ADJUSTMENTS: { id: string; label: string; instruction: string }[] = [
  { id: 'shorter', label: 'Shorter', instruction: 'Make it shorter and tighter without losing any fact.' },
  { id: 'formal', label: 'More formal', instruction: 'Rewrite in a more formal, professional tone.' },
  { id: 'bullets', label: 'Bullet points', instruction: 'Convert long paragraphs into crisp bullet points.' },
  { id: 'grammar', label: 'Fix grammar', instruction: 'Fix grammar, spelling and punctuation only.' },
];

export interface WriteCardProps {
  text: string;
  status: StageStatus;
  meta: StageMeta | null;
  error: string | null;
  onRetry: () => void;
  onCopy?: () => void;
  onDownload?: () => void;
  onPrint?: () => void;
  ttftMs?: number | null;
  outputCheck?: OutputCheck | null;
  onTextChange?: (text: string) => void;
  onAdjust?: (instruction: string) => void;
}

export function WriteCard({
  text,
  status,
  meta,
  error,
  onRetry,
  onCopy,
  onDownload,
  onPrint,
  ttftMs,
  outputCheck,
  onTextChange,
  onAdjust,
}: WriteCardProps) {
  const hasText = text.trim().length > 0;
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (status !== 'done') setEditing(false);
  }, [status]);

  const handleCopy = () => {
    if (onCopy) return onCopy();
    void navigator.clipboard?.writeText(text);
  };

  const handleDownload = () => {
    if (onDownload) return onDownload();
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'notelingo-document.md';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    if (onPrint) return onPrint();
    window.print();
  };

  return (
    <div className="space-y-4">
      {status === 'running' && !hasText && (
        <div className="space-y-2.5">
          <p className="flex items-center gap-2 text-sm text-fog">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-violet-glow opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-violet-glow" />
            </span>
            Writing your document…
          </p>
          <div className="h-3 w-2/3 overflow-hidden rounded-full bg-white/5">
            <div className="animate-shimmer h-full w-full" />
          </div>
        </div>
      )}

      {hasText && (
        <div className="paper-sheet relative rounded-2xl px-6 py-6 sm:px-8 sm:py-7">
          {editing && onTextChange ? (
            <textarea
              data-testid="note-editor"
              value={text}
              onChange={(e) => onTextChange(e.target.value)}
              rows={Math.max(10, Math.min(28, text.split('\n').length + 4))}
              className="w-full resize-y bg-transparent font-mono text-[13px] leading-relaxed text-[#2b3247] outline-none"
            />
          ) : (
            <MarkdownView markdown={text} />
          )}
          {status === 'running' && (
            <span
              data-testid="stream-cursor"
              className="animate-caret ml-0.5 inline-block h-[18px] w-[7px] translate-y-[3px] rounded-sm bg-violet-glow align-middle"
            />
          )}
        </div>
      )}

      {status === 'done' && hasText && onAdjust && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-mist">Adjust with AI</span>
          {ADJUSTMENTS.map((adj) => (
            <button
              key={adj.id}
              type="button"
              data-testid={`adjust-${adj.id}`}
              onClick={() => onAdjust(adj.instruction)}
              className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-fog transition hover:border-violet-glow/50 hover:bg-violet-glow/[0.12] hover:text-white"
            >
              {adj.label}
            </button>
          ))}
        </div>
      )}

      {status === 'done' && meta && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-mint/25 bg-mint/10 px-3 py-1 text-xs font-medium text-mint">
            Document ready in {(meta.latencyMs / 1000).toFixed(1)}s
          </span>
          {typeof ttftMs === 'number' && (
            <span className="rounded-full border border-cyan-glow/25 bg-cyan-glow/10 px-3 py-1 text-xs font-medium text-cyan-200">
              First words in {(ttftMs / 1000).toFixed(1)}s
            </span>
          )}
          {outputCheck && (
            <span
              data-testid="output-check"
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                outputCheck.ok
                  ? 'border border-mint/25 bg-mint/10 text-mint'
                  : 'border border-amber-glow/35 bg-amber-glow/10 text-amber-200'
              }`}
            >
              {outputCheck.ok
                ? 'Output check passed ✓'
                : `Output check: ${outputCheck.warnings.join(' · ')}`}
            </span>
          )}
          <div className="ml-auto flex items-center gap-1.5">
            {onTextChange && (
              <button
                type="button"
                data-testid="edit-button"
                onClick={() => setEditing((v) => !v)}
                className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-fog transition hover:border-white/25 hover:bg-white/[0.08]"
              >
                {editing ? 'Done' : 'Edit'}
              </button>
            )}
            <button
              type="button"
              data-testid="copy-button"
              disabled={!hasText}
              onClick={handleCopy}
              className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-fog transition hover:border-white/25 hover:bg-white/[0.08] disabled:opacity-40"
            >
              Copy
            </button>
            <button
              type="button"
              data-testid="download-button"
              disabled={!hasText}
              onClick={handleDownload}
              className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-fog transition hover:border-white/25 hover:bg-white/[0.08] disabled:opacity-40"
            >
              Download .md
            </button>
            <button
              type="button"
              data-testid="print-button"
              disabled={!hasText}
              onClick={handlePrint}
              className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-fog transition hover:border-white/25 hover:bg-white/[0.08] disabled:opacity-40"
            >
              Print
            </button>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div
          data-testid="write-error"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-glow/30 bg-rose-glow/10 px-4 py-2.5 text-sm text-rose-100"
        >
          <span>{error ?? 'Could not write the document. Please try again.'}</span>
          <button
            type="button"
            data-testid="retry-button"
            onClick={onRetry}
            className="rounded-full border border-rose-glow/40 bg-white/[0.06] px-3 py-1 text-xs font-semibold text-rose-100 transition hover:bg-white/[0.12]"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
