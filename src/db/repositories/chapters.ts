import type { SQLiteDatabase } from 'expo-sqlite';
import { getDb } from '../client';

export interface ChapterRow {
  document_id: string;
  chapter_index: number;
  title: string | null;
  source_href: string | null;
  start_offset: number;
  char_count: number;
}

export const chapters = {
  async list(documentId: string): Promise<ChapterRow[]> {
    const db = await getDb();
    return db.getAllAsync<ChapterRow>(
      'SELECT * FROM document_chapters WHERE document_id = ? ORDER BY chapter_index ASC',
      [documentId]
    );
  },

  async hasCompleteIndex(documentId: string, expected: number): Promise<boolean> {
    if (expected < 1) return false;
    const db = await getDb();
    // The composite primary key guarantees unique indexes within a book.
    // Check the range as well as the count without loading chapter contents.
    const row = await db.getFirstAsync<{ total: number; first: number; last: number }>(
      'SELECT COUNT(*) AS total, MIN(chapter_index) AS first, MAX(chapter_index) AS last FROM document_chapters WHERE document_id = ?',
      documentId,
    );
    return row?.total === expected && row.first === 0 && row.last === expected - 1;
  },

  /** Replace all chapters for a document in a single transaction. */
  async replaceForDocument(
    documentId: string,
    rows: Omit<ChapterRow, 'document_id'>[],
    transaction?: SQLiteDatabase
  ): Promise<void> {
    const replace = async (db: SQLiteDatabase) => {
      await db.runAsync('DELETE FROM document_chapters WHERE document_id = ?', [documentId]);

      // Stay below even SQLite builds with a 999-parameter limit.
      for (let i = 0; i < rows.length; i += 128) {
        const batch = rows.slice(i, i + 128);
        await db.runAsync(
          'INSERT INTO document_chapters (document_id, chapter_index, title, source_href, start_offset, char_count) VALUES ' +
            batch.map(() => '(?,?,?,?,?,?)').join(','),
          batch.flatMap(row => [documentId, row.chapter_index, row.title ?? null, row.source_href ?? null, row.start_offset, row.char_count])
        );
      }
    };
    if (transaction) return replace(transaction);
    const db = await getDb();
    await db.withExclusiveTransactionAsync(replace);
  },
};
