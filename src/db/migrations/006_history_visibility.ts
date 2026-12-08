// History visibility is local and independent of the synced reading position.
export const sql = `ALTER TABLE documents ADD COLUMN history_hidden_at TEXT;`;
