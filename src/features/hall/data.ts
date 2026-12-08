import { DESK_ID, type Book, type Floor, type Shelf, type Subject } from '@/lib/types';
import { tree } from '@/services/library/location';
import type { HallBook, HallData } from './engine/layout';

const toHallBook = (b: Book): HallBook => ({ id: b.id, title: b.title, pageCount: b.pageCount, color: b.color });

/** Turns the library into what the hall draws. Newest desk books end up on top of the stack. */
export function toHallData(books: Book[], structure: { floors: Floor[]; subjects: Subject[]; shelves: Shelf[] }): HallData {
  const byShelf = new Map<string, Book[]>();
  for (const b of books) {
    const list = byShelf.get(b.shelfId);
    if (list) list.push(b);
    else byShelf.set(b.shelfId, [b]);
  }
  const onShelf = (id: string) => (byShelf.get(id) ?? []).sort((a, b) => a.addedAt - b.addedAt || a.id.localeCompare(b.id)).map(toHallBook);
  const known = new Set(structure.shelves.map((s) => s.id));
  // Books whose shelf no longer exists wait on the desk too.
  const desk = [...byShelf].flatMap(([id, list]) => (id === DESK_ID || !known.has(id) ? list : [])).sort((a, b) => b.addedAt - a.addedAt);

  return {
    floors: tree(structure).map(({ floor, subjects }) => ({
      id: floor.id,
      name: floor.name,
      subjects: subjects.map(({ subject, shelves }) => ({
        id: subject.id,
        name: subject.name,
        shelves: shelves.map((s) => ({ id: s.id, name: s.name, books: onShelf(s.id) })),
      })),
    })),
    desk: [...desk.slice(0, 8).reverse(), ...desk.slice(8)].map(toHallBook),
  };
}
