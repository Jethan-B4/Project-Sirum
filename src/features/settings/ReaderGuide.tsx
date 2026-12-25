import Constants from 'expo-constants';
import { useRef, type ComponentRef } from 'react';
import { AppBar, Screen } from '@/components/chrome/app-bar';
import { Markdown } from '@/components/ui/Markdown';
import { ThemedScrollView } from '@/components/ui/ThemedScrollView';
import { useScrollIndicator } from './SettingsProvider';

export default function ReaderGuide() {
  const scroll = useRef<ComponentRef<typeof ThemedScrollView>>(null);
  const headings = useRef(new Map<string, number>());
  const showScrollbar = useScrollIndicator('main');
  return <Screen showNav={false}>
    <AppBar title="Reader Guide" leading="back" />
    <ThemedScrollView ref={scroll} showsVerticalScrollIndicator={showScrollbar}
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}>
      <Markdown body={Constants.expoConfig?.extra?.readerGuide ?? 'The Reader Guide is missing from this build.'}
        onHeading={(id, y) => headings.current.set(id, y)}
        onAnchor={id => {
          const y = headings.current.get(id);
          if (y !== undefined) scroll.current?.scrollTo({ y, animated: false });
        }} />
    </ThemedScrollView>
  </Screen>;
}
