import { useState } from 'react';
import { Button, Dialog, Field } from '@/components/ui';
import type { Book } from '@/lib/types';
import type { Structure } from '@/services/library/location';
import { LocationSelect } from '@/features/library/LocationSelect';

interface Props {
  book: Book;
  structure: Structure;
  onClose: () => void;
  onMove: (shelfId: string) => void;
}

/** "Move to…": the plain way to put a book on a shelf, so dragging is never required. */
export function MoveDialog({ book, structure, onClose, onMove }: Props) {
  const firstShelf = structure.shelves[0]?.id;
  const [shelfId, setShelfId] = useState(book.shelfId === 'desk' && firstShelf ? firstShelf : book.shelfId);
  return (
    <Dialog
      open
      title={`Move “${book.title}”`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={shelfId === book.shelfId}
            onClick={() => {
              onMove(shelfId);
              onClose();
            }}
          >
            Move
          </Button>
        </>
      }
    >
      <Field label="To">
        <LocationSelect value={shelfId} onChange={setShelfId} {...structure} />
      </Field>
    </Dialog>
  );
}
