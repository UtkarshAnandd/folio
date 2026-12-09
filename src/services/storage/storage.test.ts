import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import type { Book, Shelf } from '@/lib/types';
import { createBrowserStorage } from './browser';
import { createMemoryStorage } from './memory';
import type { StorageService } from './types';

function book(id: string, overrides: Partial<Book> = {}): Book {
  return {
    id,
    title: `Book ${id}`,
    authors: ['A. Author'],
    pageCount: 120,
    shelfId: 'unsorted',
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

  it('stores shelves', async () => {
    const storage = create();
    const shelf: Shelf = { id: 's1', name: 'Operating Systems', order: 1, createdAt: 1 };
    await storage.shelves.put(shelf);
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
