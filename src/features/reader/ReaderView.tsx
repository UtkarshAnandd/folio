import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { saveProgress, useLibrary } from '@/app/library-store';
import { prefs } from '@/lib/capabilities';
import { PdfPage } from './PdfPage';
import { ReaderToolbar } from './ReaderToolbar';
import { THEMES, type ReaderTheme } from './themes';
import { useReaderDocument } from './useReaderDocument';
import { readCurrentPage, scrollToPage, useNearPages } from './usePageTracking';

const MIN_SCALE = 0.4;
const MAX_SCALE = 4;

export default function ReaderView({ bookId, onClose }: { bookId: string; onClose: () => void }) {
  const { books, loaded } = useLibrary();
  const book = books.find((b) => b.id === bookId);
  const doc = useReaderDocument(book);
  const scroller = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(true);
  const [scale, setScale] = useState(1);
  const [sized, setSized] = useState(false);
  const [page, setPage] = useState(book?.progress.page ?? 1);
  const [theme, setThemeState] = useState<ReaderTheme>(() => (prefs.get('theme') as ReaderTheme) ?? 'light');
  const restored = useRef(false);
  const anchor = useRef<{ page: number; offset: number } | null>(null);

  const pageCount = doc.status === 'ready' ? doc.pdf.numPages : (book?.pageCount ?? 0);
  const near = useNearPages(scroller, [doc.status, pageCount]);
  const setTheme = (t: ReaderTheme) => {
    setThemeState(t);
    prefs.set('theme', t);
  };

  // Fit-to-width follows the window size.
  useEffect(() => {
    const root = scroller.current;
    if (!root || doc.status !== 'ready' || !fit) return;
    const update = () => {
      const width = Math.min(root.clientWidth - 48, 1100);
      setScale(Math.min(Math.max(width / doc.firstPage.width, MIN_SCALE), MAX_SCALE));
      setSized(true);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(root);
    return () => observer.disconnect();
  }, [doc, fit]);

  // Restore the saved position once, then keep the same spot when the zoom changes.
  useLayoutEffect(() => {
    const root = scroller.current;
    if (!root || doc.status !== 'ready' || !sized) return;
    if (!restored.current) {
      restored.current = true;
      scrollToPage(root, book?.progress.page ?? 1);
      return;
    }
    if (anchor.current) scrollToPage(root, anchor.current.page, anchor.current.offset);
    anchor.current = null;
  }, [doc.status, scale, sized, book?.progress.page]);

  const rememberAnchor = () => {
    const root = scroller.current;
    if (!root) return;
    const current = readCurrentPage(root);
    const el = root.querySelector<HTMLElement>(`[data-page="${current}"]`);
    anchor.current = { page: current, offset: el ? (root.scrollTop + 16 - el.offsetTop) / el.offsetHeight : 0 };
  };

  const zoom = useCallback((direction: 1 | -1) => {
    rememberAnchor();
    setFit(false);
    setScale((s) => Math.min(Math.max(s * (direction > 0 ? 1.15 : 1 / 1.15), MIN_SCALE), MAX_SCALE));
  }, []);

  const fitWidth = useCallback(() => {
    rememberAnchor();
    setFit(true);
  }, []);

  const jump = useCallback((n: number) => {
    if (scroller.current) scrollToPage(scroller.current, n);
  }, []);

  // Track the current page and save progress shortly after scrolling stops.
  useEffect(() => {
    const root = scroller.current;
    if (!root || doc.status !== 'ready') return;
    let frame = 0;
    let timer: ReturnType<typeof setTimeout>;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const current = readCurrentPage(root);
        setPage(current);
        clearTimeout(timer);
        timer = setTimeout(() => void saveProgress(bookId, { page: current, fraction: current / pageCount }), 600);
      });
    };
    root.addEventListener('scroll', onScroll, { passive: true });
    void saveProgress(bookId, { page: readCurrentPage(root), fraction: readCurrentPage(root) / pageCount });
    return () => {
      root.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [doc.status, bookId, pageCount]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowRight') jump(Math.min(page + 1, pageCount));
      else if (e.key === 'ArrowLeft') jump(Math.max(page - 1, 1));
      else if (e.key === '+' || e.key === '=') zoom(1);
      else if (e.key === '-') zoom(-1);
      else if (e.key === '0') fitWidth();
      else if (e.key === 'Escape') onClose();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [page, pageCount, jump, zoom, fitWidth, onClose]);

  if (loaded && !book) {
    return <Message text="This book isn’t in your library anymore." onBack={onClose} />;
  }

  const t = THEMES[theme];
  return (
    <div className="flex h-full flex-col" style={{ background: t.background }}>
      <ReaderToolbar
        title={book?.title ?? ''}
        page={page}
        pageCount={pageCount}
        zoomPercent={Math.round(scale * 100)}
        theme={theme}
        onBack={onClose}
        onJump={jump}
        onZoom={zoom}
        onFit={fitWidth}
        onTheme={setTheme}
      />
      <div ref={scroller} className="relative min-h-0 flex-1 overflow-auto px-6 pt-4" role="document" aria-label={book?.title}>
        {doc.status === 'loading' && <p className="p-10 text-center text-sm opacity-60">Opening…</p>}
        {doc.status === 'error' && <Message text={doc.message} onBack={onClose} />}
        {doc.status === 'ready' &&
          Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
            <PdfPage
              key={n}
              pdf={doc.pdf}
              pageNumber={n}
              scale={scale}
              fallbackSize={doc.firstPage}
              active={near.has(n)}
              filter={t.pageFilter}
              blend={t.blend}
              background={t.page}
            />
          ))}
      </div>
    </div>
  );
}

function Message({ text, onBack }: { text: string; onBack: () => void }) {
  return (
    <div className="mx-auto max-w-md p-10 text-center">
      <p className="text-sm">{text}</p>
      <button type="button" onClick={onBack} className="mt-4 text-sm underline">
        Back to the shelf
      </button>
    </div>
  );
}
