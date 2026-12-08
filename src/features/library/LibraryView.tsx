import { lazy, Suspense, useCallback, useMemo, useRef, useState } from 'react';
import { importFiles, useLibrary } from '@/app/library-store';
import { Button } from '@/components/ui';
import { prefersReducedMotion, prefs, supportsWebGL } from '@/lib/capabilities';
import type { Book } from '@/lib/types';
import { BookCard } from './BookCard';
import { EditBookDialog } from './EditBookDialog';
import { queryBooks, SORT_LABELS, type SortKey } from './filter';
import { ImportStatus } from './ImportStatus';
import { ShelfBar, shelfIdsFor, type Place } from './ShelfBar';
import { useFileDrop } from './useFileDrop';

const ShelfScene = lazy(() => import('@/features/shelf3d/ShelfScene'));

type ViewMode = 'shelf' | 'grid' | 'list';

function initialMode(): ViewMode {
  const saved = prefs.get('view') as ViewMode | null;
  const canShelf = supportsWebGL() && !prefersReducedMotion();
  if (saved === 'shelf' && !supportsWebGL()) return 'grid';
  return saved ?? (canShelf ? 'shelf' : 'grid');
}

export function LibraryView({ onOpen }: { onOpen: (book: Book) => void }) {
  const { loaded, books, floors, subjects, shelves, persisted } = useLibrary();
  const structure = useMemo(() => ({ floors, subjects, shelves }), [floors, subjects, shelves]);
  const [mode, setModeState] = useState<ViewMode>(initialMode);
  const [place, setPlace] = useState<Place>();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortKey>('recent');
  const [editing, setEditing] = useState<Book>();
  const fileInput = useRef<HTMLInputElement>(null);

  const setMode = (m: ViewMode) => {
    setModeState(m);
    prefs.set('view', m);
  };
  const visible = useMemo(
    () => queryBooks(books, { shelfIds: shelfIdsFor(place, structure), search, sort }),
    [books, place, structure, search, sort],
  );
  // New books go to the first shelf of the selected subject, otherwise to the reading desk.
  const onFiles = useCallback(
    (files: File[]) => void importFiles(files, place ? shelfIdsFor(place, structure)?.[0] : undefined),
    [place, structure],
  );
  const dragging = useFileDrop(onFiles);

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-line px-6 py-3">
        <h1 className="font-serif text-2xl tracking-tight">Folio</h1>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search titles and authors"
          aria-label="Search books"
          className="ml-auto w-full max-w-xs rounded-md border border-line bg-white/60 px-3 py-1.5 text-sm focus:border-accent focus:outline-none sm:w-64"
        />
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          aria-label="Sort books"
          className="rounded-md border border-line bg-transparent px-2 py-1.5 text-sm"
        >
          {Object.entries(SORT_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <div role="group" aria-label="View" className="flex overflow-hidden rounded-md border border-line text-sm">
          {(['shelf', 'grid', 'list'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              aria-label={`${m} view`}
              disabled={m === 'shelf' && !supportsWebGL()}
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 capitalize disabled:opacity-40 ${mode === m ? 'bg-ink text-paper' : 'hover:bg-ink/5'}`}
            >
              {m}
            </button>
          ))}
        </div>
        <Button variant="primary" onClick={() => fileInput.current?.click()}>
          Add books
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          hidden
          data-testid="file-input"
          onChange={(e) => {
            onFiles(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
      </header>

      <ShelfBar {...structure} books={books} active={place} onSelect={setPlace} />

      {books.length > 0 && persisted === false && (
        <p className="mx-6 mb-2 rounded-md bg-card px-3 py-2 text-sm text-muted shadow-[inset_0_0_0_1px_var(--color-line)]">
          Your browser hasn’t granted permanent storage, so it may clear Folio’s files if disk space runs low. Installing
          Folio as an app usually fixes this. Backup and restore is coming soon.
        </p>
      )}

      <main className="relative min-h-0 flex-1">
        {!loaded ? null : books.length === 0 ? (
          <EmptyState onPick={() => fileInput.current?.click()} />
        ) : visible.length === 0 ? (
          <p className="p-10 text-center text-muted">No books match. Try another search or subject.</p>
        ) : mode === 'shelf' ? (
          <Suspense fallback={<p className="p-10 text-center text-muted">Setting up the shelf…</p>}>
            <ShelfScene books={visible} onOpen={onOpen} />
          </Suspense>
        ) : (
          <div className="h-full overflow-auto px-6 pb-10">
            <ul
              className={
                mode === 'grid'
                  ? 'grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-x-6 gap-y-8 pt-2'
                  : 'mx-auto max-w-4xl'
              }
            >
              {visible.map((book) => (
                <BookCard key={book.id} book={book} layout={mode} onOpen={onOpen} onEdit={setEditing} />
              ))}
            </ul>
          </div>
        )}
      </main>

      {dragging && (
        <div className="pointer-events-none fixed inset-3 z-50 flex items-center justify-center rounded-2xl border-2 border-dashed border-accent bg-paper/85">
          <p className="font-serif text-2xl">Drop PDFs to add them to your shelf</p>
        </div>
      )}
      {editing && <EditBookDialog book={editing} structure={structure} onClose={() => setEditing(undefined)} />}
      <ImportStatus />
    </div>
  );
}

function EmptyState({ onPick }: { onPick: () => void }) {
  return (
    <div className="mx-auto flex h-full max-w-md flex-col items-center justify-center px-6 text-center">
      <div className="mb-6 flex items-end gap-1" aria-hidden>
        {['#5C1E18', '#253A2C', '#232B3B', '#8C5E33'].map((c, i) => (
          <div key={c} className="w-5 rounded-sm" style={{ background: c, height: 64 + ((i * 17) % 28) }} />
        ))}
        <div className="h-16 w-5 origin-bottom-left rotate-12 rounded-sm bg-[#4A4428]" />
      </div>
      <h2 className="font-serif text-2xl">Your shelf is empty</h2>
      <p className="mt-2 text-sm text-muted">
        Add your course PDFs, textbooks and papers. They stay on this device: nothing is uploaded.
      </p>
      <button type="button" onClick={onPick} className="mt-6 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover">
        Add books
      </button>
      <p className="mt-3 text-xs text-muted">or drop files anywhere on this page</p>
    </div>
  );
}
