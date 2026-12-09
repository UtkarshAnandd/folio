import { PDFDocument, StandardFonts } from 'pdf-lib';

export interface TestPdf {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

/** Builds a real multi-page PDF with selectable text and optional metadata. */
export async function makePdf(options: { fileName: string; title?: string; author?: string; pages: number; marker?: string }): Promise<TestPdf> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.TimesRoman);
  if (options.title) doc.setTitle(options.title);
  if (options.author) doc.setAuthor(options.author);
  for (let i = 1; i <= options.pages; i++) {
    const page = doc.addPage([612, 792]);
    page.drawText(`${options.title ?? options.fileName} — page ${i}`, { x: 72, y: 700, size: 22, font });
    page.drawText(`Marker ${options.marker ?? 'folio'} ${i}`, { x: 72, y: 660, size: 14, font });
    for (let line = 0; line < 25; line++) {
      page.drawText('The quick brown fox jumps over the lazy dog while the scheduler preempts it.', {
        x: 72,
        y: 620 - line * 20,
        size: 11,
        font,
      });
    }
  }
  return { name: options.fileName, mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()) };
}
