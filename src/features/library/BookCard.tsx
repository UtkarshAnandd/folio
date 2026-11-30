import { isDark } from '@/lib/color';
import type { Book } from '@/lib/types';
import { useCoverUrl } from './useCoverUrl';

interface Props {
  book: Book;
  layout: 'grid' | 'list';
  onOpen: (book: Book) => void;
  onEdit: (book: Book) => void;
}

export function BookCard({ book, layout, onOpen, onEdit }: Props) {
  const cover = useCoverUrl(book.coverKey);
  const percent = Math.round(book.progress.fraction * 100);
  const authors = book.authors.join(', ');

  const coverEl = (
    <div
      className="relative aspect-[3/4] w-full overflow-hidden rounded-sm shadow-[2px_3px_10px_rgb(38_33_28/0.25)]"
      style={{ background: book.color }}
    >
      {cover ? (
        <img src={cover} alt="" className="h-full w-full object-cover object-top" draggable={false} />
      ) : (
        <div className={`flex h-full items-end p-3 font-serif text-sm leading-snug ${isDark(book.color) ? 'text-white/90' : 'text-ink'}`}>
          {book.title}
        </div>
      )}
      <div className="absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/25 to-transparent" />
    </div>
  );

  const progressEl = (
    <div className="mt-1.5 flex items-center gap-2 text-xs text-muted">
      <div className="h-1 flex-1 overflow-hidden rounded-full bg-line" aria-hidden>
        <div className="h-full bg-accent" style={{ width: `${percent}%` }} />
      </div>
      <span>{percent > 0 ? `${percent}%` : 'New'}</span>
    </div>
  );

  if (layout === 'list') {
    return (
      <li className="group flex items-center gap-4 border-b border-line py-3">
        <button type="button" className="w-12 shrink-0" onClick={() => onOpen(book)} aria-label={`Open ${book.title}`}>
          {coverEl}
        </button>
        <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onOpen(book)}>
          <div className="truncate font-serif text-base">{book.title}</div>
          <div className="truncate text-sm text-muted">{authors || book.fileName}</div>
        </button>
        <div className="hidden w-40 sm:block">{progressEl}</div>
        <div className="hidden w-16 text-right text-sm text-muted md:block">{book.pageCount} pp</div>
        <button type="button" className="rounded px-2 py-1 text-sm text-muted hover:bg-ink/5" onClick={() => onEdit(book)}>
          Edit
        </button>
      </li>
    );
  }

  return (
    <li className="group">
      <button
        type="button"
        className="block w-full transition-transform duration-200 group-hover:-translate-y-1"
        onClick={() => onOpen(book)}
        aria-label={`Open ${book.title}`}
      >
        {coverEl}
      </button>
      <div className="mt-2 flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 font-serif text-sm leading-snug" title={book.title}>
            {book.title}
          </div>
          {authors && <div className="truncate text-xs text-muted">{authors}</div>}
        </div>
        <button
          type="button"
          className="rounded px-1.5 text-muted opacity-60 hover:bg-ink/5 hover:opacity-100"
          onClick={() => onEdit(book)}
          aria-label={`Edit ${book.title}`}
        >
          ⋯
        </button>
      </div>
      {progressEl}
    </li>
  );
}
