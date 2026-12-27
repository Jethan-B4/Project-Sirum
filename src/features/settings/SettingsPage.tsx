import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useMotion } from '@/components/ui/useMotion';
import { RippleButton } from '@/components/ui/RippleButton';
import { useAppTheme } from '@/theme/ThemeProvider';
import { shouldTurn } from '../reader/swipe';
import { settingsTabs, tabForSection } from './settingsTabs';
import { useTranslate } from './useTranslate';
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
  const tabs = settingsTabs[title];
  if (tabs) return <TabbedSettings key={section ?? title} {...{ title, section, group, children, showScrollbar }} />;
  return <Screen showNav={false}>
    <AppBar title={title} leading="back" />
    <SettingsBody {...{ section, group, children, showScrollbar }} />
  </Screen>;
}

type BodyProps = { section?: string; group?: string; children: React.ReactNode; showScrollbar: boolean };

function TabbedSettings({ title, children, ...props }: BodyProps & { title: string }) {
  const tabs = settingsTabs[title];
  const [index, setIndex] = React.useState(() => tabForSection(tabs, props.section));
  const { width } = useWindowDimensions();
  const { accent } = useAppTheme();
  const { duration } = useMotion();
  const t = useTranslate();
  const tab = tabs[index];
  const options = {
    activeOffsetX: [-14, 14] as [number, number], failOffsetY: [-12, 12] as [number, number],
    maxPointers: 1, runOnJS: true,
    onDeactivate: (e: { translationX: number; translationY: number; velocityX: number; canceled: boolean }) => {
      if (!shouldTurn(width, e.translationX, e.translationY, e.velocityX, e.canceled)) return;
      const next = index + (e.translationX < 0 ? 1 : -1);
      if (tabs[next]) setIndex(next);
    },
  };
  const headerSwipe = usePanGesture(options);
  // Theme carousels and sliders own horizontal drags. The header always works.
  const bodyOptions = {
    activeOffsetX: options.activeOffsetX, failOffsetY: options.failOffsetY,
    maxPointers: 1, runOnJS: true, enabled: !tab.horizontalControls, onDeactivate: options.onDeactivate,
  };
  const bodySwipe = usePanGesture(bodyOptions);
  const cards = React.Children.toArray(children);
  const reveal = React.useMemo(() => duration ? FadeIn.duration(Math.round(duration * 0.6)) : undefined, [duration]);
  return <Screen showNav={false}>
    <GestureDetector gesture={headerSwipe}><View collapsable={false}>
      <AppBar title={title} leading="back" />
      <View accessibilityRole="tablist" className="flex-row border-b border-line bg-surface">
        {tabs.map(({ label }, i) => <RippleButton key={label} accessibilityRole="tab" accessibilityLabel={t(label)}
          accessibilityState={{ selected: index === i }} onPress={() => setIndex(i)}
          className="flex-1 items-center justify-center min-h-12 px-1 py-2"
          style={{ borderBottomWidth: 3, borderBottomColor: index === i ? accent.hex : 'transparent' }}>
          <Text className="text-center text-sm font-ui text-mu" style={index === i && { fontWeight: '700', color: accent.hex }}>{t(label)}</Text>
        </RippleButton>)}
      </View>
    </View></GestureDetector>
    <GestureDetector gesture={bodySwipe} touchAction="pan-y">
      <View collapsable={false} style={{ flex: 1 }}>
        <Animated.View key={tab.label} entering={reveal} style={{ flex: 1 }}>
          <SettingsBody {...props}>
            {tab.sections.map(name => cards.find(card => React.isValidElement<{ title?: string }>(card) && card.props.title === name))}
          </SettingsBody>
        </Animated.View>
      </View>
    </GestureDetector>
  </Screen>;
}

function SettingsBody({ children, section, group, showScrollbar }: BodyProps) {
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const revealed = useRef(false);
  function reveal(y: number) {
    if (revealed.current) return;
    revealed.current = true;
    requestAnimationFrame(() => scroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: false }));
  }
  return (
      <ScrollView ref={scroll} showsVerticalScrollIndicator={showScrollbar} contentContainerStyle={{ padding: 12, paddingBottom: 32 }}>
        <SettingsTarget.Provider value={section ? { section, group, reveal } : null}>
          {children}
        </SettingsTarget.Provider>
      </ScrollView>
  );
}
