import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { prefersReducedMotion } from '@/lib/capabilities';
import type { Book } from '@/lib/types';
import { Bookcase } from './Bookcase';
import { Books, LIFT, PULL } from './Books';
import { layoutBookcases, type BookcaseLayout } from './layout';
import { PulledBook } from './PulledBook';
import { buildSpineAtlas } from './textures';

interface Props {
  books: Book[];
  onOpen: (book: Book) => void;
}

const FOV = 30;

/** Frames the whole bookcase whatever the window shape. */
function CameraRig({ layout }: { layout: BookcaseLayout }) {
  const { camera, size, invalidate } = useThree();
  useEffect(() => {
    const half = (FOV / 2) * (Math.PI / 180);
    const aspect = size.width / Math.max(size.height, 1);
    const fitHeight = (layout.height + 0.3) / 2 / Math.tan(half);
    const fitWidth = (layout.width + 0.3) / 2 / (Math.tan(half) * aspect);
    camera.position.set(0, 0.05, Math.max(fitHeight, fitWidth) + 0.2);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size, layout, invalidate]);
  return null;
}

/** Arrow-key navigation: left/right along the shelf, up/down to the nearest book on the next shelf. */
function nextFocus(layout: BookcaseLayout, current: number | undefined, key: string): number | undefined {
  const books = layout.books;
  if (books.length === 0) return undefined;
  if (current === undefined) return 0;
  const here = books[current];
  if (!here) return 0;
  if (key === 'ArrowRight') return Math.min(current + 1, books.length - 1);
  if (key === 'ArrowLeft') return Math.max(current - 1, 0);
  const row = here.row + (key === 'ArrowDown' ? 1 : -1);
  const candidates = books.filter((b) => b.row === row);
  if (candidates.length === 0) return current;
  return candidates.reduce((best, b) => (Math.abs(b.x - here.x) < Math.abs(best.x - here.x) ? b : best)).index;
}

export default function ShelfScene({ books, onOpen }: Props) {
  const cases = useMemo(() => layoutBookcases(books), [books]);
  const [caseIndex, setCaseIndex] = useState(0);
  const [focus, setFocus] = useState<{ layout: BookcaseLayout; index: number }>();
  const [pick, setPick] = useState<{ layout: BookcaseLayout; index: number }>();
  const safeCase = Math.min(caseIndex, cases.length - 1);
  const layout = cases[safeCase];
  const atlas = useMemo(() => (layout ? buildSpineAtlas(layout.books) : undefined), [layout]);

  useEffect(() => () => atlas?.texture.dispose(), [atlas]);

  if (!layout || !atlas) return null;
  // Focus and selection belong to one bookcase layout; they reset when it changes.
  const focused = focus?.layout === layout ? focus.index : undefined;
  const selected = pick?.layout === layout ? pick.index : undefined;
  const setFocused = (update: number | undefined | ((f: number | undefined) => number | undefined)) => {
    const index = typeof update === 'function' ? update(focused) : update;
    setFocus(index === undefined ? undefined : { layout, index });
  };
  const focusedBook = focused !== undefined ? layout.books[focused]?.book : undefined;
  const selectedPlaced = selected !== undefined ? layout.books[selected] : undefined;

  const select = (index: number) => {
    const book = layout.books[index]?.book;
    if (!book || selected !== undefined) return;
    if (prefersReducedMotion()) onOpen(book);
    else setPick({ layout, index });
  };

  const onKey = (e: KeyboardEvent) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      setFocused((f) => nextFocus(layout, f, e.key));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      select(focused ?? 0);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div
        className="relative min-h-0 flex-1 bg-[radial-gradient(ellipse_at_50%_35%,#f7eedf_0%,#e8dcc6_55%,#d6c6aa_100%)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/50"
        tabIndex={0}
        role="application"
        aria-label="Bookshelf. Use the arrow keys to choose a book and Enter to open it."
        aria-roledescription="3D bookshelf"
        data-testid="shelf-scene"
        data-books={layout.books.length}
        onKeyDown={onKey}
        onFocus={() => setFocused((f) => f ?? 0)}
        onBlur={() => setFocused(undefined)}
        style={{ cursor: focused !== undefined ? 'pointer' : 'default' }}
      >
        <Canvas frameloop="demand" dpr={[1, 2]} camera={{ fov: FOV, near: 0.1, far: 50 }} gl={{ antialias: true }}>
          <CameraRig layout={layout} />
          <hemisphereLight args={['#fff4e0', '#5b3d27', 0.9]} />
          <directionalLight position={[-2.5, 3, 4]} intensity={1.8} color="#ffe6c4" />
          <directionalLight position={[3, -1, 2]} intensity={0.35} color="#c9d8ff" />
          <Bookcase layout={layout} />
          <Books layout={layout} atlas={atlas} focused={focused} hidden={selected} onHover={setFocused} onSelect={select} />
          {selectedPlaced && (
            <PulledBook
              key={selectedPlaced.book.id}
              placed={selectedPlaced}
              atlas={atlas}
              startOffset={PULL}
              startLift={LIFT}
              onDone={() => onOpen(selectedPlaced.book)}
            />
          )}
        </Canvas>
      </div>

      <footer className="flex min-h-12 items-center gap-4 border-t border-line px-6 py-2 text-sm">
        <div className="min-w-0 flex-1 truncate" aria-live="polite">
          {focusedBook ? (
            <>
              <span className="font-serif text-base">{focusedBook.title}</span>
              {focusedBook.authors.length > 0 && <span className="text-muted"> · {focusedBook.authors.join(', ')}</span>}
              <span className="text-muted">
                {' '}
                · {focusedBook.pageCount} pages
                {focusedBook.progress.fraction > 0 && ` · ${Math.round(focusedBook.progress.fraction * 100)}% read`}
              </span>
            </>
          ) : (
            <span className="text-muted">Pick a book to start reading.</span>
          )}
        </div>
        {cases.length > 1 && (
          <div className="flex items-center gap-2 text-muted">
            <button type="button" disabled={safeCase === 0} onClick={() => setCaseIndex(safeCase - 1)} className="px-2 disabled:opacity-30" aria-label="Previous bookcase">
              ‹
            </button>
            <span>
              Case {safeCase + 1} of {cases.length}
            </span>
            <button
              type="button"
              disabled={safeCase === cases.length - 1}
              onClick={() => setCaseIndex(safeCase + 1)}
              className="px-2 disabled:opacity-30"
              aria-label="Next bookcase"
            >
              ›
            </button>
          </div>
        )}
      </footer>
    </div>
  );
}
