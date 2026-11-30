import { describe, expect, it } from 'vitest';
import type { Book } from '@/lib/types';
import { boardY, bookThickness, layoutBookcases, SHELF } from './layout';

const book = (n: number, pageCount = 300): Book => ({
  id: n.toString(16).padStart(64, 'a'),
  title: `B${n}`,
  authors: [],
  pageCount,
  shelfId: 'unsorted',
  fileName: '',
  fileKey: '',
  color: '#000000',
  sizeBytes: 0,
  addedAt: n,
  progress: { page: 1, fraction: 0 },
  schemaVersion: 1,
});

describe('layoutBookcases', () => {
  it('makes thicker spines for longer books, within limits', () => {
    expect(bookThickness(700)).toBeGreaterThan(bookThickness(100));
    expect(bookThickness(0)).toBeCloseTo(0.028);
    expect(bookThickness(10_000)).toBe(0.12);
  });

  it('keeps every book inside its shelf width and never overlaps neighbours', () => {
    const [first] = layoutBookcases(Array.from({ length: 60 }, (_, i) => book(i, 100 + i * 20)));
    if (!first) throw new Error('no case');
    for (const placed of first.books) {
      expect(placed.x - placed.thickness / 2).toBeGreaterThanOrEqual(-SHELF.innerWidth / 2);
      expect(placed.x + placed.thickness / 2).toBeLessThanOrEqual(SHELF.innerWidth / 2);
    }
    for (let i = 1; i < first.books.length; i++) {
      const a = first.books[i - 1];
      const b = first.books[i];
      if (a && b && a.row === b.row) expect(b.x - b.thickness / 2).toBeGreaterThan(a.x + a.thickness / 2);
    }
  });

  it('places every book exactly once and splits into cases of at most maxRows shelves', () => {
    const books = Array.from({ length: 400 }, (_, i) => book(i, 600));
    const cases = layoutBookcases(books);
    expect(cases.length).toBeGreaterThan(1);
    expect(cases.flatMap((c) => c.books.map((p) => p.book.id)).sort()).toEqual(books.map((b) => b.id).sort());
    for (const c of cases) expect(Math.max(...c.books.map((p) => p.row))).toBeLessThan(SHELF.maxRows);
  });

  it('shows at least three shelves even for a small library', () => {
    const [only] = layoutBookcases([book(1)]);
    expect(only?.rows).toBe(3);
    expect(only?.books[0]?.row).toBe(0);
  });

  it('stands books on their shelf board', () => {
    const [only] = layoutBookcases([book(1)]);
    const placed = only?.books[0];
    if (!only || !placed) throw new Error('missing');
    const boardTop = boardY(only.height, 0) + SHELF.board / 2;
    expect(placed.y - placed.height / 2).toBeCloseTo(boardTop, 6);
    // And fits under the board above it.
    expect(placed.y + placed.height / 2).toBeLessThan(only.height / 2 - SHELF.board / 2);
  });
});
