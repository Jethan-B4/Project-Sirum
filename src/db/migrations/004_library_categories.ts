export const sql = `
CREATE TABLE library_categories (
  id TEXT PRIMARY KEY NOT NULL CHECK (id <> 'all'),
  name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK (length(trim(name)) > 0 AND name <> 'All'),
  position INTEGER NOT NULL
);
CREATE TABLE category_books (
  category_id TEXT NOT NULL REFERENCES library_categories(id) ON DELETE CASCADE,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  PRIMARY KEY (category_id, document_id)
);
`;
