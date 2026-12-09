/**
 * Splits a PDF Author field into names. Commas are left alone because
 * "Kurose, James" is one person in "Last, First" form.
 */
export function splitAuthors(raw: string): string[] {
  return raw
    .split(/;|\band\b|&/)
    .map((a) => a.trim())
    .filter((a) => a.length > 1);
}
