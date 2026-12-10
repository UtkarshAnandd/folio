import { beforeEach, describe, expect, it } from 'vitest';
import type { Book } from '@/lib/types';
import { createMemoryStorage } from '@/services/storage/memory';
import type { StorageService } from '@/services/storage/types';
import { AnnotationError, createAnnotationService, MAX_NOTE_LENGTH } from './annotations';

const TEXT = 'Paging divides memory into fixed-size pages. Segmentation divides it by meaning.';
const rects = [{ x: 0.1, y: 0.2, w: 0.3, h: 0.02 }];
let storage: StorageService;
let clock = 0;
let ids = 0;
const service = () => createAnnotationService(storage, { now: () => ++clock, newId: () => `a${++ids}` });

beforeEach(async () => {
  storage = createMemoryStorage();
  await storage.books.put({ id: 'os', title: 'OS', pageCount: 10, authors: [] } as unknown as Book);
});

const highlight = (overrides = {}) => ({ bookId: 'os', page: 3, color: 'yellow' as const, pageText: TEXT, start: 0, end: 6, rects, ...overrides });

describe('annotation service', () => {
  it('stores a highlight with its quote, context and page-relative rectangles', async () => {
    const a = await service().addHighlight(highlight({ start: 7, end: 14, note: '  remember this  ' }));
    expect(a.anchor?.quote).toEqual({ exact: 'divides', prefix: 'Paging ', suffix: TEXT.slice(14, 46) });
    expect(a.note).toBe('remember this');
    expect(await storage.annotations.get(a.id)).toEqual(a);
  });

  it('rejects highlights that would be broken', async () => {
    const s = service();
    await expect(s.addHighlight(highlight({ start: 5, end: 5 }))).rejects.toThrow(AnnotationError);
    await expect(s.addHighlight(highlight({ start: 6, end: 7 }))).rejects.toThrow('Select some text');
    await expect(s.addHighlight(highlight({ page: 11 }))).rejects.toThrow('Page 11');
    await expect(s.addHighlight(highlight({ bookId: 'gone' }))).rejects.toThrow('no longer in your library');
    await expect(s.addHighlight(highlight({ rects: [] }))).rejects.toThrow(AnnotationError);
    await expect(s.addHighlight(highlight({ color: 'purple' as never }))).rejects.toThrow('colours');
  });

  it('edits notes and colours, and clears an empty note', async () => {
    const s = service();
    const a = await s.addHighlight(highlight());
    expect((await s.setNote(a.id, 'Page frames')).note).toBe('Page frames');
    expect((await s.setNote(a.id, '   ')).note).toBeUndefined();
    const recoloured = await s.setColor(a.id, 'blue');
    expect(recoloured.color).toBe('blue');
    expect(recoloured.updatedAt).toBeGreaterThan(a.updatedAt);
    await expect(s.setNote(a.id, 'x'.repeat(MAX_NOTE_LENGTH + 1))).rejects.toThrow(AnnotationError);
  });

  it('toggles a bookmark per page and does not allow notes on bookmarks', async () => {
    const s = service();
    const b = await s.toggleBookmark('os', 4);
    expect(b?.kind).toBe('bookmark');
    await expect(s.setNote(b!.id, 'hi')).rejects.toThrow('Notes are added to highlights');
    expect(await s.toggleBookmark('os', 4)).toBeNull();
    expect(await s.forBook('os')).toEqual([]);
  });

  it('deletes with an undo that restores the annotation exactly', async () => {
    const s = service();
    const a = await s.addHighlight(highlight({ note: 'keep' }));
    const undo = await s.remove(a.id);
    expect(await storage.annotations.get(a.id)).toBeUndefined();
    await undo?.();
    expect(await storage.annotations.get(a.id)).toEqual(a);
    expect(await s.remove('missing')).toBeUndefined();
  });

  it('lists a book in reading order and removes everything with the book', async () => {
    const s = service();
    const low = await s.addHighlight(highlight({ page: 5, rects: [{ x: 0, y: 0.8, w: 0.1, h: 0.02 }] }));
    const high = await s.addHighlight(highlight({ page: 5, rects: [{ x: 0, y: 0.1, w: 0.1, h: 0.02 }] }));
    const first = await s.toggleBookmark('os', 2);
    expect((await s.forBook('os')).map((a) => a.id)).toEqual([first!.id, high.id, low.id]);
    await storage.annotations.deleteByBook('os');
    expect(await s.all()).toEqual([]);
  });
});
