import { Directory, File } from 'expo-file-system';
import * as FS from 'expo-file-system/legacy';
import { getDb } from '@/db/client';
import { access } from '../library/bookAccess';
import { fromSource, sourceBook } from '@/formats/sourceBook';
import { openArchive } from '@/formats/epub/importEpub';
import { chapters } from '@/db/repositories/chapters';
import type { DocumentRow } from '@/db/repositories/documents';
import { readChapterFile } from '@/formats/chapterStorage';
import { chapterFileStem } from '@/formats/types';

export type LegacyBook = DocumentRow & { text_dir: string };

/** Only switch old books once the original hash and every normalized passage
 * agree. Keep the existing index, including every bookmark/highlight offset. */
export async function retireExtraction(book: LegacyBook, progress: (fraction: number) => void) {
  const root = FS.documentDirectory + 'books/' + book.id;
  if (!/^[a-f\d-]{36}$/i.test(book.id) || !FS.documentDirectory ||
    book.text_dir !== root + '/chapters' || book.local_uri !== root + '/original.' + book.format ||
    (book.format !== 'epub' && book.format !== 'txt')) return null;
  const rows = await chapters.list(book.id);
  if (!rows.length || rows.length !== book.chapter_count ||
    await new File(book.local_uri).digest('SHA-256') !== book.content_hash) return null;
  const reader = sourceBook(book);
  try {
    for (const row of rows) {
      const path = book.text_dir + '/' + chapterFileStem(row.chapter_index) + '.txt';
      const section = await reader.read(row.source_href, false);
      if (section.text !== await readChapterFile(path)) return null;
      if (row.chapter_index % 32 === 0) progress(row.chapter_index / rows.length);
    }
  } finally { reader.close(); }
  const bytes = new Directory(book.text_dir).size ?? 0;
  const db = await getDb();
  const changed = await db.runAsync('UPDATE documents SET text_dir=? WHERE id=? AND text_dir=? AND local_uri=?',
    root + '/source', book.id, book.text_dir, book.local_uri);
  if (!changed.changes) return 0;
  await FS.deleteAsync(book.text_dir, { idempotent: true });
  return bytes;
}

// Explicit storage action only. A duplicate import never retires a working
// private original. The external file must be persistently readable and identical.
export async function linkPrivateCopy(uri: string, progress: (fraction: number) => void) {
  if (!uri.startsWith('content:') || !FS.documentDirectory) return false;
  const hash = await new File(uri).digest('SHA-256');
  const db = await getDb();
  const book = await db.getFirstAsync<LegacyBook>(
    'SELECT * FROM documents WHERE content_hash=? AND deleted_at IS NULL AND text_dir IS NOT NULL', hash);
  if (!book || !/^[a-f\d-]{36}$/i.test(book.id) || (book.format !== 'epub' && book.format !== 'txt' && book.format !== 'pdf' && book.format !== 'md') ||
    book.local_uri !== FS.documentDirectory + 'books/' + book.id + '/original.' + book.format) return false;
  if (!fromSource(book.text_dir) && await retireExtraction(book, progress) === null) return false;
  const original = new File(book.local_uri);
  if (await original.digest('SHA-256') !== hash || !await access?.retainBook?.(uri)) return false;
  try {
    if (await new File(uri).digest('SHA-256') !== hash) return false;
    // A successful streaming digest alone doesn't prove that the reader can
    // seek through this provider's EPUB. Exercise the same archive handle first.
    if (book.format === 'epub') (await openArchive(uri)).close();
    if (book.format === 'pdf') await (await import('../../formats/pdf')).pdfPageCount(uri);
    const result = await db.runAsync(
      'UPDATE documents SET local_uri=? WHERE id=? AND local_uri=? AND deleted_at IS NULL AND content_hash=?',
      uri, book.id, book.local_uri, hash);
    if (!result.changes) return false;
    original.delete();
    return true;
  } finally {
    const { releaseUnusedBook } = await import('../library/importer');
    await releaseUnusedBook(uri).catch(() => {});
  }
}
