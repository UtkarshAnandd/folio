import { describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '@/services/storage/memory';
import { createImporter, summarize, type Analyze } from './importer';

const pdfFile = (name: string, body: string) => new File([`%PDF-1.7\n${body}`], name, { type: 'application/pdf' });

const analyzeOk: Analyze = async () => ({
  title: 'Operating Systems: Three Easy Pieces',
  authors: ['Remzi Arpaci-Dusseau'],
  pageCount: 714,
  cover: new Blob(['img'], { type: 'image/webp' }),
});

describe('importer', () => {
  it('adds a PDF with metadata, file and cover stored separately', async () => {
    const storage = createMemoryStorage();
    const { importFiles } = createImporter({ storage, analyze: analyzeOk, now: () => 42 });

    const [outcome] = await importFiles([pdfFile('ostep.pdf', 'a')]);
    expect(outcome?.status).toBe('added');
    if (outcome?.status !== 'added') return;

    const { book } = outcome;
    expect(book.title).toBe('Operating Systems: Three Easy Pieces');
    expect(book.pageCount).toBe(714);
    expect(book.addedAt).toBe(42);
    expect(book.id).toMatch(/^[0-9a-f]{64}$/);
    expect(await storage.books.get(book.id)).toEqual(book);
    expect(await storage.files.get(book.fileKey)).toBeDefined();
    expect(book.coverKey && (await storage.files.get(book.coverKey))).toBeTruthy();
  });

  it('detects duplicates by content, not by file name', async () => {
    const storage = createMemoryStorage();
    const { importFiles } = createImporter({ storage, analyze: analyzeOk });

    const outcomes = await importFiles([pdfFile('a.pdf', 'same'), pdfFile('copy of a.pdf', 'same'), pdfFile('b.pdf', 'other')]);
    expect(outcomes.map((o) => o.status)).toEqual(['added', 'duplicate', 'added']);
    expect(await storage.books.getAll()).toHaveLength(2);
    expect(summarize(outcomes)).toMatchObject({ added: 2, duplicates: 1 });
  });

  it('falls back to the file name when metadata has no usable title', async () => {
    const storage = createMemoryStorage();
    const analyze: Analyze = async () => ({ title: 'Microsoft Word - final.docx', authors: [], pageCount: 3 });
    const { importFiles } = createImporter({ storage, analyze });

    const [outcome] = await importFiles([pdfFile('computer_networks_notes.pdf', 'x')]);
    expect(outcome?.status === 'added' && outcome.book.title).toBe('Computer Networks Notes');
  });

  it('reports invalid and damaged files without storing anything', async () => {
    const storage = createMemoryStorage();
    const analyze = vi.fn<Analyze>().mockRejectedValue(new Error('bad xref'));
    const { importFiles } = createImporter({ storage, analyze });

    const outcomes = await importFiles([
      new File(['hello'], 'fake.pdf', { type: 'application/pdf' }),
      pdfFile('broken.pdf', 'x'),
    ]);
    expect(outcomes.map((o) => o.status)).toEqual(['failed', 'failed']);
    expect(summarize(outcomes).failed.map((f) => f.reason)).toEqual([
      'This is not a PDF file.',
      'The PDF is damaged or password-protected.',
    ]);
    expect(await storage.books.getAll()).toHaveLength(0);
  });

  it('reports progress for each file', async () => {
    const storage = createMemoryStorage();
    const { importFiles } = createImporter({ storage, analyze: analyzeOk });
    const progress: number[] = [];
    await importFiles([pdfFile('1.pdf', '1'), pdfFile('2.pdf', '2')], { onProgress: (p) => progress.push(p.done) });
    expect(progress).toEqual([0, 1, 2]);
  });
});
