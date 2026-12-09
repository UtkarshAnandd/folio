import { useSyncExternalStore } from 'react';
import { DEFAULT_SHELF_ID, DEFAULT_SHELF_NAME, type Book, type ReadingProgress, type Shelf } from '@/lib/types';
import { createImporter, type ImportOutcome, type ImportProgress } from '@/services/import/importer';
import { getStorage } from '@/services/storage';
import { releaseBlobUrl } from '@/features/library/useCoverUrl';

export interface LibraryState {
  loaded: boolean;
  books: Book[];
  shelves: Shelf[];
  importing?: ImportProgress;
  lastImport?: ImportOutcome[];
  persisted?: boolean;
}

let state: LibraryState = { loaded: false, books: [], shelves: [] };
const listeners = new Set<() => void>();

function setState(patch: Partial<LibraryState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function useLibrary(): LibraryState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}

const sortShelves = (shelves: Shelf[]) => [...shelves].sort((a, b) => a.order - b.order);

export async function loadLibrary() {
  const storage = getStorage();
  let shelves = await storage.shelves.getAll();
  if (!shelves.some((s) => s.id === DEFAULT_SHELF_ID)) {
    const unsorted: Shelf = { id: DEFAULT_SHELF_ID, name: DEFAULT_SHELF_NAME, order: 0, createdAt: Date.now() };
    await storage.shelves.put(unsorted);
    shelves = [...shelves, unsorted];
  }
  const [books, persisted] = await Promise.all([storage.books.getAll(), storage.isPersisted()]);
  setState({ loaded: true, books, shelves: sortShelves(shelves), persisted });
}

const importer = createImporter({
  storage: getStorage(),
  analyze: async (bytes) => {
    // PDF.js is loaded on demand so it stays out of the initial bundle.
    const { openPdf, closePdf, readDetails, renderCover } = await import('@/services/pdf/pdf');
    const pdf = await openPdf(bytes);
    try {
      const details = await readDetails(pdf);
      const cover = await renderCover(pdf).catch(() => undefined);
      return { ...details, cover };
    } finally {
      await closePdf(pdf);
    }
  },
});

export async function importFiles(files: File[], shelfId?: string) {
  if (files.length === 0) return [];
  const hadBooks = state.books.length > 0;
  setState({ importing: { done: 0, total: files.length }, lastImport: undefined });
  const outcomes = await importer.importFiles(files, {
    shelfId,
    onProgress: (importing) => setState({ importing }),
  });
  const added = outcomes.flatMap((o) => (o.status === 'added' ? [o.book] : []));
  setState({ books: [...state.books, ...added], importing: undefined, lastImport: outcomes });

  // After the first successful import, ask the browser to keep Folio's data under storage pressure.
  if (!hadBooks && added.length > 0) {
    const persisted = await getStorage().requestPersistence().catch(() => false);
    setState({ persisted });
  }
  return outcomes;
}

export function dismissImportReport() {
  setState({ lastImport: undefined });
}

async function saveBook(book: Book) {
  await getStorage().books.put(book);
  setState({ books: state.books.map((b) => (b.id === book.id ? book : b)) });
}

export async function updateBook(id: string, patch: Partial<Pick<Book, 'title' | 'authors' | 'shelfId'>>) {
  const book = state.books.find((b) => b.id === id);
  if (book) await saveBook({ ...book, ...patch });
}

export async function saveProgress(id: string, progress: ReadingProgress) {
  const book = state.books.find((b) => b.id === id);
  if (!book) return;
  const fraction = Math.max(book.progress.fraction, progress.fraction);
  await saveBook({ ...book, progress: { page: progress.page, fraction }, lastOpenedAt: Date.now() });
}

export async function deleteBook(id: string) {
  const storage = getStorage();
  const book = state.books.find((b) => b.id === id);
  if (!book) return;
  await storage.books.delete(id);
  await storage.files.delete(book.fileKey);
  if (book.coverKey) {
    await storage.files.delete(book.coverKey);
    releaseBlobUrl(book.coverKey);
  }
  setState({ books: state.books.filter((b) => b.id !== id) });
}

export async function createShelf(name: string): Promise<Shelf | undefined> {
  const trimmed = name.trim();
  if (!trimmed) return undefined;
  const shelf: Shelf = {
    id: crypto.randomUUID(),
    name: trimmed,
    order: Math.max(0, ...state.shelves.map((s) => s.order)) + 1,
    createdAt: Date.now(),
  };
  await getStorage().shelves.put(shelf);
  setState({ shelves: sortShelves([...state.shelves, shelf]) });
  return shelf;
}

/** Deletes a shelf and moves its books to Unsorted. The default shelf cannot be deleted. */
export async function deleteShelf(id: string) {
  if (id === DEFAULT_SHELF_ID) return;
  const storage = getStorage();
  const moved = state.books.filter((b) => b.shelfId === id).map((b) => ({ ...b, shelfId: DEFAULT_SHELF_ID }));
  for (const book of moved) await storage.books.put(book);
  await storage.shelves.delete(id);
  setState({
    shelves: state.shelves.filter((s) => s.id !== id),
    books: state.books.map((b) => moved.find((m) => m.id === b.id) ?? b),
  });
}
