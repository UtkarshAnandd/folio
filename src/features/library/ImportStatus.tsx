import { dismissImportReport, useLibrary } from '@/app/library-store';
import { summarize } from '@/services/import/importer';

export function ImportStatus() {
  const { importing, lastImport } = useLibrary();

  if (importing) {
    const pct = importing.total ? (importing.done / importing.total) * 100 : 0;
    return (
      <div role="status" className="fixed bottom-5 right-5 z-40 w-80 rounded-lg border border-line bg-card p-4 text-ink shadow-xl">
        <div className="text-sm font-medium">
          Adding {Math.min(importing.done + 1, importing.total)} of {importing.total}
        </div>
        {importing.current && <div className="truncate text-xs text-muted">{importing.current}</div>}
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-line">
          <div className="h-full bg-accent transition-[width]" style={{ width: `${pct}%` }} />
        </div>
      </div>
    );
  }

  if (!lastImport) return null;
  const { added, duplicates, failed } = summarize(lastImport);
  return (
    <div role="status" className="fixed bottom-5 right-5 z-40 w-80 rounded-lg border border-line bg-card p-4 text-ink shadow-xl">
      <div className="flex items-start justify-between gap-2">
        <div className="text-sm">
          <span className="font-medium">
            {added} {added === 1 ? 'book' : 'books'} added
          </span>
          {duplicates > 0 && <span className="text-muted"> · {duplicates} already on your shelf</span>}
        </div>
        <button type="button" onClick={dismissImportReport} className="text-muted hover:text-ink" aria-label="Dismiss">
          ×
        </button>
      </div>
      {failed.length > 0 && (
        <ul className="mt-2 max-h-32 space-y-1 overflow-auto text-xs text-danger">
          {failed.map((f) => (
            <li key={f.fileName}>
              <span className="font-medium">{f.fileName}</span>: {f.reason}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
