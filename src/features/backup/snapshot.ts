import { languages } from '../../lib/translations.ts';
import type { SQLiteDatabase } from 'expo-sqlite';
import { transitionChoices, accentChoices, DEFAULT_READING_STYLE, dividerOrigins, dividerStyles, SettingDefaults, SettingKeys, type SettingKey } from '../../lib/settingsKeys.ts';

export type Row = Record<string, string | number | null>;
const columns = {
  books: ['id', 'content_hash', 'title', 'last_opened_at', 'history_hidden_at'],
  reading_progress: ['document_id', 'char_offset', 'chapter_index', 'chapter_char_offset', 'percent', 'snippet', 'last_read_at', 'created_at', 'updated_at'],
  bookmarks: ['id', 'document_id', 'char_offset', 'chapter_index', 'chapter_char_offset', 'label', 'snippet', 'created_at', 'updated_at'],
  highlights: ['id', 'document_id', 'start_offset', 'end_offset', 'chapter_index', 'color', 'note', 'created_at', 'updated_at'],
  categories: ['id', 'name', 'position'],
  memberships: ['document_id', 'category_id'],
  preferences: ['key', 'value'],
} as const;
type Table = keyof typeof columns;
const annotations = ['reading_progress', 'bookmarks', 'highlights'] as const;
export type Snapshot = { format: 'sirum-reading-data'; version: 1; created: string } & Record<Table, Row[]>;
const tables = Object.keys(columns) as Table[];
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function check(condition: unknown): asserts condition {
  if (!condition) throw new Error('This file contains invalid Sirum backup data.');
}

function portableKey(key: string) {
  return (Object.hasOwn(SettingDefaults, key) || key.startsWith('reader.book.')) &&
    key !== SettingKeys.launcherBooks && key !== SettingKeys.libraryPlacementBasis && key !== SettingKeys.activeCategory;
}

export async function snapshot(tx: SQLiteDatabase): Promise<Snapshot> {
  const select = (table: Table, from: string) => tx.getAllAsync<Row>('SELECT ' + columns[table].map(c => 'a.' + c).join(',') + ' FROM ' + from);
  // Carry the EPUB spine reference and the original base with each annotation.
  // A reimport can have a sparse index while an upgraded device keeps exact offsets.
  const marked = (table: typeof annotations[number]) => tx.getAllAsync<Row>(
    'SELECT ' + columns[table].map(c => 'a.' + c).join(',') +
    ', c.start_offset AS chapter_base, c.source_href AS chapter_href FROM ' + table + ' a ' +
    'JOIN documents d ON d.id=a.document_id LEFT JOIN document_chapters c ON c.document_id=a.document_id ' +
    'AND c.chapter_index=a.chapter_index WHERE a.deleted_at IS NULL AND d.deleted_at IS NULL');
  return validateSnapshot({
    format: 'sirum-reading-data', version: 1, created: new Date().toISOString(),
    books: await select('books', 'documents a WHERE a.deleted_at IS NULL'),
    reading_progress: await marked('reading_progress'),
    bookmarks: await marked('bookmarks'),
    highlights: await marked('highlights'),
    categories: await select('categories', 'library_categories a ORDER BY position'),
    memberships: await select('memberships', 'category_books a JOIN documents d ON d.id=a.document_id WHERE d.deleted_at IS NULL'),
    preferences: (await select('preferences', 'settings a')).filter(r => portableKey(String(r.key))),
  });
}

const enums: Record<string, string[]> = {
  'reader.pageLabel': ['fraction','words'], 'reader.pageScope': ['book','chapter'],
  'device.theme': ['dark','light','sepia','system'], 'device.accent': accentChoices.map(([code]) => code),
  'device.appFont': ['system','serif','humanist','mono'], 'device.navMode': ['bottom','side','auto'],
  'device.dateFormat': ['system','day','month'], 'device.timeFormat': ['system','12','24'],
  'device.scrollbars': ['both','main','reader','none'], 'device.libraryLayout': ['cols2','cols3'],
  'device.language': languages.map(([code]) => code),
  [SettingKeys.headerCount]: ['always','active','never'], [SettingKeys.categoryCount]: ['always','active','never'],
  'device.listLength': ['chapters','pages'],
  'device.viewMode': ['grid','list'], 'device.importMethod': ['scan','manual'],
  'device.libraryProgress': ['both','badge','bar','none'], 'device.coverFit': ['full','crop'],
  'device.motionStyle': transitionChoices.map(([key]) => key),
  'device.motionTiming': ['fast','balanced','relaxed'], 'device.historyOrder': ['manual','oldest','newest'],
  'library.sort': ['title','author','added','lastRead','progress'], 'library.sortDirection': ['asc','desc'],
  'library.orderMode': ['recent','fixed','manual'], 'reader.transition': transitionChoices.map(([key]) => key),
  'reader.transitionSpeed': ['fast','normal','slow'], 'reader.percentageMode': ['book','chapter'],
};

const styleChoices: Record<string, readonly (string | number)[]> = {
  fam: ['book', 'lora', 'neuton', 'alegreyaSans', 'lato', 'literata', 'atkinson', 'serif', 'sans', 'mono', 'condensed', 'casual', 'light'],
  wt: [400, 500, 700], align: ['left', 'justify'], flow: ['auto', 'scrolled', 'paged', 'continuous'],
  headingAlign: ['publisher', 'left', 'center', 'right'], headingDivider: ['publisher', 'inset', 'full', 'none'],
  dividerOrigin: dividerOrigins.map(([key]) => key), dividerStyle: dividerStyles.map(([key]) => key),
};
const styleRanges: Record<string, readonly [number, number]> = {
  size: [60, 200], mar: [0, 10], lh: [1.2, 2.2], indentLength: [1, 4], paragraphSpacing: [-1, 2],
  dividerLength: [1, 100], dividerTop: [0, 48], dividerBottom: [0, 48],
};

function validatePreference(key: string, value: unknown) {
  check(portableKey(key));
  if (enums[key]) check(typeof value === 'string' && enums[key].includes(value));
  else if (key === SettingKeys.readerStyle || key.startsWith('reader.book.')) {
    check(object(value));
    for (const [field, v] of Object.entries(value)) {
      if (field === 'headingUnderline') { check(v === 'on' || v === 'off' || v === 'publisher'); continue; }
      check(Object.hasOwn(DEFAULT_READING_STYLE, field) && typeof v === typeof DEFAULT_READING_STYLE[field as keyof typeof DEFAULT_READING_STYLE]);
      // Existing books can retain point sizes and pixel margins from the first editor.
      if (field === 'size' && typeof v === 'number' && v >= 14 && v <= 28) continue;
      if (field === 'mar' && typeof v === 'number' && v > 10 && v <= 48) continue;
      if (styleChoices[field]) check(styleChoices[field].includes(v as string | number));
      if (styleRanges[field]) {
        const [min, max] = styleRanges[field];
        check(typeof v === 'number' && v >= min && v <= max);
      }
      if (field === 'bg' || field === 'tx') check(typeof v === 'string' && /^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v));
    }
  } else if (key === SettingKeys.libraryPlacements) {
    check(Array.isArray(value) && value.every(v => object(v) && typeof v.id === 'string' &&
      typeof v.slot === 'number' && Number.isSafeInteger(v.slot) && v.slot >= 0));
  } else if (key === SettingKeys.libraryFilters) {
    check(object(value));
    for (const [k, list] of Object.entries(value)) check(['formats','status'].includes(k) && Array.isArray(list) && list.every(v => typeof v === 'string'));
  } else if (key === SettingKeys.deviceReaderBrightness) {
    check(value === 'auto' || (typeof value === 'number' && value >= 0 && value <= 100));
  } else if (key === SettingKeys.deviceGridSize) check([2,3,4].includes(Number(value)) && typeof value === 'number');
  else if (Array.isArray(SettingDefaults[key as SettingKey])) check(Array.isArray(value) && value.every(v => typeof v === 'string'));
  else check(typeof value === typeof SettingDefaults[key as SettingKey]);
}

export function parseSnapshot(raw: string): Snapshot {
  let data;
  try { data = JSON.parse(raw); }
  catch { throw new Error('Choose a complete Sirum reading-data backup in JSON format.'); }
  return validateSnapshot(data);
}

// Validate local rows before export and imported rows before a restore.
export function validateSnapshot(data: Snapshot): Snapshot {
  if (data?.format !== 'sirum-reading-data' || data.version !== 1) throw new Error('Choose a supported Sirum reading-data backup.');
  check(typeof data.created === 'string' && Number.isFinite(Date.parse(data.created)));
  const numbers = new Set(['char_offset','chapter_index','chapter_char_offset','start_offset','end_offset','percent','position']);
  const optional = new Set(['snippet','label','color','note','last_opened_at','history_hidden_at']);
  for (const table of tables) {
    check(Array.isArray(data[table]));
    for (const row of data[table]) {
      check(object(row));
      for (const key of columns[table]) {
        const v = row[key];
        if (numbers.has(key)) {
          check(typeof v === 'number' && v >= 0 && (key === 'percent' ? v <= 1 : Number.isSafeInteger(v)));
        } else check(typeof v === 'string' || (v === null && optional.has(key)));
      }
      if (row.chapter_base != null) check(typeof row.chapter_base === 'number' && Number.isSafeInteger(row.chapter_base) && row.chapter_base >= 0);
      if (row.chapter_href != null) check(typeof row.chapter_href === 'string');
      if (table === 'books') check(/^[0-9a-f]{64}$/i.test(String(row.content_hash)));
      if (table === 'highlights') check(Number(row.end_offset) > Number(row.start_offset));
      if (table === 'preferences') validatePreference(String(row.key), JSON.parse(String(row.value)));
    }
  }
  const books = new Set(data.books.map((r: Row) => r.id));
  const categories = new Set(data.categories.map((r: Row) => r.id));
  check(books.size === data.books.length && categories.size === data.categories.length);
  for (const table of [...annotations, 'memberships'] as const) {
    for (const row of data[table]) {
      check(books.has(row.document_id));
      if (table === 'memberships') check(categories.has(row.category_id));
    }
  }
  return data;
}

/** Import inside one exclusive transaction. Keep local-only files and unrelated records. */
export async function mergeSnapshot(tx: SQLiteDatabase, data: Snapshot, newId: () => string, current?: Snapshot) {
  const library = await tx.getAllAsync<{id: string; content_hash: string}>('SELECT id,content_hash FROM documents WHERE deleted_at IS NULL');
  const byHash = new Map(library.map(book => [book.content_hash.toLowerCase(), book.id]));
  const ids = new Map<string, string>();
  const existingBooks = new Map(current?.books.map(row => [row.id, row]));
  for (const book of data.books) {
    const local = byHash.get(String(book.content_hash).toLowerCase());
    if (!local) continue;
    ids.set(String(book.id), local);
    const existing = existingBooks.get(local);
    if (existing && existing.last_opened_at === book.last_opened_at && existing.history_hidden_at === book.history_hidden_at) continue;
    await tx.runAsync('UPDATE documents SET last_opened_at=COALESCE(?,last_opened_at),history_hidden_at=? WHERE id=?', book.last_opened_at, book.history_hidden_at, local);
  }
  const legacy = new Map<string, { index: number; start: number; oldBase: number }[]>();
  async function relocate(id: string, row: Row) {
    let base = row.chapter_base;
    let target: { index: number; start: number } | undefined;
    if (base != null) {
      target = await tx.getFirstAsync<{ index: number; start: number }>(
        'SELECT chapter_index AS "index",start_offset AS start FROM document_chapters WHERE document_id=? AND source_href IS ? ' +
        'ORDER BY ABS(chapter_index-?) LIMIT 1', id, row.chapter_href ?? null, row.chapter_index) ?? undefined;
    } else {
      const doc = await tx.getFirstAsync<{ id: string; format: 'epub'; local_uri: string; content_hash: string }>(
        "SELECT id,format,local_uri,content_hash FROM documents WHERE id=? AND format='epub' AND text_dir LIKE '%/spine'", id);
      if (!doc) return row;
      // Only old backups lack a chapter base. Reconstruct their skipped empty
      // sections and global positions once for this restore, never on import.
      if (!legacy.has(id)) {
        const { sourceBook } = await import('../../formats/sourceBook');
        const source = sourceBook(doc);
        try {
          const rows = await tx.getAllAsync<{chapter_index: number; start_offset: number; source_href: string}>(
            'SELECT chapter_index,start_offset,source_href FROM document_chapters WHERE document_id=? ORDER BY chapter_index', id);
          let oldBase = 0;
          const map = [];
          for (const ch of rows) {
            const part = await source.read(ch.source_href, false);
            if (!part.text.trim() && !part.navigation?.images?.length) continue;
            map.push({ index: ch.chapter_index, start: ch.start_offset, oldBase });
            oldBase += part.text.length;
          }
          legacy.set(id, map);
        } finally { source.close(); }
      }
      const mapped = legacy.get(id)![Number(row.chapter_index)];
      target = mapped;
      base = mapped?.oldBase;
    }
    if (!target || base == null) throw new Error('An annotation could not be matched to its original chapter.');
    const delta = target.start - Number(base);
    const moved: Row = { ...row, chapter_index: target.index };
    for (const key of ['char_offset', 'start_offset', 'end_offset']) {
      if (row[key] == null) continue;
      const value = Number(row[key]) + delta;
      check(value >= target.start && Number.isSafeInteger(value));
      moved[key] = value;
    }
    return moved;
  }
  for (const table of annotations) {
    const fields = columns[table];
    const key = table === 'reading_progress' ? 'document_id' : 'id';
    const assignments = fields.filter(k => k !== key && k !== 'document_id').map(k => k + '=excluded.' + k);
    if (key === 'id') assignments.push('document_id=excluded.document_id');
    const sameBook = key === 'document_id' ? '' :
      ' WHERE document_id=excluded.document_id OR (SELECT content_hash FROM documents WHERE id=' +
      table + '.document_id)=(SELECT content_hash FROM documents WHERE id=excluded.document_id)';
    const sql = 'INSERT INTO ' + table + ' (' + fields.join(',') + ') VALUES (' + fields.map(() => '?').join(',') +
      ') ON CONFLICT(' + key + ') DO UPDATE SET ' + assignments.join(',') + ',deleted_at=NULL,dirty=1,sync_error=NULL' + sameBook;
    const existing = new Map(current?.[table].map(row => [row[key], row]));
    for (const row of data[table]) {
      const id = ids.get(String(row.document_id));
      if (!id) continue;
      const old = existing.get(key === 'id' ? row.id : id);
      if (old?.document_id === id && old.chapter_href === row.chapter_href && old.chapter_base === row.chapter_base &&
          fields.every(field => field === 'document_id' || old[field] === row[field])) continue;
      const local = await relocate(id, row);
      const written = await tx.runAsync(sql, fields.map(k => k === 'document_id' ? id : local[k]));
      if (!written.changes) throw new Error('An annotation ID belongs to a different book. Restore was cancelled.');
    }
  }
  const groups = new Map<string,string>();
  for (const row of data.categories) {
    const existing = await tx.getFirstAsync<{id: string}>('SELECT id FROM library_categories WHERE name=? COLLATE NOCASE', row.name);
    const id = existing?.id ?? newId();
    if (!existing) await tx.runAsync('INSERT INTO library_categories(id,name,position) SELECT ?,?,COALESCE(MAX(position),-1)+1 FROM library_categories', id, row.name);
    groups.set(String(row.id), id);
  }
  for (const row of data.memberships) {
    const id = ids.get(String(row.document_id));
    if (id) await tx.runAsync('INSERT OR IGNORE INTO category_books(category_id,document_id) VALUES (?,?)', groups.get(String(row.category_id))!, id);
  }
  const prefs = new Map(current?.preferences.map(row => [row.key, row.value]));
  for (const row of data.preferences) {
    let key = String(row.key);
    let value = String(row.value);
    if (key.startsWith('reader.book.')) {
      const id = ids.get(key.slice('reader.book.'.length));
      if (!id) continue;
      key = 'reader.book.' + id;
    }
    if (prefs.get(key) === value) continue;
    if (key === SettingKeys.historyManualIds || key === SettingKeys.libraryManualIds) {
      value = JSON.stringify((JSON.parse(value) as string[]).flatMap(id => ids.get(id) ?? []));
    }
    if (key === SettingKeys.libraryPlacements) {
      const placements = JSON.parse(value) as { id: string; slot: number }[];
      value = JSON.stringify(placements.flatMap(p => ids.has(p.id) ? [{ ...p, id: ids.get(p.id) }] : []));
      await tx.runAsync('DELETE FROM settings WHERE key=?', SettingKeys.libraryPlacementBasis);
    }
    await tx.runAsync('INSERT INTO settings(key,value,updated_at,dirty) VALUES (?,?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at,dirty=excluded.dirty,sync_error=NULL',
      key, value, new Date().toISOString(), key.startsWith('device.') ? 0 : 1);
  }
  return { matched: ids.size, missing: data.books.length - ids.size };
}
