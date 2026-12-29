// A manual label must never replace a reader's saved offset or create a History visit.
export const sql = `
ALTER TABLE documents ADD COLUMN completion_tag TEXT CHECK (completion_tag IN ('finished','unfinished'));
ALTER TABLE documents ADD COLUMN completion_at TEXT;
`;
