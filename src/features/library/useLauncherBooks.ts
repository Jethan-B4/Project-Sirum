import { useEffect } from 'react';
import { requireOptionalNativeModule } from 'expo';
import { usePathname } from 'expo-router';
import { AppState, Platform } from 'react-native';
import { documents } from '@/db/repositories/documents';
import { SettingKeys } from '@/lib/settingsKeys';
import { useSettings } from '../settings/SettingsProvider';
import { launcherBook } from './launcherBook';
import { applyLibraryPlacements } from './manualOrder';

const launcher = Platform.OS === 'android'
  ? requireOptionalNativeModule<{ publishLibrary?(json: string): Promise<void> }>('SirumTextActions') : null;

export function useLauncherBooks() {
  const { get, ready } = useSettings();
  const pathname = usePathname();
  const enabled = get(SettingKeys.launcherBooks);
  const path = enabled ? pathname : null;
  const orderMode = get(SettingKeys.libraryOrderMode);
  const sort = get(SettingKeys.librarySort);
  const sortDirection = get(SettingKeys.librarySortDirection);
  const placements = get(SettingKeys.libraryPlacements);
  useEffect(() => {
    if (!ready || !launcher?.publishLibrary) return;
    let generation = 0;
    async function refresh() {
      const ticket = ++generation;
      const sortOptions = { orderMode, sort, sortDirection };
      let ids: string[] | undefined;
      if (enabled && placements.length) {
        const order = await documents.listOrderIds(sortOptions);
        if (ticket !== generation) return;
        ids = applyLibraryPlacements(order.map(row => row.id), placements);
      }
      const rows = enabled ? await documents.listLauncherRows(sortOptions, ids) : [];
      if (ticket !== generation) return;
      await launcher?.publishLibrary?.(JSON.stringify(rows.map(launcherBook)));
    }
    const update = () => { void refresh().catch(() => { /* Retry on the next foreground change. */ }); };
    update();
    if (!enabled) return;
    const sub = AppState.addEventListener('change', update);
    return () => { generation++; sub.remove(); };
  }, [ready, path, enabled, orderMode, sort, sortDirection, placements]);
}
