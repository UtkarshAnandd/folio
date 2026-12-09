import type { Book } from '@/lib/types';

export type SortKey = 'recent' | 'opened' | 'title' | 'progress';

export const SORT_LABELS: Record<SortKey, string> = {
  recent: 'Recently added',
  opened: 'Recently opened',
  title: 'Title',
  progress: 'Progress',
};

export interface BookQuery {
  /** Only books on these shelves (DESK_ID for the reading desk). Undefined means all books. */
  shelfIds?: string[];
  search?: string;
  sort: SortKey;
}

function normalize(s: string) {
  return s.toLocaleLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
}

/** Filters by shelf and by every search word appearing in the title, authors or file name. */
export function queryBooks(books: Book[], { shelfIds, search = '', sort }: BookQuery): Book[] {
  const words = normalize(search).split(/\s+/).filter(Boolean);
  const filtered = books.filter((book) => {
    if (shelfIds && !shelfIds.includes(book.shelfId)) return false;
    if (words.length === 0) return true;
    const haystack = normalize([book.title, ...book.authors, book.fileName].join(' '));
    return words.every((w) => haystack.includes(w));
  });

  const compare: Record<SortKey, (a: Book, b: Book) => number> = {
    recent: (a, b) => b.addedAt - a.addedAt,
    opened: (a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0) || b.addedAt - a.addedAt,
    title: (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true }),
    progress: (a, b) => b.progress.fraction - a.progress.fraction,
  };
  return filtered.sort(compare[sort]);
}
