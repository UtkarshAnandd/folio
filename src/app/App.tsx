import { lazy, Suspense, useCallback, useEffect } from 'react';
import { LibraryView } from '@/features/library/LibraryView';
import type { Book } from '@/lib/types';
import { loadLibrary } from './library-store';
import { useRoute } from './useRoute';

const ReaderView = lazy(() => import('@/features/reader/ReaderView'));

export function App() {
  const [route, navigate] = useRoute();

  useEffect(() => {
    void loadLibrary();
  }, []);

  const openBook = useCallback((book: Book) => navigate({ name: 'reader', bookId: book.id }), [navigate]);
  const closeBook = useCallback(() => navigate({ name: 'library' }), [navigate]);

  if (route.name === 'reader') {
    return (
      <Suspense fallback={<p className="p-10 text-center text-sm text-muted">Opening…</p>}>
        <ReaderView key={route.bookId} bookId={route.bookId} onClose={closeBook} />
      </Suspense>
    );
  }
  return <LibraryView onOpen={openBook} />;
}
