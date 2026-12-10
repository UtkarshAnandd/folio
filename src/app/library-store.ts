import { useSyncExternalStore } from 'react';
import { DESK_ID, type Book, type Floor, type ReadingProgress, type Shelf, type Subject } from '@/lib/types';
import { buildTemplate, type TemplateId } from '@/services/library/templates';
import { createImporter, type ImportOutcome, type ImportProgress } from '@/services/import/importer';
import { getStorage } from '@/services/storage';
import { releaseBlobUrl } from '@/features/library/useCoverUrl';

export interface LibraryState {
  loaded: boolean;
  books: Book[];
  floors: Floor[];
  subjects: Subject[];
  shelves: Shelf[];
  importing?: ImportProgress;
  lastImport?: ImportOutcome[];
  persisted?: boolean;
}

let state: LibraryState = { loaded: false, books: [], floors: [], subjects: [], shelves: [] };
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

const byOrder = <T extends { order: number }>(items: T[]) => [...items].sort((a, b) => a.order - b.order);
const nextOrder = (items: Array<{ order: number }>) => (items.length ? Math.max(...items.map((i) => i.order)) + 1 : 0);

export async function loadLibrary() {
  const storage = getStorage();
  const [books, floors, subjects, shelves, persisted] = await Promise.all([
    storage.books.getAll(),
    storage.floors.getAll(),
    storage.subjects.getAll(),
    storage.shelves.getAll(),
    storage.isPersisted(),
  ]);
  setState({ loaded: true, books, floors: byOrder(floors), subjects: byOrder(subjects), shelves: byOrder(shelves), persisted });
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
  // Highlights and bookmarks belong to the book, so they go with it.
  await storage.annotations.deleteByBook(id);
  await storage.files.delete(book.fileKey);
  if (book.coverKey) {
    await storage.files.delete(book.coverKey);
    releaseBlobUrl(book.coverKey);
  }
  setState({ books: state.books.filter((b) => b.id !== id) });
}

/** Adds a template's floors after any existing ones (first run, or later from the catalogue). */
export async function applyTemplate(id: TemplateId) {
  const storage = getStorage();
  const built = buildTemplate(id, { firstFloorOrder: nextOrder(state.floors) });
  await Promise.all([
    ...built.floors.map((f) => storage.floors.put(f)),
    ...built.subjects.map((s) => storage.subjects.put(s)),
    ...built.shelves.map((s) => storage.shelves.put(s)),
  ]);
  setState({
    floors: byOrder([...state.floors, ...built.floors]),
    subjects: byOrder([...state.subjects, ...built.subjects]),
    shelves: byOrder([...state.shelves, ...built.shelves]),
  });
  return built;
}

export async function createFloor(name: string): Promise<Floor | undefined> {
  const trimmed = name.trim();
  if (!trimmed) return undefined;
  const floor: Floor = { id: crypto.randomUUID(), name: trimmed, order: nextOrder(state.floors), createdAt: Date.now() };
  await getStorage().floors.put(floor);
  setState({ floors: byOrder([...state.floors, floor]) });
  return floor;
}

/** A new subject is a new bookcase, so it starts with one shelf. */
export async function createSubject(floorId: string, name: string): Promise<Subject | undefined> {
  const trimmed = name.trim();
  if (!trimmed || !state.floors.some((f) => f.id === floorId)) return undefined;
  const now = Date.now();
  const subject: Subject = {
    id: crypto.randomUUID(),
    floorId,
    name: trimmed,
    order: nextOrder(state.subjects.filter((s) => s.floorId === floorId)),
    createdAt: now,
  };
  const shelf: Shelf = { id: crypto.randomUUID(), subjectId: subject.id, name: 'Shelf 1', order: 0, createdAt: now };
  await getStorage().subjects.put(subject);
  await getStorage().shelves.put(shelf);
  setState({ subjects: byOrder([...state.subjects, subject]), shelves: byOrder([...state.shelves, shelf]) });
  return subject;
}

export async function createShelf(subjectId: string): Promise<Shelf | undefined> {
  if (!state.subjects.some((s) => s.id === subjectId)) return undefined;
  const siblings = state.shelves.filter((s) => s.subjectId === subjectId);
  const shelf: Shelf = {
    id: crypto.randomUUID(),
    subjectId,
    name: `Shelf ${siblings.length + 1}`,
    order: nextOrder(siblings),
    createdAt: Date.now(),
  };
  await getStorage().shelves.put(shelf);
  setState({ shelves: byOrder([...state.shelves, shelf]) });
  return shelf;
}

/** Moves a book and returns a function that puts it back (for the Undo toast). */
export async function moveBook(id: string, shelfId: string): Promise<(() => Promise<void>) | undefined> {
  const book = state.books.find((b) => b.id === id);
  if (!book || book.shelfId === shelfId) return undefined;
  const previous = book.shelfId;
  await saveBook({ ...book, shelfId });
  return async () => {
    const current = state.books.find((b) => b.id === id);
    if (current) await saveBook({ ...current, shelfId: previous });
  };
}

/** Deletes a shelf; its books go back to the reading desk. */
export async function deleteShelf(id: string) {
  const storage = getStorage();
  const moved = state.books.filter((b) => b.shelfId === id).map((b) => ({ ...b, shelfId: DESK_ID }));
  for (const book of moved) await storage.books.put(book);
  await storage.shelves.delete(id);
  setState({
    shelves: state.shelves.filter((s) => s.id !== id),
    books: state.books.map((b) => moved.find((m) => m.id === b.id) ?? b),
  });
}
