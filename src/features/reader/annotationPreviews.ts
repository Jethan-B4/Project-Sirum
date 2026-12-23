import type { HighlightRow } from '@/db/repositories/highlights';
import type { ReaderChapter } from './types';

type Mark = Pick<HighlightRow, 'id' | 'chapter_index' | 'start_offset' | 'end_offset'>;
type Previews = Record<string, string>;

export function snippetKey(h: Mark) {
  return [h.id, h.chapter_index, h.start_offset, h.end_offset].join('/');
}

/** Read each page once, keeping only the selected text between panel openings. */
export async function loadAnnotationPreviews(
  chapters: Pick<ReaderChapter, 'chapter_index' | 'start_offset'>[],
  highlights: Mark[],
  cache: Previews,
  read: (index: number) => Promise<string>,
  cancelled: () => boolean,
  publish: (snippets: Previews) => void,
) {
  const next: Previews = {};
  const grouped = new Map<number, Mark[]>();
  for (const h of highlights) {
    const key = snippetKey(h);
    if (key in cache) {
      next[key] = cache[key];
      continue;
    }
    const group = grouped.get(h.chapter_index) ?? [];
    group.push(h);
    grouped.set(h.chapter_index, group);
  }
  let lastPublish: number | undefined;
  let remaining = grouped.size;
  for (const [index, group] of grouped) {
    remaining--;
    if (cancelled()) return;
    const row = chapters[index];
    if (!row) continue;
    const text = await read(row.chapter_index).catch(() => null);
    if (cancelled()) return;
    if (text == null) continue;
    for (const h of group) {
      const start = Math.max(0, h.start_offset - row.start_offset);
      const end = Math.max(start, h.end_offset - row.start_offset);
      next[snippetKey(h)] = text.slice(start, end).trim();
    }
    const now = Date.now();
    if (remaining && (lastPublish === undefined || now - lastPublish >= 100)) {
      publish({ ...next });
      lastPublish = now;
    }
  }
  if (!cancelled()) publish(next);
}
