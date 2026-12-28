/** Share reads in flight and retain only the current chapter and its two neighbors. */
export function createChapterCache<T>(read: (index: number) => Promise<T>, retain: (value: T) => boolean) {
  const entries = new Map<number, { pending: Promise<T>; value?: T }>();
  let center = 0;

  function focus(index: number, page?: T) {
    center = index;
    if (page !== undefined && retain(page)) entries.set(index, { pending: Promise.resolve(page), value: page });
    for (const key of entries.keys()) {
      if (Math.abs(key - center) > 1) entries.delete(key);
    }
  }

  function load(index: number) {
    const cached = entries.get(index);
    if (cached) return cached.pending;
    const pending = read(index);
    const entry: { pending: Promise<T>; value?: T } = { pending };
    entries.set(index, entry);
    function forget() {
      if (entries.get(index) === entry) entries.delete(index);
    }
    void pending.then(value => {
      if (Math.abs(index - center) > 1 || !retain(value)) forget();
      else entry.value = value;
    }, forget);
    return pending;
  }

  // Drag frames can ask for a preview before the first read finishes.
  // load already handles rejection by evicting the failed entry.
  function preview(index: number) {
    const cached = entries.get(index);
    if (cached) return cached.value;
    void load(index);
    return undefined;
  }

  return { focus, load, preview, peek: (index: number) => entries.get(index)?.value };
}

/** Prepared neighbors are parked at the start (next) or end (previous).
 * Search, history and the slider always resolve their own exact destination. */
export function canPromoteNeighbor(current: number, target: number, offset: number, length: number,
  mode: string | object, explicitPassage: boolean) {
  if (explicitPassage || (mode !== 'swipe' && mode !== 'jump')) return false;
  if (target === current + 1) return offset === 0;
  return target === current - 1 && offset === length && mode === 'swipe';
}
