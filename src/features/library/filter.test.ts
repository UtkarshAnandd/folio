import { describe, expect, it } from 'vitest';
import type { Book } from '@/lib/types';
import { queryBooks } from './filter';

const make = (id: string, patch: Partial<Book>): Book => ({
  id,
  title: id,
  authors: [],
  pageCount: 10,
  shelfId: 'unsorted',
  fileName: `${id}.pdf`,
  fileKey: id,
  color: '#000000',
  sizeBytes: 1,
  addedAt: 0,
  progress: { page: 1, fraction: 0 },
  schemaVersion: 1,
  ...patch,
});

const books = [
  make('a', { title: 'Computer Networks', authors: ['James Kurose'], addedAt: 1, shelfId: 'cn' }),
  make('b', { title: 'Operating Systems', authors: ['Remzi'], addedAt: 3, lastOpenedAt: 10, progress: { page: 5, fraction: 0.5 } }),
  make('c', { title: 'Écoles Normales', addedAt: 2, lastOpenedAt: 20 }),
];

describe('queryBooks', () => {
  it('filters by shelf', () => {
    expect(queryBooks(books, { shelfId: 'cn', sort: 'title' }).map((b) => b.id)).toEqual(['a']);
  });

  it('matches every search word across title and authors, ignoring case and accents', () => {
    expect(queryBooks(books, { search: 'kurose networks', sort: 'title' }).map((b) => b.id)).toEqual(['a']);
    expect(queryBooks(books, { search: 'ecoles', sort: 'title' }).map((b) => b.id)).toEqual(['c']);
    expect(queryBooks(books, { search: 'nothing here', sort: 'title' })).toEqual([]);
  });

  it('sorts', () => {
    expect(queryBooks(books, { sort: 'recent' }).map((b) => b.id)).toEqual(['b', 'c', 'a']);
    expect(queryBooks(books, { sort: 'opened' }).map((b) => b.id)).toEqual(['c', 'b', 'a']);
    expect(queryBooks(books, { sort: 'title' }).map((b) => b.id)).toEqual(['a', 'c', 'b']);
    expect(queryBooks(books, { sort: 'progress' })[0]?.id).toBe('b');
  });

  it('does not mutate the input', () => {
    const before = books.map((b) => b.id);
    queryBooks(books, { sort: 'title' });
    expect(books.map((b) => b.id)).toEqual(before);
  });
});
