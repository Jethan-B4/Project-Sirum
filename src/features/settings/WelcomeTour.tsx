import { usePathname, useRouter } from 'expo-router';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { supportsDeviceScan } from '../library/DeviceAccess';
import { canNotify, requestNotices } from '@/lib/notifications';
import { Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/components/ui/controls';
import { useChrome } from '@/components/chrome/app-bar';
import { SettingKeys } from '@/lib/settingsKeys';
import { useSettings } from './SettingsProvider';

const stops = [
  ['/', 'Library', 'Your books live here. Open one to read, or use the filter button to change the view and order.'],
  ['/import', 'Import', 'Choose an EPUB, PDF, TXT or Markdown (.md) file, review the selected entries, then tap Add to library beside the selected count at the bottom.'],
  ['/history', 'History', 'Return to a recent book at its saved position. Search or filter this list to find an earlier read.'],
  ['/settings', 'Settings', 'Set your reading defaults, organize categories, or open Help to replay this tour.'],
] as const;

const TourContext = createContext({ active: false, replay: () => {} });
export const useWelcomeTour = () => useContext(TourContext);

export function WelcomeTour({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { ready, get, set } = useSettings();
  const { toast } = useChrome();
  const { bottom } = useSafeAreaInsets();
  const [requested, setRequested] = useState(false);
  const [replaying, setReplaying] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const active = ready && (replaying || (!dismissed && !get(SettingKeys.deviceOnboardingSeen)));
  const index = stops.findIndex(([route]) => route === path);
  const stop = stops[index];
  function finish() {
    setDismissed(true);
    setReplaying(false);
    void set(SettingKeys.deviceOnboardingSeen, true).catch(() => toast('Could not save tour preference'));
    router.navigate('/');
  }
  return <TourContext.Provider value={{ active, replay: () => { setReplaying(true); router.navigate('/'); } }}>
    <View className="flex-1">{children}</View>
    {active && stop && <ScrollView className="bg-surface border-t border-line" style={{ maxHeight: '52%', flexGrow: 0 }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: Math.max(8, bottom) }}>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" className="font-ui text-tx font-bold">
        Welcome tour · {index + 1}/{stops.length} · {stop[1]}
      </Text>
      <Text className="font-ui text-tx mt-1">{stop[2]}</Text>
      {path === '/' && canNotify && Number(Platform.Version) >= 33 && !requested && !replaying &&
        <PrimaryButton label="Allow progress and update notifications" ghost onPress={() => {
          setRequested(true);
          void requestNotices();
        }} />}
      {path === '/import' && supportsDeviceScan && <Text className="font-ui text-mu text-[13px] mt-1">
        To find books across folders, choose Scan device above and tap Allow device scan.
      </Text>}
      <View className="flex-row flex-wrap gap-2">
        {index < stops.length - 1 && <PrimaryButton ghost label="Skip" onPress={finish} />}
        {index > 0 && <PrimaryButton ghost label="Back" onPress={() => router.navigate(stops[index - 1][0])} />}
        <PrimaryButton label={index === stops.length - 1 ? 'Finish tour' : 'Visit ' + stops[index + 1][1]}
          onPress={index === stops.length - 1 ? finish : () => router.navigate(stops[index + 1][0])} />
      </View>
    </ScrollView>}
  </TourContext.Provider>;
}
