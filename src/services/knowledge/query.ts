import type { Annotation, AnnotationKind, Book, HighlightColor } from '@/lib/types';
import { locate, type Structure } from '@/services/library/location';

/** One row of My Knowledge: an annotation with what is needed to show and open it. */
export interface KnowledgeItem {
  annotation: Annotation;
  book: Book;
  /** e.g. "Semester 5 › Operating Systems › Shelf 1", or "Reading desk". */
  place: string;
}

export interface KnowledgeQuery {
  search?: string;
  bookIds?: string[];
  subjectIds?: string[];
  colors?: HighlightColor[];
  kinds?: AnnotationKind[];
  sort?: 'newest' | 'oldest' | 'book';
}

const normalize = (s: string) => s.toLocaleLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

/**
 * Filters, searches and sorts every annotation in the library. Annotations whose book was
 * removed are dropped. Search matches the quote, the note, the book title and its authors;
 * every word must match somewhere.
 */
export function queryKnowledge(annotations: Annotation[], books: Book[], structure: Structure, q: KnowledgeQuery = {}): KnowledgeItem[] {
  const byId = new Map(books.map((b) => [b.id, b]));
  const words = normalize(q.search ?? '').split(/\s+/).filter(Boolean);
  const items: KnowledgeItem[] = [];

  for (const annotation of annotations) {
    const book = byId.get(annotation.bookId);
    if (!book) continue;
    if (q.bookIds?.length && !q.bookIds.includes(book.id)) continue;
    if (q.kinds?.length && !q.kinds.includes(annotation.kind)) continue;
    if (q.colors?.length && (!annotation.color || !q.colors.includes(annotation.color))) continue;
    const loc = locate(book.shelfId, structure);
    if (q.subjectIds?.length && (!loc.subject || !q.subjectIds.includes(loc.subject.id))) continue;
    if (words.length) {
      const haystack = normalize([annotation.anchor?.quote.exact, annotation.note, book.title, ...book.authors].filter(Boolean).join(' '));
      if (!words.every((w) => haystack.includes(w))) continue;
    }
    items.push({ annotation, book, place: loc.label });
  }

  const sort = q.sort ?? 'newest';
  const top = (a: Annotation) => a.anchor?.rects[0]?.y ?? -1;
  items.sort((x, y) => {
    if (sort === 'oldest') return x.annotation.createdAt - y.annotation.createdAt;
    if (sort === 'book')
      return (
        x.book.title.localeCompare(y.book.title) ||
        x.book.id.localeCompare(y.book.id) ||
        x.annotation.page - y.annotation.page ||
        top(x.annotation) - top(y.annotation)
      );
    return y.annotation.createdAt - x.annotation.createdAt;
  });
  return items;
}
