'use client';

import { getTemplate } from '@/lib/templates';
import type { SavedNote } from '@/lib/types';

export interface NotesSidebarProps {
  notes: SavedNote[];
  activeNoteId: string | null;
  onNewNote: () => void;
  onSelectNote: (id: string) => void;
}

export function NotesSidebar({ notes, activeNoteId, onNewNote, onSelectNote }: NotesSidebarProps) {
  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-slate-50/80 backdrop-blur-xl lg:flex print:hidden">
      <div className="px-4 pt-5">
        <button
          type="button"
          data-testid="new-note"
          onClick={onNewNote}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-violet-300 hover:bg-violet-50"
        >
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <path d="M8 3v10M3 8h10" strokeLinecap="round" />
          </svg>
          New note
        </button>
      </div>

      <div className="mt-6 flex min-h-0 flex-1 flex-col px-3">
        <h2 className="px-2 text-xs font-semibold text-slate-500">Notes</h2>
        {notes.length === 0 ? (
          <p className="mt-2 px-2 text-xs leading-relaxed text-slate-400">
            Your generated notes will collect here for this session.
          </p>
        ) : (
          <ul data-testid="notes-list" className="mt-2 space-y-1 overflow-y-auto pb-3">
            {notes.map((note) => {
              const active = note.id === activeNoteId;
              return (
                <li key={note.id}>
                  <button
                    type="button"
                    data-testid={`note-${note.id}`}
                    aria-current={active ? 'true' : undefined}
                    onClick={() => onSelectNote(note.id)}
                    className={`w-full rounded-xl px-3 py-2.5 text-left transition ${
                      active
                        ? 'bg-violet-50 ring-1 ring-violet-200'
                        : 'hover:bg-white'
                    }`}
                  >
                    <span className="block truncate text-sm font-medium text-slate-800">{note.title}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                      {getTemplate(note.templateId).label} ·{' '}
                      {new Date(note.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="border-t border-slate-200 px-4 py-3 text-[11px] leading-relaxed text-slate-400">
        Notes stay in this browser session. Nothing is stored on a server.
      </p>
    </aside>
  );
}
