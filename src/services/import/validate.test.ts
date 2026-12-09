import { describe, expect, it } from 'vitest';
import { splitAuthors } from '../pdf/authors';
import { isUsableTitle, looksLikePdf, titleFromFileName, validatePdfBytes } from './validate';

const enc = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer;

describe('validatePdfBytes', () => {
  it('accepts a PDF signature', () => {
    expect(validatePdfBytes(enc('%PDF-1.7\n...'))).toEqual({ ok: true });
  });

  it('accepts a signature after leading junk bytes', () => {
    expect(validatePdfBytes(enc('\n\n  %PDF-1.4'))).toEqual({ ok: true });
  });

  it('rejects files that are not PDFs even with a .pdf name', () => {
    expect(validatePdfBytes(enc('<html>not a pdf</html>'))).toMatchObject({ ok: false });
  });

  it('rejects empty and oversized files', () => {
    expect(validatePdfBytes(new ArrayBuffer(0))).toMatchObject({ ok: false });
    expect(validatePdfBytes(enc('%PDF-1.7 big'), 4)).toMatchObject({ ok: false });
  });
});

describe('titles', () => {
  it('builds readable titles from file names', () => {
    expect(titleFromFileName('operating_systems-three-easy-pieces.pdf')).toBe('Operating Systems Three Easy Pieces');
    expect(titleFromFileName('CLRS_3rd.PDF')).toBe('CLRS 3rd');
    expect(titleFromFileName('.pdf')).toBe('Untitled');
  });

  it('rejects junk metadata titles', () => {
    expect(isUsableTitle('Microsoft Word - notes.docx')).toBe(false);
    expect(isUsableTitle('untitled')).toBe(false);
    expect(isUsableTitle('main.tex')).toBe(false);
    expect(isUsableTitle(undefined)).toBe(false);
    expect(isUsableTitle('Computer Networks: A Top-Down Approach')).toBe(true);
  });

  it('detects PDFs by type or extension', () => {
    expect(looksLikePdf({ name: 'a.PDF', type: '' })).toBe(true);
    expect(looksLikePdf({ name: 'a.txt', type: 'application/pdf' })).toBe(true);
    expect(looksLikePdf({ name: 'a.epub', type: 'application/epub+zip' })).toBe(false);
  });
});

describe('splitAuthors', () => {
  it('splits common author separators', () => {
    expect(splitAuthors('Remzi Arpaci-Dusseau; Andrea Arpaci-Dusseau')).toEqual([
      'Remzi Arpaci-Dusseau',
      'Andrea Arpaci-Dusseau',
    ]);
    expect(splitAuthors('James Kurose and Keith Ross')).toEqual(['James Kurose', 'Keith Ross']);
    expect(splitAuthors('')).toEqual([]);
  });
});
