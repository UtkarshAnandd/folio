import { HIGHLIGHT_COLORS, type Annotation, type BookId, type HighlightColor, type PageRect } from '@/lib/types';
import type { StorageService } from '@/services/storage/types';
import { quoteAt } from './anchor';

export const MAX_NOTE_LENGTH = 10_000;

export interface NewHighlight {
  bookId: BookId;
  page: number;
  color: HighlightColor;
  /** Page text (services/pdf/text.ts) and the selected character range within it. */
  pageText: string;
  start: number;
  end: number;
  rects: PageRect[];
  note?: string;
}

/** Thrown for input that would store a broken annotation. Messages are written for users. */
export class AnnotationError extends Error {}

/** Restores a deleted annotation, for the Undo toast. */
export type Undo = () => Promise<void>;

const cleanNote = (note: string | undefined) => {
  const trimmed = note?.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > MAX_NOTE_LENGTH) throw new AnnotationError(`Notes can be up to ${MAX_NOTE_LENGTH.toLocaleString()} characters.`);
  return trimmed;
};

/**
 * Creates, edits and deletes highlights, notes and bookmarks. Pure data: no DOM, so the reader,
 * My Knowledge and the review feature all share the same rules, and everything is unit-tested.
 */
export function createAnnotationService(
  storage: StorageService,
  { now = (): number => Date.now(), newId = (): string => crypto.randomUUID() }: { now?: () => number; newId?: () => string } = {},
) {
  const repo = storage.annotations;

  async function requireBook(bookId: BookId, page: number) {
    const book = await storage.books.get(bookId);
    if (!book) throw new AnnotationError('That book is no longer in your library.');
    if (!Number.isInteger(page) || page < 1 || page > book.pageCount) throw new AnnotationError(`Page ${page} is not in this book.`);
    return book;
  }

  async function update(id: string, change: (a: Annotation) => Annotation) {
    const current = await repo.get(id);
    if (!current) throw new AnnotationError('That annotation no longer exists.');
    const next = { ...change(current), updatedAt: now() };
    await repo.put(next);
    return next;
  }

  return {
    async addHighlight(input: NewHighlight): Promise<Annotation> {
      await requireBook(input.bookId, input.page);
      if (!HIGHLIGHT_COLORS.includes(input.color)) throw new AnnotationError('Choose one of the highlight colours.');
      const { pageText, start, end } = input;
      if (!(start >= 0 && end <= pageText.length && end > start)) throw new AnnotationError('Select some text to highlight.');
      const quote = quoteAt(pageText, start, end);
      if (!quote.exact.trim()) throw new AnnotationError('Select some text to highlight.');
      if (input.rects.length === 0) throw new AnnotationError('The selection could not be placed on the page.');
      const t = now();
      const annotation: Annotation = {
        id: newId(),
        bookId: input.bookId,
        kind: 'highlight',
        page: input.page,
        color: input.color,
        note: cleanNote(input.note),
        anchor: { page: input.page, rects: input.rects, quote, start, end },
        createdAt: t,
        updatedAt: t,
        schemaVersion: 1,
      };
      await repo.put(annotation);
      return annotation;
    },

    /** Adds a bookmark to a page, or removes it if the page already has one. Returns the new state. */
    async toggleBookmark(bookId: BookId, page: number): Promise<Annotation | null> {
      await requireBook(bookId, page);
      const existing = (await repo.listByBook(bookId)).find((a) => a.kind === 'bookmark' && a.page === page);
      if (existing) {
        await repo.delete(existing.id);
        return null;
      }
      const t = now();
      const bookmark: Annotation = { id: newId(), bookId, kind: 'bookmark', page, createdAt: t, updatedAt: t, schemaVersion: 1 };
      await repo.put(bookmark);
      return bookmark;
    },

    async setNote(id: string, note: string): Promise<Annotation> {
      const clean = cleanNote(note);
      return update(id, (a) => {
        if (a.kind !== 'highlight') throw new AnnotationError('Notes are added to highlights.');
        return { ...a, note: clean };
      });
    },

    async setColor(id: string, color: HighlightColor): Promise<Annotation> {
      if (!HIGHLIGHT_COLORS.includes(color)) throw new AnnotationError('Choose one of the highlight colours.');
      return update(id, (a) => {
        if (a.kind !== 'highlight') throw new AnnotationError('Only highlights have a colour.');
        return { ...a, color };
      });
    },

    /** Deletes an annotation and returns a function that puts it back exactly as it was. */
    async remove(id: string): Promise<Undo | undefined> {
      const current = await repo.get(id);
      if (!current) return undefined;
      await repo.delete(id);
      return () => repo.put(current);
    },

    /** A book's annotations in reading order: by page, then top to bottom. */
    async forBook(bookId: BookId): Promise<Annotation[]> {
      const list = await repo.listByBook(bookId);
      const top = (a: Annotation) => a.anchor?.rects[0]?.y ?? -1;
      return list.sort((a, b) => a.page - b.page || top(a) - top(b) || a.createdAt - b.createdAt);
    },

    all: () => repo.getAll(),
  };
}

export type AnnotationService = ReturnType<typeof createAnnotationService>;
