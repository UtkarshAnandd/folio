import { describe, expect, it } from 'vitest';
import { DESK_ID, type Book } from '@/lib/types';
import { GENERAL_SUBJECT_ID, migrateV1toV2 } from './migrate';

const book = (id: string, shelfId: string) => ({ id, shelfId, title: id }) as Book;

describe('migrateV1toV2', () => {
  it('moves user shelves under a General subject and Unsorted books to the desk', () => {
    const result = migrateV1toV2(
      [
        { id: 'unsorted', name: 'Unsorted', order: 0, createdAt: 1 },
        { id: 'os', name: 'Operating Systems', order: 2, createdAt: 2 },
        { id: 'cn', name: 'Networks', order: 1, createdAt: 3 },
      ],
      [book('a', 'unsorted'), book('b', 'os'), book('c', 'gone')],
      10,
    );
    expect(result.floors.map((f) => f.name)).toEqual(['General']);
    expect(result.subjects).toHaveLength(1);
    expect(result.shelves.map((s) => [s.id, s.order, s.subjectId])).toEqual([
      ['cn', 0, GENERAL_SUBJECT_ID],
      ['os', 1, GENERAL_SUBJECT_ID],
    ]);
    expect(result.books.map((b) => [b.id, b.shelfId])).toEqual([
      ['a', DESK_ID],
      ['c', DESK_ID],
    ]);
  });

  it('creates no floor when the user had only Unsorted', () => {
    const result = migrateV1toV2([{ id: 'unsorted', name: 'Unsorted', order: 0, createdAt: 1 }], [book('a', 'unsorted')]);
    expect(result.floors).toEqual([]);
    expect(result.subjects).toEqual([]);
    expect(result.shelves).toEqual([]);
    expect(result.books[0]?.shelfId).toBe(DESK_ID);
  });
});
