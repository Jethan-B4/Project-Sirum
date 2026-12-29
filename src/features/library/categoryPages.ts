// Share the ordered book objects across categories. Only the membership references repeat.
export function categoryPages<T extends { id: string }>(rows: T[], order: string[],
  memberships: { category_id: string; document_id: string }[]) {
  const byId = new Map(rows.map(book => [book.id, book]));
  const groups = new Map<string, string[]>();
  for (const { category_id, document_id } of memberships) {
    const list = groups.get(document_id) ?? [];
    list.push(category_id);
    groups.set(document_id, list);
  }
  const all: T[] = [];
  const pages = new Map<string, T[]>([['all', all]]);
  for (const id of order) {
    const book = byId.get(id);
    if (!book) continue;
    all.push(book);
    for (const group of groups.get(id) ?? []) {
      const list = pages.get(group) ?? [];
      list.push(book);
      pages.set(group, list);
    }
  }
  return pages;
}
