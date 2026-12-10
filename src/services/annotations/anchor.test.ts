import { describe, expect, it } from 'vitest';
import { pageTextFromItems } from '@/services/pdf/text';
import { CONTEXT_CHARS, locateQuote, quoteAt, toPageRects } from './anchor';

const page = { left: 100, top: 50, width: 600, height: 800 };

describe('toPageRects', () => {
  it('converts screen rectangles to page fractions that do not depend on zoom', () => {
    const at1x = toPageRects([{ left: 160, top: 130, width: 120, height: 16 }], page);
    const at2x = toPageRects([{ left: 220, top: 210, width: 240, height: 32 }], { left: 100, top: 50, width: 1200, height: 1600 });
    expect(at1x).toEqual([{ x: 0.1, y: 0.1, w: 0.2, h: 0.02 }]);
    expect(at2x).toEqual(at1x);
  });

  it('merges fragments on one line and keeps separate lines apart', () => {
    const rects = toPageRects(
      [
        { left: 160, top: 130, width: 60, height: 16 },
        { left: 220, top: 131, width: 60, height: 15 },
        { left: 160, top: 150, width: 200, height: 16 },
      ],
      page,
    );
    expect(rects).toHaveLength(2);
    expect(rects[0]).toMatchObject({ x: 0.1, w: 0.2 });
  });

  it('ignores empty rectangles and clamps to the page', () => {
    expect(toPageRects([{ left: 0, top: 0, width: 0, height: 10 }], page)).toEqual([]);
    const [r] = toPageRects([{ left: 650, top: 60, width: 200, height: 20 }], page);
    expect(r!.x + r!.w).toBeLessThanOrEqual(1);
  });
});

describe('quoteAt', () => {
  it('keeps context on both sides', () => {
    const text = 'x'.repeat(50) + 'deadlock' + 'y'.repeat(50);
    const q = quoteAt(text, 50, 58);
    expect(q.exact).toBe('deadlock');
    expect(q.prefix).toHaveLength(CONTEXT_CHARS);
    expect(q.suffix).toHaveLength(CONTEXT_CHARS);
  });
});

describe('locateQuote', () => {
  const text = 'A process is a program in execution. A process needs resources. Deadlock happens when a process waits forever.';
  const start = text.indexOf('A process needs');
  const quote = quoteAt(text, start, start + 'A process'.length);

  it('uses the stored offsets when the text is unchanged', () => {
    expect(locateQuote(text, quote, { start, end: start + 9 })).toEqual({ start, end: start + 9, method: 'offsets' });
  });

  it('picks the right one of several identical quotes by its context', () => {
    expect(locateQuote(text, quote)?.start).toBe(start);
  });

  it('re-anchors when text before the highlight changed', () => {
    const shifted = 'Chapter 2. ' + text;
    const found = locateQuote(shifted, quote, { start, end: start + 9 });
    expect(found?.method).toBe('exact');
    expect(shifted.slice(found!.start, found!.end)).toBe('A process');
    expect(found!.start).toBe(start + 'Chapter 2. '.length);
  });

  it('survives whitespace and line-break differences in the text layer', () => {
    const multi = quoteAt(text, text.indexOf('Deadlock'), text.indexOf(' forever'));
    const rewrapped = text.replace('happens when', 'happens\n  when');
    const found = locateQuote(rewrapped, multi);
    expect(found?.method).toBe('whitespace');
    expect(rewrapped.slice(found!.start, found!.end).replace(/\s+/g, ' ')).toBe('Deadlock happens when a process waits');
  });

  it('returns null when the text is gone, instead of guessing', () => {
    expect(locateQuote('Completely different page.', quote)).toBeNull();
    expect(locateQuote(text, { exact: '   ', prefix: '', suffix: '' })).toBeNull();
  });
});

describe('pageTextFromItems', () => {
  it('joins items and keeps line ends, skipping marked-content items', () => {
    expect(pageTextFromItems([{ str: 'Hello', hasEOL: true }, { type: 'beginMarkedContent' }, { str: 'world' }])).toBe('Hello\nworld');
  });
});
