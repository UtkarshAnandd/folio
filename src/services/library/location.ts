import { DESK_ID, DESK_NAME, type Floor, type Shelf, type Subject } from '@/lib/types';

export interface Structure {
  floors: Floor[];
  subjects: Subject[];
  shelves: Shelf[];
}

export interface Location {
  floor?: Floor;
  subject?: Subject;
  shelf?: Shelf;
  /** e.g. "Semester 5 › Operating Systems › Shelf 1", or "Reading desk". */
  label: string;
}

/** Where a shelf id lives in the hall. Unknown ids are treated as the desk. */
export function locate(shelfId: string, { floors, subjects, shelves }: Structure): Location {
  const shelf = shelfId === DESK_ID ? undefined : shelves.find((s) => s.id === shelfId);
  const subject = shelf && subjects.find((s) => s.id === shelf.subjectId);
  const floor = subject && floors.find((f) => f.id === subject.floorId);
  if (!shelf || !subject || !floor) return { label: DESK_NAME };
  return { floor, subject, shelf, label: `${floor.name} › ${subject.name} › ${shelf.name}` };
}

const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order;

/** Floors in order, each with its subjects in order, each with its shelves in order. */
export function tree({ floors, subjects, shelves }: Structure) {
  return [...floors].sort(byOrder).map((floor) => ({
    floor,
    subjects: subjects
      .filter((s) => s.floorId === floor.id)
      .sort(byOrder)
      .map((subject) => ({ subject, shelves: shelves.filter((sh) => sh.subjectId === subject.id).sort(byOrder) })),
  }));
}
