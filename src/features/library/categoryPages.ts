import type { categories } from '../../db/repositories/categories';
import type { documents, ListDocumentsOptions } from '../../db/repositories/documents';

// Category counts and the unfiltered order do not change as a search narrows.
// Share in-flight reads within one focused Library and invalidate after edits.
export function createLibraryBrowse(
  books: Pick<typeof documents, 'list' | 'listOrderIds'>,
  groups: Pick<typeof categories, 'list' | 'memberships'>,
  sort: Pick<ListDocumentsOptions, 'orderMode' | 'sort' | 'sortDirection'>,
) {
  let index: ReturnType<typeof loadIndex> | undefined;
  function loadIndex(order: Promise<{ id: string }[]>) {
    return Promise.all([groups.list(), groups.memberships().then(indexMemberships), order]);
  }
  return {
    reset() { index = undefined; },
    async read(filters: Pick<ListDocumentsOptions, 'search' | 'formats' | 'status'>) {
      const list = books.list({ ...sort, ...filters });
      const filtered = filters.search || filters.formats?.length || filters.status?.length;
      const current = index ??= loadIndex(filtered ? books.listOrderIds(sort) :
        list.then(rows => rows.map(({ id }) => ({ id }))));
      try {
        const [rows, [tabs, memberships, order]] = await Promise.all([list, current]);
        return { rows, tabs, memberships, order };
      } catch (error) {
        if (index === current) index = undefined;
        throw error;
      }
    },
  };
}

export function indexMemberships(memberships: { category_id: string; document_id: string }[]) {
  const groups = new Map<string, string[]>();
  for (const { category_id, document_id } of memberships) {
    const list = groups.get(document_id) ?? [];
    list.push(category_id);
    groups.set(document_id, list);
  }
  return groups;
}

// Share the ordered book objects across categories and reuse the membership index during searches.
export function categoryPages<T extends { id: string }>(rows: T[], order: string[], groups: ReadonlyMap<string, string[]>) {
  const byId = new Map(rows.map(book => [book.id, book]));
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
