export type HighlightStyle = { color: string | null; underline: boolean };
export type SelectionLine = {
  offset: number; length: number; prefix: number; x: number; y: number; width: number; height: number;
};
export type SelectionAnchor = { x: number; y: number };
export type SelectionLayout = { readLines?: () => SelectionLine[]; onChange?: () => void };
export type RangeEdge = 'start' | 'end';
export const DRAFT_HIGHLIGHT_ID = 'selection-preview';
type TextRange = { start: number; end: number };

/** Position one annotation stroke below the baseline and inside its own line box. */
export function underlineBand(line: { y: number; height: number; ascender: number; capHeight: number }, pixelRatio: number) {
  const thickness = Math.max(1.5, line.capHeight * 0.16);
  const baseline = line.y + line.ascender;
  const bottom = Math.min(line.y + line.height, Math.round((baseline + thickness + 0.5) * pixelRatio) / pixelRatio);
  return { top: Math.max(line.y, bottom - thickness), bottom };
}

/** Convert between viewport coordinates and chapter-local UTF-16 line offsets. */
export function offsetOnLine(line: SelectionLine, x: number) {
  const fraction = Math.max(0, Math.min(1, (x - line.x) / Math.max(1, line.width)));
  const column = Math.floor(fraction * (line.length + line.prefix)) - line.prefix;
  return line.offset + Math.max(0, Math.min(line.length - 1, column));
}

export function selectionEndpoints(lines: SelectionLine[], start: number, end: number) {
  function point(offset: number, trailing: boolean) {
    const hit = trailing ? offset - 1 : offset;
    const line = lines.find(l => hit >= l.offset && hit < l.offset + l.length);
    if (!line) return;
    return { x: line.x + line.width * (offset - line.offset + line.prefix) / (line.length + line.prefix),
      top: line.y, bottom: line.y + line.height };
  }
  return { start: point(start, false), end: point(end, true) };
}

export function moveRangeEdge(range: TextRange, edge: RangeEdge, word: TextRange): TextRange {
  return edge === 'start'
    ? { start: word.start, end: Math.max(word.end, range.end) }
    : { start: Math.min(range.start, word.start), end: word.end };
}

/** Source positions remain UTF-16 offsets, including across newlines and surrogate pairs. */
export function passageTokens(text: string) {
  return text.matchAll(/\s+|\p{Script=Han}|(?:(?!\p{Script=Han})[\p{L}\p{M}\p{N}_])+|[^\s]/gu);
}

export function characterRangeAt(text: string, offset: number): { start: number; end: number } | null {
  let start = Math.max(0, offset);
  if (start >= text.length) return null;
  const unit = text.charCodeAt(start);
  if (unit >= 0xdc00 && unit <= 0xdfff && start > 0 && text.codePointAt(start - 1)! > 0xffff) start--;
  return { start, end: start + (text.codePointAt(start)! > 0xffff ? 2 : 1) };
}

export function wordRangeAt(text: string, offset: number): { start: number; end: number } | null {
  const isWord = (value: string) => /[\p{L}\p{M}\p{N}_]/u.test(value) && !/\p{Script=Han}/u.test(value);
  const hit = characterRangeAt(text, offset);
  if (hit && /\p{Script=Han}/u.test(text.slice(hit.start, hit.end))) return hit;
  if (!hit || !isWord(text.slice(hit.start, hit.end))) return null;
  let { start, end } = hit;
  while (start > 0) {
    const previous = characterRangeAt(text, start - 1)!;
    if (!isWord(text.slice(previous.start, start))) break;
    start = previous.start;
  }
  while (end < text.length) {
    const next = characterRangeAt(text, end)!;
    if (!isWord(text.slice(end, next.end))) break;
    end = next.end;
  }
  return { start, end };
}

/** Anchor the first word even when a finger reverses direction across it. */
export function heldPassage(text: string, origin: number, end: number) {
  const first = wordRangeAt(text, origin) ?? characterRangeAt(text, origin);
  const last = origin === end ? first : wordRangeAt(text, end) ?? characterRangeAt(text, end);
  return first && last ? { start: Math.min(first.start, last.start), end: Math.max(first.end, last.end) } : null;
}

export function encodeHighlightStyle(style: { color: string; underline: boolean }): string;
export function encodeHighlightStyle(style: HighlightStyle): string | null;
export function encodeHighlightStyle({ color, underline }: HighlightStyle): string | null {
  if (!color) return null;
  return underline ? `u:${color}` : color;
}

export function decodeHighlightStyle(value: string | null): HighlightStyle {
  if (value?.startsWith('u:')) return { color: value.slice(2) || null, underline: true };
  return { color: value, underline: false };
}

/** Older annotations can have a note or an underline with no stored pigment. */
export function selectionStyle(value: string | null, activeStyle: string) {
  const active = decodeHighlightStyle(activeStyle);
  const saved = value == null ? active : decodeHighlightStyle(value);
  return { color: saved.color || active.color || '#f4e88b', underline: saved.underline };
}
