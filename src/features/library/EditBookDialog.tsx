import { useState } from 'react';
import { deleteBook, updateBook } from '@/app/library-store';
import { Button, Dialog, Field, inputClass } from '@/components/ui';
import type { Book, Shelf } from '@/lib/types';

interface Props {
  book: Book;
  shelves: Shelf[];
  onClose: () => void;
}

export function EditBookDialog({ book, shelves, onClose }: Props) {
  const [title, setTitle] = useState(book.title);
  const [authors, setAuthors] = useState(book.authors.join('; '));
  const [shelfId, setShelfId] = useState(book.shelfId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    await updateBook(book.id, {
      title: title.trim() || book.title,
      authors: authors.split(';').map((a) => a.trim()).filter(Boolean),
      shelfId,
    });
    onClose();
  }

  async function remove() {
    setBusy(true);
    await deleteBook(book.id);
    onClose();
  }

  if (confirmDelete) {
    return (
      <Dialog
        open
        title="Remove this book?"
        onClose={onClose}
        footer={
          <>
            <Button onClick={() => setConfirmDelete(false)} disabled={busy}>
              Keep it
            </Button>
            <Button variant="danger" onClick={remove} disabled={busy}>
              Remove from Folio
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">
          “{book.title}” will be removed from Folio on this device. The original file on your computer is not touched.
        </p>
      </Dialog>
    );
  }

  return (
    <Dialog
      open
      title="Book details"
      onClose={onClose}
      footer={
        <>
          <Button className="mr-auto text-[#8f2a1f]" onClick={() => setConfirmDelete(true)} disabled={busy}>
            Remove
          </Button>
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save} disabled={busy}>
            Save
          </Button>
        </>
      }
    >
      <Field label="Title">
        <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label="Authors (separate with ;)">
        <input className={inputClass} value={authors} onChange={(e) => setAuthors(e.target.value)} />
      </Field>
      <Field label="Shelf">
        <select className={inputClass} value={shelfId} onChange={(e) => setShelfId(e.target.value)}>
          {shelves.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </Field>
      <p className="text-xs text-muted">
        {book.pageCount} pages · {(book.sizeBytes / 1024 / 1024).toFixed(1)} MB · {book.fileName}
      </p>
    </Dialog>
  );
}
