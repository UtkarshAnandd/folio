import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BAYS_PER_FLOOR, CASE_D, FLOOR_H, layoutHall, ROWS, STOPS, type HallBook, type HallData } from './layout';

const book = (id: string, pageCount = 200): HallBook => ({ id, title: id, pageCount, color: '#5C1E18' });
const position = (i: { matrix: { elements: number[] } }) => new Vector3(i.matrix.elements[12], i.matrix.elements[13], i.matrix.elements[14]);

function data(overrides: Partial<HallData> = {}): HallData {
  return {
    floors: [
      {
        id: 'f0',
        name: 'Semester 5',
        subjects: [
          { id: 'os', name: 'Operating Systems', shelves: [{ id: 's1', name: 'Shelf 1', books: [book('a'), book('b', 900)] }, { id: 's2', name: 'Shelf 2', books: [book('c')] }] },
          { id: 'cn', name: 'Networks', shelves: [{ id: 's3', name: 'Shelf 1', books: [] }] },
        ],
      },
      { id: 'f1', name: 'Semester 4', subjects: [] },
    ],
    desk: [book('d1'), book('d2')],
    ...overrides,
  };
}

describe('layoutHall', () => {
  it('places every real book exactly once', () => {
    const layout = layoutHall(data());
    const real = layout.books.filter((b) => b.bookId).map((b) => b.bookId);
    expect(real.sort()).toEqual(['a', 'b', 'c', 'd1', 'd2']);
    expect(layout.overflow).toEqual([]);
  });

  it('puts a subject on the bay matching its order, on its floor, and starts each shelf on a new row', () => {
    const layout = layoutHall(data());
    const a = layout.books.find((b) => b.bookId === 'a')!;
    const c = layout.books.find((b) => b.bookId === 'c')!;
    expect(a.floor).toBe(0);
    expect(a.stop).toBe(0);
    expect(a.row).toBe(4);
    expect(c.row).toBe(3);
    expect(Math.abs(position(a).x - STOPS[0]!)).toBeLessThan(1.5);
  });

  it('keeps real books inside their bookcase and on the right floor', () => {
    const layout = layoutHall(data());
    for (const b of layout.books.filter((x) => x.bookId && x.stop !== null)) {
      const p = position(b);
      expect(p.y).toBeGreaterThan(b.floor * FLOOR_H);
      expect(p.y).toBeLessThan((b.floor + 1) * FLOOR_H);
      expect(p.z).toBeGreaterThan(0);
      expect(p.z).toBeLessThan(CASE_D);
    }
  });

  it('makes thicker books for longer PDFs', () => {
    const layout = layoutHall(data());
    const scaleX = (id: string) => new Vector3().setFromMatrixColumn(layout.books.find((b) => b.bookId === id)!.matrix, 0).length();
    expect(scaleX('b')).toBeGreaterThan(scaleX('a'));
  });

  it('fills empty bays and side walls with decorative books only', () => {
    const layout = layoutHall(data());
    expect(layout.bays).toHaveLength(2 * BAYS_PER_FLOOR);
    const emptyBay = layout.books.filter((b) => b.floor === 1 && b.stop === 0);
    expect(emptyBay.length).toBeGreaterThan(50);
    expect(emptyBay.every((b) => !b.bookId)).toBe(true);
  });

  it('keeps the eye-level rows of a subject free for its books and fills the rest with the hall\'s volumes', () => {
    const layout = layoutHall(data());
    const cn = layout.books.filter((b) => b.floor === 0 && b.stop === 1);
    expect(cn.every((b) => !b.bookId)).toBe(true);
    expect(new Set(cn.map((b) => b.row))).toEqual(new Set([1, 2, 5, 6]));
    const os = layout.books.filter((b) => b.floor === 0 && b.stop === 0 && !b.bookId);
    expect(os.some((b) => b.row === 3 || b.row === 4)).toBe(false);
  });

  it('reports subjects beyond the front wall and books that do not fit', () => {
    const subjects = Array.from({ length: 6 }, (_, i) => ({ id: `s${i}`, name: `S${i}`, shelves: [] }));
    const many = Array.from({ length: 400 }, (_, i) => book(`x${i}`, 1200));
    subjects[0] = { id: 's0', name: 'Big', shelves: [{ id: 'sh', name: 'Shelf 1', books: many }] } as never;
    const layout = layoutHall({ floors: [{ id: 'f', name: 'F', subjects }], desk: [] });
    expect(layout.unplaced).toEqual(['s4', 's5']);
    expect(layout.overflow.length).toBeGreaterThan(0);
    expect(new Set(layout.books.filter((b) => b.bookId).map((b) => b.row)).size).toBe(ROWS);
  });

  it('is deterministic', () => {
    const a = layoutHall(data()).books.map((b) => b.matrix.elements.join());
    const b = layoutHall(data()).books.map((b) => b.matrix.elements.join());
    expect(a).toEqual(b);
  });
});
