import { useScrollIndicator } from '@/features/settings/SettingsProvider';
import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ScrollView } from 'react-native';

import { AppBar, Screen } from '@/components/chrome/app-bar';

/** Shared shell for settings sub-pages: back button + scrolling content. */
export function SettingsPage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const showScrollbar = useScrollIndicator('main');
  const { from } = useLocalSearchParams<{ from?: string }>();
  return (
    <Screen showNav={from !== 'reader'}>
      <AppBar title={title} leading="back" />
      <ScrollView showsVerticalScrollIndicator={showScrollbar} contentContainerStyle={{ padding: 12, paddingBottom: 32 }}>
        {children}
      </ScrollView>
    </Screen>
  );
}
