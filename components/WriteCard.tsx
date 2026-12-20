'use client';

import { MarkdownView } from './MarkdownView';
import type { StageMeta, StageStatus } from '@/lib/types';

export interface OutputCheck {
  ok: boolean;
  warnings: string[];
}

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
}: WriteCardProps) {
  const hasText = text.trim().length > 0;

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
    <div className="space-y-3">
      {status === 'running' && !hasText && (
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-500" />
          Writing your document…
        </p>
      )}

      {hasText && (
        <div className="rounded-xl border border-slate-100 bg-white p-4">
          <MarkdownView markdown={text} />
          {status === 'running' && (
            <span
              data-testid="stream-cursor"
              className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-indigo-500 align-middle"
            />
          )}
        </div>
      )}

      {status === 'done' && meta && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
            Document ready in {(meta.latencyMs / 1000).toFixed(1)}s
          </span>
          {typeof ttftMs === 'number' && (
            <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800">
              First words in {(ttftMs / 1000).toFixed(1)}s
            </span>
          )}
          {outputCheck && (
            <span
              data-testid="output-check"
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                outputCheck.ok
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'bg-amber-50 text-amber-900 ring-1 ring-amber-200'
              }`}
            >
              {outputCheck.ok
                ? 'Output check passed ✓'
                : `Output check: ${outputCheck.warnings.join(' · ')}`}
            </span>
          )}
          <button
            type="button"
            data-testid="copy-button"
            disabled={!hasText}
            onClick={handleCopy}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            Copy
          </button>
          <button
            type="button"
            data-testid="download-button"
            disabled={!hasText}
            onClick={handleDownload}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            Download .md
          </button>
          <button
            type="button"
            data-testid="print-button"
            disabled={!hasText}
            onClick={handlePrint}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            Print
          </button>
        </div>
      )}

      {status === 'error' && (
        <div
          data-testid="write-error"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          <span>{error ?? 'Could not write the document. Please try again.'}</span>
          <button
            type="button"
            data-testid="retry-button"
            onClick={onRetry}
            className="rounded-lg border border-red-300 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
