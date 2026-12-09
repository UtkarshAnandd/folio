import { useState } from 'react';
import { applyTemplate } from '@/app/library-store';
import { TEMPLATES, type TemplateId } from '@/services/library/templates';

/** Shown once, when there are no floors yet: pick a starting layout for the hall. */
export function FirstRun() {
  const [busy, setBusy] = useState(false);
  const choose = async (id: TemplateId) => {
    setBusy(true);
    await applyTemplate(id);
  };
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="first-run-title"
        className="w-[min(44rem,100%)] rounded-xl bg-card p-6 text-ink shadow-2xl"
      >
        <h2 id="first-run-title" className="font-serif text-2xl">
          Set up your hall
        </h2>
        <p className="mt-1 text-sm text-muted">
          Pick a starting point. Each floor holds a group of subjects, and you can rename or add floors and subjects at any time.
        </p>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {TEMPLATES.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                disabled={busy}
                onClick={() => void choose(t.id)}
                className="flex h-full w-full flex-col items-start gap-1 rounded-lg border border-line bg-paper/60 p-4 text-left hover:border-accent focus-visible:border-accent disabled:opacity-60"
              >
                <span className="font-serif text-lg">{t.name}</span>
                <span className="text-sm text-muted">{t.description}</span>
                <span className="mt-1 text-xs text-muted">{t.floors.map((f) => f.name).join(', ')}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
