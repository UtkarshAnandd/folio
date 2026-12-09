import { DESK_ID, type Book, type Floor, type Shelf, type Subject } from '@/lib/types';

/** Shelf as stored by schema version 1, before floors and subjects existed. */
export interface ShelfV1 {
  id: string;
  name: string;
  order: number;
  createdAt: number;
}

export const LEGACY_UNSORTED_ID = 'unsorted';
export const GENERAL_FLOOR_ID = 'floor-general';
export const GENERAL_SUBJECT_ID = 'subject-general';

export interface MigrationResult {
  floors: Floor[];
  subjects: Subject[];
  shelves: Shelf[];
  /** Only the books whose shelf changed. */
  books: Book[];
}

/**
 * Version 1 → 2. Every user shelf becomes a shelf of one subject called "General"
 * on a floor called "General"; books on Unsorted move to the reading desk and the
 * Unsorted shelf disappears. With no user shelves, no floor is created, so the
 * first-run templates are offered instead.
 */
export function migrateV1toV2(shelvesV1: ShelfV1[], books: Book[], now = Date.now()): MigrationResult {
  const kept = shelvesV1.filter((s) => s.id !== LEGACY_UNSORTED_ID).sort((a, b) => a.order - b.order);
  const floors: Floor[] = [];
  const subjects: Subject[] = [];
  if (kept.length > 0) {
    floors.push({ id: GENERAL_FLOOR_ID, name: 'General', order: 0, createdAt: now });
    subjects.push({ id: GENERAL_SUBJECT_ID, floorId: GENERAL_FLOOR_ID, name: 'General', order: 0, createdAt: now });
  }
  const shelves: Shelf[] = kept.map((s, i) => ({
    id: s.id,
    subjectId: GENERAL_SUBJECT_ID,
    name: s.name,
    order: i,
    createdAt: s.createdAt,
  }));
  const valid = new Set(shelves.map((s) => s.id));
  const moved = books.filter((b) => !valid.has(b.shelfId) && b.shelfId !== DESK_ID).map((b) => ({ ...b, shelfId: DESK_ID }));
  return { floors, subjects, shelves, books: moved };
}
