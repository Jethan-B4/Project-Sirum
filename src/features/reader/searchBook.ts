import type { ReaderChapter, SearchResult } from './types';

export const RESULT_CAP = 200;
const BLOCK = 32 * 1024;

// Keep the beginning of a scan warm as the user types. A rolling LRU would
// evict the next chapter just before each read on books larger than the cache.
export function createBookSearch(chapters: ReaderChapter[], read: (index: number) => Promise<string>) {
  const cache = new Map<number, string>();
  let remaining = 1024 * 1024;
  let complete: { term: string; hits: Set<number> } | undefined;
  return async (query: string, cancelled: () => boolean, publish: (rows: SearchResult[]) => void) => {
    const term = query.trim();
    const candidates = complete && term.includes(complete.term) ? complete.hits : undefined;
    let results: SearchResult[] = [];
    const skipped = await searchBook(chapters, term, async index => {
      if (candidates && !candidates.has(index)) return '';
      const hit = cache.get(index);
      if (hit !== undefined) return hit;
      const text = await read(index);
      if (!cancelled() && text.length <= remaining && cache.size < 512) {
        remaining -= text.length;
        cache.set(index, text);
      }
      return text;
    }, cancelled, rows => { results = rows; publish(rows); });
    // Never exclude chapters using a partial, interrupted or capped result set.
    if (term && !cancelled() && !skipped && results.length < RESULT_CAP) {
      complete = { term, hits: new Set(results.map(row => chapters[row.chapterIndex].chapter_index)) };
    }
    return skipped;
  };
}

export async function searchBook(
  chapters: ReaderChapter[],
  query: string,
  readChapter: (index: number) => Promise<string>,
  cancelled: () => boolean,
  publish: (results: SearchResult[]) => void,
) {
  const term = query.trim();
  let skipped = 0;
  if (!term) return skipped;
  const literal = term.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
  const pattern = new RegExp(literal, 'giu');
  const found: SearchResult[] = [];
  let published = 0;
  let lastPublish = 0;
  let lastYield = Date.now();
  function flush() {
    if (found.length === published || cancelled()) return;
    publish(found.slice());
    published = found.length;
    lastPublish = Date.now();
  }
  for (const [index, chapter] of chapters.entries()) {
    if (cancelled()) return skipped;
    let text: string;
    try {
      text = await readChapter(chapter.chapter_index);
    } catch {
      skipped++;
      continue;
    }
    let cursor = 0;
    while (cursor < text.length && !cancelled()) {
      const end = Math.min(text.length, cursor + BLOCK);
      const slice = text.slice(cursor, end + term.length - 1);
      let pos = cursor;
      while (pos < end) {
        pattern.lastIndex = pos - cursor;
        const match = pattern.exec(slice);
        if (!match || cursor + match.index >= end) {
          pos = end;
          break;
        }
        const offset = cursor + match.index;
        const lineEnd = text.indexOf('\n', offset);
        // Preserve exact offsets for the jump, but allow a preview across short lines.
        const before = text.slice(Math.max(0, offset - 100), offset).replace(/\s+/g, ' ');
        found.push({
          chapterIndex: index,
          chapterOffset: offset,
          chapterTitle: chapter.title ?? 'Chapter ' + (index + 1),
          before,
          match: match[0],
          after: text.slice(offset + match[0].length, offset + match[0].length + 320).replace(/\s+/g, ' '),
        });
        if (found.length === RESULT_CAP) {
          flush();
          return skipped;
        }
        if (found.length === 1) {
          flush();
          await new Promise<void>(resolve => setTimeout(resolve, 0));
          if (cancelled()) return skipped;
        }
        pos = lineEnd < 0 ? text.length : lineEnd + 1;
      }
      cursor = pos;
      const now = Date.now();
      if (now - lastPublish >= 48) flush();
      if (now - lastYield >= 12) {
        await new Promise<void>(resolve => setTimeout(resolve, 0));
        lastYield = Date.now();
      }
    }
  }
  flush();
  return skipped;
}
