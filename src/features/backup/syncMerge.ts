import { manualEndpoint, validateSnapshot, type Row, type Snapshot } from './snapshot.ts';

export type PreferenceSource = 'local' | 'cloud';
const stamp = (v: Row[string]) => Date.parse(String(v)) || 0;
const recent = (row: Row) => Math.max(stamp(row.updated_at), stamp(row.last_read_at), stamp(row.last_opened_at), stamp(row.history_hidden_at));

// A cloud copy deliberately excludes device settings, local URIs and search history.
export function cloudCopy(data: Snapshot): Snapshot {
  return { ...data, preferences: data.preferences.filter(row => !String(row.key).startsWith('device.')) };
}

/** Merge by original bytes, not by device-generated book IDs. Preserve cloud-only books. */
export function combineReadingData(local: Snapshot, remote: Snapshot | null, source: PreferenceSource) {
  const result: Snapshot = { format: 'sirum-reading-data', version: 1, created: local.created,
    books: [], reading_progress: [], bookmarks: [], highlights: [], categories: [], memberships: [], preferences: [] };
  const books = new Map<string, Row>();
  const manualMarks = new Map<Row[string], Row[string]>();
  const categories = new Map<string, Row>();
  const prefs = new Map<string, Row>();
  const groups = new Map<string, Row>();
  const records = { reading_progress: new Map<string, Row>(), bookmarks: new Map<string, Row>(), highlights: new Map<string, Row>() };
  for (const snapshot of [remote, local]) {
    if (!snapshot) continue;
    const ids = new Map<Row[string], Row[string]>();
    const tagged = new Map<Row[string], Row>();
    const groupIds = new Map<Row[string], Row[string]>();
    for (const row of snapshot.books) {
      const hash = String(row.content_hash).toLowerCase();
      const previous = books.get(hash);
      const id = previous?.id ?? row.id;
      ids.set(row.id, id);
      if (row.completion_tag) tagged.set(row.id, row);
      const latest = !previous || recent(row) > recent(previous) ? row : previous;
      // A more recent open on another device must not undo a tag or its removal.
      const tag = !previous || stamp(row.completion_at) > stamp(previous.completion_at) ? row : previous;
      books.set(hash, tag.completion_at ? { ...latest, id, completion_at: tag.completion_at, completion_tag: tag.completion_tag ?? null }
        : { ...latest, id });
    }
    for (const table of ['reading_progress', 'bookmarks', 'highlights'] as const) {
      for (const row of snapshot[table]) {
        const document = ids.get(row.document_id)!;
        if (table === 'reading_progress' && manualEndpoint(tagged.get(row.document_id), row)) {
          manualMarks.set(document, row.updated_at);
        }
        const key = String(table === 'reading_progress' ? document : row.id);
        const previous = records[table].get(key);
        if (previous && previous.document_id !== document) throw new Error('Annotation ID conflict');
        if (!previous || recent(row) > recent(previous)) records[table].set(key, { ...row, document_id: document });
      }
    }
    for (const row of snapshot.categories) {
      const key = String(row.name).toLowerCase();
      if (!categories.has(key)) categories.set(key, { ...row, position: categories.size });
      groupIds.set(row.id, categories.get(key)!.id);
    }
    for (const row of snapshot.memberships) {
      const mapped = { document_id: ids.get(row.document_id)!, category_id: groupIds.get(row.category_id)! };
      groups.set(JSON.stringify(mapped), mapped);
    }
    for (const row of cloudCopy(snapshot).preferences) {
      let key = String(row.key);
      if (key.startsWith('reader.book.')) {
        const id = ids.get(key.slice('reader.book.'.length));
        if (!id) continue;
        key = 'reader.book.' + id;
      }
      if (!prefs.has(key) || source === 'local') prefs.set(key, { key, value: row.value });
    }
  }
  result.books = [...books.values()];
  // Reading on a device that never saw the mark should clear it just as moving locally would.
  // Merely opening a book or syncing an older independent label leaves the label alone.
  for (const book of result.books) {
    if (!book.completion_tag || manualMarks.get(book.id) !== book.completion_at) continue;
    const position = records.reading_progress.get(String(book.id));
    if (position && stamp(position.updated_at) > stamp(book.completion_at)) {
      book.completion_tag = null;
      book.completion_at = position.updated_at;
    }
  }
  result.categories = [...categories.values()];
  result.memberships = [...groups.values()];
  result.preferences = [...prefs.values()];
  for (const table of ['reading_progress', 'bookmarks', 'highlights'] as const) result[table] = [...records[table].values()];
  return validateSnapshot(result);
}

// PostgreSQL JSONB can return object keys in a different order.
export function sameContents(a: Snapshot, b: Snapshot) {
  return (['books','reading_progress','bookmarks','highlights','categories','memberships','preferences'] as const)
    .every(table => a[table].length === b[table].length && a[table].every((row, i) => {
      const other = b[table][i];
      const keys = Object.keys(row);
      return keys.length === Object.keys(other).length && keys.every(key => row[key] === other[key]);
    }));
}
