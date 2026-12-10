import type { PageRect, TextQuote } from '@/lib/types';

/** Characters of context stored on each side of a highlight's quote. */
export const CONTEXT_CHARS = 32;

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Converts on-screen selection rectangles into page-relative rectangles (0..1), merging the
 * fragments that sit on the same line. Page-relative rectangles stay correct at every zoom.
 */
export function toPageRects(rects: ReadonlyArray<Box>, page: Box): PageRect[] {
  if (page.width <= 0 || page.height <= 0) return [];
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const parts = rects
    .filter((r) => r.width > 0.5 && r.height > 0.5)
    .map((r) => {
      const x = clamp((r.left - page.left) / page.width);
      const y = clamp((r.top - page.top) / page.height);
      return { x, y, w: clamp((r.left + r.width - page.left) / page.width) - x, h: clamp((r.top + r.height - page.top) / page.height) - y };
    })
    .filter((r) => r.w > 0 && r.h > 0)
    .sort((a, b) => a.y - b.y || a.x - b.x);

  const lines: PageRect[] = [];
  for (const r of parts) {
    const last = lines[lines.length - 1];
    const sameLine = last && Math.abs(last.y - r.y) < Math.min(last.h, r.h) * 0.5;
    const touching = last && r.x <= last.x + last.w + 0.01;
    if (last && sameLine && touching) {
      const right = Math.max(last.x + last.w, r.x + r.w);
      const bottom = Math.max(last.y + last.h, r.y + r.h);
      last.x = Math.min(last.x, r.x);
      last.y = Math.min(last.y, r.y);
      last.w = right - last.x;
      last.h = bottom - last.y;
    } else lines.push({ ...r });
  }
  const round = (v: number) => Math.round(v * 1e5) / 1e5;
  return lines.map((r) => ({ x: round(r.x), y: round(r.y), w: round(r.w), h: round(r.h) }));
}

/** The quote for a character range of the page text, with context on both sides. */
export function quoteAt(pageText: string, start: number, end: number): TextQuote {
  return {
    exact: pageText.slice(start, end),
    prefix: pageText.slice(Math.max(0, start - CONTEXT_CHARS), start),
    suffix: pageText.slice(end, end + CONTEXT_CHARS),
  };
}

const collapse = (s: string) => s.replace(/\s+/g, ' ');

/** Length of the common run at the end of `a` and the end of `b`. */
function commonSuffix(a: string, b: string) {
  let n = 0;
  while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++;
  return n;
}
function commonPrefix(a: string, b: string) {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
}

function occurrences(haystack: string, needle: string): number[] {
  const found: number[] = [];
  if (!needle) return found;
  for (let i = haystack.indexOf(needle); i !== -1; i = haystack.indexOf(needle, i + 1)) found.push(i);
  return found;
}

/** Maps offsets in whitespace-collapsed text back to offsets in the original text. */
function collapsedIndex(text: string): { collapsed: string; toOriginal: number[] } {
  let collapsed = '';
  const toOriginal: number[] = [];
  let inSpace = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] ?? '';
    if (/\s/.test(ch)) {
      if (inSpace) continue;
      inSpace = true;
      collapsed += ' ';
    } else {
      inSpace = false;
      collapsed += ch;
    }
    toOriginal.push(i);
  }
  toOriginal.push(text.length);
  return { collapsed, toOriginal };
}

export interface Located {
  start: number;
  end: number;
  /** How the quote was found: at its stored offsets, by exact text, or ignoring whitespace changes. */
  method: 'offsets' | 'exact' | 'whitespace';
}

/**
 * Finds a highlight's text on a page again. Tries the stored offsets first, then every
 * occurrence of the quote (choosing the one whose surrounding text matches best, then the one
 * nearest the old position), then the same ignoring whitespace differences. Returns null when
 * the text is no longer on the page, so the caller can show the highlight as detached instead
 * of drawing it in the wrong place.
 */
export function locateQuote(pageText: string, quote: TextQuote, hint?: { start: number; end: number }): Located | null {
  if (!quote.exact.trim()) return null;
  if (hint && pageText.slice(hint.start, hint.end) === quote.exact) return { start: hint.start, end: hint.end, method: 'offsets' };

  const best = (text: string, exact: string, prefix: string, suffix: string, starts: number[]) => {
    let pick = -1;
    let score = -1;
    let distance = Infinity;
    for (const s of starts) {
      const sc = commonSuffix(text.slice(0, s), prefix) + commonPrefix(text.slice(s + exact.length), suffix);
      const d = hint ? Math.abs(s - hint.start) : 0;
      if (sc > score || (sc === score && d < distance)) {
        pick = s;
        score = sc;
        distance = d;
      }
    }
    return pick;
  };

  const exactStarts = occurrences(pageText, quote.exact);
  if (exactStarts.length) {
    const s = best(pageText, quote.exact, quote.prefix, quote.suffix, exactStarts);
    return { start: s, end: s + quote.exact.length, method: 'exact' };
  }

  const { collapsed, toOriginal } = collapsedIndex(pageText);
  const exact = collapse(quote.exact).trim();
  const starts = occurrences(collapsed, exact);
  if (!starts.length) return null;
  const s = best(collapsed, exact, collapse(quote.prefix), collapse(quote.suffix), starts);
  const start = toOriginal[s] ?? 0;
  const end = (toOriginal[s + exact.length - 1] ?? start) + 1;
  return { start, end, method: 'whitespace' };
}
