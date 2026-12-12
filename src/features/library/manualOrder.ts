import type { LibrarySortEntry, ListDocumentsOptions } from '../../db/repositories/documents';
import type { LibraryPlacement } from '../../lib/settingsKeys';

/** A manual arrangement lasts until its active sorting inputs change, even when the leading ID stays the same. */
export function librarySortBasis(books: LibrarySortEntry[], mode: 'recent' | 'fixed', sort: NonNullable<ListDocumentsOptions['sort']>,
  direction: 'asc' | 'desc') {
  return JSON.stringify([mode === 'recent' ? 'recent' : sort + '/' + direction, books.map(book => {
    let value: string | number;
    if (mode === 'recent') {
      value = book.created_at;
      if (book.last_read_at && book.last_read_at > value) value = book.last_read_at;
      if (book.last_opened_at && book.last_opened_at > value) value = book.last_opened_at;
    } else if (sort === 'progress') value = book.percent ?? 0;
    else if (sort === 'lastRead') value = book.last_read_at ?? '';
    else if (sort === 'added') value = book.created_at;
    else value = book[sort] ?? '';
    return [book.id, value];
  })]);
}

/** Leave unranked entries in their existing relative order at the end. */
export function rankedEntries<T extends { id: string }>(items: T[], ids: readonly string[]): T[] {
  const ranks = new Map(ids.map((id, index) => [id, index]));
  return items.slice().sort((a, b) => (ranks.get(a.id) ?? ids.length) - (ranks.get(b.id) ?? ids.length));
}

/** Replace only the slots represented in a filtered view. */
export function mergeVisibleOrder(existing: readonly string[], visible: string[]): string[] {
  const changed = new Set(visible);
  let index = 0;
  const merged = existing.map(id => changed.has(id) ? visible[index++] : id);
  return merged.concat(visible.slice(index));
}

/** Reserve positions only for books the reader moved. Fill the gaps in current sort order. */
export function applyLibraryPlacements(ids: string[], placements: LibraryPlacement[]): string[] {
  if (!placements.length) return ids;
  const live = new Set(ids);
  const pins = placements.filter(pin => live.delete(pin.id)).sort((a, b) => a.slot - b.slot);
  const result = new Array<string>(ids.length);
  let previous = -1;
  pins.forEach(({ id, slot }, i) => {
    const position = Math.max(previous + 1, Math.min(slot, ids.length - pins.length + i));
    result[position] = id;
    previous = position;
  });
  const sorted = live.values();
  for (let i = 0; i < result.length; i++) {
    if (result[i] === undefined) result[i] = sorted.next().value!;
  }
  return result;
}

/** Move in the full displayed order so a filtered or category drop uses the same library slots. */
export function moveLibraryBook(order: string[], placements: LibraryPlacement[], moved: string, target: string): LibraryPlacement[] {
  const from = order.indexOf(moved);
  const to = order.indexOf(target);
  if (from < 0 || to < 0 || from === to) return placements;
  const next = order.slice();
  next.splice(from, 1);
  next.splice(to, 0, moved);
  const slots = new Map(next.map((id, i) => [id, i]));
  const pins = placements.filter(pin => pin.id !== moved && slots.has(pin.id))
    .map(pin => ({ id: pin.id, slot: slots.get(pin.id)! }));
  return [...pins, { id: moved, slot: to }];
}
