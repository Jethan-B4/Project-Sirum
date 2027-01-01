import { getDb } from '../client';
import { libraryOrderClause, type LibraryDocument, type ListDocumentsOptions } from './documents';
import { uuid } from '@/lib/uuid';

export type LibraryCategory = { id: string; name: string; total: number };
export type CategoryBook = LibraryDocument & { included: number };
export type CategoryDestination = { id: string } | { name: string };

export function categoryNameError(name: string, groups: LibraryCategory[]) {
  const trimmed = name.trim();
  if (!trimmed) return 'Enter a category name.';
  if (trimmed.length > 80) return 'Use up to 80 characters.';
  const key = trimmed.toLowerCase();
  if (key === 'all' || groups.some(group => group.name.toLowerCase() === key)) {
    return 'A category with that name already exists.';
  }
}

async function insertCategory(db: Awaited<ReturnType<typeof getDb>>, name: string) {
  const error = categoryNameError(name, []);
  if (error) throw new Error(error);
  const id = uuid();
  const result = await db.runAsync(`INSERT INTO library_categories (id, name, position)
    SELECT ?, ?, COALESCE(MAX(position), -1) + 1 FROM library_categories WHERE true
    ON CONFLICT(name) DO NOTHING`, id, name.trim());
  if (!result.changes) throw new Error('A category with that name already exists.');
  return id;
}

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
  async memberships() {
    const db = await getDb();
    return db.getAllAsync<{ category_id: string; document_id: string }>(
      'SELECT b.category_id, b.document_id FROM category_books b JOIN documents d ON d.id=b.document_id WHERE d.deleted_at IS NULL');
  },
  async create(name: string) {
    await insertCategory(await getDb(), name);
  },
  async destinations(ids: string[]) {
    const db = await getDb();
    return db.getAllAsync<LibraryCategory & { included: number }>(`
      SELECT c.id, c.name, COUNT(d.id) AS total,
        COUNT(d.id) FILTER (WHERE d.id IN (SELECT value FROM json_each(?))) AS included
      FROM library_categories c
      LEFT JOIN category_books b ON b.category_id = c.id
      LEFT JOIN documents d ON d.id = b.document_id AND d.deleted_at IS NULL
      GROUP BY c.id ORDER BY c.position, c.id`, JSON.stringify(ids));
  },
  async reorder(ids: string[]) {
    const db = await getDb();
    await db.withExclusiveTransactionAsync(async tx => {
      const current = await tx.getAllAsync<{ id: string; position: number }>('SELECT id, position FROM library_categories ORDER BY position, id');
      const live = new Map(current.map(row => [row.id, row.position]));
      const order = new Set([...ids.filter(id => live.has(id)), ...live.keys()]);
      let position = 0;
      for (const id of order) {
        if (live.get(id) !== position) await tx.runAsync('UPDATE library_categories SET position = ? WHERE id = ?', position, id);
        position++;
      }
    });
  },
  async remove(id: string) {
    const db = await getDb();
    await db.runAsync('DELETE FROM library_categories WHERE id = ?', id);
  },
  async books(id: string, sort: ListDocumentsOptions = { sort: 'title', sortDirection: 'asc' }) {
    const db = await getDb();
    return db.getAllAsync<CategoryBook>(`
      SELECT d.*, p.percent, p.last_read_at, (? = 'all' OR b.document_id IS NOT NULL) AS included
      FROM documents d LEFT JOIN category_books b ON b.document_id = d.id AND b.category_id = ?
      LEFT JOIN reading_progress p ON p.document_id=d.id AND p.deleted_at IS NULL
      WHERE d.deleted_at IS NULL ${libraryOrderClause(sort)}`, id, id);
  },
  async assignBooks(destination: CategoryDestination, ids: string[], moveFrom?: string) {
    if (!ids.length) throw new Error('Select at least one book.');
    if (moveFrom === 'all' || ('id' in destination && (destination.id === 'all' || destination.id === moveFrom))) {
      throw new Error('Choose a different custom category.');
    }
    const selection = JSON.stringify(ids);
    const db = await getDb();
    await db.withExclusiveTransactionAsync(async tx => {
      // Exclusive transactions use another connection. Check the live rows before replacing memberships.
      const target = 'name' in destination ? await insertCategory(tx, destination.name) : destination.id;
      const valid = await tx.getFirstAsync<{ total: number }>(`
        SELECT COUNT(*) AS total FROM documents d
        WHERE d.id IN (SELECT value FROM json_each(?)) AND d.deleted_at IS NULL
          AND EXISTS (SELECT 1 FROM library_categories WHERE id = ?)
          AND (? IS NULL OR EXISTS (SELECT 1 FROM category_books WHERE category_id = ? AND document_id = d.id))`,
        selection, target, moveFrom ?? null, moveFrom ?? null);
      if (valid?.total !== ids.length) throw new Error('The selection changed. Close this sheet and select the books again.');
      await tx.runAsync(`INSERT OR IGNORE INTO category_books (category_id, document_id)
        SELECT ?, value FROM json_each(?)`, target, selection);
      if (moveFrom != null) {
        await tx.runAsync('DELETE FROM category_books WHERE category_id <> ? AND document_id IN (SELECT value FROM json_each(?))',
          target, selection);
      }
    });
  },
  async removeBooks(category: string, ids: string[]) {
    if (category === 'all') throw new Error('Choose a custom category.');
    if (!ids.length) return;
    const db = await getDb();
    await db.runAsync('DELETE FROM category_books WHERE category_id=? AND document_id IN (SELECT value FROM json_each(?))',
      category, JSON.stringify(ids));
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
