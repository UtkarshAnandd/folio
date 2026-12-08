import { inputClass } from '@/components/ui';
import { DESK_ID, DESK_NAME } from '@/lib/types';
import { tree, type Structure } from '@/services/library/location';

interface Props extends Structure {
  value: string;
  onChange: (shelfId: string) => void;
  id?: string;
}

/** Choose a shelf, grouped by floor, or the reading desk. */
export function LocationSelect({ value, onChange, id, ...structure }: Props) {
  return (
    <select id={id} className={inputClass} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value={DESK_ID}>{DESK_NAME}</option>
      {tree(structure).map(({ floor, subjects }) => (
        <optgroup key={floor.id} label={floor.name}>
          {subjects.flatMap(({ subject, shelves }) =>
            shelves.map((shelf) => (
              <option key={shelf.id} value={shelf.id}>
                {shelves.length > 1 ? `${subject.name} › ${shelf.name}` : subject.name}
              </option>
            )),
          )}
        </optgroup>
      ))}
    </select>
  );
}
