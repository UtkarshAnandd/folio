import Dexie, { type Table } from 'dexie';
import type { Book, Shelf } from '@/lib/types';
import type { BlobStore, Repository, StorageService } from './types';

interface BlobRecord {
  key: string;
  data: Blob;
}

class FolioDatabase extends Dexie {
  books!: Table<Book, string>;
  shelves!: Table<Shelf, string>;
  blobs!: Table<BlobRecord, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      books: 'id, shelfId, addedAt, lastOpenedAt, title',
      shelves: 'id, order',
      blobs: 'key',
    });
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
    shelves: new DexieRepository(db.shelves),
    files: useOpfs ? new OpfsBlobStore() : new IndexedDbBlobStore(db.blobs),
    requestPersistence: async () => (await navigator.storage?.persist?.()) ?? false,
    isPersisted: async () => (await navigator.storage?.persisted?.()) ?? false,
    estimate: async () => {
      const result = await navigator.storage?.estimate?.();
      return { usage: result?.usage ?? 0, quota: result?.quota ?? 0 };
    },
  };
}
