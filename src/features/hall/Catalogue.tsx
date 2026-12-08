import { useEffect, useMemo, useRef, useState } from 'react';
import { DESK_NAME, type Book } from '@/lib/types';
import { locate, tree, type Structure } from '@/services/library/location';
import { NewSubjectDialog } from '@/features/organize/NewSubjectDialog';

export type CatalogueTarget = { kind: 'subject'; subjectId: string } | { kind: 'book'; book: Book } | { kind: 'desk' };

interface Props {
  books: Book[];
  structure: Structure;
  /** Subjects that have a bookcase in the hall. Others are listed but can't be flown to yet. */
  inHall: Set<string>;
  currentFloorId?: string;
  onGo: (target: CatalogueTarget) => void;
  onClose: () => void;
}

const plural = (n: number) => (n === 0 ? 'No books yet' : n === 1 ? '1 book' : `${n} books`);
const normalize = (s: string) => s.toLocaleLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

/** The plain path to everything in the hall: a searchable list on the Desk surface. */
export function Catalogue({ books, structure, inHall, currentFloorId, onGo, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const floors = useMemo(() => tree(structure), [structure]);
  const count = (shelfIds: string[]) => books.filter((b) => shelfIds.includes(b.shelfId)).length;
  const deskCount = books.filter((b) => locate(b.shelfId, structure).shelf === undefined).length;

  useEffect(() => input.current?.focus(), []);

  const words = normalize(query).split(/\s+/).filter(Boolean);
  const matches = (text: string) => words.every((w) => normalize(text).includes(w));
  const subjectHits = words.length
    ? floors.flatMap(({ floor, subjects }) => subjects.filter(({ subject }) => matches(subject.name)).map((s) => ({ floor, ...s })))
    : [];
  const bookHits = words.length ? books.filter((b) => matches([b.title, ...b.authors, b.fileName].join(' '))).slice(0, 20) : [];

  const item = 'flex w-full flex-col gap-0.5 rounded-lg px-3 py-2.5 text-left hover:bg-card focus-visible:bg-card disabled:opacity-60';

  return (
    <aside
      aria-label="Catalogue"
      className="fixed inset-y-0 left-0 z-30 flex w-[min(440px,100vw)] flex-col bg-paper text-ink shadow-[12px_0_40px_rgba(0,0,0,0.45)]"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !creating) {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="flex items-center px-5 pb-2 pt-4">
        <h2 className="flex-1 font-serif text-2xl">Catalogue</h2>
        <button type="button" aria-label="Close catalogue" onClick={onClose} className="grid size-11 place-items-center rounded-lg bg-card">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <label className="mx-5 mb-3 flex h-12 items-center gap-2.5 rounded-lg bg-card px-3.5 text-muted shadow-[inset_0_0_0_2px_var(--color-accent)]">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-4-4" />
        </svg>
        <input
          ref={input}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search books and subjects"
          aria-label="Search books and subjects"
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none focus-visible:outline-none"
        />
      </label>

      <div className="flex-1 overflow-auto px-3 pb-4">
        {words.length === 0 ? (
          <>
            <button type="button" className={item} onClick={() => onGo({ kind: 'desk' })}>
              <span className="text-[15px]">{DESK_NAME}</span>
              <span className="text-sm text-muted">
                {deskCount === 0 ? 'Nothing waiting' : deskCount === 1 ? '1 book waiting to be placed' : `${deskCount} books waiting to be placed`}
              </span>
            </button>
            {floors.map(({ floor, subjects }, i) => (
              <section key={floor.id} aria-label={`Level ${i + 1}: ${floor.name}`}>
                <p className="px-3 pb-1.5 pt-4 text-sm text-muted">
                  Level {i + 1}: {floor.name}
                </p>
                {subjects.length === 0 && <p className="px-3 py-1 text-sm text-muted">No subjects on this floor yet.</p>}
                {subjects.map(({ subject, shelves }) => (
                  <button
                    key={subject.id}
                    type="button"
                    className={item}
                    disabled={!inHall.has(subject.id)}
                    onClick={() => onGo({ kind: 'subject', subjectId: subject.id })}
                  >
                    <span className="text-[15px]">{subject.name}</span>
                    <span className="text-sm text-muted">
                      {plural(count(shelves.map((s) => s.id)))}
                      {inHall.has(subject.id) ? '' : ' · in the list view only for now'}
                    </span>
                  </button>
                ))}
              </section>
            ))}
          </>
        ) : (
          <>
            {subjectHits.length > 0 && <p className="px-3 pb-1.5 pt-4 text-sm text-muted">Subjects</p>}
            {subjectHits.map(({ floor, subject }) => (
              <button key={subject.id} type="button" className={item} disabled={!inHall.has(subject.id)} onClick={() => onGo({ kind: 'subject', subjectId: subject.id })}>
                <span className="text-[15px]">{subject.name}</span>
                <span className="text-sm text-muted">{floor.name}</span>
              </button>
            ))}
            {bookHits.length > 0 && <p className="px-3 pb-1.5 pt-4 text-sm text-muted">Books</p>}
            {bookHits.map((book) => (
              <button key={book.id} type="button" className={item} onClick={() => onGo({ kind: 'book', book })}>
                <span className="font-serif text-base">{book.title}</span>
                <span className="text-sm text-muted">{locate(book.shelfId, structure).label}</span>
              </button>
            ))}
            {subjectHits.length === 0 && bookHits.length === 0 && (
              <p className="px-3 py-5 text-[15px] text-muted">Nothing called “{query.trim()}” in your hall yet.</p>
            )}
          </>
        )}
      </div>

      <div className="border-t border-line px-5 py-3">
        <button type="button" className="min-h-11 rounded-lg px-3 text-sm font-medium hover:bg-card" onClick={() => setCreating(true)}>
          + New subject
        </button>
      </div>
      <NewSubjectDialog open={creating} floors={structure.floors} floorId={currentFloorId} onClose={() => setCreating(false)} />
    </aside>
  );
}

