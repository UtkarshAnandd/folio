import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { seeded, seedFrom } from './random';

/*
 * The hall's geometry as pure data: where every bookcase stands, where every book sits and
 * where the camera may stop. The scene only draws what this returns, so it is unit-tested.
 * Units are metres. x runs along the front wall, y up, z out of the wall toward the open hall.
 */

export const FLOOR_H = 4.4;
export const GALLERY = 2.4;
export const BAY_W = 3.0;
export const PIL = 0.4;
export const DOOR_W = 2.0;
export const CASE_H = 3.3;
export const CASE_D = 0.42;
export const SIDE_DEPTH = 12;
export const ROWS = 6;
/** Subject bookcases on each floor's front wall. */
export const BAYS_PER_FLOOR = 4;
const ROW_GAP = (CASE_H - 0.14) / ROWS;
const MAX_DESK_BOOKS = 8;
/** Rows a subject's books fill, best first: eye level, then outward (1 = top row). */
export const ROW_PRIORITY = [4, 3, 5, 2, 6, 1];
/** Eye-level rows kept free for the user's books even when a subject is empty. */
const RESERVED_ROWS = 2;

export const DESK = { x: -0.7, y: 0.82, z: GALLERY + 3.25 };

export interface HallBook {
  id: string;
  title: string;
  pageCount: number;
  color: string;
}
export interface HallShelf {
  id: string;
  name: string;
  books: HallBook[];
}
export interface HallSubject {
  id: string;
  name: string;
  shelves: HallShelf[];
}
export interface HallFloor {
  id: string;
  name: string;
  subjects: HallSubject[];
}
export interface HallData {
  floors: HallFloor[];
  /** Books waiting on the reading desk. */
  desk: HallBook[];
}

export type PartType = 'pil' | 'bay' | 'door';
export interface WallPart {
  type: PartType;
  x: number;
  w: number;
}

function frontLayout() {
  const parts: PartType[] = ['pil', 'bay', 'pil', 'bay', 'pil', 'door', 'pil', 'bay', 'pil', 'bay', 'pil'];
  const widths: Record<PartType, number> = { pil: PIL, bay: BAY_W, door: DOOR_W };
  const width = parts.reduce((sum, p) => sum + widths[p], 0);
  let x = -width / 2;
  const items = parts.map((type): WallPart => {
    const w = widths[type];
    const item = { type, x: x + w / 2, w };
    x += w;
    return item;
  });
  return { width, items };
}

export const FRONT = frontLayout();
export const HALF = FRONT.width / 2;
/** Walking stops on every floor: the centres of the subject bookcases. */
export const STOPS = FRONT.items.filter((i) => i.type === 'bay').map((i) => i.x);

/** One book drawn in the hall. Books without a `bookId` are the hall's own decorative volumes. */
export interface BookInstance {
  matrix: Matrix4;
  color: string;
  /** Spine pattern 0–11: 0–5 narrow spines, 6–11 wide spines with labels. */
  variant: number;
  bookId?: string;
  floor: number;
  /** Index into STOPS, or null for side walls and the desk. */
  stop: number | null;
  /** 1-based physical shelf row from the top, or 0 on the desk. */
  row: number;
  /** Direction out of the shelf, toward the reader. */
  out: Vector3;
}

export interface BaySlot {
  floor: number;
  stop: number;
  x: number;
  subject?: HallSubject;
}

export interface HallLayout {
  floorCount: number;
  bays: BaySlot[];
  books: BookInstance[];
  bookends: Matrix4[];
  /** Subjects that did not fit on their floor's front wall (shown in the catalogue only). */
  unplaced: string[];
  /** Real books that did not fit in their bookcase. */
  overflow: string[];
}

const LEATHER = ['#5C1E18', '#3F2619', '#6E3E24', '#253A2C', '#4A4428', '#7A3324', '#232B3B', '#54321E', '#3A2119', '#8C5E33', '#62361F', '#2F4537', '#4E1F1F', '#6F5732', '#2A2521'];
const VELLUM = '#C9B58E';
const LYING = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
const FRONT_OUT = new Vector3(0, 0, 1);

/** Thickness grows with page count, within what still looks like a book. */
export function bookThickness(pageCount: number): number {
  return 0.028 + (Math.min(Math.max(pageCount, 1), 1200) / 1200) * 0.072;
}

const frontFrame = (x: number) => new Matrix4().makeTranslation(x, 0, 0);
const sideFrame = (side: number, z: number) =>
  new Matrix4().compose(
    new Vector3(side * HALF, 0, z),
    new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (-side * Math.PI) / 2),
    new Vector3(1, 1, 1),
  );
export const SIDE_CASES = [0, 1, 2].map((i) => 1.0 + GALLERY + 0.2 + i * (BAY_W + PIL) + BAY_W / 2);

/** Board height of a physical row (1 = top) on a floor. */
export const rowBoardY = (floor: number, row: number) => floor * FLOOR_H + 0.12 + (ROWS - row) * ROW_GAP;

export function layoutHall(data: HallData): HallLayout {
  const floorCount = Math.max(1, data.floors.length);
  const books: BookInstance[] = [];
  const bookends: Matrix4[] = [];
  const bays: BaySlot[] = [];
  const unplaced: string[] = [];
  const overflow: string[] = [];
  const m = new Matrix4();
  const q = new Quaternion();
  const euler = new Euler();

  const push = (
    frame: Matrix4,
    pos: Vector3,
    size: Vector3,
    rot: Quaternion,
    info: Omit<BookInstance, 'matrix' | 'out'>,
    out: Vector3,
  ) => {
    m.compose(pos, rot, size).premultiply(frame);
    books.push({ ...info, matrix: m.clone(), out: out.clone() });
  };

  /** The hall's own books: full shelves with the odd stack lying flat. */
  const decorCase = (
    frame: Matrix4,
    width: number,
    floor: number,
    stop: number | null,
    out: Vector3,
    seed: number,
    rows: number[] = [1, 2, 3, 4, 5, 6],
  ) => {
    const rand = seeded(seed);
    for (let row = 1; row <= ROWS; row++) {
      if (!rows.includes(row)) {
        rand();
        continue;
      }
      const shelfY = rowBoardY(floor, row);
      let cursor = -width / 2 + 0.1;
      const end = width / 2 - 0.1;
      const leather = () => {
        const vellum = rand() < 0.06;
        return vellum ? VELLUM : (LEATHER[Math.floor(rand() * LEATHER.length)] ?? LEATHER[0]!);
      };
      while (cursor < end - 0.04) {
        if (rand() < 0.035 && cursor + 0.36 < end) {
          const len = 0.3 + rand() * 0.06;
          let y = shelfY;
          const count = 2 + Math.floor(rand() * 3);
          for (let k = 0; k < count; k++) {
            const t = 0.045 + rand() * 0.03;
            push(frame, new Vector3(cursor + len / 2, y + t / 2, CASE_D - 0.17), new Vector3(t, len, 0.24 + rand() * 0.06), LYING,
              { color: leather(), variant: Math.floor(rand() * 6), floor, stop, row }, out);
            y += t;
          }
          cursor += len + 0.02;
          continue;
        }
        const thick = Math.min(0.035 + rand() * 0.06, end - cursor);
        const height = Math.min(0.26 + rand() * 0.17, ROW_GAP - 0.06);
        const depth = 0.24 + rand() * 0.08;
        euler.set(0, (rand() - 0.5) * 0.04, (rand() - 0.5) * 0.025);
        q.setFromEuler(euler);
        push(frame, new Vector3(cursor + thick / 2, shelfY + height / 2, CASE_D - depth / 2 - 0.02 - rand() * 0.025), new Vector3(thick, height, depth), q,
          { color: leather(), variant: (thick < 0.055 ? 0 : 6) + Math.floor(rand() * 6), floor, stop, row }, out);
        cursor += thick + 0.003;
      }
    }
  };

  /**
   * A subject's bookcase: the user's books fill rows from eye level outward, each Folio shelf
   * starting on a new row. Rows they don't need hold the hall's own volumes, except two
   * eye-level rows that stay free so an empty subject still reads as "your space".
   * Returns the rows used.
   */
  const subjectCase = (frame: Matrix4, width: number, floor: number, stop: number, subject: HallSubject) => {
    const usable = width - 0.2 - 0.1; // inner width, less room for two bookends
    // First pass: group books into rows. Each Folio shelf starts on a new row.
    const rows: HallBook[][] = [];
    for (const shelf of subject.shelves) {
      let current: HallBook[] | null = null;
      let used = 0;
      for (const book of shelf.books) {
        const thick = bookThickness(book.pageCount) + 0.004;
        if (!current || used + thick > usable) {
          current = [];
          rows.push(current);
          used = 0;
        }
        current.push(book);
        used += thick;
      }
    }
    // Second pass: place each row's books as a group centred on the shelf, held by bookends.
    const usedRows = new Set<number>();
    rows.forEach((group, slot) => {
      const row = ROW_PRIORITY[slot];
      if (row === undefined) {
        overflow.push(...group.map((b) => b.id));
        return;
      }
      usedRows.add(row);
      const board = rowBoardY(floor, row);
      const total = group.reduce((sum, b) => sum + bookThickness(b.pageCount) + 0.004, 0);
      let cursor = -total / 2;
      bookends.push(new Matrix4().makeTranslation(cursor - 0.02, board + 0.09, CASE_D / 2).premultiply(frame));
      for (const book of group) {
        const rand = seeded(seedFrom(book.id));
        const thick = bookThickness(book.pageCount);
        const height = Math.min(0.29 + rand() * 0.13, ROW_GAP - 0.06);
        const depth = 0.25 + rand() * 0.06;
        euler.set(0, (rand() - 0.5) * 0.03, (rand() - 0.5) * 0.02);
        q.setFromEuler(euler);
        push(frame, new Vector3(cursor + thick / 2, board + height / 2, CASE_D - depth / 2 - 0.02), new Vector3(thick, height, depth), q,
          { bookId: book.id, color: book.color, variant: (thick < 0.055 ? 0 : 6) + Math.floor(rand() * 6), floor, stop, row }, FRONT_OUT);
        cursor += thick + 0.004;
      }
      bookends.push(new Matrix4().makeTranslation(cursor + 0.016, board + 0.09, CASE_D / 2).premultiply(frame));
    });
    const reserved = new Set([...usedRows, ...ROW_PRIORITY.slice(0, RESERVED_ROWS)]);
    return ROW_PRIORITY.filter((r) => !reserved.has(r));
  };

  for (let f = 0; f < floorCount; f++) {
    const floor = data.floors[f];
    const subjects = floor?.subjects ?? [];
    unplaced.push(...subjects.slice(BAYS_PER_FLOOR).map((s) => s.id));
    let stop = 0;
    for (const part of FRONT.items) {
      if (part.type !== 'bay') continue;
      const subject = subjects[stop];
      bays.push({ floor: f, stop, x: part.x, subject });
      if (subject) {
        const free = subjectCase(frontFrame(part.x), part.w, f, stop, subject);
        decorCase(frontFrame(part.x), part.w, f, stop, FRONT_OUT, seedFrom(`bay-${f}-${stop}`), free);
      } else decorCase(frontFrame(part.x), part.w, f, stop, FRONT_OUT, seedFrom(`bay-${f}-${stop}`));
      stop++;
    }
    for (const side of [-1, 1]) {
      SIDE_CASES.forEach((z, i) => decorCase(sideFrame(side, z), BAY_W, f, null, new Vector3(-side, 0, 0), seedFrom(`side-${f}-${side}-${i}`)));
    }
  }

  // The reading desk: newest books in a small stack, lying flat.
  let y = DESK.y;
  data.desk.slice(0, MAX_DESK_BOOKS).forEach((book, i) => {
    const rand = seeded(seedFrom(book.id));
    const t = Math.min(bookThickness(book.pageCount), 0.07);
    const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (rand() - 0.5) * 0.3).multiply(LYING);
    push(new Matrix4(), new Vector3(DESK.x + (i % 2) * 0.03, y + t / 2, DESK.z), new Vector3(t, 0.36 - rand() * 0.06, 0.26), turn,
      { bookId: book.id, color: book.color, variant: 6 + (i % 6), floor: 0, stop: null, row: 0 }, new Vector3(0, 1, 0));
    y += t;
  });
  overflow.push(...data.desk.slice(MAX_DESK_BOOKS).map((b) => b.id));

  return { floorCount, bays, books, bookends, unplaced, overflow };
}
