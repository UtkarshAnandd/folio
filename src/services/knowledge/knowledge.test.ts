import { describe, expect, it } from 'vitest';
import { DESK_ID, type Annotation, type Book } from '@/lib/types';
import { buildTemplate } from '@/services/library/templates';
import { toMarkdown } from './markdown';
import { queryKnowledge } from './query';

let n = 0;
const structure = buildTemplate('college', { newId: () => `id${n++}`, now: 1 });
const osShelf = structure.shelves[0]!.id;
const osSubject = structure.subjects[0]!.id;

const book = (id: string, title: string, shelfId: string, authors: string[] = []) => ({ id, title, shelfId, authors }) as unknown as Book;
const books = [book('os', 'Operating Systems', osShelf, ['Remzi Arpaci-Dusseau']), book('db', 'Databases', DESK_ID)];

const hl = (id: string, bookId: string, page: number, exact: string, extra: Partial<Annotation> = {}): Annotation => ({
  id,
  bookId,
  kind: 'highlight',
  page,
  color: 'yellow',
  anchor: { page, rects: [{ x: 0, y: 0.5, w: 0.1, h: 0.02 }], quote: { exact, prefix: '', suffix: '' }, start: 0, end: exact.length },
  createdAt: Number(id.slice(1)),
  updatedAt: 0,
  schemaVersion: 1,
  ...extra,
});

const annotations: Annotation[] = [
  hl('a1', 'os', 9, 'A deadlock needs four conditions', { note: 'Coffman conditions' }),
  hl('a2', 'db', 2, 'Normal forms reduce redundancy', { color: 'green' }),
  hl('a3', 'os', 3, 'Paging uses fixed-size frames'),
  { id: 'a4', bookId: 'os', kind: 'bookmark', page: 1, createdAt: 4, updatedAt: 4, schemaVersion: 1 },
  hl('a5', 'removed-book', 1, 'orphan'),
];

describe('queryKnowledge', () => {
  it('lists every annotation of existing books, newest first, with its place', () => {
    const items = queryKnowledge(annotations, books, structure);
    expect(items.map((i) => i.annotation.id)).toEqual(['a4', 'a3', 'a2', 'a1']);
    expect(items.find((i) => i.book.id === 'db')?.place).toBe('Reading desk');
    expect(items.find((i) => i.book.id === 'os')?.place).toBe('Semester 5 › Operating Systems › Shelf 1');
  });

  it('searches quotes, notes, titles and authors, ignoring case and accents', () => {
    const ids = (search: string) => queryKnowledge(annotations, books, structure, { search }).map((i) => i.annotation.id);
    expect(ids('coffman')).toEqual(['a1']);
    expect(ids('DEADLOCK four')).toEqual(['a1']);
    expect(ids('arpaci')).toEqual(['a4', 'a3', 'a1']);
    expect(ids('nothing like this')).toEqual([]);
  });

  it('filters by book, subject, colour and kind, and sorts by book order', () => {
    const q = (query: Parameters<typeof queryKnowledge>[3]) => queryKnowledge(annotations, books, structure, query).map((i) => i.annotation.id);
    expect(q({ colors: ['green'] })).toEqual(['a2']);
    expect(q({ kinds: ['bookmark'] })).toEqual(['a4']);
    expect(q({ subjectIds: [osSubject], sort: 'book', kinds: ['highlight'] })).toEqual(['a3', 'a1']);
    expect(q({ bookIds: ['db'] })).toEqual(['a2']);
    expect(q({ sort: 'oldest' })).toEqual(['a1', 'a2', 'a3', 'a4']);
  });
});

describe('toMarkdown', () => {
  it('groups by book in reading order and escapes Markdown characters', () => {
    const special = hl('a6', 'db', 1, 'Use *SELECT* with care\nand [joins]', { note: 'See #3' });
    const md = toMarkdown(queryKnowledge([...annotations, special], books, structure, { sort: 'book' }), {
      exportedAt: new Date('2026-12-10T00:00:00Z'),
    });
    expect(md).toContain('Exported 2026-12-10.');
    expect(md.indexOf('## Databases')).toBeLessThan(md.indexOf('## Operating Systems'));
    expect(md).toContain('> Use \\*SELECT\\* with care\n> and \\[joins\\]');
    expect(md).toContain('**Note:** See \\#3');
    expect(md).toContain('- Bookmark, page 1');
    expect(md.indexOf('Paging uses')).toBeLessThan(md.indexOf('A deadlock needs'));
    expect(md).not.toContain('orphan');
  });
});
