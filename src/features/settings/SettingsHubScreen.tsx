import { SearchHeader } from '@/components/ui/SearchTransition';
import { RippleButton } from '@/components/ui/RippleButton';
import { useTranslate } from '@/features/settings/useTranslate';
import { ThemedScrollView as ScrollView } from '@/components/ui/ThemedScrollView';
import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { version } from '../../../package.json';
import { SectionDivider } from '@/components/ui/controls';
import { SirumLogo } from '@/components/ui/sirum-art';
import React, { useCallback, useState } from 'react';
import { BackHandler, Keyboard, Platform, Text, TextInput, View } from 'react-native';

import { AppBar, Screen } from '@/components/chrome/app-bar';
import { supportsDeviceScan } from '../library/DeviceAccess';
import { settingsTabs, tabForSection } from './settingsTabs';
import { findSettings } from './settingsSearch';
import { Icon, IconButton, type IconName } from '@/components/ui/icon';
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
  { route: '/settings-help', icon: 'help-circle-outline', title: 'Help', description: 'Reader Guide, welcome tour and frequently asked questions' },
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

  const [query, setQuery] = useState<string | null>(null);
  const searching = query !== null;
  const results = findSettings(query ?? '', Platform.OS, t)
    .filter(hit => supportsDeviceScan || hit.section !== 'Device scan');
  useFocusEffect(useCallback(() => {
    if (!searching) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => { setQuery(null); return true; });
    return () => back.remove();
  }, [searching]));

  return (
    <Screen showNav={!fromReader}>
      <SearchHeader open={searching} toolbar={<AppBar title="Settings" leading={fromReader ? 'back' : navMode === 'side' ? 'menu' : 'none'}
        actions={[{ icon: 'search', label: 'Search settings', onPress: () => setQuery('') }]} />}>
      <View className="flex-row gap-1 items-center py-2 px-2">
        <IconButton icon="arrow-back" label="Back" onPress={() => setQuery(null)} />
        <TextInput autoFocus autoCorrect={false} value={query ?? ''} onChangeText={setQuery}
          placeholder={t('Search settings')} accessibilityLabel={t('Search settings')} returnKeyType="search"
          className="flex-1 min-h-11 rounded-full border border-line bg-surface text-tx font-ui text-base px-4 py-2" />
        {!!query && <IconButton icon="close" label="Clear search" onPress={() => setQuery('')} />}
      </View>
    </SearchHeader>
      <ScrollView key={query?.trim() || 'menu'} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={showScrollbar}
        contentContainerStyle={{ padding: 12, paddingBottom: 24 }}>
        {query?.trim() ? <>
          <Text accessibilityLiveRegion="polite" className="font-ui text-mu px-2 py-2">
            {results.length ? results.length + ' ' + t(results.length === 1 ? 'result' : 'results') : t('No matching settings')}
          </Text>
          {results.map(({ title, page, section, group }) => {
            const category = CATEGORIES.find(item => item.title === page)!;
            const tabs = settingsTabs[page];
            const tab = tabs?.[tabForSection(tabs, section)].label;
            const path = [page, tab, section, group].filter((label, i, labels): label is string =>
              !!label && label !== title && labels.indexOf(label) === i);
            return <RippleButton key={page + '/' + title} accessibilityRole="button"
              className="flex-row items-center gap-4 px-2 py-3.5 border-b border-line"
              onPress={() => {
                Keyboard.dismiss();
                router.push({ pathname: category.route, params: {
                  ...(fromReader ? { from: 'reader' } : {}), section, ...(group ? { group } : {}),
                } } as Href);
              }}>
              <Icon name={category.icon} size={22} tone="accent" />
              <View className="flex-1">
                <Text className="font-ui text-tx text-base font-medium">{t(title)}</Text>
                {!!path.length && <Text className="font-ui text-mu text-[13px]">{path.map(t).join(' › ')}</Text>}
              </View>
              <Icon name="chevron-forward" size={18} tone="muted" />
            </RippleButton>;
          })}
        </> : <>
          {CATEGORIES.filter(c => Platform.OS !== 'web' || c.route !== '/settings-backups').map((c) => (
            <React.Fragment key={c.route}>
              {c.route === '/settings-appearance' && <SectionDivider>Reading and appearance</SectionDivider>}
              {c.route === '/settings-import' && <SectionDivider>Storage and account</SectionDivider>}
              {c.route === '/settings-help' && <SectionDivider>Help and information</SectionDivider>}
              <RippleButton
                accessibilityRole="button"
                onPress={() => router.push({ pathname: c.route, params: fromReader ? { from: 'reader' } : {} } as Href)}
                className="flex-row items-center gap-5 px-2 py-4">
                <Icon name={c.icon} size={24} tone="accent" />
                <View className="flex-1">
                  <Text className="font-ui text-tx text-[17px] font-medium">{t(c.title)}</Text>
                  <Text className="font-ui text-mu text-[13px]">{t(c.description)}</Text>
                </View>
                <Icon name="chevron-forward" size={18} tone="muted" />
              </RippleButton>
            </React.Fragment>
          ))}
          <View className="items-center gap-2 py-6">
            <SirumLogo />
            <Text className="font-ui text-mu text-sm">{t('Version')} {version}</Text>
          </View>
        </>}
      </ScrollView>
    </Screen>
  );
}
