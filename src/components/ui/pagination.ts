export function listPage<T>(items: readonly T[], requested: number, size = 5) {
  const total = Math.ceil(items.length / size);
  const index = Math.max(0, Math.min(requested, total - 1));
  return { index, total, rows: items.slice(index * size, (index + 1) * size) };
}
