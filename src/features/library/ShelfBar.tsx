import { useState } from 'react';
import { createShelf, deleteShelf } from '@/app/library-store';
import { Button, Dialog, Field, inputClass } from '@/components/ui';
import { DEFAULT_SHELF_ID, type Book, type Shelf } from '@/lib/types';

interface Props {
  shelves: Shelf[];
  books: Book[];
  active?: string;
  onSelect: (shelfId: string | undefined) => void;
}

export function ShelfBar({ shelves, books, active, onSelect }: Props) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const count = (id?: string) => (id ? books.filter((b) => b.shelfId === id).length : books.length);
  const activeShelf = shelves.find((s) => s.id === active);

  async function submit() {
    const shelf = await createShelf(name);
    setName('');
    setCreating(false);
    if (shelf) onSelect(shelf.id);
  }

  const chip = (id: string | undefined, label: string) => (
    <button
      key={id ?? 'all'}
      type="button"
      onClick={() => onSelect(id)}
      aria-pressed={active === id}
      className={`whitespace-nowrap rounded-full border px-3 py-1 text-sm transition-colors ${
        active === id ? 'border-ink bg-ink text-paper' : 'border-line text-ink hover:border-ink/40'
      }`}
    >
      {label} <span className="opacity-60">{count(id)}</span>
    </button>
  );

  return (
    <nav aria-label="Shelves" className="flex items-center gap-2 overflow-x-auto px-6 py-3">
      {chip(undefined, 'All books')}
      {shelves.map((s) => chip(s.id, s.name))}
      <button type="button" className="whitespace-nowrap px-2 text-sm text-muted hover:text-ink" onClick={() => setCreating(true)}>
        + New shelf
      </button>
      {activeShelf && activeShelf.id !== DEFAULT_SHELF_ID && (
        <button
          type="button"
          className="ml-auto whitespace-nowrap text-xs text-muted hover:text-[#8f2a1f]"
          onClick={async () => {
            await deleteShelf(activeShelf.id);
            onSelect(undefined);
          }}
        >
          Delete “{activeShelf.name}” (books move to Unsorted)
        </button>
      )}
      <Dialog
        open={creating}
        title="New shelf"
        onClose={() => setCreating(false)}
        footer={
          <>
            <Button onClick={() => setCreating(false)}>Cancel</Button>
            <Button variant="primary" onClick={submit} disabled={!name.trim()}>
              Create shelf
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
              placeholder="e.g. Semester 5 — Operating Systems"
              autoFocus
            />
          </Field>
        </form>
      </Dialog>
    </nav>
  );
}
