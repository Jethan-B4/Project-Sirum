import { formatBytes } from '@/lib/formatBytes';
import { useEffect, useState, type ComponentProps } from 'react';
import { Text, View } from 'react-native';
import { BookCover } from '@/components/ui/book';
import { useButtonSize } from '@/components/ui/useButtonSize';
import { useButtonHint } from '@/components/ui/ButtonHint';
import { Icon } from '@/components/ui/icon';
import { RippleButton } from '@/components/ui/RippleButton';
import { useTranslate } from '@/features/settings/useTranslate';
import { useAppTheme } from '@/theme/ThemeProvider';
import { contrastText } from '@/lib/color';

export type EntryView = 'book' | 'file';
export function ViewChoice({ value, onChange, children }: {
  value: EntryView; onChange(value: EntryView): void; children?: React.ReactNode;
}) {
  const t = useTranslate();
  const { accent } = useAppTheme();
  const size = useButtonSize();
  const bookHint = useButtonHint(t('Book View'));
  const fileHint = useButtonHint(t('File View'));
  return <View className="flex-row items-center gap-1 my-1">
    <View className="flex-1 flex-row items-center">{children}</View>
    <View className="flex-row gap-1">
      {(['book', 'file'] as const).map(mode => {
        const selected = value === mode;
        return <RippleButton key={mode} {...(mode === 'book' ? bookHint : fileHint)}
          accessibilityRole="button" accessibilityState={{ selected }}
          accessibilityLabel={t(mode === 'book' ? 'Book View' : 'File View')} onPress={() => onChange(mode)}
          className="items-center justify-center"
          style={{ width: size.target, height: size.target }}>
          <View className="rounded-lg items-center justify-center border border-line"
            style={{ width: size.height, height: size.height, backgroundColor: selected ? accent.acb : undefined }}>
            <Icon name={mode === 'book' ? (selected ? 'book' : 'book-outline') : (selected ? 'folder' : 'folder-outline')}
              size={size.icon} tone={selected ? contrastText(accent.acb) : 'default'} />
          </View>
        </RippleButton>;
      })}
    </View>
  </View>;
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
  if (view === 'book') return <View className="flex-1 flex-row items-center gap-2">
    <View style={{ marginVertical: -4 }}><BookCover compact title={displayTitle} author={author} coverUri={cover}
      fallbackTitle={Array.from(displayTitle.trim())[0]?.toUpperCase()} width={52} height={76} radius={4} /></View>
    <View className="flex-1"><Text numberOfLines={2} className="font-ui text-tx font-semibold">{displayTitle}</Text>
      <Text className="font-ui text-mu text-sm">{[author, format.toUpperCase()].filter(Boolean).join(' · ')}</Text></View>
  </View>;
  let location = path;
  try { if (path) location = decodeURIComponent(path); } catch { /* Keep literal provider paths. */ }
  const bytes = formatBytes(size);
  return <View className="flex-1 gap-1"><Text numberOfLines={2} className="font-ui text-tx font-semibold">{name || path?.split('/').pop() || displayTitle}</Text>
    <Text className="font-ui text-mu text-xs">{format.toUpperCase()} · {bytes}</Text>
    <Text numberOfLines={2} ellipsizeMode="middle" className="font-ui text-mu text-xs">{location || 'File unavailable on this device'}</Text></View>;
}
