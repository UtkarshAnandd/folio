import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { LibraryView } from '@/features/library/LibraryView';
import { prefs, supportsWebGL } from '@/lib/capabilities';
import type { Book } from '@/lib/types';
import { loadLibrary } from './library-store';
import { useRoute } from './useRoute';

const ReaderView = lazy(() => import('@/features/reader/ReaderView'));
const HallView = lazy(() => import('@/features/hall/HallView'));

type Surface = 'hall' | 'list';

/** The hall needs WebGL and room; phones and old browsers get the list. */
function canShowHall() {
  return supportsWebGL() && window.matchMedia('(min-width: 760px)').matches;
}

function initialSurface(): Surface {
  if (!canShowHall()) return 'list';
  return prefs.get('surface') === 'list' ? 'list' : 'hall';
}

export function App() {
  const [route, navigate] = useRoute();
  const [surface, setSurfaceState] = useState<Surface>(initialSurface);

  useEffect(() => {
    void loadLibrary();
  }, []);

  const setSurface = useCallback((s: Surface) => {
    setSurfaceState(s);
    prefs.set('surface', s);
  }, []);
  const openBook = useCallback((book: Book) => navigate({ name: 'reader', bookId: book.id }), [navigate]);
  const closeBook = useCallback(() => navigate({ name: 'library' }), [navigate]);
  const reading = route.name === 'reader';

  const reader = reading && (
    <div className="fixed inset-0 z-50 bg-paper">
      <Suspense fallback={<p className="p-10 text-center text-sm text-muted">Opening…</p>}>
        <ReaderView key={route.bookId} bookId={route.bookId} onClose={closeBook} />
      </Suspense>
    </div>
  );

  if (surface === 'hall') {
    // The hall stays mounted under the reader, so closing a book can put it back on its shelf.
    return (
      <>
        <Suspense fallback={<div className="fixed inset-0 bg-[#120c08]" />}>
          <HallView reading={reading} onOpen={openBook} onShowList={() => setSurface('list')} />
        </Suspense>
        {reader}
      </>
    );
  }
  return reading ? reader : <LibraryView onOpen={openBook} onShowHall={canShowHall() ? () => setSurface('hall') : undefined} />;
}
