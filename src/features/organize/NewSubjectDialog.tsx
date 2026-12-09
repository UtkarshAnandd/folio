import { useState } from 'react';
import { createFloor, createSubject } from '@/app/library-store';
import { Button, Dialog, Field, inputClass } from '@/components/ui';
import type { Floor, Subject } from '@/lib/types';

const NEW_FLOOR = '__new-floor__';

interface Props {
  open: boolean;
  floors: Floor[];
  /** Preselects a floor, e.g. the one you are standing on. */
  floorId?: string;
  onClose: () => void;
  onCreated?: (subject: Subject) => void;
}

/** Creates a subject (a bookcase with one shelf), on an existing floor or a new one. */
export function NewSubjectDialog({ open, floors, floorId: initialFloor, onClose, onCreated }: Props) {
  return open ? <Form floors={floors} initialFloor={initialFloor} onClose={onClose} onCreated={onCreated} /> : null;
}

function Form({ floors, initialFloor, onClose, onCreated }: { floors: Floor[]; initialFloor?: string; onClose: () => void; onCreated?: (s: Subject) => void }) {
  const [name, setName] = useState('');
  const [floorId, setFloorId] = useState(initialFloor ?? floors[0]?.id ?? NEW_FLOOR);
  const [floorName, setFloorName] = useState('');
  const valid = name.trim() && (floorId !== NEW_FLOOR || floorName.trim());

  async function submit() {
    if (!valid) return;
    const floor = floorId === NEW_FLOOR ? await createFloor(floorName) : floors.find((f) => f.id === floorId);
    if (!floor) return;
    const subject = await createSubject(floor.id, name);
    onClose();
    if (subject) onCreated?.(subject);
  }

  return (
    <Dialog
      open
      title="New subject"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit} disabled={!valid}>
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
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Operating Systems" autoFocus />
        </Field>
        <Field label="Floor">
          <select className={inputClass} value={floorId} onChange={(e) => setFloorId(e.target.value)}>
            {floors.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
            <option value={NEW_FLOOR}>New floor…</option>
          </select>
        </Field>
        {floorId === NEW_FLOOR && (
          <Field label="New floor name">
            <input className={inputClass} value={floorName} onChange={(e) => setFloorName(e.target.value)} placeholder="e.g. Semester 5" />
          </Field>
        )}
      </form>
    </Dialog>
  );
}
