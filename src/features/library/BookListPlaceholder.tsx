import { View } from 'react-native';

export function BookListPlaceholder({ columns }: { columns?: number }) {
  return <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading books" accessibilityState={{ busy: true }}
    className="p-3 gap-3" style={{ flexDirection: columns ? 'row' : 'column' }}>
    {Array.from({ length: columns ?? 3 }, (_, index) => columns
      ? <View key={index} className="flex-1 rounded-lg bg-surface-2" style={{ aspectRatio: 2 / 3 }} />
      : <View key={index} className="bg-surface rounded-xl p-3 flex-row items-center gap-4">
          <View className="flex-1 gap-2">
            <View className="w-2/3 h-3 rounded bg-surface-2" />
            <View className="w-1/3 h-2 rounded bg-surface-2" />
          </View>
          <View className="w-16 h-24 rounded-md bg-surface-2" />
        </View>)}
  </View>;
}
