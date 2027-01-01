import { renderThemedScroll } from '@/components/ui/ThemedScrollView';
import type { FlatListProps, ListRenderItemInfo } from 'react-native';
import { useCallback, useLayoutEffect, useRef } from 'react';
import { FlatList, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { DraxHandle, DraxList, DraxProvider } from 'react-native-drax';
import { useAppTheme } from '@/theme/ThemeProvider';
import { Icon } from './icon';
import { RippleButton } from './RippleButton';

const grip = { width: 28, height: 28, borderRadius: 8 };

type Props<T> = Omit<FlatListProps<T>, 'data' | 'renderItem' | 'keyExtractor'> & {
  data: T[];
  renderItem(info: ListRenderItemInfo<T>, moveBy?: (step: number) => void): React.ReactElement | null;
  keyExtractor(item: T): string;
  onDrop(items: T[], moved: T, target: T): void;
  label(item: T): string;
  renderCover?(item: T, width: number, height: number): React.ReactNode;
  disabled?: boolean;
  filtering?: boolean;
  dragFromRow?: boolean;
  onEntryLift?(): void;
  onHandlePress?(item: T): void;
};

export function SortableEntries<T>({ data, renderItem, onDrop, label, renderCover, keyExtractor, disabled, filtering, onEntryLift, onHandlePress, dragFromRow = !!onEntryLift, numColumns = 1, ...list }: Props<T>) {
  const { accent, colors } = useAppTheme();
  const held = useRef<T | null>(null);
  const extractor = useRef(keyExtractor);
  useLayoutEffect(() => { extractor.current = keyExtractor; }, [keyExtractor]);
  const stableKey = useCallback((item: T) => extractor.current(item), []);
  const grid = numColumns > 1;
  const canDrag = !disabled && data.length > 1;
  // Keep the grip's space while a position change saves so Delete never slides under the finger.
  const showHandle = !dragFromRow && data.length > 1 && (!disabled || !!onHandlePress);
  function move(from: number, to: number) {
    if (!canDrag || from < 0 || to < 0 || to >= data.length || from === to) return;
    const next = data.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    onDrop(next, data[from], data[to]);
  }

  // Filtered file review has no reorder handles. Avoid Drax bookkeeping on each keystroke.
  if (filtering) {
    return <FlatList renderScrollComponent={renderThemedScroll} {...list} data={data}
      keyExtractor={stableKey} renderItem={info => renderItem(info)} />;
  }
  return <GestureHandlerRootView style={{ flex: 1 }}><DraxProvider>
    <DraxList renderScrollComponent={renderThemedScroll} {...list} containerStyle={{ flex: 1 }} data={data} keyExtractor={stableKey} numColumns={numColumns}
      removeClippedSubviews={false} longPressDelay={dragFromRow ? 720 : 260} lockToMainAxis={!grid}
      onReorder={({ data: ordered, fromItem, toIndex }) => {
        if (canDrag && data[toIndex] !== undefined) onDrop(ordered, fromItem, data[toIndex]);
      }}
      itemDraxViewProps={{ accessible: false, dragHandle: !dragFromRow, draggable: canDrag,
        onDragStart: ({ dragged }) => {
          held.current = (dragged.payload as { item: T }).item;
          onEntryLift?.();
        },
        renderHoverContent: ({ dimensions }) => {
          const item = held.current;
          if (item === null) return null;
          const cover = grid && dimensions && renderCover?.(item, dimensions.width - 4, Math.min(dimensions.width * 1.5, dimensions.height - 4));
          return <View pointerEvents="none" style={{ width: dimensions?.width, height: dimensions?.height,
            backgroundColor: colors.sf2, borderColor: accent.hex, borderWidth: 2, borderRadius: 10,
            padding: cover ? 0 : 8, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }}>
            {cover}
            <Text numberOfLines={2} className="font-ui text-tx text-center font-semibold px-1">{label(item)}</Text>
          </View>;
        } }}
      renderItem={info => (
        <View style={grid || dragFromRow ? undefined : { flexDirection: 'row', alignItems: 'center' }}>
          <View style={grid || dragFromRow ? undefined : { flex: 1 }}>{renderItem(info,
            canDrag && dragFromRow ? step => move(info.index, info.index + step) : undefined)}</View>
          {showHandle && <DraxHandle style={grid ? { position: 'absolute', bottom: 4, right: 3 } : undefined}>
            <RippleButton accessible rippleFrame={grip} disabled={!canDrag} accessibilityState={{ disabled: !canDrag }}
              accessibilityRole="adjustable" accessibilityLabel={'Reorder ' + label(info.item)}
              onPress={onHandlePress ? () => onHandlePress(info.item) : undefined}
              accessibilityHint={onHandlePress ? 'Tap to choose a position or hold and drag to move' : 'Hold and drag to move this entry'}
              accessibilityValue={{ min: 1, max: data.length, now: info.index + 1 }}
              accessibilityActions={[{ name: 'decrement', label: 'Move earlier' }, { name: 'increment', label: 'Move later' }]}
              onAccessibilityAction={({ nativeEvent }) => {
                const to = info.index + (nativeEvent.actionName === 'increment' ? 1 : -1);
                if (to < 0 || to >= data.length) return;
                move(info.index, to);
              }}
              style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ ...grip, backgroundColor: colors.sf, alignItems: 'center', justifyContent: 'center', opacity: canDrag ? 1 : 0.45 }}>
                <Icon name="reorder-three-outline" size={22} tone={colors.mu} />
              </View>
            </RippleButton>
          </DraxHandle>}
        </View>)} />
  </DraxProvider></GestureHandlerRootView>;
}
