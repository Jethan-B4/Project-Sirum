// Device-only import metadata. Purged directories are safe to reclaim after an interruption.
export const sql = `
ALTER TABLE documents ADD COLUMN import_name TEXT;
ALTER TABLE documents ADD COLUMN device_files_erased INTEGER NOT NULL DEFAULT 0;
`;
