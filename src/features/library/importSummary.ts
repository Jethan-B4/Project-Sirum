type Outcome = 'added' | 'duplicate' | 'unsupported' | 'error';

/** Keep the result screen, notification and shared report in agreement. */
export function summarizeImport<T extends { status: Outcome }>(items: T[]) {
  const counts = { added: 0, duplicate: 0, unsupported: 0, error: 0 };
  const failedItems: T[] = [];
  for (const item of items) {
    counts[item.status]++;
    if (item.status === 'error') failedItems.push(item);
  }
  const summary = [
    counts.added && counts.added + ' imported',
    counts.duplicate && counts.duplicate + ' already in library',
    counts.unsupported && counts.unsupported + ' skipped',
    counts.error && counts.error + ' failed',
  ].filter(Boolean).join(' · ') || 'No files selected';
  return { items, failedItems, summary };
}
