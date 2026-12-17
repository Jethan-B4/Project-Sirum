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
      const rows = enabled ? await documents.listOrderRows({ orderMode, sort, sortDirection }) : [];
      if (ticket !== generation) return;
      const byId = new Map(rows.map(row => [row.id, row]));
      const books = applyLibraryPlacements([...byId.keys()], placements).slice(0, 3)
        .map(id => ({ id, cover: byId.get(id)?.cover_uri ?? '', title: Array.from(byId.get(id)?.title.trim().slice(0, 320) || 'Untitled').slice(0, 160).join('') }));
      await launcher?.publishLibrary?.(JSON.stringify(books));
    }
    const update = () => { void refresh().catch(() => { /* Retry on the next foreground change. */ }); };
    update();
    if (!enabled) return;
    const sub = AppState.addEventListener('change', update);
    return () => { generation++; sub.remove(); };
  }, [ready, path, enabled, orderMode, sort, sortDirection, placements]);
}
