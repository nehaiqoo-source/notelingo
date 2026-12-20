'use client';

import ReactMarkdown from 'react-markdown';

export function MarkdownView({ markdown }: { markdown: string }) {
  return (
    <div className="md-body space-y-3 text-[15px] leading-relaxed text-[#2b3247]">
      <ReactMarkdown
        components={{
          h1: ({ children }) => (
            <h1 className="text-[28px] leading-tight text-[#12172a]">{children}</h1>
          ),
          h2: ({ children }) => <h2 className="mt-5 text-[21px] leading-snug text-[#12172a]">{children}</h2>,
          h3: ({ children }) => <h3 className="mt-4 text-[17px] leading-snug text-[#12172a]">{children}</h3>,
          p: ({ children }) => <p className="text-[15px] leading-relaxed text-[#2b3247]">{children}</p>,
          ul: ({ children }) => (
            <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-[#2b3247]">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed text-[#2b3247]">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }) => <strong className="font-semibold text-[#12172a]">{children}</strong>,
          code: ({ children }) => (
            <code className="rounded-md bg-black/[0.06] px-1.5 py-0.5 font-mono text-[12.5px] text-[#12172a]">
              {children}
            </code>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-[#7c6cff]/50 pl-4 text-[#4a5268]">{children}</blockquote>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-black/10 py-2 pr-3 text-xs font-semibold text-[#4a5268]">{children}</th>
          ),
          td: ({ children }) => <td className="border-b border-black/[0.06] py-2 pr-3">{children}</td>,
        }}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
