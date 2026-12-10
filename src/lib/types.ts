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
  /** A shelf id, or DESK_ID while the book waits on the reading desk. */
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

/** A level of the hall, e.g. "Computer Science" or "Semester 5". Order 0 is the ground floor. */
export interface Floor {
  id: string;
  name: string;
  order: number;
  createdAt: number;
}

/** One bookcase with a brass plaque, e.g. "Operating Systems". */
export interface Subject {
  id: string;
  floorId: string;
  name: string;
  /** Position along the floor's walk. */
  order: number;
  createdAt: number;
}

/** One row inside a subject's bookcase. Order 0 is the top shelf. */
export interface Shelf {
  id: string;
  subjectId: string;
  name: string;
  order: number;
  createdAt: number;
}

/** `Book.shelfId` for books waiting on the reading desk, not yet placed on a shelf. */
export const DESK_ID = 'desk';
export const DESK_NAME = 'Reading desk';

export const HIGHLIGHT_COLORS = ['yellow', 'green', 'blue', 'pink'] as const;
export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number];

/** A rectangle on a page as fractions of the page's width and height (0..1), so it holds at any zoom. */
export interface PageRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The quoted text plus some context, used to find a highlight again if the text layer shifts. */
export interface TextQuote {
  exact: string;
  prefix: string;
  suffix: string;
}

export interface PdfAnchor {
  /** 1-based page number. */
  page: number;
  rects: PageRect[];
  quote: TextQuote;
  /** Character offsets into the page text (see services/pdf/text.ts) when the highlight was made. */
  start: number;
  end: number;
}

export type AnnotationKind = 'highlight' | 'bookmark';

/**
 * A highlight (with an optional note) or a page bookmark. Stored apart from the PDF,
 * which is never modified.
 */
export interface Annotation {
  id: string;
  bookId: BookId;
  kind: AnnotationKind;
  /** 1-based page number. */
  page: number;
  color?: HighlightColor;
  note?: string;
  /** Present for highlights; bookmarks mark a whole page. */
  anchor?: PdfAnchor;
  createdAt: number;
  updatedAt: number;
  schemaVersion: 1;
}
