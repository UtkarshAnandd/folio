export const MAX_FILE_BYTES = 500 * 1024 * 1024;

export type ValidationResult = { ok: true } | { ok: false; reason: string };

/** Checks size and the `%PDF-` signature rather than trusting the extension. */
export function validatePdfBytes(bytes: ArrayBuffer, sizeLimit = MAX_FILE_BYTES): ValidationResult {
  if (bytes.byteLength === 0) return { ok: false, reason: 'The file is empty.' };
  if (bytes.byteLength > sizeLimit) {
    return { ok: false, reason: `The file is larger than ${Math.round(sizeLimit / 1024 / 1024)} MB.` };
  }
  // The signature may be preceded by a few junk bytes; PDF readers accept it within the first 1 KB.
  const head = new TextDecoder('latin1').decode(new Uint8Array(bytes, 0, Math.min(1024, bytes.byteLength)));
  if (!head.includes('%PDF-')) return { ok: false, reason: 'This is not a PDF file.' };
  return { ok: true };
}

export function looksLikePdf(file: { name: string; type: string }): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

/** Turns "operating_systems-3rd-ed.final.pdf" into "Operating Systems 3rd Ed Final". */
export function titleFromFileName(name: string): string {
  const base = name.replace(/\.pdf$/i, '').replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!base) return 'Untitled';
  return base
    .split(' ')
    .map((word) => (word === word.toLowerCase() ? word.charAt(0).toUpperCase() + word.slice(1) : word))
    .join(' ');
}

/** PDF title metadata is often junk ("Microsoft Word - draft.docx", "untitled"). */
export function isUsableTitle(title: string | undefined): title is string {
  if (!title) return false;
  const t = title.trim();
  if (t.length < 2) return false;
  if (/^(untitled|document\d*|title|slide \d+)$/i.test(t)) return false;
  if (/^microsoft (word|powerpoint)\s*-/i.test(t)) return false;
  if (/\.(docx?|pptx?|tex|dvi|pdf)$/i.test(t)) return false;
  return true;
}
