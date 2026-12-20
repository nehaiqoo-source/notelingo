// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NotesSidebar } from '@/components/NotesSidebar';
import type { SavedNote } from '@/lib/types';

const makeNote = (overrides: Partial<SavedNote> = {}): SavedNote => ({
  id: 'n1',
  title: 'Launch Meeting Minutes',
  templateId: 'meeting',
  outputLanguage: 'en',
  createdAt: 1766200000000,
  turns: [],
  understanding: {} as SavedNote['understanding'],
  plan: {} as SavedNote['plan'],
  documentText: '# doc',
  metas: {},
  ttftMs: null,
  outputCheck: null,
  events: [],
  contextSummary: null,
  summaryMeta: null,
  piiMaskedCount: 0,
  ...overrides,
});

describe('NotesSidebar', () => {
  afterEach(cleanup);

  it('shows the empty state and fires onNewNote', () => {
    const onNewNote = vi.fn();
    render(<NotesSidebar notes={[]} activeNoteId={null} onNewNote={onNewNote} onSelectNote={vi.fn()} />);
    expect(screen.getByText(/generated notes will collect here/i)).toBeTruthy();
    fireEvent.click(screen.getByTestId('new-note'));
    expect(onNewNote).toHaveBeenCalled();
  });

  it('lists notes, marks the active one and fires onSelectNote', () => {
    const onSelectNote = vi.fn();
    const notes = [
      makeNote({ id: 'n1', title: 'Launch Meeting Minutes' }),
      makeNote({ id: 'n2', title: 'Client Call Summary', templateId: 'clean' }),
    ];
    render(<NotesSidebar notes={notes} activeNoteId="n2" onNewNote={vi.fn()} onSelectNote={onSelectNote} />);
    expect(screen.getByTestId('note-n1').textContent).toContain('Launch Meeting Minutes');
    expect(screen.getByTestId('note-n1').textContent).toContain('Meeting minutes');
    expect(screen.getByTestId('note-n2').getAttribute('aria-current')).toBe('true');
    expect(screen.getByTestId('note-n1').getAttribute('aria-current')).toBeNull();

    fireEvent.click(screen.getByTestId('note-n1'));
    expect(onSelectNote).toHaveBeenCalledWith('n1');
  });
});
