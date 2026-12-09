import { useState } from 'react';
import { DESK_ID, DESK_NAME, type Book } from '@/lib/types';
import { tree, type Structure } from '@/services/library/location';
import { NewSubjectDialog } from '@/features/organize/NewSubjectDialog';

/** undefined = all books, DESK_ID = the reading desk, otherwise a subject id. */
export type Place = string | undefined;

interface Props extends Structure {
  books: Book[];
  active: Place;
  onSelect: (place: Place) => void;
}

/** Shelf ids a place covers, for filtering. */
export function shelfIdsFor(place: Place, { shelves }: Pick<Structure, 'shelves'>): string[] | undefined {
  if (place === undefined) return undefined;
  if (place === DESK_ID) return [DESK_ID];
  return shelves.filter((s) => s.subjectId === place).map((s) => s.id);
}

export function ShelfBar({ books, active, onSelect, ...structure }: Props) {
  const [creating, setCreating] = useState(false);
  const count = (place: Place) => {
    const ids = shelfIdsFor(place, structure);
    return ids ? books.filter((b) => ids.includes(b.shelfId)).length : books.length;
  };

  const chip = (place: Place, label: string) => (
    <button
      key={place ?? 'all'}
      type="button"
      onClick={() => onSelect(place)}
      aria-pressed={active === place}
      className={`min-h-9 whitespace-nowrap rounded-full border px-3 py-1 text-sm transition-colors ${
        active === place ? 'border-ink bg-ink text-paper' : 'border-line text-ink hover:border-ink/40'
      }`}
    >
      {label} <span className="opacity-60">{count(place)}</span>
    </button>
  );

  return (
    <nav aria-label="Subjects" className="flex items-center gap-2 overflow-x-auto px-6 py-3">
      {chip(undefined, 'All books')}
      {chip(DESK_ID, DESK_NAME)}
      {tree(structure).flatMap(({ subjects }) => subjects.map(({ subject }) => chip(subject.id, subject.name)))}
      <button type="button" className="whitespace-nowrap px-2 text-sm text-muted hover:text-ink" onClick={() => setCreating(true)}>
        + New subject
      </button>
      <NewSubjectDialog open={creating} floors={structure.floors} onClose={() => setCreating(false)} onCreated={(s) => onSelect(s.id)} />
    </nav>
  );
}
