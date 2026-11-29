import { getDb } from '../client';
import { uuid } from '../../lib/uuid';

export interface HighlightRow {
  id: string;
  document_id: string;
  start_offset: number;
  end_offset: number;
  chapter_index: number;
  color: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  dirty: number;
  server_updated_at: string | null;
  sync_error: string | null;
}

export const highlights = {
  async list(documentId: string): Promise<HighlightRow[]> {
    const db = await getDb();
    return db.getAllAsync<HighlightRow>(
      `SELECT * FROM highlights
       WHERE document_id = ? AND deleted_at IS NULL
       ORDER BY start_offset ASC`,
      [documentId]
    );
  },

  async create(input: Pick<HighlightRow, 'document_id' | 'start_offset' | 'end_offset' | 'chapter_index' | 'color' | 'note'>): Promise<HighlightRow> {
    if (!input.color?.trim() || input.color === 'u:') {
      throw new Error('Highlights require a color.');
    }
    const db = await getDb();
    const now = new Date().toISOString();
    const id = uuid();
    const row = await db.getFirstAsync<HighlightRow>(
      `INSERT INTO highlights (
        id, document_id, start_offset, end_offset, chapter_index, color, note,
        created_at, updated_at, deleted_at, dirty, server_updated_at, sync_error
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 1, NULL, NULL) RETURNING *`,
      [id, input.document_id, input.start_offset, input.end_offset, input.chapter_index,
        input.color, input.note, now, now]
    );
    if (!row) throw new Error('Highlight could not be created.');
    return row;
  },

  async update(id: string, patch: Partial<Pick<HighlightRow, 'color' | 'note'>> & {
    range?: { start: number; end: number };
  }): Promise<HighlightRow> {
    const db = await getDb();
    const now = new Date().toISOString();
    const setClauses = ['updated_at = ?', 'dirty = 1'];
    const params: (string | number | null)[] = [now];
    if (patch.range) {
      const { start, end } = patch.range;
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start) throw new Error('Invalid highlight range.');
      setClauses.push('start_offset = ?', 'end_offset = ?');
      params.push(start, end);
    }
    if ('color' in patch) {
      if (!patch.color?.trim() || patch.color === 'u:') {
        throw new Error('Highlights require a color.');
      }
      setClauses.push('color = ?');
      params.push(patch.color);
    }
    if ('note' in patch) {
      setClauses.push('note = ?');
      params.push(patch.note ?? null);
    }
    params.push(id);
    const row = await db.getFirstAsync<HighlightRow>(
      `UPDATE highlights SET ${setClauses.join(', ')} WHERE id = ? AND deleted_at IS NULL RETURNING *`, params);
    if (!row) throw new Error('Highlight no longer exists.');
    return row;
  },

  async softDelete(id: string): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();
    await db.runAsync(
      `UPDATE highlights SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE id = ?`,
      [now, now, id]
    );
  },

  async restore(id: string): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();
    await db.runAsync(
      `UPDATE highlights SET deleted_at = NULL, updated_at = ?, dirty = 1 WHERE id = ?`,
      [now, id]
    );
  },
};
