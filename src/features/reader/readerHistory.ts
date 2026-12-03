/** Offsets are local to the chapter or supplementary EPUB section. */
export type ReaderLocation = { chapter: number; offset: number } | { path: string; offset: number };

function sameLocation(a: ReaderLocation, b: ReaderLocation) {
  return a.offset === b.offset && ('chapter' in a
    ? 'chapter' in b && a.chapter === b.chapter
    : 'path' in b && a.path === b.path);
}

export function rememberPassage(history: ReaderLocation[], origin: ReaderLocation, destination?: ReaderLocation) {
  const last = history.at(-1);
  if ((last && sameLocation(last, origin)) || (destination && sameLocation(origin, destination))) return history;
  return [...history.slice(-99), origin];
}

/** A repeated Back or a superseding jump may already have consumed this entry. */
export function consumePassage(history: ReaderLocation[], expected: ReaderLocation) {
  return history.at(-1) === expected ? history.slice(0, -1) : history;
}
