import { useDates } from '@/features/settings/useDates';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { PrimaryButton, Section } from '@/components/ui/controls';
import { SkeletonWave } from '@/components/ui/SkeletonWave';
import { importLog, type ImportLogRow } from '@/db/repositories/importLog';

const outcomes = { imported: 'Imported', duplicate: 'Already in library', skipped: 'Skipped', failed: 'Failed' };

export function ImportHistory() {
  const formatDate = useDates();
  const [request, setRequest] = useState({ limit: 8 });
  const [page, setPage] = useState<{ rows: ImportLogRow[]; hasMore: boolean; limit: number }>();
  const [failedRequest, setFailedRequest] = useState<typeof request>();
  useFocusEffect(useCallback(() => {
    let active = true;
    // Fetch one extra row to decide whether to offer the next page.
    importLog.recent(request.limit + 1).then(items => {
      if (!active) return;
      setPage({ rows: items.slice(0, request.limit), hasMore: items.length > request.limit, limit: request.limit });
      setFailedRequest(undefined);
    }).catch(() => { if (active) setFailedRequest(request); });
    return () => { active = false; };
  }, [request]));
  const failed = failedRequest === request;
  const loadingMore = page?.limit !== request.limit;
  const empty = page && !page.rows.length;
  return <Section title="Import history" description={empty && !failed ? 'Your file results will appear here after an import.' : undefined}>
    {!page && !failed && <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading recent imports"
      accessibilityState={{ busy: true }} className="overflow-hidden gap-2 py-2">
      <View className="h-3 w-2/3 rounded bg-surface-2" /><View className="h-2 w-1/3 rounded bg-surface-2" />
      <SkeletonWave />
    </View>}
    {page?.rows.map(row => <View key={row.id} className="border-t border-line py-2">
      <Text className="font-ui text-tx font-semibold" numberOfLines={2}>{row.file_name}</Text>
      <Text className="font-ui text-mu text-sm">{outcomes[row.status]} · {formatDate(row.created_at)}</Text>
      {!!row.reason && <Text className="font-ui text-mu text-sm">{row.reason}</Text>}
    </View>)}
    {failed ? <>
      <Text accessibilityLiveRegion="polite" className="font-ui text-mu">Could not load import history.</Text>
      <PrimaryButton ghost label="Retry loading imports" onPress={() => setRequest({ limit: request.limit })} />
    </> : page?.hasMore && <PrimaryButton ghost disabled={loadingMore} label={loadingMore ? 'Loading imports…' : 'Show more imports'}
      onPress={() => setRequest({ limit: page.limit + 20 })} />}
  </Section>;
}
