import type { SQLiteDatabase } from 'expo-sqlite';
import { getDb } from '../client';
import { documentFormats, FINISHED_THRESHOLD, type DocumentFormat, type ReadingStatus } from '../../lib/settingsKeys';

export interface DocumentRow {
  id: string;
  format: DocumentFormat;
  title: string;
  author: string | null;
  local_uri: string | null;
  text_dir: string | null;
  cover_uri: string | null;
  cover_width: number | null;   // LOCAL ONLY (migration 003)
  cover_height: number | null;  // LOCAL ONLY
  content_hash: string;
  import_name?: string | null; // Local picker filename
  size_bytes: number | null;
  encoding: string | null;
  normalization_version: number;
  chapter_count: number;
  char_count: number | null;
  storage_path: string | null;
  last_opened_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  dirty: number;
  server_updated_at: string | null;
  sync_error: string | null;
}

/** A document joined with its synced reading progress (for library/history display). */
export interface LibraryDocument extends DocumentRow {
  /** Book-wide progress 0–1, or null when the book has never been opened. */
  percent: number | null;
  completion_tag: 'finished' | 'unfinished' | null;
  last_read_at: string | null;
}

export type LibrarySortEntry = Pick<LibraryDocument, 'id' | 'percent' | 'title' | 'author' | 'format' | 'cover_uri'>;

export interface HistoryDocument extends LibraryDocument {
  chapter_index: number;
  chapter_title: string | null;
  last_read_at: string;
}

export type DocumentInput = Omit<
  DocumentRow,
  'created_at' | 'updated_at' | 'deleted_at' | 'dirty' | 'server_updated_at' | 'sync_error'
>;

export interface ListDocumentsOptions {
  categoryId?: string;
  search?: string;
  orderMode?: 'recent' | 'fixed';
  sort?: 'title' | 'author' | 'added' | 'lastRead' | 'progress';
  sortDirection?: 'asc' | 'desc';
  formats?: DocumentFormat[];
  status?: ReadingStatus[];
}

/**
 * Columns `update()` may write. Any other key in the patch is ignored.
 * Object keys are interpolated as SQL identifiers, so this allowlist is what
 * keeps a stray/dynamic key (e.g. from a synced payload) from reaching the
 * statement. Lifecycle columns (id, created_at, updated_at, deleted_at, dirty,
 * server_updated_at, sync_error) are managed by dedicated helpers instead.
 */
const UPDATABLE_COLUMNS = new Set<keyof DocumentRow>([
  'format',
  'title',
  'author',
  'local_uri',
  'text_dir',
  'cover_uri',
  'cover_width',
  'cover_height',
  'content_hash',
  'size_bytes',
  'encoding',
  'normalization_version',
  'chapter_count',
  'char_count',
  'storage_path',
  'last_opened_at',
]);

export function libraryOrderClause(opts?: ListDocumentsOptions) {
  let orderBy: string;
  if (opts?.orderMode === 'recent') {
    // Recency = latest of device-local last_opened_at, synced last_read_at, created_at.
    // ISO 8601 UTC strings compare correctly as text.
    orderBy =
      'ORDER BY MAX(COALESCE(d.last_opened_at, \'\'), COALESCE(p.last_read_at, \'\'), d.created_at) DESC';
  } else {
    const dir = opts?.sortDirection === 'asc' ? 'ASC' : 'DESC';
    const colMap: Record<NonNullable<ListDocumentsOptions['sort']>, string> = {
      title: 'd.title COLLATE NOCASE',
      author: 'COALESCE(d.author, \'\') COLLATE NOCASE',
      added: 'd.created_at',
      lastRead: 'COALESCE(p.last_read_at, \'\')',
      progress: 'COALESCE(p.percent, 0)',
    };
    orderBy = `ORDER BY ${colMap[opts?.sort ?? 'added']} ${dir}`;
  }
  return orderBy + ', d.id ASC';
}

export function isFinished(book: Pick<LibraryDocument, 'percent' | 'completion_tag'>) {
  return book.completion_tag != null ? book.completion_tag === 'finished' : (book.percent ?? 0) >= FINISHED_THRESHOLD;
}

export function needsCompletion(book: LibraryDocument, finished: boolean) {
  return isFinished(book) !== finished || (book.percent ?? 0) !== Number(finished);
}

const finishedSql = `COALESCE(d.completion_tag = 'finished', COALESCE(p.percent, 0) >= ${FINISHED_THRESHOLD})`;

export interface ReadingStats {
  total: number;
  finished: number;
  reading: number;
  average: number;
  bookmarks: number;
  highlights: number;
  notes: number;
  formats: { format: string; total: number }[];
}

export type ReadingMetric = 'all' | 'finished' | 'reading' | 'unread' | 'bookmarks' | 'highlights' | 'notes' | DocumentFormat;
export type ProfileBook = Pick<LibraryDocument, 'id' | 'title' | 'author' | 'format' | 'percent' | 'completion_tag'> & {
  bookmarks: number; highlights: number; notes: number;
};

export interface ProfilePage {
  index: number;
  total: number;
  rows: ProfileBook[];
}

const profilePageSize = 5;
const bookmarksForBook = 'FROM bookmarks WHERE document_id=d.id AND deleted_at IS NULL';
const highlightsForBook = 'FROM highlights WHERE document_id=d.id AND deleted_at IS NULL';
const notesForBook = highlightsForBook + " AND NULLIF(TRIM(note), '') IS NOT NULL";

export const documents = {
  async profileBooks(metric: ReadingMetric, requested = 0): Promise<ProfilePage> {
    const db = await getDb();
    const filters = {
      all: '1', finished: finishedSql,
      reading: `p.percent > 0 AND NOT ${finishedSql}`,
      unread: `COALESCE(p.percent, 0) = 0 AND NOT ${finishedSql}`,
      bookmarks: `EXISTS (SELECT 1 ${bookmarksForBook})`,
      highlights: `EXISTS (SELECT 1 ${highlightsForBook})`,
      notes: `EXISTS (SELECT 1 ${notesForBook})`,
    };
    const format = documentFormats.find(f => f === metric);
    const where = format ? 'd.format = ?' : filters[metric as keyof typeof filters];
    // Count books, not passages. Clamp inside the same read if an edit removed the last page.
    // Only the visible IDs need the author, progress and exact passage counts.
    const index = Math.max(0, Math.floor(requested));
    const rows = await db.getAllAsync<ProfileBook & { matches: number }>(`
      WITH matching AS (
        SELECT d.id, d.title FROM documents d
        LEFT JOIN reading_progress p ON d.id=p.document_id AND p.deleted_at IS NULL
        WHERE d.deleted_at IS NULL AND ${where}
      ), tally AS (SELECT COUNT(*) AS n FROM matching),
      page AS (
        SELECT id FROM matching ORDER BY title COLLATE NOCASE, id
        LIMIT ${profilePageSize} OFFSET (SELECT MIN(?, (n-1)/${profilePageSize}) * ${profilePageSize} FROM tally)
      )
      SELECT d.id, d.title, d.author, d.format, d.completion_tag, p.percent, (SELECT n FROM tally) AS matches,
        (SELECT COUNT(*) ${bookmarksForBook}) AS bookmarks, (SELECT COUNT(*) ${highlightsForBook}) AS highlights,
        (SELECT COUNT(*) ${notesForBook}) AS notes
      FROM page JOIN documents d ON page.id=d.id
      LEFT JOIN reading_progress p ON d.id=p.document_id AND p.deleted_at IS NULL
      ORDER BY d.title COLLATE NOCASE, d.id`, format ? [format, index] : [index]);
    const total = Math.ceil((rows[0]?.matches ?? 0) / profilePageSize);
    return { rows, total, index: Math.min(index, Math.max(0, total - 1)) };
  },

  async readingStats(): Promise<ReadingStats> {
    const db = await getDb();
    // Aggregate on demand. Never load book contents, note text or covers into the profile.
    const [books, marks, saved, formats] = await Promise.all([
      db.getFirstAsync<Pick<ReadingStats, 'total' | 'finished' | 'reading' | 'average'>>(
        `SELECT COUNT(*) AS total, COUNT(CASE WHEN ${finishedSql} THEN 1 END) AS finished,
          COUNT(CASE WHEN p.percent > 0 AND NOT ${finishedSql} THEN 1 END) AS reading,
          COALESCE(AVG(COALESCE(p.percent, 0)), 0) AS average
         FROM documents d LEFT JOIN reading_progress p ON d.id=p.document_id AND p.deleted_at IS NULL
         WHERE d.deleted_at IS NULL`),
      db.getFirstAsync<{ highlights: number; notes: number }>(
        `SELECT COUNT(*) AS highlights, COUNT(NULLIF(TRIM(h.note), '')) AS notes
         FROM highlights h JOIN documents d ON d.id=h.document_id WHERE h.deleted_at IS NULL AND d.deleted_at IS NULL`),
      db.getFirstAsync<{ bookmarks: number }>(
        `SELECT COUNT(*) AS bookmarks FROM bookmarks b JOIN documents d ON d.id=b.document_id
         WHERE b.deleted_at IS NULL AND d.deleted_at IS NULL`),
      db.getAllAsync<{ format: string; total: number }>(
        'SELECT format, COUNT(*) AS total FROM documents WHERE deleted_at IS NULL GROUP BY format ORDER BY total DESC, format'),
    ]);
    if (!books || !marks || !saved) throw new Error('Reading statistics unavailable');
    return { ...books, ...marks, ...saved, formats };
  },

  async markFinished(books: LibraryDocument[], finished: boolean) {
    const changes = books.filter(book => needsCompletion(book, finished));
    if (!changes.length) return 0;
    const db = await getDb();
    const now = new Date().toISOString();
    let count = 0;
    await db.withExclusiveTransactionAsync(async tx => {
      // Two statements per batch. Stay below the 999-parameter limit on older SQLite.
      for (let i = 0; i < changes.length; i += 300) {
        const ids = changes.slice(i, i + 300).map(book => book.id);
        const placeholders = ids.map(() => '?').join(',');
        // Preserve existing visits and hidden entries. Hide a newly created
        // position until a real reading visit changes the timestamp.
        const result = await tx.runAsync(`UPDATE documents SET completion_tag=?, completion_at=?,
          history_hidden_at=CASE WHEN EXISTS (SELECT 1 FROM reading_progress
            WHERE document_id=documents.id AND deleted_at IS NULL) THEN history_hidden_at ELSE ? END
          WHERE id IN (${placeholders}) AND deleted_at IS NULL`, finished ? 'finished' : 'unfinished', now, now, ...ids);
        count += result.changes;

        const local = "CASE WHEN d.format='pdf' THEN 0 ELSE COALESCE(c.char_count,0) END";
        const endpoint = finished ? `COALESCE(c.start_offset,0) + ${local}, COALESCE(c.chapter_index,0), ${local}` : '0, 0, 0';
        const last = finished ? `LEFT JOIN document_chapters c ON c.document_id=d.id AND c.chapter_index=(
          SELECT MAX(chapter_index) FROM document_chapters WHERE document_id=d.id)` : '';
        await tx.runAsync(`INSERT INTO reading_progress (document_id, char_offset, chapter_index, chapter_char_offset,
          percent, last_read_at, created_at, updated_at, dirty)
          SELECT d.id, ${endpoint}, ?, ?, ?, ?, 1 FROM documents d ${last}
          WHERE d.id IN (${placeholders}) AND d.deleted_at IS NULL
          ON CONFLICT(document_id) DO UPDATE SET char_offset=excluded.char_offset, chapter_index=excluded.chapter_index,
          chapter_char_offset=excluded.chapter_char_offset, percent=excluded.percent, snippet=NULL,
          last_read_at=CASE WHEN deleted_at IS NULL THEN last_read_at ELSE excluded.last_read_at END,
          updated_at=excluded.updated_at, deleted_at=NULL, dirty=1, sync_error=NULL`,
          Number(finished), now, now, now, ...ids);
      }
    });
    return count;
  },

  /**
   * Library listing. Always LEFT JOINs reading_progress so each row carries the
   * book-wide `percent` and `last_read_at` used for display, sorting, and filters.
   * Ordering follows `library.orderMode`: 'recent' sorts by the latest of
   * last_opened_at / last_read_at / created_at; 'fixed' uses the chosen sort.
   */
  async list(opts?: ListDocumentsOptions): Promise<LibraryDocument[]> {
    const db = await getDb();
    const conditions: string[] = ['d.deleted_at IS NULL'];
    const params: (string | number)[] = [];

    if (opts?.categoryId && opts.categoryId !== 'all') {
      conditions.push('EXISTS (SELECT 1 FROM category_books b WHERE b.document_id = d.id AND b.category_id = ?)');
      params.push(opts.categoryId);
    }

    if (opts?.search) {
      conditions.push('(d.title LIKE ? OR d.author LIKE ?)');
      params.push(`%${opts.search}%`, `%${opts.search}%`);
    }

    const formats = (opts?.formats ?? []).filter((f) => documentFormats.includes(f));
    if (formats.length > 0) {
      conditions.push(`d.format IN (${formats.map(() => '?').join(',')})`);
      params.push(...formats);
    }

    const status = opts?.status ?? [];
    if (status.length > 0) {
      const statusClauses: string[] = [];
      for (const s of status) {
        if (s === 'unread') {
          statusClauses.push(`(COALESCE(p.percent, 0) = 0 AND NOT ${finishedSql})`);
        } else if (s === 'finished') {
          statusClauses.push(finishedSql);
        } else {
          statusClauses.push(`(p.percent > 0 AND NOT ${finishedSql})`);
        }
      }
      conditions.push(`(${statusClauses.join(' OR ')})`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    return db.getAllAsync<LibraryDocument>(
      `SELECT d.*,
              p.percent       AS percent,
              p.last_read_at  AS last_read_at
       FROM documents d
       LEFT JOIN reading_progress p
         ON p.document_id = d.id AND p.deleted_at IS NULL
       ${where}
       ${libraryOrderClause(opts)}`,
      params
    );
  },

  async listOrderIds(opts: ListDocumentsOptions) {
    const db = await getDb();
    return db.getAllAsync<{ id: string }>(
      `SELECT d.id FROM documents d
       LEFT JOIN reading_progress p ON p.document_id = d.id AND p.deleted_at IS NULL
       WHERE d.deleted_at IS NULL ${libraryOrderClause(opts)}`);
  },

  async listLauncherRows(opts: ListDocumentsOptions, orderedIds?: string[]) {
    const db = await getDb();
    // Resolve manual slots using only IDs, then load metadata for the three visible titles.
    const slots = orderedIds ? 'JOIN json_each(?) slot ON d.id=slot.value' : '';
    const order = orderedIds ? 'ORDER BY slot.key' : libraryOrderClause(opts);
    return db.getAllAsync<LibrarySortEntry>(
      `SELECT d.id, p.percent, d.title, d.author, d.format, d.cover_uri FROM documents d ${slots}
       LEFT JOIN reading_progress p ON p.document_id = d.id AND p.deleted_at IS NULL
       WHERE d.deleted_at IS NULL ${order} LIMIT 3`, orderedIds ? [JSON.stringify(orderedIds.slice(0, 3))] : []);
  },

  async listHistory(): Promise<HistoryDocument[]> {
    const db = await getDb();
    return db.getAllAsync<HistoryDocument>(
      `SELECT d.*, p.percent, p.last_read_at, p.chapter_index, c.title AS chapter_title
       FROM reading_progress p
       JOIN documents d ON d.id = p.document_id
       LEFT JOIN document_chapters c
         ON c.document_id = d.id AND c.chapter_index = p.chapter_index
       WHERE p.deleted_at IS NULL AND d.deleted_at IS NULL
         AND (d.history_hidden_at IS NULL OR p.last_read_at <> d.history_hidden_at)
       ORDER BY p.last_read_at DESC, d.id ASC`
    );
  },

  async clearHistory(ids: string[], resetReadingData: boolean) {
    if (!ids.length) return;
    const db = await getDb();
    const selected = JSON.stringify(ids);
    const now = new Date().toISOString();
    await db.withExclusiveTransactionAsync(async tx => {
      // Capture each visit before resetting progress. One bound array also works above SQLite's parameter limit.
      await tx.runAsync(`UPDATE documents SET history_hidden_at=(
        SELECT last_read_at FROM reading_progress WHERE document_id=documents.id)
        ${resetReadingData ? ', completion_tag=NULL, completion_at=?' : ''}
        WHERE id IN (SELECT value FROM json_each(?))`, resetReadingData ? [now, selected] : [selected]);
      if (!resetReadingData) return;
      for (const table of ['reading_progress', 'bookmarks', 'highlights']) {
        await tx.runAsync(`UPDATE ${table} SET deleted_at=?, updated_at=?, dirty=1
          WHERE document_id IN (SELECT value FROM json_each(?)) AND deleted_at IS NULL`, now, now, selected);
      }
    });
  },

  async getById(id: string) {
    const db = await getDb();
    return db.getFirstAsync<DocumentRow & Pick<LibraryDocument, 'completion_tag'>>(
      'SELECT * FROM documents WHERE id = ?',
      [id]
    );
  },

  async getByHash(hash: string): Promise<DocumentRow | null> {
    const db = await getDb();
    return db.getFirstAsync<DocumentRow>(
      'SELECT * FROM documents WHERE content_hash = ? AND deleted_at IS NULL',
      [hash]
    );
  },

  async create(input: DocumentInput, transaction?: SQLiteDatabase): Promise<void> {
    const db = transaction ?? await getDb();
    const now = new Date().toISOString();
    await db.runAsync(
      `INSERT INTO documents (
        id, format, title, author, local_uri, text_dir, cover_uri, cover_width,
        cover_height, content_hash,
        size_bytes, encoding, normalization_version, chapter_count, char_count,
        storage_path, last_opened_at, created_at, updated_at, deleted_at,
        dirty, server_updated_at, sync_error
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 1, NULL, NULL)`,
      [
        input.id,
        input.format,
        input.title,
        input.author ?? null,
        input.local_uri ?? null,
        input.text_dir ?? null,
        input.cover_uri ?? null,
        input.cover_width ?? null,
        input.cover_height ?? null,
        input.content_hash,
        input.size_bytes ?? null,
        input.encoding ?? null,
        input.normalization_version,
        input.chapter_count,
        input.char_count ?? null,
        input.storage_path ?? null,
        input.last_opened_at ?? null,
        now,
        now,
      ]
    );
  },

  async updateLocalCover(id: string, uri: string, width: number, height: number) {
    const db = await getDb();
    await db.runAsync(
      'UPDATE documents SET cover_uri = ?, cover_width = ?, cover_height = ? WHERE id = ?',
      [uri, width, height, id]
    );
  },

  async update(id: string, patch: Partial<DocumentRow>): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();

    const setClauses: string[] = ['updated_at = ?', 'dirty = 1'];
    const params: (string | number | null)[] = [now];

    for (const [key, value] of Object.entries(patch)) {
      if (!UPDATABLE_COLUMNS.has(key as keyof DocumentRow)) continue;
      setClauses.push(`${key} = ?`);
      params.push(value as string | number | null);
    }

    params.push(id);

    await db.runAsync(
      `UPDATE documents SET ${setClauses.join(', ')} WHERE id = ?`,
      params
    );
  },

  async setRemoved(ids: string[], removed: boolean, purgeFiles = false) {
    if (!ids.length) return;
    const db = await getDb();
    const now = new Date().toISOString();
    const purge = removed && purgeFiles
      ? ', device_files_erased=1, local_uri=NULL, text_dir=NULL, cover_uri=NULL, cover_width=NULL, cover_height=NULL' : '';
    await db.runAsync(`UPDATE documents SET deleted_at=?, updated_at=?, dirty=1${purge}
      WHERE id IN (SELECT value FROM json_each(?)) ${removed ? '' : 'AND device_files_erased=0'}`,
      removed ? now : null, now, JSON.stringify(ids));
  },

  async softDelete(id: string): Promise<void> {
    await documents.setRemoved([id], true);
  },

  async restore(id: string): Promise<void> {
    await documents.setRemoved([id], false);
  },

  /**
   * Records that this device opened the book. Writes ONLY the local-only
   * `last_opened_at` column — never `updated_at`, never `dirty` — so opening a
   * book does not trigger a sync push or overwrite synced metadata.
   */
  async touchOpened(id: string): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();
    await db.runAsync(
      `UPDATE documents SET last_opened_at = ? WHERE id = ?`,
      [now, id]
    );
  },
};
