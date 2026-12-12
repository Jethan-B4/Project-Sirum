import type { LibrarySortEntry } from '@/db/repositories/documents';
import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useChrome } from '@/components/chrome/app-bar';
import { useSettings } from '@/features/settings/SettingsProvider';
import { SettingKeys, type LibraryPlacement } from '@/lib/settingsKeys';
import { applyLibraryPlacements, librarySortBasis, moveLibraryBook } from './manualOrder';

const EMPTY: LibraryPlacement[] = [];

/** A drop updates the list immediately. Serialize saves if another drop follows it. */
export function useLibraryOrder(rows: LibrarySortEntry[], loaded: boolean) {
  const { get, setMany, ready } = useSettings();
  const focused = useIsFocused();
  const mode = get(SettingKeys.libraryOrderMode);
  const field = get(SettingKeys.librarySort);
  const direction = get(SettingKeys.librarySortDirection);
  const baseIds = useMemo(() => rows.map(row => row.id), [rows]);
  const basis = useMemo(() => librarySortBasis(rows, mode, field, direction), [rows, mode, field, direction]);
  const savedBasis = get(SettingKeys.libraryPlacementBasis);
  const { toast } = useChrome();
  const saved = get(SettingKeys.libraryPlacements);
  const [draft, setDraft] = useState<LibraryPlacement[] | null>(null);
  const pending = useRef(Promise.resolve());
  const revision = useRef(0);
  const stale = !!savedBasis && savedBasis !== basis;
  const placements = draft ?? (stale ? EMPTY : saved);
  useEffect(() => {
    if (!focused || !loaded || !ready || !rows.length || !saved.length || draft || savedBasis === basis) return;
    // Adopt older installs once. Later changes return the whole library to its live sort.
    void setMany(stale ? { [SettingKeys.libraryPlacements]: [], [SettingKeys.libraryPlacementBasis]: '' }
      : { [SettingKeys.libraryPlacementBasis]: basis }).catch(() => toast('Could not update library order'));
  }, [basis, draft, focused, loaded, ready, rows.length, saved.length, savedBasis, setMany, stale, toast]);
  const ids = useMemo(() => applyLibraryPlacements(baseIds, placements), [baseIds, placements]);

  function move(from: string, target: string) {
    const next = moveLibraryBook(ids, placements, from, target);
    if (next === placements) return;
    const version = ++revision.current;
    setDraft(next);
    pending.current = pending.current.then(async () => {
      try { await setMany({ [SettingKeys.libraryPlacements]: next, [SettingKeys.libraryPlacementBasis]: basis }); }
      catch { toast('Could not save library order'); }
      finally { if (revision.current === version) setDraft(null); }
    });
  }
  return { ids, move };
}
