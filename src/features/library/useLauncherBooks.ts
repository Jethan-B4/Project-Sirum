import { useEffect } from 'react';
import { requireOptionalNativeModule } from 'expo';
import { usePathname } from 'expo-router';
import { AppState, Platform } from 'react-native';
import { documents } from '@/db/repositories/documents';
import { SettingKeys } from '@/lib/settingsKeys';
import { useSettings } from '../settings/SettingsProvider';
import { applyLibraryPlacements } from './manualOrder';

const launcher = Platform.OS === 'android'
  ? requireOptionalNativeModule<{ publishLibrary?(json: string): Promise<void> }>('SirumTextActions') : null;

export function useLauncherBooks() {
  const { get, ready } = useSettings();
  const path = usePathname();
  const enabled = get(SettingKeys.launcherBooks);
  const orderMode = get(SettingKeys.libraryOrderMode);
  const sort = get(SettingKeys.librarySort);
  const sortDirection = get(SettingKeys.librarySortDirection);
  const placements = get(SettingKeys.libraryPlacements);
  useEffect(() => {
    if (!ready || !launcher?.publishLibrary) return;
    let generation = 0;
    async function refresh() {
      const ticket = ++generation;
      const rows = enabled ? await documents.listOrderRows({ orderMode, sort, sortDirection }) : [];
      if (ticket !== generation) return;
      const byId = new Map(rows.map(row => [row.id, row.title]));
      const books = applyLibraryPlacements([...byId.keys()], placements).slice(0, 3)
        .map(id => ({ id, title: byId.get(id)?.trim() || 'Untitled' }));
      await launcher?.publishLibrary?.(JSON.stringify(books));
    }
    const update = () => { void refresh().catch(() => { /* Retry on the next foreground change. */ }); };
    update();
    const sub = AppState.addEventListener('change', update);
    return () => { generation++; sub.remove(); };
  }, [ready, path, enabled, orderMode, sort, sortDirection, placements]);
}
