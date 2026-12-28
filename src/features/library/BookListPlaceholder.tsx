import { SkeletonWave } from '@/components/ui/SkeletonWave';
import { useWindowDimensions, View } from 'react-native';

function Cover({ index }: { index: number }) {
  return <View className="rounded-lg bg-line overflow-hidden" style={{ aspectRatio: 2 / 3, width: '100%' }}>
    <View className="absolute top-0 bottom-0 left-1 w-1 bg-surface" style={{ opacity: 0.42 }} />
    <View className="absolute inset-x-0 items-center gap-1.5" style={{ top: '26%', opacity: 0.68 }}>
      <View className="h-2 bg-surface rounded-full" style={{ width: index % 2 ? '58%' : '71%' }} />
      <View className="h-2 w-2/5 bg-surface rounded-full" />
    </View>
    <View className="absolute self-center bottom-3 w-1/3 h-1 bg-surface rounded-full" />
  </View>;
}

export function BookListPlaceholder({ columns, details, simplified }: { columns?: number; details?: boolean; simplified?: boolean }) {
  const { width, height } = useWindowDimensions();
  const caption = columns === 2 && details;
  const rowHeight = columns ? Math.max(1, (width - 24 - 12 * (columns - 1)) / columns) * 1.5 + 12 + (caption ? 52 : 0) : 134;
  const rows = Math.ceil(height / rowHeight) + 1;
  return <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading books" accessibilityState={{ busy: true }}
    className="flex-1 overflow-hidden" style={{ padding: columns ? 12 : 16, gap: columns ? 12 : 8 }}>
    {Array.from({ length: rows }, (_, row) => columns
      ? <View key={row} className="flex-row gap-3">
          {Array.from({ length: columns }, (_, col) => (
            <View key={col} className="flex-1 overflow-hidden rounded-xl bg-surface">
              <Cover index={row + col} />
              {caption && <View className="gap-2 px-3 py-3">
                <View className="w-4/5 h-3 bg-line rounded" />
                <View className="w-1/2 h-2 bg-line rounded" />
              </View>}
            </View>
          ))}
        </View>
      : <View key={row} className="bg-surface border border-line rounded-xl px-3 py-2 flex-row items-center gap-3">
          <View className="flex-1 gap-2.5">
            <View className="h-3.5 rounded bg-line" style={{ width: row % 2 ? '67%' : '87%' }} />
            <View className="w-2/5 h-2 rounded bg-line" />
            {!simplified && <View className="w-3/4 h-2 rounded bg-line" />}
            <View className="w-1/2 h-2 rounded bg-line" />
            {!simplified && <View className="w-1/3 h-1 rounded-full bg-line" />}
          </View>
          <View style={{ width: 72 }}><Cover index={row} /></View>
        </View>)}
    <SkeletonWave />
  </View>;
}
