'use client';

import ReactMarkdown from 'react-markdown';

export function MarkdownView({ markdown }: { markdown: string }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-800">
      <ReactMarkdown
        components={{
          h1: ({ children }) => <h1 className="text-xl font-bold tracking-tight text-slate-900">{children}</h1>,
          h2: ({ children }) => <h2 className="mt-4 text-base text-base font-semibold text-slate-900">{children}</h2>,
          h3: ({ children }) => <h3 className="mt-3 text-sm font-semibold text-slate-800">{children}</h3>,
          p: ({ children }) => <p className="text-sm leading-relaxed text-slate-700">{children}</p>,
          ul: ({ children }) => <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }) => <strong className="font-semibold text-slate-900">{children}</strong>,
          code: ({ children }) => (
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs text-slate-800">{children}</code>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-indigo-200 pl-3 text-slate-600">{children}</blockquote>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => <th className="border-b border-slate-200 py-1.5 pr-3 text-xs uppercase tracking-wide text-slate-500">{children}</th>,
          td: ({ children }) => <td className="border-b border-slate-100 py-1.5 pr-3 text-slate-700">{children}</td>,
        }}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
