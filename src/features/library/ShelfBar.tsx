import { useState } from 'react';
import { createFloor, createSubject } from '@/app/library-store';
import { Button, Dialog, Field, inputClass } from '@/components/ui';
import { DESK_ID, DESK_NAME, type Book } from '@/lib/types';
import { tree, type Structure } from '@/services/library/location';

/** undefined = all books, DESK_ID = the reading desk, otherwise a subject id. */
export type Place = string | undefined;

interface Props extends Structure {
  books: Book[];
  active: Place;
  onSelect: (place: Place) => void;
}

const NEW_FLOOR = '__new-floor__';

/** Shelf ids a place covers, for filtering. */
export function shelfIdsFor(place: Place, { shelves }: Pick<Structure, 'shelves'>): string[] | undefined {
  if (place === undefined) return undefined;
  if (place === DESK_ID) return [DESK_ID];
  return shelves.filter((s) => s.subjectId === place).map((s) => s.id);
}

export function ShelfBar({ books, active, onSelect, ...structure }: Props) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [floorId, setFloorId] = useState(structure.floors[0]?.id ?? NEW_FLOOR);
  const [floorName, setFloorName] = useState('');
  const count = (place: Place) => {
    const ids = shelfIdsFor(place, structure);
    return ids ? books.filter((b) => ids.includes(b.shelfId)).length : books.length;
  };

  async function submit() {
    const floor = floorId === NEW_FLOOR ? await createFloor(floorName) : structure.floors.find((f) => f.id === floorId);
    if (!floor) return;
    const subject = await createSubject(floor.id, name);
    setName('');
    setFloorName('');
    setCreating(false);
    if (subject) onSelect(subject.id);
  }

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
      <button
        type="button"
        className="whitespace-nowrap px-2 text-sm text-muted hover:text-ink"
        onClick={() => {
          setFloorId(structure.floors[0]?.id ?? NEW_FLOOR);
          setCreating(true);
        }}
      >
        + New subject
      </button>
      <Dialog
        open={creating}
        title="New subject"
        onClose={() => setCreating(false)}
        footer={
          <>
            <Button onClick={() => setCreating(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={submit}
              disabled={!name.trim() || (floorId === NEW_FLOOR && !floorName.trim())}
            >
              Create subject
            </Button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <Field label="Name">
            <input
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Operating Systems"
              autoFocus
            />
          </Field>
          <Field label="Floor">
            <select className={inputClass} value={floorId} onChange={(e) => setFloorId(e.target.value)}>
              {structure.floors.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
              <option value={NEW_FLOOR}>New floor…</option>
            </select>
          </Field>
          {floorId === NEW_FLOOR && (
            <Field label="New floor name">
              <input
                className={inputClass}
                value={floorName}
                onChange={(e) => setFloorName(e.target.value)}
                placeholder="e.g. Semester 5"
              />
            </Field>
          )}
        </form>
      </Dialog>
    </nav>
  );
}
