import type { PDFDocumentProxy } from 'pdfjs-dist';

/** The parts of a PDF.js text item that page text is built from. */
export interface TextItemLike {
  str: string;
  hasEOL?: boolean;
}

/**
 * A page's plain text, built the same way everywhere (anchoring, search, export),
 * so character offsets stored with a highlight always mean the same thing.
 */
export function pageTextFromItems(items: ReadonlyArray<TextItemLike | { type: string }>): string {
  let text = '';
  for (const item of items) {
    if (!('str' in item)) continue;
    text += item.str;
    if (item.hasEOL) text += '\n';
  }
  return text;
}

export async function getPageText(pdf: PDFDocumentProxy, pageNumber: number): Promise<string> {
  const page = await pdf.getPage(pageNumber);
  const content = await page.getTextContent();
  return pageTextFromItems(content.items);
}
