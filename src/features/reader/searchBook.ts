import type { ReaderChapter, SearchResult } from './types';

export const RESULT_CAP = 200;
const BLOCK = 32 * 1024;

// Keep the beginning of a scan warm as the user types. A rolling LRU would
// evict the next chapter just before each read on books larger than the cache.
export function createBookSearch(chapters: ReaderChapter[], read: (index: number) => Promise<string>) {
  const cache = new Map<number, string>();
  let remaining = 1024 * 1024;
  // Only finished scans can rule chapters out. Bounded result snapshots also
  // make backspacing cheap without retaining more chapter bodies.
  const recent = new Map<string, { term: string; options: SearchOptions; results: SearchResult[] }>();
  const pending = new Map<number, Promise<string>>();
  async function load(index: number) {
    const hit = cache.get(index);
    if (hit !== undefined) return hit;
    const existing = pending.get(index);
    if (existing) return existing;
    const request = read(index);
    pending.set(index, request);
    try {
      const text = await request;
      if (text.length <= remaining && cache.size < 512) {
        remaining -= text.length;
        cache.set(index, text);
      }
      return text;
    } finally { pending.delete(index); }
  }
  return async (query: string, cancelled: () => boolean, publish: (rows: SearchResult[]) => void, options: SearchOptions = {}) => {
    const term = query.trim();
    if (!term || cancelled()) return 0;
    const key = JSON.stringify([term, !!options.matchCase, !!options.wholeWords, options.chapterIndex]);
    const exact = recent.get(key);
    if (exact) { publish(exact.results); return 0; }
    let candidates: number[] | undefined;
    for (const { term: previous, options: prior, results: rows } of recent.values()) {
      // Whole-word results cannot exclude longer words with the same prefix.
      if (prior.chapterIndex !== options.chapterIndex || prior.wholeWords || !!prior.matchCase !== !!options.matchCase ||
          !term.includes(previous) || rows.length === RESULT_CAP) continue;
      const hits = [...new Set(rows.map(row => row.chapterIndex))];
      if (!candidates || hits.length < candidates.length) candidates = hits;
    }
    let results: SearchResult[] = [];
    const skipped = await searchBook(chapters, term, load, cancelled, rows => { results = rows; publish(rows); }, options, candidates);
    if (!cancelled() && !skipped && term.length <= 256) {
      if (recent.size >= 4) recent.delete(recent.keys().next().value!);
      recent.set(key, { term, options: { ...options }, results });
    }
    return skipped;
  };
}

export type SearchOptions = { matchCase?: boolean; wholeWords?: boolean; chapterIndex?: number };

export async function searchBook(
  chapters: ReaderChapter[],
  query: string,
  readChapter: (index: number) => Promise<string>,
  cancelled: () => boolean,
  publish: (results: SearchResult[]) => void,
  options: SearchOptions = {},
  candidates?: number[],
) {
  const term = query.trim();
  let skipped = 0;
  if (!term) return skipped;
  const literal = term.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
  const pattern = new RegExp(literal, options.matchCase ? 'gu' : 'giu');
  const wordBefore = /[\p{L}\p{M}\p{N}_]$/u;
  const wordAfter = /^[\p{L}\p{M}\p{N}_]/u;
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
  // Keep the original chapter index for navigation, even when reading a single page.
  const scope = options.chapterIndex;
  const indices = candidates ?? (scope === undefined ? chapters.keys() : [scope]);
  for (const index of indices) {
    if (!chapters[index] || (scope !== undefined && index !== scope)) continue;
    const chapter = chapters[index];
    if (cancelled()) return skipped;
    let text: string;
    try {
      text = await readChapter(chapter.chapter_index);
    } catch {
      skipped++;
      text = '';
    }
    if (!text && Date.now() - lastYield >= 12) {
      await new Promise<void>(resolve => setTimeout(resolve, 0));
      lastYield = Date.now();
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
        const stop = offset + match[0].length;
        if (options.wholeWords && (wordBefore.test(text.slice(Math.max(0, offset - 2), offset)) ||
            wordAfter.test(text.slice(stop, stop + 2)))) {
          pos = offset + (text.codePointAt(offset)! > 0xffff ? 2 : 1);
          continue;
        }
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
        // A short local chapter can finish in this turn without mounting a loading footer.
        if (found.length === 1 && scope === undefined) {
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
