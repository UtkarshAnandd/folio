import type { KnowledgeItem } from './query';

/** Escapes characters that would change the meaning of text in Markdown. */
export function escapeMarkdown(text: string): string {
  return text.replace(/([\\`*_{}[\]<>#|!])/g, '\\$1');
}

const quoteBlock = (text: string) =>
  text
    .trim()
    .split(/\r?\n/)
    .map((line) => `> ${escapeMarkdown(line.trim())}`)
    .join('\n');

/**
 * Exports annotations as Markdown, grouped by book and in reading order within each book.
 * Contains only what the user highlighted and wrote, never other text from the documents.
 */
export function toMarkdown(items: KnowledgeItem[], { title = 'Folio notes', exportedAt = new Date() } = {}): string {
  const books = new Map<string, KnowledgeItem[]>();
  for (const item of items) {
    const list = books.get(item.book.id);
    if (list) list.push(item);
    else books.set(item.book.id, [item]);
  }
  const out = [`# ${escapeMarkdown(title)}`, '', `Exported ${exportedAt.toISOString().slice(0, 10)}.`, ''];
  const top = (i: KnowledgeItem) => i.annotation.anchor?.rects[0]?.y ?? -1;
  for (const list of books.values()) {
    const book = list[0]!.book;
    out.push(`## ${escapeMarkdown(book.title)}`, '');
    if (book.authors.length) out.push(`*${escapeMarkdown(book.authors.join(', '))}*`, '');
    for (const { annotation: a } of [...list].sort((x, y) => x.annotation.page - y.annotation.page || top(x) - top(y))) {
      if (a.kind === 'bookmark') {
        out.push(`- Bookmark, page ${a.page}`, '');
        continue;
      }
      out.push(quoteBlock(a.anchor?.quote.exact ?? ''), '', `Page ${a.page}${a.color ? `, ${a.color}` : ''}`, '');
      if (a.note) out.push(`**Note:** ${escapeMarkdown(a.note).replace(/\r?\n/g, '  \n')}`, '');
    }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}
