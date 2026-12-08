import { describe, expect, it } from 'vitest';
import { DESK_ID } from '@/lib/types';
import { locate, tree } from './location';
import { buildTemplate, TEMPLATES } from './templates';

let n = 0;
const newId = () => `id${n++}`;

describe('templates', () => {
  it.each(TEMPLATES.map((t) => t.id))('builds %s with one shelf per subject', (id) => {
    const s = buildTemplate(id, { newId, now: 1 });
    expect(s.floors.length).toBeGreaterThan(0);
    expect(s.shelves).toHaveLength(s.subjects.length);
    expect(s.floors.map((f) => f.order)).toEqual(s.floors.map((_, i) => i));
  });

  it('appends after existing floors', () => {
    const s = buildTemplate('research', { firstFloorOrder: 3, newId });
    expect(s.floors[0]?.order).toBe(3);
  });
});

describe('location', () => {
  const s = buildTemplate('college', { newId, now: 1 });

  it('labels a shelf with floor and subject', () => {
    expect(locate(s.shelves[0]?.id ?? '', s).label).toBe('Semester 5 › Operating Systems › Shelf 1');
  });

  it('treats the desk and unknown ids as the reading desk', () => {
    expect(locate(DESK_ID, s).label).toBe('Reading desk');
    expect(locate('nope', s).shelf).toBeUndefined();
  });

  it('orders the tree by floor and subject order', () => {
    const t = tree({ ...s, floors: [...s.floors].reverse() });
    expect(t.map((f) => f.floor.name)).toEqual(['Semester 5', 'Semester 4', 'Placement prep']);
    expect(t[0]?.subjects[0]?.shelves).toHaveLength(1);
  });
});
