import { ThemedScrollView as ScrollView } from '@/components/ui/ThemedScrollView';
import { useScrollIndicator } from '@/features/settings/SettingsProvider';
import React, { useRef } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { SettingsTarget } from '@/components/ui/controls';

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
  const { section, group } = useLocalSearchParams<{ section?: string; group?: string }>();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const revealed = useRef(false);
  function reveal(y: number) {
    if (revealed.current) return;
    revealed.current = true;
    requestAnimationFrame(() => scroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: false }));
  }
  return (
    <Screen showNav={false}>
      <AppBar title={title} leading="back" />
      <ScrollView ref={scroll} showsVerticalScrollIndicator={showScrollbar} contentContainerStyle={{ padding: 12, paddingBottom: 32 }}>
        <SettingsTarget.Provider value={section ? { section, group, reveal } : null}>
          {children}
        </SettingsTarget.Provider>
      </ScrollView>
    </Screen>
  );
}
