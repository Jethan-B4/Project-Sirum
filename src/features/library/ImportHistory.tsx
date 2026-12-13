import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { PrimaryButton, Section } from '@/components/ui/controls';
import { importLog, type ImportLogRow } from '@/db/repositories/importLog';

const outcomes = { imported: 'Imported', duplicate: 'Already in library', skipped: 'Skipped', failed: 'Failed' };

export function ImportHistory() {
  const [rows, setRows] = useState<ImportLogRow[]>([]);
  const [message, setMessage] = useState('Loading recent imports…');
  const [limit, setLimit] = useState(8);
  useFocusEffect(useCallback(() => {
    let active = true;
    importLog.recent().then(items => {
      if (active) { setRows(items); setMessage('Your file results will appear here after an import.'); }
    }).catch(() => { if (active) setMessage('Could not load import history.'); });
    return () => { active = false; };
  }, []));
  return <Section title="Import history" description={rows.length ? undefined : message}>
    {rows.slice(0, limit).map(row => <View key={row.id} className="border-t border-line py-2">
      <Text className="font-ui text-tx font-semibold" numberOfLines={2}>{row.file_name}</Text>
      <Text className="font-ui text-mu text-sm">{outcomes[row.status]} · {new Date(row.created_at).toLocaleString()}</Text>
      {!!row.reason && <Text className="font-ui text-mu text-sm">{row.reason}</Text>}
    </View>)}
    {limit < rows.length && <PrimaryButton ghost label="Show more imports" onPress={() => setLimit(limit + 20)} />}
  </Section>;
}
