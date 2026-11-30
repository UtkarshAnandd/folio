import { spineColorFor } from '@/lib/color';
import { sha256Hex } from '@/lib/hash';
import { DEFAULT_SHELF_ID, type Book } from '@/lib/types';
import type { StorageService } from '@/services/storage';
import { isUsableTitle, titleFromFileName, validatePdfBytes } from './validate';

export interface PdfAnalysis {
  title?: string;
  authors: string[];
  pageCount: number;
  cover?: Blob;
}

/** Reads metadata and renders a cover. Injected so the importer can be tested without PDF.js. */
export type Analyze = (bytes: ArrayBuffer) => Promise<PdfAnalysis>;

export type ImportOutcome =
  | { status: 'added'; fileName: string; book: Book }
  | { status: 'duplicate'; fileName: string; existing: Book }
  | { status: 'failed'; fileName: string; reason: string };

export interface ImportProgress {
  done: number;
  total: number;
  current?: string;
}

export interface ImporterDeps {
  storage: StorageService;
  analyze: Analyze;
  now?: () => number;
}

export function createImporter({ storage, analyze, now = Date.now }: ImporterDeps) {
  async function importOne(file: File, shelfId: string): Promise<ImportOutcome> {
    const fileName = file.name;
    let bytes: ArrayBuffer;
    try {
      bytes = await file.arrayBuffer();
    } catch {
      return { status: 'failed', fileName, reason: 'The file could not be read.' };
    }

    const valid = validatePdfBytes(bytes);
    if (!valid.ok) return { status: 'failed', fileName, reason: valid.reason };

    const id = await sha256Hex(bytes);
    const existing = await storage.books.get(id);
    if (existing) return { status: 'duplicate', fileName, existing };

    let analysis: PdfAnalysis;
    try {
      // PDF.js may detach the buffer it receives, so it gets a copy.
      analysis = await analyze(bytes.slice(0));
    } catch {
      return { status: 'failed', fileName, reason: 'The PDF is damaged or password-protected.' };
    }

    const fileKey = `pdf-${id}`;
    const coverKey = analysis.cover ? `cover-${id}` : undefined;
    const book: Book = {
      id,
      title: isUsableTitle(analysis.title) ? analysis.title : titleFromFileName(fileName),
      authors: analysis.authors,
      pageCount: analysis.pageCount,
      shelfId,
      fileName,
      fileKey,
      coverKey,
      color: spineColorFor(id),
      sizeBytes: bytes.byteLength,
      addedAt: now(),
      progress: { page: 1, fraction: 0 },
      schemaVersion: 1,
    };

    // Binaries first: a book record never points at a missing file.
    await storage.files.put(fileKey, new Blob([bytes], { type: 'application/pdf' }));
    if (analysis.cover && coverKey) await storage.files.put(coverKey, analysis.cover);
    await storage.books.put(book);
    return { status: 'added', fileName, book };
  }

  /** Imports files one at a time so the interface stays responsive with large batches. */
  async function importFiles(
    files: File[],
    options: { shelfId?: string; onProgress?: (p: ImportProgress) => void } = {},
  ): Promise<ImportOutcome[]> {
    const shelfId = options.shelfId ?? DEFAULT_SHELF_ID;
    const outcomes: ImportOutcome[] = [];
    for (const [index, file] of files.entries()) {
      options.onProgress?.({ done: index, total: files.length, current: file.name });
      outcomes.push(await importOne(file, shelfId));
      // Yield so rendering and input are not starved between files.
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    options.onProgress?.({ done: files.length, total: files.length });
    return outcomes;
  }

  return { importFiles };
}

export function summarize(outcomes: ImportOutcome[]) {
  return {
    added: outcomes.filter((o) => o.status === 'added').length,
    duplicates: outcomes.filter((o) => o.status === 'duplicate').length,
    failed: outcomes.filter((o): o is Extract<ImportOutcome, { status: 'failed' }> => o.status === 'failed'),
  };
}
