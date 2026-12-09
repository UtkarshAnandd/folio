/** SHA-256 hex digest of the original file bytes. Doubles as the duplicate check. */
export type BookId = string;

export interface ReadingProgress {
  /** 1-based page number the reader was last on. */
  page: number;
  /** 0..1 share of the document read, based on the furthest page reached. */
  fraction: number;
}

export interface Book {
  id: BookId;
  title: string;
  authors: string[];
  pageCount: number;
  shelfId: string;
  fileName: string;
  /** Blob store key for the original PDF. The original is never modified. */
  fileKey: string;
  /** Blob store key for the generated first-page cover, if one could be rendered. */
  coverKey?: string;
  /** Spine colour, derived deterministically from the id. */
  color: string;
  sizeBytes: number;
  addedAt: number;
  lastOpenedAt?: number;
  progress: ReadingProgress;
  schemaVersion: 1;
}

export interface Shelf {
  id: string;
  name: string;
  order: number;
  createdAt: number;
}

export const DEFAULT_SHELF_ID = 'unsorted';
export const DEFAULT_SHELF_NAME = 'Unsorted';
