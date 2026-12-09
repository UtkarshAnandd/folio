import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { splitAuthors } from './authors';

GlobalWorkerOptions.workerSrc = workerUrl;

export type { PDFDocumentProxy } from 'pdfjs-dist';

/**
 * Opens a PDF from bytes. PDF.js copies or transfers the buffer to its worker,
 * so pass a copy if the caller still needs the original bytes.
 * Embedded document JavaScript is never executed: Folio does not load the
 * PDF.js scripting sandbox.
 */
export function openPdf(data: ArrayBuffer): Promise<PDFDocumentProxy> {
  return getDocument({ data: new Uint8Array(data) }).promise;
}

/** Releases the document and its worker-side resources. */
export function closePdf(pdf: PDFDocumentProxy): Promise<void> {
  return pdf.loadingTask.destroy();
}

export interface PdfDetails {
  title?: string;
  authors: string[];
  pageCount: number;
}

export async function readDetails(pdf: PDFDocumentProxy): Promise<PdfDetails> {
  const meta = await pdf.getMetadata().catch(() => undefined);
  const info = (meta?.info ?? {}) as Record<string, unknown>;
  const title = typeof info.Title === 'string' ? info.Title.trim() : undefined;
  const author = typeof info.Author === 'string' ? info.Author.trim() : '';
  return {
    title: title || undefined,
    authors: splitAuthors(author),
    pageCount: pdf.numPages,
  };
}

/** Renders the first page to a small image for use as a cover. */
export async function renderCover(pdf: PDFDocumentProxy, targetWidth = 320): Promise<Blob | undefined> {
  const page = await pdf.getPage(1);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: targetWidth / base.width });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  try {
    await page.render({ canvas, viewport }).promise;
    return await new Promise<Blob | undefined>((resolve) =>
      canvas.toBlob((blob) => resolve(blob ?? undefined), 'image/webp', 0.82),
    );
  } finally {
    page.cleanup();
    canvas.width = 0;
    canvas.height = 0;
  }
}
