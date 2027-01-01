import type { BookmarkRow } from '@/db/repositories/bookmarks';
import type { HighlightRow } from '@/db/repositories/highlights';
import type { ChapterRow } from '@/db/repositories/chapters';
import type { ProgressRow } from '@/db/repositories/progress';

/** Only accept a live passage already fetched for the opened book. */
export function savedPassage(key: string | undefined,
  bookmarks: Pick<BookmarkRow, 'id' | 'chapter_index' | 'char_offset'>[],
  highlights: Pick<HighlightRow, 'id' | 'chapter_index' | 'start_offset'>[],
  chapters: Pick<ChapterRow, 'start_offset' | 'char_count'>[]) {
  if (!key) return;
  const mark = key.startsWith('bm:') ? bookmarks.find(b => b.id === key.slice(3))
    : key.startsWith('ann:') ? highlights.find(h => h.id === key.slice(4)) : undefined;
  if (!mark) return;
  const index = mark.chapter_index;
  const row = chapters[index];
  const global = 'char_offset' in mark ? mark.char_offset : mark.start_offset;
  if (!row || global < row.start_offset) return;
  // Source-backed chapters have estimated lengths. Clamp against decoded text.
  return { row, index, offset: global - row.start_offset };
}

/** Prefer the saved chapter at a shared chapter boundary. Older rows may only have a global offset. */
export function resumePosition(
  rows: Pick<ChapterRow, 'start_offset' | 'char_count'>[],
  saved: Pick<ProgressRow, 'char_offset' | 'chapter_index'> | null,
) {
  const global = saved?.char_offset ?? 0;
  let index = saved?.chapter_index ?? 0;
  const candidate = rows[index];
  if (
    !candidate ||
    global < candidate.start_offset ||
    global > candidate.start_offset + candidate.char_count
  ) {
    index = Math.max(
      0,
      rows.findLastIndex((row) => row.start_offset <= global),
    );
  }
  const row = rows[index];
  const offset = row ? Math.max(0, Math.min(row.char_count, global - row.start_offset)) : 0;
  return { row, index, offset };
}
