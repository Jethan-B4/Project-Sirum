import type { LibrarySortEntry } from '@/db/repositories/documents';
import { useMemo, useRef, useState } from 'react';
import { useChrome } from '@/components/chrome/app-bar';
import { useSettings } from '@/features/settings/SettingsProvider';
import { SettingKeys, type LibraryPlacement } from '@/lib/settingsKeys';
import { applyLibraryPlacements, moveLibraryBook } from './manualOrder';

/** A drop updates the list immediately. Serialize saves if another drop follows it. */
export function useLibraryOrder(rows: LibrarySortEntry[]) {
  const { get, setMany } = useSettings();
  const baseIds = useMemo(() => rows.map(row => row.id), [rows]);
  const { toast } = useChrome();
  const saved = get(SettingKeys.libraryPlacements);
  const [draft, setDraft] = useState<LibraryPlacement[] | null>(null);
  const pending = useRef(Promise.resolve());
  const revision = useRef(0);
  const placements = draft ?? saved;
  const ids = useMemo(() => applyLibraryPlacements(baseIds, placements), [baseIds, placements]);

  function move(from: string, target: string) {
    const next = moveLibraryBook(ids, placements, from, target);
    if (next === placements) return;
    const version = ++revision.current;
    setDraft(next);
    pending.current = pending.current.then(async () => {
      try { await setMany({ [SettingKeys.libraryPlacements]: next, [SettingKeys.libraryPlacementBasis]: '' }); }
      catch { toast('Could not save library order'); }
      finally { if (revision.current === version) setDraft(null); }
    });
  }
  return { ids, move };
}
