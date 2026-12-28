import { PagedList } from '@/components/ui/PagedList';
import { useDates } from '@/features/settings/useDates';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { PrimaryButton, Section } from '@/components/ui/controls';
import { useDelayedLoading } from '@/components/ui/ContentTransition';
import { SkeletonWave } from '@/components/ui/SkeletonWave';
import { importLog, type ImportLogRow } from '@/db/repositories/importLog';

const outcomes = { imported: 'Imported', duplicate: 'Already in library', skipped: 'Skipped', failed: 'Failed' };

export function ImportHistory() {
  const formatDate = useDates();
  const [attempt, retry] = useState(0);
  const [rows, setRows] = useState<ImportLogRow[]>();
  const [failedAttempt, setFailedAttempt] = useState<number>();
  const failed = failedAttempt === attempt;
  useFocusEffect(useCallback(() => {
    let active = true;
    setFailedAttempt(undefined);
    // The repository caps this local log at 200. Page one consistent snapshot.
    importLog.recent().then(items => {
      if (active) setRows(items);
    }).catch(() => { if (active) setFailedAttempt(attempt); });
    return () => { active = false; };
  }, [attempt]));
  const empty = rows?.length === 0;
  const loading = useDelayedLoading(!rows && !failed);
  return <Section title="Import history" description={empty && !failed ? 'Your file results will appear here after an import.' : undefined}>
    {loading && <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading recent imports"
      accessibilityState={{ busy: true }} className="overflow-hidden gap-2 py-2">
      <View className="h-3 w-2/3 rounded bg-line" /><View className="h-2 w-1/3 rounded bg-line" />
      <SkeletonWave />
    </View>}
    {rows && <PagedList key={rows[0]?.id} items={rows} renderItem={row => <View key={row.id} className="border-t border-line py-2">
      <Text className="font-ui text-tx font-semibold" numberOfLines={2}>{row.file_name}</Text>
      <Text className="font-ui text-mu text-sm">{outcomes[row.status]} · {formatDate(row.created_at)}</Text>
      {!!row.reason && <Text className="font-ui text-mu text-sm">{row.reason}</Text>}
    </View>} />}
    {failed && <>
      <Text accessibilityLiveRegion="polite" className="font-ui text-mu">Could not load import history.</Text>
      <PrimaryButton ghost label="Retry loading imports" onPress={() => retry(n => n + 1)} />
    </>}
  </Section>;
}
