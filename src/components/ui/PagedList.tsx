import { useState, type ReactNode } from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { FadeInLeft, FadeInRight } from 'react-native-reanimated';
import { shouldTurn } from '@/features/reader/swipe';
import { useTranslate } from '@/features/settings/useTranslate';
import { Icon, IconPressable } from './icon';
import { listPage } from './pagination';
import { useMotion } from './useMotion';

/** Only mount the current rows, even for large libraries. Leave vertical drags to the parent. */
export function PagedList<T>({ items, renderItem }: { items: readonly T[]; renderItem(item: T): ReactNode }) {
  const [page, setPage] = useState({ index: 0, step: 0 });
  const { index, total, rows } = listPage(items, page.index);
  if (index !== page.index) setPage({ index, step: 0 });
  return <PageFrame index={index} total={total} step={page.step} onChange={setPage}>
    {rows.map(renderItem)}
  </PageFrame>;
}

/** Shared controls for in-memory lists and pages fetched from SQLite. */
export function PageFrame({ index, total, step, onChange, children }: {
  index: number; total: number; step: number;
  onChange(page: { index: number; step: number }): void;
  children: ReactNode;
}) {
  const t = useTranslate();
  const { width } = useWindowDimensions();
  const { duration } = useMotion();
  function turn(direction: number) {
    const next = index + direction;
    if (next >= 0 && next < total) onChange({ index: next, step: direction });
  }
  const swipe = usePanGesture({
    enabled: total > 1, activeOffsetX: [-14, 14], failOffsetY: [-12, 12], maxPointers: 1, runOnJS: true,
    onDeactivate: e => {
      if (shouldTurn(width, e.translationX, e.translationY, e.velocityX, e.canceled)) turn(e.translationX < 0 ? 1 : -1);
    },
  });
  function arrow(step: number) {
    const disabled = index + step < 0 || index + step >= total;
    return <IconPressable accessibilityRole="button" accessibilityLabel={t(step < 0 ? 'Previous page' : 'Next page')}
      disabled={disabled} accessibilityState={{ disabled }} onPress={() => turn(step)}
      className="w-12 h-12 items-center justify-center" style={{ opacity: disabled ? 0.32 : 1 }}>
      <Icon name={step < 0 ? 'chevron-back' : 'chevron-forward'} tone={disabled ? 'muted' : 'accent'} size={21} />
    </IconPressable>;
  }
  if (total < 2) return <>{children}</>;
  return <GestureHandlerRootView style={{ flexGrow: 0 }}>
    <GestureDetector gesture={swipe} touchAction="pan-y">
      <View collapsable={false} className="overflow-hidden">
        <View className="flex-row items-center justify-center gap-1">
          {arrow(-1)}
          <Text accessibilityLiveRegion="polite" accessibilityLabel={t('Page') + ' ' + (index + 1) + ' / ' + total}
            className="font-ui font-semibold text-tx text-center min-w-16" style={{ fontVariant: ['tabular-nums'] }}>
            {index + 1} / {total}
          </Text>
          {arrow(1)}
        </View>
        <Animated.View key={index} entering={duration && step
          ? (step > 0 ? FadeInRight : FadeInLeft).duration(Math.round(duration * 0.7)) : undefined}>
          {children}
        </Animated.View>
      </View>
    </GestureDetector>
  </GestureHandlerRootView>;
}
