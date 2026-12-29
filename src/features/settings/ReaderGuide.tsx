import { SearchHeader } from '@/components/ui/SearchTransition';
import { SirumIllustration, SirumWordmark } from '@/components/ui/sirum-art';
import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, FlatList, Keyboard, Text, TextInput, View } from 'react-native';
import { AppBar, Screen } from '@/components/chrome/app-bar';
import { Icon, IconButton } from '@/components/ui/icon';
import { useMotion } from '@/components/ui/useMotion';
import { contrastText } from '@/lib/color';
import { useAppTheme } from '@/theme/ThemeProvider';
import { MarkdownBlocks } from '@/components/ui/Markdown';
import { RippleButton } from '@/components/ui/RippleButton';
import { ThemedScrollView } from '@/components/ui/ThemedScrollView';
import { guideIndex, searchGuide } from './guideSearch';
import { useScrollIndicator } from './SettingsProvider';
import { useTranslate } from './useTranslate';

const ART_HEIGHT = 92;

export default function ReaderGuide() {
  const t = useTranslate();
  const { reduced } = useMotion();
  const { accent } = useAppTheme();
  const [showTop, setShowTop] = useState(false);
  const scroll = useRef<ComponentRef<typeof ThemedScrollView>>(null);
  const positions = useRef(new Map<number, number>());
  const showScrollbar = useScrollIndicator('main');
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const guide = useMemo(() => guideIndex(Constants.expoConfig?.extra?.readerGuide ??
    'The Reader Guide is missing from this build.'), []);
  const results = useMemo(() => searchGuide(guide.entries, query), [guide, query]);
  const jump = useCallback((index?: number) => {
    const y = index === undefined ? undefined : positions.current.get(index);
    if (y !== undefined) scroll.current?.scrollTo({ y: y + ART_HEIGHT, animated: false });
  }, []);
  const content = useMemo(() => <MarkdownBlocks tokens={guide.tokens}
    onBlock={(index, y) => positions.current.set(index, y)}
    onAnchor={id => jump(guide.anchors.get(id))} />, [guide, jump]);
  useFocusEffect(useCallback(() => {
    if (!searching) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { setSearching(false); return true; });
    return () => listener.remove();
  }, [searching]));

  const showingResults = searching && !!query.trim();
  return <Screen showNav={false}>
    <SearchHeader open={searching} toolbar={<AppBar title="Reader Guide" leading="back"
      actions={[{ icon: 'search', label: 'Search Reader Guide', onPress: () => setSearching(true) }]} />}>
      <View className="flex-row items-center gap-1 px-2 py-2">
      <IconButton icon="arrow-back" label="Back" onPress={() => setSearching(false)} />
      <TextInput autoFocus autoCorrect={false} selectTextOnFocus value={query ?? ''} onChangeText={setQuery}
        placeholder={t('Search Reader Guide')} accessibilityLabel={t('Search Reader Guide')} returnKeyType="search"
        className="flex-1 min-h-11 rounded-full border border-line bg-surface text-tx font-ui text-base px-4 py-2" />
      {!!query && <IconButton icon="close" label="Clear search" onPress={() => setQuery('')} />}
    </View>
    </SearchHeader>
    <View className="flex-1">
      <View className="flex-1" pointerEvents={showingResults ? 'none' : 'auto'} accessibilityElementsHidden={showingResults}
        importantForAccessibility={showingResults ? 'no-hide-descendants' : 'auto'}>
        <ThemedScrollView ref={scroll} showsVerticalScrollIndicator={showScrollbar}
          onScroll={({ nativeEvent }) => {
            const pastIntro = nativeEvent.contentOffset.y > ART_HEIGHT;
            if (pastIntro !== showTop) setShowTop(pastIntro);
          }}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 84 }}>
          <View className="flex-row items-center justify-center gap-3" style={{ height: ART_HEIGHT }}>
            <SirumIllustration name="reading" size={84} /><SirumWordmark />
          </View>
          {content}
        </ThemedScrollView>
        {showTop && !searching && <RippleButton circle accessibilityRole="button" accessibilityLabel={t('Back to top')}
          onPress={() => scroll.current?.scrollTo({ y: 0, animated: !reduced })}
          className="absolute bottom-4 right-4 h-[48px] w-[48px] rounded-full items-center justify-center"
          rippleColor={contrastText(accent.hex)} style={{ backgroundColor: accent.hex, elevation: 4 }}>
          <Icon name="arrow-up" tone="onAccent" />
        </RippleButton>}
      </View>
      {showingResults && <View className="absolute inset-0 bg-bg">
        <Text accessibilityLiveRegion="polite" className="font-ui text-mu px-5 py-2">
          {results.length ? results.length + ' ' + t(results.length === 1 ? 'result' : 'results') : t('No matches in the guide.')}
        </Text>
        <FlatList key={query} data={results} keyExtractor={item => String(item.index)}
          keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={showScrollbar}
          renderItem={({ item }) => <RippleButton accessibilityRole="button" className="px-5 py-3 border-b border-line"
            onPress={() => { Keyboard.dismiss(); setSearching(false); jump(item.index); }}>
            <Text className="font-ui text-mu text-sm mb-1">{item.title}</Text>
            <Text className="font-ui text-tx text-base">{item.before}
              <Text style={{ color: '#171717', backgroundColor: '#ffdf66' }}>{item.match}</Text>{item.after}</Text>
          </RippleButton>} />
      </View>}
    </View>
  </Screen>;
}
