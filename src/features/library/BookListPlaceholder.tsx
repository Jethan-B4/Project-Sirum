import { SkeletonWave } from '@/components/ui/SkeletonWave';
import { useWindowDimensions, View } from 'react-native';

export function BookListPlaceholder({ columns }: { columns?: number }) {
  const { width, height } = useWindowDimensions();
  const rowHeight = columns ? Math.max(1, (width - 24 - 12 * (columns - 1)) / columns) * 1.5 + 12 : 132;
  const rows = Math.ceil(height / rowHeight) + 1;
  return <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading books" accessibilityState={{ busy: true }}
    className="flex-1 overflow-hidden p-3 gap-3">
    {Array.from({ length: rows }, (_, row) => columns
      ? <View key={row} className="flex-row gap-3">
          {Array.from({ length: columns }, (_, col) => (
            <View key={col} className="flex-1 rounded-lg bg-surface-2" style={{ aspectRatio: 2 / 3 }} />
          ))}
        </View>
      : <View key={row} className="bg-surface rounded-xl p-3 flex-row items-center gap-4">
          <View className="flex-1 gap-2">
            <View className="w-2/3 h-3 rounded bg-surface-2" />
            <View className="w-1/3 h-2 rounded bg-surface-2" />
          </View>
          <View className="w-16 h-24 rounded-md bg-surface-2" />
        </View>)}
    <SkeletonWave />
  </View>;
}
