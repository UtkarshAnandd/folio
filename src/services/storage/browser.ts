import Dexie, { type Table } from 'dexie';
import type { Annotation, Book, Floor, Shelf, Subject } from '@/lib/types';
import { migrateV1toV2, type ShelfV1 } from './migrate';
import type { AnnotationRepository, BlobStore, Repository, StorageService } from './types';

interface BlobRecord {
  key: string;
  data: Blob;
}

class FolioDatabase extends Dexie {
  books!: Table<Book, string>;
  floors!: Table<Floor, string>;
  subjects!: Table<Subject, string>;
  shelves!: Table<Shelf, string>;
  annotations!: Table<Annotation, string>;
  blobs!: Table<BlobRecord, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      books: 'id, shelfId, addedAt, lastOpenedAt, title',
      shelves: 'id, order',
      blobs: 'key',
    });
    this.version(2)
      .stores({
        floors: 'id, order',
        subjects: 'id, floorId, order',
        shelves: 'id, subjectId, order',
      })
      .upgrade(async (tx) => {
        const shelves = await tx.table<ShelfV1, string>('shelves').toArray();
        const books = await tx.table<Book, string>('books').toArray();
        const result = migrateV1toV2(shelves, books);
        await tx.table('floors').bulkPut(result.floors);
        await tx.table('subjects').bulkPut(result.subjects);
        await tx.table('shelves').clear();
        await tx.table('shelves').bulkPut(result.shelves);
        await tx.table('books').bulkPut(result.books);
      });
    // Version 3 only adds a table; existing data is untouched.
    this.version(3).stores({ annotations: 'id, bookId, [bookId+page], kind, createdAt' });
  }
}

class DexieRepository<T extends { id: string }> implements Repository<T> {
  constructor(private table: Table<T, string>) {}

  get(id: string) {
    return this.table.get(id);
  }

  getAll() {
    return this.table.toArray();
  }

  async put(item: T) {
    await this.table.put(item);
  }

  delete(id: string) {
    return this.table.delete(id);
  }
}

class DexieAnnotationRepository extends DexieRepository<Annotation> implements AnnotationRepository {
  constructor(private annotations: Table<Annotation, string>) {
    super(annotations);
  }

  listByBook(bookId: string) {
    return this.annotations.where('bookId').equals(bookId).sortBy('page');
  }

  async deleteByBook(bookId: string) {
    await this.annotations.where('bookId').equals(bookId).delete();
  }
}

/** Fallback for browsers without writable OPFS: blobs live in IndexedDB. */
class IndexedDbBlobStore implements BlobStore {
  constructor(private table: Table<BlobRecord, string>) {}

  async put(key: string, data: Blob) {
    await this.table.put({ key, data });
  }

  async get(key: string) {
    return (await this.table.get(key))?.data;
  }

  delete(key: string) {
    return this.table.delete(key);
  }
}

const OPFS_DIR = 'folio-files';

/** Origin Private File System: fast, large, and kept out of IndexedDB. */
class OpfsBlobStore implements BlobStore {
  private dir: Promise<FileSystemDirectoryHandle>;

  constructor() {
    this.dir = navigator.storage
      .getDirectory()
      .then((root) => root.getDirectoryHandle(OPFS_DIR, { create: true }));
  }

  async put(key: string, data: Blob) {
    const handle = await (await this.dir).getFileHandle(safeName(key), { create: true });
    const writable = await handle.createWritable();
    await writable.write(data);
    await writable.close();
  }

  async get(key: string) {
    try {
      const handle = await (await this.dir).getFileHandle(safeName(key));
      return await handle.getFile();
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotFoundError') return undefined;
      throw error;
    }
  }

  async delete(key: string) {
    try {
      await (await this.dir).removeEntry(safeName(key));
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotFoundError') return;
      throw error;
    }
  }
}

function safeName(key: string) {
  return key.replace(/[^a-zA-Z0-9._-]/g, '_');
}

function supportsWritableOpfs(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.storage?.getDirectory === 'function' &&
    typeof FileSystemFileHandle !== 'undefined' &&
    'createWritable' in FileSystemFileHandle.prototype
  );
}

export interface BrowserStorageOptions {
  dbName?: string;
  /** Force the IndexedDB blob fallback (used in tests and unsupported browsers). */
  forceIndexedDbBlobs?: boolean;
}

export function createBrowserStorage(options: BrowserStorageOptions = {}): StorageService {
  const db = new FolioDatabase(options.dbName ?? 'folio');
  const useOpfs = !options.forceIndexedDbBlobs && supportsWritableOpfs();

  return {
    books: new DexieRepository(db.books),
    floors: new DexieRepository(db.floors),
    subjects: new DexieRepository(db.subjects),
    shelves: new DexieRepository(db.shelves),
    annotations: new DexieAnnotationRepository(db.annotations),
    files: useOpfs ? new OpfsBlobStore() : new IndexedDbBlobStore(db.blobs),
    requestPersistence: async () => (await navigator.storage?.persist?.()) ?? false,
    isPersisted: async () => (await navigator.storage?.persisted?.()) ?? false,
    estimate: async () => {
      const result = await navigator.storage?.estimate?.();
      return { usage: result?.usage ?? 0, quota: result?.quota ?? 0 };
    },
  };
}
