import type { Book } from '@/lib/types';

/** Scene units are roughly metres, so proportions match a real bookcase. */
export const SHELF = {
  innerWidth: 3.2,
  rowHeight: 0.62,
  board: 0.04,
  side: 0.06,
  depth: 0.34,
  gap: 0.004,
  margin: 0.03,
  maxRows: 5,
} as const;

export interface PlacedBook {
  book: Book;
  index: number;
  row: number;
  /** Centre of the book. */
  x: number;
  y: number;
  z: number;
  thickness: number;
  height: number;
  depth: number;
}

export interface BookcaseLayout {
  rows: number;
  width: number;
  /** Inner height: rows × row height. */
  height: number;
  books: PlacedBook[];
}

/** Centre y of the board under shelf row `row` (0 = top) for a case `innerHeight` tall. */
export function boardY(innerHeight: number, row: number) {
  return innerHeight / 2 - (row + 1) * SHELF.rowHeight;
}

/** Small deterministic variation so a shelf doesn't look machine-made. */
function jitter(id: string, offset: number) {
  const n = Number.parseInt(id.slice(offset, offset + 4), 16);
  return Number.isNaN(n) ? 0.5 : n / 0xffff;
}

export function bookThickness(pageCount: number) {
  return Math.min(Math.max(0.028 + pageCount * 0.00012, 0.028), 0.12);
}

/**
 * Packs books left to right, row by row, into bookcases of up to `maxRows` shelves.
 * Row 0 is the top shelf. Each case is centred on the origin.
 */
export function layoutBookcases(books: Book[], maxRows: number = SHELF.maxRows): BookcaseLayout[] {
  const usable = SHELF.innerWidth - SHELF.margin * 2;
  const rows: Array<Array<{ book: Book; thickness: number }>> = [];
  let current: Array<{ book: Book; thickness: number }> = [];
  let used = 0;

  for (const book of books) {
    const thickness = bookThickness(book.pageCount);
    if (current.length > 0 && used + thickness > usable) {
      rows.push(current);
      current = [];
      used = 0;
    }
    current.push({ book, thickness });
    used += thickness + SHELF.gap;
  }
  if (current.length) rows.push(current);

  const cases: BookcaseLayout[] = [];
  for (let start = 0; start < rows.length; start += maxRows) {
    const caseRows = rows.slice(start, start + maxRows);
    const rowCount = Math.max(caseRows.length, 3);
    const height = rowCount * SHELF.rowHeight;
    const left = -SHELF.innerWidth / 2 + SHELF.margin;
    const placed: PlacedBook[] = [];

    caseRows.forEach((row, r) => {
      const floor = boardY(height, r) + SHELF.board / 2;
      let cursor = left;
      for (const { book, thickness } of row) {
        const h = 0.4 + jitter(book.id, 8) * 0.12;
        const d = 0.25 + jitter(book.id, 12) * 0.05;
        placed.push({
          book,
          index: placed.length,
          row: r,
          x: cursor + thickness / 2,
          y: floor + h / 2,
          z: SHELF.depth / 2 - d / 2 - 0.01,
          thickness,
          height: h,
          depth: d,
        });
        cursor += thickness + SHELF.gap;
      }
    });

    cases.push({ rows: rowCount, width: SHELF.innerWidth + SHELF.side * 2, height, books: placed });
  }
  return cases;
}
