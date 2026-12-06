import { useScrollIndicator } from '@/features/settings/SettingsProvider';
import React from 'react';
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
  return (
    <Screen showNav={false}>
      <AppBar title={title} leading="back" />
      <ScrollView showsVerticalScrollIndicator={showScrollbar} contentContainerStyle={{ padding: 12, paddingBottom: 32 }}>
        {children}
      </ScrollView>
    </Screen>
  );
}
