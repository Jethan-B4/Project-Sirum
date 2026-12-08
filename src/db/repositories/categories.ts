import { getDb } from '../client';
import type { LibraryDocument } from './documents';
import { uuid } from '@/lib/uuid';

export type LibraryCategory = { id: string; name: string; total: number };
export type CategoryBook = LibraryDocument & { included: number };

export const categories = {
  async list() {
    const db = await getDb();
    return db.getAllAsync<LibraryCategory>(`
      SELECT id, name, total FROM (
        SELECT 'all' AS id, 'All' AS name, COUNT(*) AS total, -1 AS position
        FROM documents WHERE deleted_at IS NULL
        UNION ALL
        SELECT c.id, c.name, COUNT(d.id), c.position FROM library_categories c
        LEFT JOIN category_books b ON b.category_id = c.id
        LEFT JOIN documents d ON d.id = b.document_id AND d.deleted_at IS NULL
        GROUP BY c.id
      ) ORDER BY position, id`);
  },
  async create(name: string) {
    const db = await getDb();
    await db.runAsync(`INSERT INTO library_categories (id, name, position)
      SELECT ?, ?, COALESCE(MAX(position), -1) + 1 FROM library_categories`, uuid(), name.trim());
  },
  async swap(first: string, second: string) {
    const db = await getDb();
    await db.runAsync(`WITH pair AS MATERIALIZED (
      SELECT id, position FROM library_categories WHERE id IN (?, ?)
    ) UPDATE library_categories SET position = (SELECT position FROM pair WHERE pair.id <> library_categories.id)
      WHERE id IN (SELECT id FROM pair) AND (SELECT COUNT(*) FROM pair) = 2`, first, second);
  },
  async remove(id: string) {
    const db = await getDb();
    await db.runAsync('DELETE FROM library_categories WHERE id = ?', id);
  },
  async books(id: string) {
    const db = await getDb();
    return db.getAllAsync<CategoryBook>(`
      SELECT d.*, p.percent, p.last_read_at, (? = 'all' OR b.document_id IS NOT NULL) AS included
      FROM documents d LEFT JOIN category_books b ON b.document_id = d.id AND b.category_id = ?
      LEFT JOIN reading_progress p ON p.document_id=d.id AND p.deleted_at IS NULL
      WHERE d.deleted_at IS NULL ORDER BY d.title COLLATE NOCASE, d.id`, id, id);
  },
  async assignBooks(target: string, ids: string[], replaceMemberships: boolean) {
    if (target === 'all') throw new Error('Choose a custom category.');
    const db = await getDb();
    await db.withExclusiveTransactionAsync(async tx => {
      for (const id of ids) {
        await tx.runAsync('INSERT INTO category_books (category_id, document_id) VALUES (?, ?) ON CONFLICT DO NOTHING', target, id);
        if (replaceMemberships) {
          await tx.runAsync('DELETE FROM category_books WHERE document_id=? AND category_id<>?', id, target);
        }
      }
    });
  },
  async removeBooks(category: string, ids: string[]) {
    if (category === 'all') throw new Error('Choose a custom category.');
    const db = await getDb();
    await db.withExclusiveTransactionAsync(async tx => {
      for (const id of ids) await tx.runAsync('DELETE FROM category_books WHERE category_id=? AND document_id=?', category, id);
    });
  },
  async setIncluded(category: string, book: string, included: boolean) {
    const db = await getDb();
    if (included) {
      await db.runAsync('INSERT INTO category_books VALUES (?, ?) ON CONFLICT DO NOTHING', category, book);
    } else {
      await db.runAsync('DELETE FROM category_books WHERE category_id = ? AND document_id = ?', category, book);
    }
  },
};
