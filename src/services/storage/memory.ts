import type { Annotation } from '@/lib/types';
import type { AnnotationRepository, BlobStore, Repository, StorageService } from './types';

class MemoryRepository<T extends { id: string }> implements Repository<T> {
  private items = new Map<string, T>();

  async get(id: string) {
    const item = this.items.get(id);
    return item ? structuredClone(item) : undefined;
  }

  async getAll() {
    return [...this.items.values()].map((item) => structuredClone(item));
  }

  async put(item: T) {
    this.items.set(item.id, structuredClone(item));
  }

  async delete(id: string) {
    this.items.delete(id);
  }
}

class MemoryAnnotationRepository extends MemoryRepository<Annotation> implements AnnotationRepository {
  async listByBook(bookId: string) {
    return (await this.getAll()).filter((a) => a.bookId === bookId);
  }

  async deleteByBook(bookId: string) {
    for (const a of await this.listByBook(bookId)) await this.delete(a.id);
  }
}

class MemoryBlobStore implements BlobStore {
  private blobs = new Map<string, Blob>();

  async put(key: string, data: Blob) {
    this.blobs.set(key, data);
  }

  async get(key: string) {
    return this.blobs.get(key);
  }

  async delete(key: string) {
    this.blobs.delete(key);
  }
}

/** In-memory implementation for tests. Nothing survives a reload. */
export function createMemoryStorage(): StorageService {
  return {
    books: new MemoryRepository(),
    floors: new MemoryRepository(),
    subjects: new MemoryRepository(),
    shelves: new MemoryRepository(),
    annotations: new MemoryAnnotationRepository(),
    files: new MemoryBlobStore(),
    requestPersistence: async () => false,
    isPersisted: async () => false,
    estimate: async () => ({ usage: 0, quota: 0 }),
  };
}
