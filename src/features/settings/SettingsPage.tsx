import { ThemedScrollView as ScrollView } from '@/components/ui/ThemedScrollView';
import { useScrollIndicator } from '@/features/settings/SettingsProvider';
import React from 'react';
// import { ContentTransition, SettingsPlaceholder } from '@/components/ui/ContentTransition';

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
      {/* Static settings controls are ready on entry. */}
      {/* <ContentTransition loading={false} placeholder={<SettingsPlaceholder />}> */}
      <ScrollView showsVerticalScrollIndicator={showScrollbar} contentContainerStyle={{ padding: 12, paddingBottom: 32 }}>
        {children}
      </ScrollView>
      {/* </ContentTransition> */}
    </Screen>
  );
}
