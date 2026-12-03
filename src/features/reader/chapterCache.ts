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

  return { focus, load, peek: (index: number) => entries.get(index)?.value };
}
