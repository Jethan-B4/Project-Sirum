import { Text, View } from 'react-native';
import { ToggleRow } from '@/components/ui/controls';
import { SettingKeys } from '@/lib/settingsKeys';
import { supportsLinks } from '../library/bookAccess';
import { useSettings } from './SettingsProvider';

export function LinkBooksOption({ compact = false }: { compact?: boolean }) {
  const { get, set } = useSettings();
  const link = get(SettingKeys.linkBooks);
  if (!supportsLinks) return null;
  return <View>
    <ToggleRow label="Read local books in place" value={link} onChange={v => set(SettingKeys.linkBooks, v)} />
    <Text className="font-ui text-mu text-xs">{link
      ? 'Keep originals in their folder. Files without lasting access are copied.'
      : 'Save a private copy of each imported file.'}</Text>
    {!compact && <Text className="font-ui text-mu text-xs mt-2">If you move a linked file, import it again to reconnect your reading data.</Text>}
  </View>;
}
