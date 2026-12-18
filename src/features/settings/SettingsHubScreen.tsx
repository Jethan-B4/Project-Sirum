import { useTranslate } from '@/features/settings/useTranslate';
import { ThemedScrollView as ScrollView } from '@/components/ui/ThemedScrollView';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { version } from '../../../package.json';
// import { ContentTransition, SettingsPlaceholder } from '@/components/ui/ContentTransition';
import { SectionDivider } from '@/components/ui/controls';
import { SirumLogo } from '@/components/ui/sirum-art';
import React from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { AppBar, Screen } from '@/components/chrome/app-bar';
import { pressFeedback } from '@/components/ui/press-feedback';
import { Icon, type IconName } from '@/components/ui/icon';
import { useScrollIndicator, useSettings } from './SettingsProvider';
import { SettingKeys } from '@/lib/settingsKeys';

const CATEGORIES: {
  route: string;
  icon: IconName;
  title: string;
  description: string;
}[] = [
  { route: '/settings-appearance', icon: 'color-palette', title: 'Appearance', description: 'Theme, accent color, app font' },
  { route: '/settings-library', icon: 'library', title: 'Library', description: 'Layout, order, display' },
  { route: '/settings-categories', icon: 'pricetags-outline', title: 'Categories', description: 'Organize books and manage categories' },
  { route: '/settings-reader', icon: 'book', title: 'Reader', description: 'Reading display, progress' },
  { route: '/settings-import', icon: 'server-outline', title: 'Import and storage', description: 'Linked files, folder access and cleanup' },
  { route: '/settings-backups', icon: 'archive-outline', title: 'Backups', description: 'Save, schedule or restore reading data' },
  { route: '/settings-sync', icon: 'sync', title: 'Sync', description: 'Account, sync status' },
  { route: '/settings-help', icon: 'help-circle-outline', title: 'Help', description: 'Welcome tour and frequently asked questions' },
  { route: '/settings-about', icon: 'information-circle', title: 'About', description: 'App version, updates and licenses' },
];

export default function SettingsHubScreen() {
  const t = useTranslate();
  const showScrollbar = useScrollIndicator('main');
  const router = useRouter();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const fromReader = from === 'reader';
  const { get } = useSettings();
  const navMode = get(SettingKeys.deviceNavMode);

  return (
    <Screen showNav={!fromReader}>
      <AppBar title="Settings" leading={fromReader ? 'back' : navMode === 'side' ? 'menu' : 'none'} />
      {/* <ContentTransition loading={false} placeholder={<SettingsPlaceholder />}> */}
      <ScrollView showsVerticalScrollIndicator={showScrollbar} contentContainerStyle={{ padding: 12, paddingBottom: 24 }}>
        {CATEGORIES.filter(c => Platform.OS !== 'web' || c.route !== '/settings-backups').map((c) => (
          <React.Fragment key={c.route}>
            {c.route === '/settings-appearance' && <SectionDivider>Reading and appearance</SectionDivider>}
            {c.route === '/settings-import' && <SectionDivider>Storage and account</SectionDivider>}
            {c.route === '/settings-help' && <SectionDivider>Help and information</SectionDivider>}
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: c.route, params: fromReader ? { from: 'reader' } : {} } as Href)}
              className={`flex-row items-center gap-5 px-2 py-4 ${pressFeedback}`}>
              <Icon name={c.icon} size={24} tone="accent" />
              <View className="flex-1">
                <Text className="font-ui text-tx text-[17px] font-medium">{t(c.title)}</Text>
                <Text className="font-ui text-mu text-[13px]">{t(c.description)}</Text>
              </View>
              <Icon name="chevron-forward" size={18} tone="muted" />
            </Pressable>
          </React.Fragment>
        ))}
        <View className="items-center gap-2 py-6">
          <SirumLogo />
          <Text className="font-ui text-mu text-sm">{t('Version')} {version}</Text>
        </View>
      </ScrollView>
      {/* </ContentTransition> */}
    </Screen>
  );
}
