import { THEMES, type ReaderTheme } from './themes';

interface Props {
  title: string;
  page: number;
  pageCount: number;
  zoomPercent: number;
  theme: ReaderTheme;
  onBack: () => void;
  onJump: (page: number) => void;
  onZoom: (direction: 1 | -1) => void;
  onFit: () => void;
  onTheme: (theme: ReaderTheme) => void;
}

export function ReaderToolbar(props: Props) {
  const { title, page, pageCount, zoomPercent, theme, onBack, onJump, onZoom, onFit, onTheme } = props;
  const dark = THEMES[theme].chrome === 'dark';
  const btn = `rounded px-2 py-1 text-sm ${dark ? 'hover:bg-white/10' : 'hover:bg-black/5'}`;

  return (
    <header
      className={`flex items-center gap-3 border-b px-4 py-2 ${
        dark ? 'border-white/10 bg-[#24211e] text-[#e9e2d6]' : 'border-line bg-card text-ink'
      }`}
    >
      <button type="button" className={btn} onClick={onBack} aria-label="Back to library">
        ← Shelf
      </button>
      <h1 className="min-w-0 flex-1 truncate font-serif text-base">{title}</h1>

      <form
        className="flex items-center gap-1 text-sm"
        onSubmit={(e) => {
          e.preventDefault();
          const value = new FormData(e.currentTarget).get('page');
          const n = Number.parseInt(String(value), 10);
          if (Number.isFinite(n)) onJump(Math.min(Math.max(n, 1), pageCount));
        }}
      >
        <input
          key={page}
          name="page"
          defaultValue={page}
          inputMode="numeric"
          aria-label="Page number"
          className="w-12 rounded border border-current/20 bg-transparent px-1 py-0.5 text-center"
        />
        <span className="opacity-60">/ {pageCount}</span>
      </form>

      <div className="flex items-center gap-1 text-sm">
        <button type="button" className={btn} onClick={() => onZoom(-1)} aria-label="Zoom out">
          −
        </button>
        <span className="w-12 text-center tabular-nums opacity-70">{zoomPercent}%</span>
        <button type="button" className={btn} onClick={() => onZoom(1)} aria-label="Zoom in">
          +
        </button>
        <button type="button" className={btn} onClick={onFit}>
          Fit
        </button>
      </div>

      <select
        value={theme}
        onChange={(e) => onTheme(e.target.value as ReaderTheme)}
        aria-label="Reading theme"
        className="rounded border border-current/20 bg-transparent px-1 py-0.5 text-sm"
      >
        {Object.entries(THEMES).map(([key, t]) => (
          <option key={key} value={key} className="text-ink">
            {t.label}
          </option>
        ))}
      </select>
    </header>
  );
}
