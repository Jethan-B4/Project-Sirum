import { useEffect, useState, type ComponentProps } from 'react';
import { Text, View } from 'react-native';
import { BookCover } from '@/components/ui/book';
import { SegmentedControl } from '@/components/ui/controls';

export type EntryView = 'book' | 'file';
export function ViewChoice({ value, onChange }: { value: EntryView; onChange(value: EntryView): void }) {
  return <View className="my-2"><SegmentedControl options={[[ 'book','Book View'],['file','File View']]} value={value} onChange={onChange} /></View>;
}
// Only mounted review rows request previews. Serialize archive reads on smaller devices.
let previewQueue = Promise.resolve();
export function ImportEntryDetails({ busy, ...props }: ComponentProps<typeof EntryDetails> & { busy: boolean }) {
  const [metadata, setMetadata] = useState<{ path: string; title?: string; author?: string; cover?: string }>();
  const { path, view, format } = props;
  useEffect(() => {
    if (!path || format !== 'epub' || view !== 'book' || busy || metadata?.path === path) return;
    let canceled = false;
    previewQueue = previewQueue.then(async () => {
      if (canceled) return;
      const { getImportPreview } = await import('./importer');
      const details = await getImportPreview(path, () => canceled);
      if (!canceled) setMetadata({ path, ...details });
    }).catch(() => { if (!canceled) setMetadata({ path }); });
    return () => { canceled = true; };
  }, [busy, path, view, format, metadata?.path]);
  return <EntryDetails {...props} {...(metadata?.path === path && metadata)} />;
}
export function EntryDetails({ view, name, path, size, format, title, author, cover }: {
  view: EntryView; name?: string | null; path?: string | null; size?: number | null; format: string;
  title?: string; author?: string | null; cover?: string | null;
}) {
  const displayTitle = title || name?.replace(/\.[^.]+$/, '').replace(/_/g, ' ') || 'Untitled book';
  if (view === 'book') return <View className="flex-1 flex-row items-center gap-3">
    <BookCover compact title={displayTitle} author={author} coverUri={cover} width={48} height={68} radius={4} />
    <View className="flex-1"><Text numberOfLines={2} className="font-ui text-tx font-semibold">{displayTitle}</Text>
      <Text className="font-ui text-mu text-sm">{[author, format.toUpperCase()].filter(Boolean).join(' · ')}</Text></View>
  </View>;
  let location = path;
  try { if (path) location = decodeURIComponent(path); } catch { /* Keep literal provider paths. */ }
  const bytes = size == null ? 'Size unavailable' : size < 1024 ? size + ' B' : size < 1048576 ? (size / 1024).toFixed(1) + ' KB' : (size / 1048576).toFixed(1) + ' MB';
  return <View className="flex-1 gap-1"><Text numberOfLines={2} className="font-ui text-tx font-semibold">{name || path?.split('/').pop() || displayTitle}</Text>
    <Text className="font-ui text-mu text-xs">{format.toUpperCase()} · {bytes}</Text>
    <Text numberOfLines={2} ellipsizeMode="middle" className="font-ui text-mu text-xs">{location || 'File unavailable on this device'}</Text></View>;
}
