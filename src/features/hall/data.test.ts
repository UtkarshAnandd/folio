import { describe, expect, it } from 'vitest';
import type { Book } from '@/lib/types';
import { buildTemplate } from '@/services/library/templates';
import { toHallData } from './data';

let n = 0;
const structure = buildTemplate('college', { newId: () => `id${n++}`, now: 1 });
const book = (id: string, shelfId: string, addedAt: number) => ({ id, shelfId, addedAt, title: id, pageCount: 100, color: '#000' }) as Book;

describe('toHallData', () => {
  it('groups books by floor, subject and shelf in order', () => {
    const os = structure.shelves[0]!.id;
    const data = toHallData([book('b', os, 2), book('a', os, 1)], structure);
    expect(data.floors.map((f) => f.name)).toEqual(['Semester 5', 'Semester 4', 'Placement prep']);
    expect(data.floors[0]!.subjects[0]!.shelves[0]!.books.map((b) => b.id)).toEqual(['a', 'b']);
  });

  it('stacks desk books with the newest on top, and sends orphaned books to the desk', () => {
    const data = toHallData([book('old', 'desk', 1), book('new', 'desk', 3), book('lost', 'gone', 2)], structure);
    expect(data.desk.map((b) => b.id)).toEqual(['old', 'lost', 'new']);
  });
});
