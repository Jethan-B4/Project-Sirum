import { formatBytes } from '@/lib/formatBytes';
import { useEffect, useState, type ComponentProps } from 'react';
import { useMotion } from '@/components/ui/useMotion';
import { Animated, Easing, I18nManager, Text, View } from 'react-native';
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
  const { duration } = useMotion();
  const [position] = useState(() => new Animated.Value(Number(value === 'file')));
  useEffect(() => {
    const toValue = Number(value === 'file');
    if (!duration) {
      position.setValue(toValue);
      return;
    }
    const shift = Animated.timing(position, { toValue, duration: Math.round(duration * 0.75),
      easing: Easing.inOut(Easing.cubic), useNativeDriver: true, isInteraction: false });
    shift.start();
    return () => shift.stop();
  }, [position, value, duration]);
  const size = useButtonSize();
  // Only the rail shrinks. Each half keeps the toolbar's full touch target.
  const inset = (size.target - size.height) / 2;
  const cell = { top: inset + 3, width: size.target - 6, height: size.height - 6, borderRadius: 7 };
  const bookHint = useButtonHint(t('Book View'), inset);
  const fileHint = useButtonHint(t('File View'), inset);
  return <View className="flex-row items-center gap-1 my-1">
    <View className="flex-1 flex-row items-center">{children}</View>
    <View className="flex-row">
      <View pointerEvents="none" className="absolute inset-x-0 rounded-xl bg-surface border border-line"
        style={{ top: inset, height: size.height }} />
      {(['book', 'file'] as const).map(mode => (
        <View key={mode} pointerEvents="none" className="absolute bg-surface-2"
          style={{ ...cell, start: (mode === 'file' ? size.target : 0) + 3 }} />
      ))}
      <Animated.View pointerEvents="none" className="absolute"
        style={{ ...cell, start: 3, backgroundColor: accent.hex,
          transform: [
            { translateX: position.interpolate({ inputRange: [0, 1], outputRange: [0, size.target * (I18nManager.isRTL ? -1 : 1)] }) },
            { scaleX: position.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.36, 1] }) },
            { scaleY: position.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.9, 1] }) },
          ] }} />
      {(['book', 'file'] as const).map(mode => {
        const selected = value === mode;
        return <RippleButton key={mode} {...(mode === 'book' ? bookHint : fileHint)}
          accessibilityRole="button" accessibilityState={{ selected }}
          accessibilityLabel={t(mode === 'book' ? 'Book View' : 'File View')} onPress={() => onChange(mode)}
          rippleFrame={cell} rippleColor={selected ? contrastText(accent.hex) : undefined} className="items-center justify-center"
          style={{ width: size.target, height: size.target }}>
          <Icon name={mode === 'book' ? 'book-outline' : 'folder-outline'} size={size.icon} tone="muted" />
          <Animated.View className="absolute" pointerEvents="none" style={{ opacity: position.interpolate({
            inputRange: [0.35, 0.65], outputRange: mode === 'book' ? [1, 0] : [0, 1], extrapolate: 'clamp',
          }) }}>
            <Icon name={mode === 'book' ? 'book' : 'folder'} size={size.icon} tone={contrastText(accent.hex)} />
          </Animated.View>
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
