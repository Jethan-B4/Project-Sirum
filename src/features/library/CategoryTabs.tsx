import { useLayoutEffect, useMemo, useRef } from 'react';
import { type FlatList, Text, View } from 'react-native';
import { DraxList, DraxProvider } from 'react-native-drax';
import { RippleButton } from '@/components/ui/RippleButton';
import { useMotion } from '@/components/ui/useMotion';
import type { LibraryCategory } from '@/db/repositories/categories';
import { useSetting } from '@/features/settings/SettingsProvider';
import { useTranslate } from '@/features/settings/useTranslate';
import { contrastText } from '@/lib/color';
import { haptics } from '@/lib/haptics';
import { countVisible, SettingKeys } from '@/lib/settingsKeys';
import { useAppTheme } from '@/theme/ThemeProvider';

const keyOf = (group: LibraryCategory) => group.id;

export function CategoryTabs({ groups, indicated, select, width, reorder, disabled }: {
  groups: LibraryCategory[]; indicated: string; select(id: string): void; width: number;
  reorder(custom: LibraryCategory[]): void; disabled: boolean;
}) {
  const { accent, colors, isPureBlack } = useAppTheme();
  const { reduced } = useMotion();
  const t = useTranslate();
  const countMode = useSetting(SettingKeys.categoryCount);
  const strip = useRef<FlatList<LibraryCategory>>(null);
  const custom = useMemo(() => groups.slice(1), [groups]);
  const draggable = !disabled && custom.length > 1;
  const index = custom.findIndex(group => group.id === indicated);
  const previous = useRef(index);
  const held = useRef<LibraryCategory | null>(null);

  // Wait for variable-width labels and the optional active-only badge to settle.
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => {
      const animated = !reduced && Math.abs(previous.current - index) === 1;
      previous.current = index;
      if (index < 0) strip.current?.scrollToOffset({ offset: 0, animated });
      else strip.current?.scrollToIndex({ index, viewPosition: 0.5, animated });
    });
    return () => cancelAnimationFrame(frame);
  }, [index, indicated, width, countMode, reduced, custom]);

  function tab(group: LibraryCategory, slot: number) {
    const active = indicated === group.id;
    const movable = draggable && slot >= 0;
    const name = slot < 0 ? t(group.name) : group.name;
    const showCount = countVisible(countMode, active);
    return <RippleButton key={group.id} accessibilityRole="tab" accessibilityState={{ selected: active }} hitSlop={{ top: 3, bottom: 3 }}
      accessibilityLabel={name + (showCount ? ', ' + group.total : '')}
      accessibilityHint={movable ? 'Hold and drag sideways to reorder this category' : undefined}
      accessibilityActions={movable ? [
        ...(slot > 0 ? [{ name: 'earlier', label: 'Move earlier' }] : []),
        ...(slot < custom.length - 1 ? [{ name: 'later', label: 'Move later' }] : []),
      ] : undefined}
      onAccessibilityAction={({ nativeEvent: { actionName } }) => {
        if (!movable || (actionName !== 'earlier' && actionName !== 'later')) return;
        const next = custom.slice();
        const to = slot + (actionName === 'earlier' ? -1 : 1);
        if (to < 0 || to >= next.length) return;
        next.splice(to, 0, ...next.splice(slot, 1));
        reorder(next);
      }}
      onPress={() => select(group.id)}
      className="flex-row items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5"
      style={{ maxWidth: width * 0.8, minHeight: 42, backgroundColor: active ? (isPureBlack ? colors.ln : colors.sf2) : 'transparent' }}>
      <Text numberOfLines={1} className="shrink text-sm" style={{ fontWeight: active ? '600' : '500',
        color: active ? (isPureBlack ? accent.hex : colors.tx) : colors.mu }}>{name}</Text>
      {showCount && <View className="min-w-[22px] items-center rounded-full px-1.5 py-px"
        style={{ backgroundColor: active ? accent.hex : colors.sf2 }}>
        <Text style={{ fontVariant: ['tabular-nums'], fontSize: 12, fontWeight: '600',
          color: active ? contrastText(accent.hex) : colors.mu }}>{group.total}</Text>
      </View>}
    </RippleButton>;
  }

  const bar = { backgroundColor: colors.bg, borderBottomColor: colors.ln, borderBottomWidth: 1 };
  const padding = { paddingHorizontal: 12, paddingVertical: 5 };
  if (!custom.length) return <View style={[bar, padding, { alignItems: 'flex-start' }]}>{tab(groups[0], -1)}</View>;
  // All is the list header so it can scroll with the strip, but can never become a drop slot.
  return <DraxProvider style={bar}>
    <DraxList ref={strip} horizontal lockToMainAxis data={custom} keyExtractor={keyOf}
      showsHorizontalScrollIndicator={false} removeClippedSubviews={false} longPressDelay={480}
      animationConfig={reduced ? 'none' : 'snappy'} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ ...padding, gap: 8, alignItems: 'center' }}
      ListHeaderComponent={tab(groups[0], -1)} renderItem={({ item, index }) => tab(item, index)}
      onScrollToIndexFailed={({ index, averageItemLength }: { index: number; averageItemLength: number }) => {
        strip.current?.scrollToOffset({ offset: averageItemLength * index, animated: false });
      }}
      onDragStart={({ item }) => { held.current = item; haptics.select(); }}
      onReorder={({ data }) => reorder(data)}
      itemDraxViewProps={{ accessible: false, draggable, renderHoverContent: ({ dimensions }) => (
        <View pointerEvents="none" className="rounded-full border-2 justify-center items-center px-2"
          style={{ width: dimensions?.width, height: dimensions?.height, backgroundColor: colors.sf, borderColor: accent.hex }}>
          <Text numberOfLines={1} className="font-ui font-semibold text-tx">{held.current?.name}</Text>
        </View>
      ) }} />
  </DraxProvider>;
}
