import { displayPercent } from '../../text/position.ts';
import type { LibrarySortEntry } from '@/db/repositories/documents';

const shortLabel = (value: string) => Array.from(value.trim().slice(0, 320)).slice(0, 160).join('');

export function launcherBook(row: LibrarySortEntry) {
  const progress = row.percent == null ? '' : displayPercent(Math.max(0, row.percent)) + '%';
  return {
    id: row.id,
    cover: row.cover_uri ?? '',
    title: shortLabel(row.title) || 'Untitled',
    details: [progress, row.format.toUpperCase(), shortLabel(row.author ?? '')].filter(Boolean).join(' \u00b7 '),
  };
}
