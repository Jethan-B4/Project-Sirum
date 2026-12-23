import { strFromU8 } from 'fflate';
import { marked, Renderer } from 'marked';
import { normalizeText } from '../../text/normalize.ts';
import { extractChapterHtml } from '../epub/chapterHtml.ts';

function decode(bytes: Uint8Array) {
  const little = bytes[0] === 0xff && bytes[1] === 0xfe;
  if (!little && !(bytes[0] === 0xfe && bytes[1] === 0xff)) return strFromU8(bytes);
  // Hermes supports UTF-8 TextDecoder. Decode BOM-tagged UTF-16 in bounded batches.
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const parts: string[] = [];
  for (let start = 2; start < bytes.length; start += 8192) {
    const units: number[] = [];
    for (let i = start; i + 1 < Math.min(start + 8192, bytes.length); i += 2) units.push(data.getUint16(i, little));
    parts.push(String.fromCharCode(...units));
  }
  return parts.join('');
}

// Feed only generated markup into the existing offline chapter renderer.
// Never resolve relative paths against device files or fetch remote images.
function markdown(text: string) {
  const renderer = new Renderer();
  const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  renderer.html = token => /^<br\s*\/?\s*>$/i.test(token.text) ? '<br>' : escape(token.text);
  renderer.image = token => escape(token.text);
  renderer.link = function (token) {
    return /^(?:https?:\/\/|mailto:|tel:|#)/i.test(token.href)
      ? Renderer.prototype.link.call(this, token) : this.parser.parseInline(token.tokens);
  };
  renderer.tablecell = function (cell) { return this.parser.parseInline(cell.tokens) + '  '; };
  renderer.checkbox = token => token.checked ? '☑ ' : '☐ ';
  const result = extractChapterHtml(marked.parse(text, { async: false, renderer, gfm: true }));
  // Derive fragment names from visible headings without altering stored offsets.
  const used = new Map<string, number>();
  for (const row of result.navigation.paragraphs ?? []) {
    if (!row.heading) continue;
    const end = result.text.indexOf('\n', row.offset);
    const label = result.text.slice(row.offset, end < 0 ? undefined : end);
    const base = label.trim().toLowerCase().replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '').replace(/\s+/g, '-');
    let slug = base;
    let suffix = used.get(base) ?? 1;
    while (used.has(slug)) slug = base + '-' + suffix++;
    used.set(base, suffix);
    if (slug !== base) used.set(slug, 1);
    result.navigation.anchors.push([slug, row.offset]);
  }
  return result;
}

export function readText(bytes: Uint8Array, format: 'txt' | 'md') {
  const text = normalizeText(decode(bytes));
  // Bound the extra token tree and presentation data for large notes.
  if (format === 'md' && text.length <= 1024 * 1024) {
    try {
      const page = markdown(text);
      if (page.text.trim()) return page;
    } catch { /* Preserve readable source for malformed or deeply nested markup. */ }
  }
  return { text, navigation: null };
}
