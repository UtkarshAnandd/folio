import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import Dexie from 'dexie';
import type { Book, Floor, Shelf, Subject } from '@/lib/types';
import { createBrowserStorage } from './browser';
import { createMemoryStorage } from './memory';
import type { StorageService } from './types';

function book(id: string, overrides: Partial<Book> = {}): Book {
  return {
    id,
    title: `Book ${id}`,
    authors: ['A. Author'],
    pageCount: 120,
    shelfId: 'desk',
    fileName: `${id}.pdf`,
    fileKey: `file-${id}`,
    color: '#7a2e2e',
    sizeBytes: 1024,
    addedAt: 1,
    progress: { page: 1, fraction: 0 },
    schemaVersion: 1,
    ...overrides,
  };
}

let dbCounter = 0;
const implementations: Array<[string, () => StorageService]> = [
  ['memory', createMemoryStorage],
  ['indexeddb', () => createBrowserStorage({ dbName: `folio-test-${dbCounter++}`, forceIndexedDbBlobs: true })],
];

describe.each(implementations)('StorageService (%s)', (_name, create) => {
  it('stores, reads, updates and deletes books', async () => {
    const storage = create();
    await storage.books.put(book('a'));
    await storage.books.put(book('b'));
    expect((await storage.books.getAll()).map((b) => b.id).sort()).toEqual(['a', 'b']);

    await storage.books.put(book('a', { title: 'Renamed' }));
    expect((await storage.books.get('a'))?.title).toBe('Renamed');

    await storage.books.delete('a');
    expect(await storage.books.get('a')).toBeUndefined();
    expect(await storage.books.getAll()).toHaveLength(1);
  });

  it('returns copies so callers cannot mutate stored records', async () => {
    const storage = create();
    await storage.books.put(book('a'));
    const first = await storage.books.get('a');
    if (!first) throw new Error('missing');
    first.title = 'Mutated';
    expect((await storage.books.get('a'))?.title).toBe('Book a');
  });

  it('stores floors, subjects and shelves', async () => {
    const storage = create();
    const floor: Floor = { id: 'f1', name: 'Computer Science', order: 0, createdAt: 1 };
    const subject: Subject = { id: 'sub1', floorId: 'f1', name: 'Operating Systems', order: 0, createdAt: 1 };
    const shelf: Shelf = { id: 's1', subjectId: 'sub1', name: 'Shelf 1', order: 0, createdAt: 1 };
    await storage.floors.put(floor);
    await storage.subjects.put(subject);
    await storage.shelves.put(shelf);
    expect(await storage.floors.get('f1')).toEqual(floor);
    expect(await storage.subjects.get('sub1')).toEqual(subject);
    expect(await storage.shelves.get('s1')).toEqual(shelf);
  });

  it('stores binaries separately from metadata', async () => {
    const storage = create();
    const bytes = new Uint8Array([37, 80, 68, 70]);
    await storage.files.put('file-a', new Blob([bytes], { type: 'application/pdf' }));
    const stored = await storage.files.get('file-a');
    expect(new Uint8Array(await (stored as Blob).arrayBuffer())).toEqual(bytes);

    await storage.files.delete('file-a');
    expect(await storage.files.get('file-a')).toBeUndefined();
    await expect(storage.files.delete('never-existed')).resolves.toBeUndefined();
  });
});

describe('annotations', () => {
  it.each([
    ['memory', () => createMemoryStorage()],
    ['indexeddb', () => createBrowserStorage({ dbName: `folio-ann-${Math.random()}`, forceIndexedDbBlobs: true })],
  ])('lists and deletes by book (%s)', async (_name, make) => {
    const storage = make();
    const a = (id: string, bookId: string, page: number) =>
      ({ id, bookId, page, kind: 'bookmark', createdAt: 1, updatedAt: 1, schemaVersion: 1 }) as const;
    await storage.annotations.put(a('x', 'b1', 5));
    await storage.annotations.put(a('y', 'b1', 2));
    await storage.annotations.put(a('z', 'b2', 1));
    expect((await storage.annotations.listByBook('b1')).map((x) => x.id).sort()).toEqual(['x', 'y']);
    await storage.annotations.deleteByBook('b1');
    expect((await storage.annotations.getAll()).map((x) => x.id)).toEqual(['z']);
  });

  it('keeps existing data when upgrading a version 2 database', async () => {
    const name = `folio-v2-${Math.random()}`;
    const v2 = new Dexie(name);
    v2.version(2).stores({ books: 'id, shelfId, addedAt, lastOpenedAt, title', shelves: 'id, subjectId, order', blobs: 'key', floors: 'id, order', subjects: 'id, floorId, order' });
    await v2.table('books').put(book('kept'));
    v2.close();
    const storage = createBrowserStorage({ dbName: name, forceIndexedDbBlobs: true });
    expect((await storage.books.get('kept'))?.id).toBe('kept');
    expect(await storage.annotations.getAll()).toEqual([]);
  });
});

describe('schema upgrade', () => {
  it('migrates a version 1 database to floors, subjects and the desk', async () => {
    const name = 'folio-upgrade-test';
    const v1 = new Dexie(name);
    v1.version(1).stores({ books: 'id, shelfId, addedAt, lastOpenedAt, title', shelves: 'id, order', blobs: 'key' });
    await v1.table('shelves').bulkPut([
      { id: 'unsorted', name: 'Unsorted', order: 0, createdAt: 1 },
      { id: 'os', name: 'Operating Systems', order: 1, createdAt: 2 },
    ]);
    await v1.table('books').bulkPut([book('a', { shelfId: 'unsorted' }), book('b', { shelfId: 'os' })]);
    v1.close();

    const storage = createBrowserStorage({ dbName: name, forceIndexedDbBlobs: true });
    expect((await storage.floors.getAll()).map((f) => f.name)).toEqual(['General']);
    expect((await storage.shelves.getAll()).map((s) => s.id)).toEqual(['os']);
    expect((await storage.books.get('a'))?.shelfId).toBe('desk');
    expect((await storage.books.get('b'))?.shelfId).toBe('os');
  });
});
