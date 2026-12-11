import type { FlatListProps, ListRenderItemInfo } from 'react-native';
import { FlatList, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { DraxHandle, DraxProvider, DraxScrollView, DraxSnapbackTargetPreset, DraxView } from 'react-native-drax';
import { useReducedMotion } from 'react-native-reanimated';
import { useAppTheme } from '@/theme/ThemeProvider';
import { Icon } from './icon';

type Props<T> = Omit<FlatListProps<T>, 'data' | 'renderItem' | 'keyExtractor'> & {
  data: T[];
  renderItem(info: ListRenderItemInfo<T>): React.ReactElement | null;
  keyExtractor(item: T): string;
  onDrop(items: T[], moved: T, target: T): void;
  label(item: T): string;
  renderCover?(item: T, width: number, height: number): React.ReactNode;
  disabled?: boolean;
};

export function SortableEntries<T>({ data, renderItem, onDrop, label, renderCover, keyExtractor, disabled, numColumns = 1, ...list }: Props<T>) {
  const { accent, colors } = useAppTheme();
  const reduced = useReducedMotion();
  const grid = numColumns > 1;
  const canDrag = !disabled && data.length > 1;
  function move(from: number, to: number) {
    if (!canDrag || from < 0 || to < 0 || from === to) return;
    const next = data.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    onDrop(next, data[from], data[to]);
  }

  return <GestureHandlerRootView style={{ flex: 1 }}><DraxProvider>
    <FlatList {...list} data={data} keyExtractor={keyExtractor} numColumns={numColumns} removeClippedSubviews={false}
      renderScrollComponent={props => <DraxScrollView {...props} style={[props.style, { flex: 1 }]} autoScrollJumpRatio={0.06} />}
      renderItem={info => <DraxView dragHandle draggable={canDrag} receptive={canDrag} longPressDelay={350}
        payload={keyExtractor(info.item)} snapDuration={reduced ? 0 : 140}
        draggingStyle={{ opacity: 0.65 }} receivingStyle={{ opacity: 0.78, backgroundColor: accent.acb }}
        onReceiveDragDrop={({ dragged }) => {
          move(data.findIndex(item => keyExtractor(item) === dragged.payload), info.index);
          return DraxSnapbackTargetPreset.None;
        }}
        renderHoverContent={({ dimensions }) => {
          const cover = grid && dimensions && renderCover?.(info.item, dimensions.width - 4, Math.min(dimensions.width * 1.5, dimensions.height - 4));
          return <View pointerEvents="none" style={{ width: dimensions?.width, height: dimensions?.height,
            backgroundColor: colors.sf2, borderColor: accent.hex, borderWidth: 2, borderRadius: 10,
            padding: cover ? 0 : 8, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }}>
            {cover}
            <Text numberOfLines={2} className="font-ui text-tx text-center font-semibold px-1">{label(info.item)}</Text>
          </View>;
        }}>
        <View style={grid ? undefined : { flexDirection: 'row', alignItems: 'center' }}>
          <View style={grid ? undefined : { flex: 1 }}>{renderItem(info)}</View>
          {canDrag && <DraxHandle style={grid ? { position: 'absolute', bottom: 4, right: 3 } : undefined}>
            <View accessible accessibilityRole="adjustable" accessibilityLabel={'Reorder ' + label(info.item)}
              accessibilityHint="Hold and drag to move this entry" accessibilityValue={{ min: 1, max: data.length, now: info.index + 1 }}
              accessibilityActions={[{ name: 'decrement', label: 'Move earlier' }, { name: 'increment', label: 'Move later' }]}
              onAccessibilityAction={({ nativeEvent }) => {
                const to = info.index + (nativeEvent.actionName === 'increment' ? 1 : -1);
                if (to < 0 || to >= data.length) return;
                move(info.index, to);
              }}
              style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ backgroundColor: colors.sf, borderRadius: 8, padding: 3 }}>
                <Icon name="reorder-three-outline" size={22} tone={colors.mu} />
              </View>
            </View>
          </DraxHandle>}
        </View>
      </DraxView>} />
  </DraxProvider></GestureHandlerRootView>;
}
