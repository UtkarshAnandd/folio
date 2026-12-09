import { useEffect, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { Book } from '@/lib/types';
import { closePdf, openPdf } from '@/services/pdf/pdf';
import { getStorage } from '@/services/storage';

export type DocState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; pdf: PDFDocumentProxy; firstPage: { width: number; height: number } };

export function useReaderDocument(book: Book | undefined): DocState {
  const [state, setState] = useState<DocState>({ status: 'loading' });
  const fileKey = book?.fileKey;

  useEffect(() => {
    if (!fileKey) return;
    let pdf: PDFDocumentProxy | undefined;
    let cancelled = false;

    (async () => {
      const blob = await getStorage().files.get(fileKey);
      if (!blob) throw new Error('missing-file');
      pdf = await openPdf(await blob.arrayBuffer());
      const first = (await pdf.getPage(1)).getViewport({ scale: 1 });
      if (!cancelled) setState({ status: 'ready', pdf, firstPage: { width: first.width, height: first.height } });
    })().catch((error: unknown) => {
      if (cancelled) return;
      const missing = error instanceof Error && error.message === 'missing-file';
      setState({
        status: 'error',
        message: missing
          ? 'This book’s file is no longer stored on this device. The browser may have cleared it. Remove the book and add the PDF again.'
          : 'This PDF could not be opened. It may be damaged.',
      });
    });

    return () => {
      cancelled = true;
      if (pdf) void closePdf(pdf);
    };
  }, [fileKey]);

  return state;
}
