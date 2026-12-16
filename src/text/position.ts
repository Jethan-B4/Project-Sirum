import type { Chapter } from '../formats/types';

export interface BookPosition {
  charOffset: number;        // global UTF-16 offset
  chapterIndex: number;
  chapterCharOffset: number; // offset within chapter
  percent: number;           // book-wide 0–1
  snippet: string;           // ~100 chars at position
}

const DEFAULT_SNIPPET_LENGTH = 100;

/** Keep 100% for a position at the end of the selected range. */
export function displayPercent(fraction: number) {
  return fraction >= 1 ? 100 : Math.min(99, Math.round(fraction * 100));
}

export function progressLabel(percent: number, scope: 'book' | 'chapter', chapterIndex: number,
  chapterCount: number, showChapterCount: boolean) {
  if (scope === 'book') return `${percent}% of book`;
  return showChapterCount ? `Ch. ${chapterIndex + 1} of ${chapterCount} · ${percent}%` : `${percent}%`;
}

/** The last, possibly partial page starts on the same grid as the earlier pages. */
export function pageLayout(content: number, viewport: number, reserved: number) {
  const stride = Math.max(1, viewport - reserved);
  const overflow = Math.max(0, content - viewport);
  // Native layout can round by a fraction of a logical pixel.
  const turns = Math.ceil(Math.max(0, overflow - 1) / stride);
  return { stride, total: turns + 1, padding: Math.max(0, turns * stride - overflow) };
}

export function chapterTurnDestination(chapterIndex: number, step: -1 | 1, chapterCount: number, atEnd = step < 0) {
  const index = chapterIndex + step;
  if (index < 0 || index >= chapterCount) return null;
  return { index, fraction: atEnd ? 1 : 0 };
}

export function bookSliderDestination(value: number, chapters: readonly { start_offset: number; char_count: number }[], count: number) {
  if (!chapters.length || value <= 0) return { index: 0, fraction: 0 };
  if (value >= 100) return { index: chapters.length - 1, fraction: 1 };
  const offset = Math.round(count * value / 100);
  let low = 0, high = chapters.length - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (chapters[mid].start_offset <= offset) low = mid;
    else high = mid - 1;
  }
  const index = low;
  const chapter = chapters[index];
  return { index, fraction: chapterPercent(offset - chapter.start_offset, chapter.char_count) };
}

export type SliderTarget = { index: number; fraction: number; page?: number };

export function pagedSliderDestination(value: number, chapter: number, chapterPages: number, bookPageEnds: number[]): SliderTarget {
  const total = bookPageEnds.at(-1) ?? chapterPages;
  const number = 1 + Math.round(Math.max(0, Math.min(100, value)) / 100 * (total - 1));
  let index = chapter;
  if (bookPageEnds.length) {
    let low = 0, high = bookPageEnds.length - 1;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (bookPageEnds[mid] < number) low = mid + 1;
      else high = mid;
    }
    index = low;
  }
  const before = bookPageEnds[index - 1] ?? 0;
  const page = number - before;
  const count = bookPageEnds.length ? bookPageEnds[index] - before : chapterPages;
  return { index, page, fraction: (page - 1) / Math.max(1, count - 1) };
}

/** Book-wide percentage */
export function bookPercent(charOffset: number, charCount: number): number {
  if (charCount <= 0) return 0;
  return Math.min(1, Math.max(0, charOffset / charCount));
}

/** Chapter percentage */
export function chapterPercent(chapterCharOffset: number, chapterCharCount: number): number {
  if (chapterCharCount <= 0) return 0;
  return Math.min(1, Math.max(0, chapterCharOffset / chapterCharCount));
}

/**
 * Build BookPosition from a global char offset.
 * Binary-searches chapters by startOffset to find the containing chapter.
 */
export function positionFromOffset(
  charOffset: number,
  chapters: Chapter[],
  charCount: number,
  snippetLength: number = DEFAULT_SNIPPET_LENGTH
): BookPosition {
  if (chapters.length === 0) {
    return {
      charOffset: 0,
      chapterIndex: 0,
      chapterCharOffset: 0,
      percent: 0,
      snippet: '',
    };
  }

  const clampedOffset = Math.min(Math.max(0, charOffset), charCount);

  // Binary search: find the last chapter whose startOffset <= clampedOffset
  let lo = 0;
  let hi = chapters.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (chapters[mid].startOffset <= clampedOffset) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }

  const chapter = chapters[lo];
  const chapterCharOffset = clampedOffset - chapter.startOffset;
  const snippet = chapter.text.slice(chapterCharOffset, chapterCharOffset + snippetLength);

  return {
    charOffset: clampedOffset,
    chapterIndex: chapter.index,
    chapterCharOffset,
    percent: bookPercent(clampedOffset, charCount),
    snippet,
  };
}

/**
 * Build BookPosition from (chapterIndex, chapterCharOffset).
 */
export function positionFromChapterOffset(
  chapterIndex: number,
  chapterCharOffset: number,
  chapters: Chapter[],
  charCount: number
): BookPosition {
  if (chapters.length === 0) {
    return {
      charOffset: 0,
      chapterIndex: 0,
      chapterCharOffset: 0,
      percent: 0,
      snippet: '',
    };
  }

  const idx = Math.min(Math.max(0, chapterIndex), chapters.length - 1);
  const chapter = chapters[idx];
  const clampedChapterOffset = Math.min(Math.max(0, chapterCharOffset), chapter.charCount);
  const charOffset = chapter.startOffset + clampedChapterOffset;
  const snippet = chapter.text.slice(clampedChapterOffset, clampedChapterOffset + DEFAULT_SNIPPET_LENGTH);

  return {
    charOffset,
    chapterIndex: chapter.index,
    chapterCharOffset: clampedChapterOffset,
    percent: bookPercent(charOffset, charCount),
    snippet,
  };
}

/** Count the last screenful progressively as it comes into view. The footer has no reading distance. */
export function visibleReadingOffset(anchor: number, length: number, y: number, scrollEnd: number, viewport: number) {
  if (scrollEnd <= 0 || viewport <= 0) return anchor;
  const remaining = Math.max(0, scrollEnd - y);
  const weight = Math.max(0, 1 - remaining / Math.min(scrollEnd, viewport));
  return Math.round(anchor + (length - anchor) * weight);
}

/** Furthest reading position with the final passage block visible. Footer controls follow it. */
export function passageScrollEnd(last: { top: number; height: number }, viewport: number) {
  return Math.max(0, last.top + last.height - viewport);
}
