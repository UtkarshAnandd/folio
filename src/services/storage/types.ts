import type { Annotation, Book, Floor, Shelf, Subject } from '@/lib/types';

export interface Repository<T extends { id: string }> {
  get(id: string): Promise<T | undefined>;
  getAll(): Promise<T[]>;
  put(item: T): Promise<void>;
  delete(id: string): Promise<void>;
}

/** Large binaries (original PDFs, covers). Kept apart from metadata by design. */
/** Annotations are read per book far more often than all at once, so they get an indexed lookup. */
export interface AnnotationRepository extends Repository<Annotation> {
  listByBook(bookId: string): Promise<Annotation[]>;
  deleteByBook(bookId: string): Promise<void>;
}

export interface BlobStore {
  put(key: string, data: Blob): Promise<void>;
  get(key: string): Promise<Blob | undefined>;
  delete(key: string): Promise<void>;
}

export interface StorageEstimate {
  usage: number;
  quota: number;
}

/**
 * The only way features touch persisted data. Components never call
 * IndexedDB or OPFS directly, so a test or future sync implementation can
 * be swapped in without changing features.
 */
export interface StorageService {
  books: Repository<Book>;
  floors: Repository<Floor>;
  subjects: Repository<Subject>;
  shelves: Repository<Shelf>;
  annotations: AnnotationRepository;
  files: BlobStore;
  /** Asks the browser not to evict Folio's data under storage pressure. */
  requestPersistence(): Promise<boolean>;
  isPersisted(): Promise<boolean>;
  estimate(): Promise<StorageEstimate>;
}
