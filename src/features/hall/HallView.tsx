import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { importFiles, moveBook, useLibrary } from '@/app/library-store';
import { Toast } from '@/components/ui';
import { prefs } from '@/lib/capabilities';
import type { Book } from '@/lib/types';
import { ImportStatus } from '@/features/library/ImportStatus';
import { useFileDrop } from '@/features/library/useFileDrop';
import { locate } from '@/services/library/location';
import { FirstRun } from '@/features/organize/FirstRun';
import { MoveDialog } from '@/features/organize/MoveDialog';
import { Catalogue, type CatalogueTarget } from './Catalogue';
import { toHallData } from './data';
import { createHallEngine, ZOOMS, type HallEngine, type ViewState } from './engine/engine';
import { BAYS_PER_FLOOR, STOPS } from './engine/layout';
import './hall.css';

interface Props {
  /** True while the reader is shown over the hall. */
  reading: boolean;
  onOpen: (book: Book) => void;
  onShowList: () => void;
}

const Chevron = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M9 6l6 6-6 6" />
  </svg>
);

const HINTS_KEY = 'hall-hints';

export default function HallView({ reading, onOpen, onShowList }: Props) {
  const { loaded, books, floors, subjects, shelves } = useLibrary();
  const structure = useMemo(() => ({ floors, subjects, shelves }), [floors, subjects, shelves]);
  const data = useMemo(() => toHallData(books, structure), [books, structure]);
  const titles = useMemo(() => new Map(books.map((b) => [b.id, b.title])), [books]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [engine, setEngine] = useState<HallEngine>();
  const [view, setView] = useState<ViewState>();
  const [hoverId, setHoverId] = useState<string>();
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);
  const [hintsDone, setHintsDone] = useState(() => prefs.get(HINTS_KEY) === 'done');
  const [catalogueOpen, setCatalogueOpen] = useState(false);
  const [moving, setMoving] = useState<Book>();
  const [toast, setToast] = useState<{ message: string; undo?: () => Promise<void> }>();
  const dismissToast = useCallback(() => setToast(undefined), []);
  const firstRun = loaded && floors.length === 0;
  const blocked = catalogueOpen || Boolean(moving) || firstRun;
  const latest = useRef({ data, titles, books, onOpen });

  useEffect(() => {
    latest.current = { data, titles, books, onOpen };
  });

  // The engine is created once; library changes go through setLibrary.
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let disposed = false;
    let instance: HallEngine | undefined;
    const offs: Array<() => void> = [];
    // Plaques and covers are drawn with Literata, so wait for it first.
    void document.fonts
      .load('600 44px "Literata Variable"')
      .catch(() => undefined)
      .then(() => {
        if (disposed) return;
        instance = createHallEngine(el, latest.current.data, latest.current.titles);
        offs.push(
          instance.on('view', (v) => {
            setView(v);
            // The hint has done its job once someone has walked to another bookcase or floor.
            if (v.stop > 0 || v.floor > 0) {
              setHintsDone(true);
              prefs.set(HINTS_KEY, 'done');
            }
          }),
          instance.on('hover', (h) => h && setHoverId(h.bookId)),
          instance.on('pick', (id) => void openBook(instance, id)),
        );
        setEngine(instance);
      });
    return () => {
      disposed = true;
      offs.forEach((off) => off());
      instance?.dispose();
    };
  }, []);

  useEffect(() => {
    engine?.setLibrary(data, titles);
  }, [engine, data, titles]);

  // Coming back from the reader plays the opening in reverse and puts the book back.
  // Scrolling and pointing pause while the reader, a dialog or the catalogue is open.
  useEffect(() => {
    if (!engine) return;
    if (reading) engine.setInputEnabled(false);
    else if (engine.isOpen()) void engine.closeBook().then(() => engine.setInputEnabled(!blocked));
    else engine.setInputEnabled(!blocked);
  }, [engine, reading, blocked]);

  // "/" opens the catalogue from anywhere in the hall.
  useEffect(() => {
    if (reading || blocked) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (e.key !== '/' || t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      setCatalogueOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reading, blocked]);

  const inHall = useMemo(
    () => new Set(data.floors.flatMap((f) => f.subjects.slice(0, BAYS_PER_FLOOR).map((s) => s.id))),
    [data],
  );

  async function go(target: CatalogueTarget) {
    setCatalogueOpen(false);
    setWelcomeDismissed(true);
    if (!engine) return;
    if (target.kind === 'desk') return engine.flyToDesk();
    if (target.kind === 'subject') {
      const bay = engine.layout().bays.find((b) => b.subject?.id === target.subjectId);
      if (bay) await engine.flyToSubject(bay.floor, bay.stop);
      return;
    }
    // A book that has no place in the hall yet opens straight in the reader.
    if (!(await engine.flyToBook(target.book.id))) onOpen(target.book);
  }

  async function move(book: Book, shelfId: string) {
    const undo = await moveBook(book.id, shelfId);
    if (undo) setToast({ message: `Moved to ${locate(shelfId, structure).label}`, undo });
  }

  const onFiles = useCallback((files: File[]) => void importFiles(files), []);
  const dragging = useFileDrop(onFiles, !reading);

  const hovered = books.find((b) => b.id === hoverId);
  const lastRead = useMemo(
    () => books.filter((b) => b.lastOpenedAt).sort((a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0))[0],
    [books],
  );
  const floor = view ? data.floors[view.floor] : undefined;
  const subject = view ? floor?.subjects[view.stop] : undefined;
  const hoverPlace = hovered ? locate(hovered.shelfId, structure) : undefined;

  const crumb: string[] = [];
  if (view) {
    crumb.push(`Level ${view.floor + 1}: ${floor?.name ?? 'Empty floor'}`);
    if (view.zoom > 0 && subject) crumb.push(subject.name);
  }

  let hint = '';
  if (view && view.over > 0) hint = `Keep scrolling to climb to Level ${view.floor + 2}`;
  else if (view && view.over < 0) hint = `Keep scrolling to go down to Level ${view.floor}`;
  else if (!hintsDone && data.floors.length > 1) hint = 'Scroll to walk along this floor. Keep going at the end to change floors.';
  else if (!hintsDone) hint = 'Scroll to walk along this floor.';

  const showWelcome = Boolean(view && view.floor === 0 && !view.locked && !welcomeDismissed && lastRead);

  return (
    <div className={`hall ${reading ? 'reading' : ''}`} data-testid="hall" data-books={data.floors.reduce((n, f) => n + f.subjects.reduce((m, s) => m + s.shelves.reduce((k, sh) => k + sh.books.length, 0), 0), 0) + data.desk.length}>
      <canvas
        ref={canvas}
        className="hall-scene"
        tabIndex={0}
        aria-label="Library hall. Scroll to walk along a floor; keep scrolling at the end to change level. Use the list view for a plain list of every book."
      />

      <div className="hall-hud">
        <header className="hall-top">
          <span className="hall-brand">Folio</span>
          {crumb.length > 0 && (
            <nav className="hall-crumb hall-panel" aria-label="Where you are">
              {crumb.map((part, i) => (
                <span key={part} className="flex items-center gap-2">
                  {i > 0 && <Chevron />}
                  {i === crumb.length - 1 ? <b>{part}</b> : <span>{part}</span>}
                </span>
              ))}
            </nav>
          )}
          <span className="flex-1" />
          <button type="button" className="hall-btn hall-panel" onClick={() => setCatalogueOpen(true)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h10" />
            </svg>
            Catalogue <kbd>/</kbd>
          </button>
          <button type="button" className="hall-btn hall-panel" onClick={onShowList}>
            List view
          </button>
          <button type="button" className="hall-primary" onClick={() => fileInput.current?.click()}>
            Add books
          </button>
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

        {data.floors.length > 0 && (
          <nav className="hall-rail hall-panel" aria-label="Floors">
            {data.floors.map((f, i) => (
              <button key={f.id} type="button" aria-current={view?.floor === i} aria-label={`Level ${i + 1}: ${f.name}`} onClick={() => engine?.goFloor(i)}>
                <span className="n">{i + 1}</span>
                <span className="label">{f.name}</span>
              </button>
            ))}
          </nav>
        )}

        <div className="hall-zoom hall-panel" role="group" aria-label="Zoom">
          {ZOOMS.map((z, i) => (
            <button key={z.label} type="button" aria-pressed={view?.zoom === i} onClick={() => engine?.setZoom(i)}>
              {z.label}
            </button>
          ))}
        </div>

        {showWelcome && lastRead && (
          <section className="hall-card hall-panel" aria-label="Continue reading">
            <p className="eyebrow">Welcome back. You were reading</p>
            <div>
              <p className="t">{lastRead.title}</p>
              <p className="s">
                {locate(lastRead.shelfId, structure).label}, page {lastRead.progress.page} of {lastRead.pageCount}
              </p>
            </div>
            <div className="hall-bar" aria-hidden="true">
              <div style={{ width: `${Math.round(lastRead.progress.fraction * 100)}%` }} />
            </div>
            <button
              type="button"
              className="hall-primary"
              onClick={async () => {
                setWelcomeDismissed(true);
                if (!engine) return;
                if (await engine.flyToBook(lastRead.id)) await openBook(engine, lastRead.id);
                else onOpen(lastRead);
              }}
            >
              Continue reading
            </button>
          </section>
        )}

        {books.length === 0 && !firstRun && (
          <section className="hall-card hall-panel" aria-label="Get started">
            <p className="t">Your hall is ready</p>
            <p className="s">Add PDFs and they wait on the reading desk until you give them a shelf. Everything stays on this device.</p>
            <button type="button" className="hall-primary" onClick={() => fileInput.current?.click()}>
              Add books
            </button>
          </section>
        )}

        {hovered && hoverPlace && !view?.locked && (
          <section className="hall-caption hall-panel" aria-live="polite">
            <div className="min-w-0 flex-1">
              <p className="t truncate">{hovered.title}</p>
              <p className="s">
                {hoverPlace.label}. {hovered.pageCount} pages.
              </p>
            </div>
            <button type="button" className="hall-btn rounded-lg" onClick={() => setMoving(hovered)}>
              Move to…
            </button>
            <button type="button" className="hall-primary" onClick={() => engine && void openBook(engine, hovered.id)}>
              Open
            </button>
          </section>
        )}

        {view && (
          <footer className="hall-map hall-panel">
            <div className="hall-dots" aria-hidden="true">
              {STOPS.map((_, i) => (
                <i key={i} className={`${i === view.stop ? 'on' : ''} ${floor?.subjects[i] ? '' : 'empty'}`} />
              ))}
            </div>
            {hint && <p>{hint}</p>}
            {data.floors.length > 1 && (
              <div className="hall-meter" aria-hidden="true">
                <div style={{ width: `${Math.round(view.overFraction * 100)}%` }} />
              </div>
            )}
          </footer>
        )}
      </div>

      {dragging && (
        <div className="pointer-events-none absolute inset-3 z-50 flex items-center justify-center rounded-2xl border-2 border-dashed border-brass bg-walnut/80">
          <p className="font-serif text-2xl">Drop PDFs to put them on the reading desk</p>
        </div>
      )}
      {!reading && <ImportStatus />}
      {catalogueOpen && (
        <Catalogue
          books={books}
          structure={structure}
          inHall={inHall}
          currentFloorId={view ? data.floors[view.floor]?.id : undefined}
          onGo={(t) => void go(t)}
          onClose={() => {
            setCatalogueOpen(false);
            canvas.current?.focus();
          }}
        />
      )}
      {moving && <MoveDialog book={moving} structure={structure} onClose={() => setMoving(undefined)} onMove={(id) => void move(moving, id)} />}
      {toast && (
        <Toast
          message={toast.message}
          actionLabel={toast.undo ? 'Undo' : undefined}
          onAction={async () => {
            await toast.undo?.();
            setToast(undefined);
          }}
          onDismiss={dismissToast}
        />
      )}
      {firstRun && !reading && <FirstRun />}
    </div>
  );

  async function openBook(instance: HallEngine | undefined, id: string) {
    const book = latest.current.books.find((b) => b.id === id);
    if (!instance || !book) return;
    setHoverId(undefined);
    if (await instance.open(id)) latest.current.onOpen(book);
  }
}
