import { isLinkedBook } from '@/formats/bookLocation';
import { useTranslate } from '@/features/settings/useTranslate';
import { formatBytes } from '@/lib/formatBytes';
import { useDates } from '@/features/settings/useDates';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type DimensionValue } from 'react-native';

import { Icon } from '@/components/ui/icon';
import type { LibraryDocument } from '@/db/repositories/documents';
import { SettingKeys } from '@/lib/settingsKeys';
import { useSettings } from '@/features/settings/SettingsProvider';
import { useAppTheme } from '@/theme/ThemeProvider';
import { pressFeedback } from './press-feedback';

// Curated luxury book cover palette for titles without cover art
const COVER_PALETTES: [string, string][] = [
  ['#1e293b', '#0f172a'], // Deep Slate / Midnight
  ['#1e3a5f', '#0c1b33'], // Oxford Blue
  ['#14453d', '#08231e'], // Deep Emerald
  ['#581c2d', '#2b0b14'], // Burgundy / Wine
  ['#4c1d95', '#2e1065'], // Royal Plum
  ['#134e4a', '#042f2e'], // Forest Teal
  ['#78350f', '#451a03'], // Warm Amber / Leather
  ['#3b1c1c', '#1f0d0d'], // Espresso
  ['#312e81', '#1e1b4b'], // Deep Indigo
  ['#374151', '#111827'], // Obsidian Charcoal
];

export function coverPalette(title: string): [string, string] {
  let hash = 0;
  for (let i = 0; i < (title || '').length; i++) {
    hash = (hash * 31 + title.charCodeAt(i)) >>> 0;
  }
  return COVER_PALETTES[hash % COVER_PALETTES.length];
}

const pct = (b: Pick<LibraryDocument, 'percent'>) => Math.round((b.percent ?? 0) * 100);

export function BookCover({
  title,
  fallbackTitle = title,
  author,
  coverUri,
  width = '100%',
  height,
  radius = 0,
  compact = false,
}: {
  title: string;
  fallbackTitle?: string;
  author?: string | null;
  coverUri?: string | null;
  width?: DimensionValue;
  height?: DimensionValue;
  radius?: number;
  compact?: boolean;
}) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const [color1, color2] = coverPalette(title);
  const { get } = useSettings();
  const showImage = !!coverUri && coverUri !== failedUri;
  const fill = get(SettingKeys.deviceCoverFit) === 'crop';

  return (
    <View
      style={[
        styles.coverContainer,
        {
          width,
          ...(height != null ? { height } : {}),
          borderRadius: radius,
        },
      ]}>
      {showImage ? (
        <View style={StyleSheet.absoluteFill}>
          {!fill && (
            <>
              <Image
                source={{ uri: coverUri }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                blurRadius={24}
                cachePolicy="memory"
              />
              <View style={[StyleSheet.absoluteFill, styles.blurScrim]} />
            </>
          )}
          <Image
            source={{ uri: coverUri }}
            style={{
              width: '100%',
              height: '100%',
              borderRadius: radius,
            }}
            contentFit={fill ? 'cover' : 'contain'}
            recyclingKey={coverUri}
            cachePolicy="memory"
            onError={() => setFailedUri(coverUri)}
          />
          {/* Subtle book spine shadow on the left */}
          <LinearGradient
            colors={['rgba(0,0,0,0.32)', 'rgba(0,0,0,0.06)', 'transparent']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={[styles.spineShadow, { borderTopLeftRadius: radius, borderBottomLeftRadius: radius }]}
          />
          {/* Book edge highlight line */}
          <View style={[styles.spineHighlight, { borderTopLeftRadius: radius, borderBottomLeftRadius: radius }]} />
        </View>
      ) : (
        <LinearGradient
          colors={[color1, color2]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, styles.fallbackGradient, compact && { padding: 4 }, { borderRadius: radius }]}>
          {/* Spine 3D illusion */}
          <LinearGradient
            colors={['rgba(0,0,0,0.5)', 'rgba(255,255,255,0.08)', 'transparent']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={[styles.spineShadow, { borderTopLeftRadius: radius, borderBottomLeftRadius: radius }]}
          />
          <View style={[styles.spineHighlight, { borderTopLeftRadius: radius, borderBottomLeftRadius: radius }]} />

          {/* Fallback book design */}
          <View style={[styles.fallbackContent, compact && styles.fallbackCompact]}>
            <View style={styles.ornamentBox}>
              <Icon name="book-outline" size={compact ? 16 : 22} tone="rgba(255,255,255,0.7)" />
            </View>
            <Text
              numberOfLines={compact ? 2 : 3}
              style={[styles.fallbackTitle, compact && styles.fallbackTitleCompact]}>
              {fallbackTitle || 'Untitled'}
            </Text>
            {!compact && !!author && (
              <Text numberOfLines={1} style={styles.fallbackAuthor}>
                {author}
              </Text>
            )}
          </View>
        </LinearGradient>
      )}

      {/* Outer subtle page border */}
      <View
        pointerEvents="none"
        style={[styles.coverBorder, { borderRadius: radius }]}
      />
    </View>
  );
}

function BookBadges({ book, showProgressBadge }: { book: LibraryDocument; showProgressBadge: boolean }) {
  const { get } = useSettings();
  const isLocal = book.local_uri != null;
  const p = pct(book);

  return (
    <View style={styles.badgeContainer} pointerEvents="none">
      {get(SettingKeys.deviceShowFormatBadge) && (
        <View style={styles.badgePill}>
          <Text style={styles.badgeFormatText}>{book.format.toUpperCase()}</Text>
        </View>
      )}

      {book.completion_tag && <View style={styles.badgePill}>
        <Icon name={book.completion_tag === 'finished' ? 'checkmark-done-circle' : 'time-outline'} tone="#ffffff" size={14} />
      </View>}
      {showProgressBadge && (p > 0 || book.completion_tag === 'unfinished') && (
        <View style={[styles.badgePill, styles.badgeProgressPill]}>
          <Text style={styles.badgeProgressText}>{p}%</Text>
        </View>
      )}

      {!isLocal && (
        <View style={[styles.badgePill, styles.badgeNotLocalPill]}>
          <Icon name="cloud-offline-outline" size={11} tone="#ffffff" />
          <Text style={styles.badgeNotLocalText}>Remote</Text>
        </View>
      )}
    </View>
  );
}

interface CardProps {
  book: LibraryDocument;
  gridSize: 2 | 3 | 4;
  showDetails: boolean;
  showProgressBadge: boolean;
  showProgressBar: boolean;
  onPress: (book: LibraryDocument) => void;
  selected?: boolean;
  onLongPress?: (book: LibraryDocument) => void;
  moveBy?: (step: number) => void;
}

export function BookCard({ book, gridSize, showDetails, showProgressBadge, showProgressBar, onPress, onLongPress, moveBy, selected }: CardProps) {
  const t = useTranslate();
  const overlay = gridSize >= 3;
  const p = pct(book);
  const { isDark, accent, colors } = useAppTheme();
  const isLocal = book.local_uri != null;
  const authorText = book.author?.trim() || 'Unknown author';
  const progressText = p > 0 || book.completion_tag ? `${p}% read` : t('Unread');
  const remoteText = (isLocal ? '' : ', Not on this device') +
    (book.completion_tag ? ', ' + t(book.completion_tag === 'finished' ? 'Finished' : 'Unfinished') : '');
  const accessibilityLabel = `${book.title}, by ${authorText}, ${book.format.toUpperCase()} format, ${progressText}${remoteText}`;

  return (
    <Pressable
      accessibilityRole={selected == null ? 'button' : 'checkbox'}
      accessibilityState={selected == null ? undefined : { checked: selected }}
      accessibilityLabel={accessibilityLabel}
      accessibilityActions={moveBy ? [{ name: 'earlier', label: 'Move earlier' }, { name: 'later', label: 'Move later' }] : undefined}
      onAccessibilityAction={moveBy ? ({ nativeEvent }) => {
        if (nativeEvent.actionName === 'earlier') moveBy(-1);
        if (nativeEvent.actionName === 'later') moveBy(1);
      } : undefined}
      accessibilityHint={moveBy ? 'Hold to select. Keep holding to drag.' : selected != null ? 'Toggle selection' : onLongPress ? 'Hold to select this book' : undefined}
      onPress={() => onPress(book)}
      delayLongPress={380}
      onLongPress={() => onLongPress?.(book)}
      className={pressFeedback} style={[
        styles.cardWrapper,
        {
          backgroundColor: colors.sf,
          borderColor: selected ? accent.hex : isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
          borderWidth: selected ? 3 : 1,
        },
      ]}>
      <View style={styles.cardCoverFrame}>
        <BookCover
          title={book.title}
          author={book.author}
          coverUri={book.cover_uri}
          radius={overlay ? 10 : 0}
          compact={overlay}
        />
        <BookBadges book={book} showProgressBadge={showProgressBadge} />

        {selected && <View className="absolute right-1 top-1 rounded-full bg-surface p-1" style={{ zIndex: 6 }}><Icon name="checkmark-circle" tone="accent" size={22} /></View>}

        {/* Compact overlay details (3x3 or 4x4) */}
        {overlay && showDetails && (
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.85)']}
            style={styles.compactOverlay}>
            <Text
              numberOfLines={2}
              style={[styles.compactTitle, gridSize === 4 && { fontSize: 10, lineHeight: 12 }]}>
              {book.title}
            </Text>
          </LinearGradient>
        )}

        {/* Compact thin progress line along bottom edge of cover */}
        {showProgressBar && p > 0 && (
          <View style={styles.coverProgressBarBackground}>
            <View style={[styles.coverProgressBarFill, { backgroundColor: accent.hex, width: `${p}%` }]} />
          </View>
        )}
      </View>

      {/* 2-column detailed card info below cover (matching landing_screen.jpg) */}
      {!overlay && showDetails && (
        <View style={[styles.cardDetails, { backgroundColor: colors.sf }]}>
          <Text numberOfLines={1} style={[styles.cardTitle, { color: isDark ? '#f4f4f6' : '#18181b' }]}>
            {book.title}
          </Text>
          <Text numberOfLines={1} style={[styles.cardAuthor, { color: isDark ? '#9a9aa4' : '#64646e' }]}>
            {book.author ?? t('Unknown author')}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

export function BookRow({ book, position, simplified = false, onPress, onLongPress, moveBy, selected, showProgressBadge = true, showProgressBar = true }: {
  book: LibraryDocument;
  position?: string;
  simplified?: boolean;
  showProgressBadge?: boolean;
  showProgressBar?: boolean;
  onPress: (book: LibraryDocument) => void;
  selected?: boolean;
  onLongPress?: (book: LibraryDocument) => void;
  moveBy?: (step: number) => void;
}) {
  const { get } = useSettings();
  const p = pct(book);
  const t = useTranslate();
  const selectedColor = useAppTheme().accent.hex;
  const showFormat = get(SettingKeys.deviceShowFormatBadge);
  const formatDate = useDates();
  const timestamp = Date.parse((position ? book.last_read_at : book.created_at) ?? '');
  const date = Number.isFinite(timestamp)
    ? formatDate(timestamp, !!position)
    : 'Unknown date';
  const isLocal = book.local_uri != null;
  const authorText = book.author?.trim() || 'Unknown author';
  const progressText = p > 0 || book.completion_tag ? `${p}% read` : t('Unread');
  const remoteText = (isLocal ? '' : ', Not on this device') +
    (book.completion_tag ? ', ' + t(book.completion_tag === 'finished' ? 'Finished' : 'Unfinished') : '');
  const pages = Math.max(book.chapter_count, Math.ceil((book.char_count ?? 0) / 1500));
  const length = book.format === 'pdf'
    ? book.chapter_count.toLocaleString() + ' ' + t(book.chapter_count === 1 ? 'page' : 'pages')
    : get(SettingKeys.listLength) === 'pages' && book.char_count
    ? '≈ ' + pages.toLocaleString() + ' ' + t(pages === 1 ? 'page' : 'pages')
    : book.chapter_count.toLocaleString() + ' ' + t(book.chapter_count === 1 ? 'chapter' : 'chapters');
  const details = [length, book.size_bytes ? formatBytes(book.size_bytes) : '', isLinkedBook(book.local_uri) ? t('Linked') : '']
    .filter(Boolean).join(' · ');
  const dateInfo = position ? `Last read ${date}` : `Added ${date}`;
  const accessibilityLabel = `${book.title}, by ${authorText}, ${book.format.toUpperCase()} format, ${simplified ? '' : details + ', '} ${progressText}, ${dateInfo}${remoteText}`;

  return (
    <Pressable
      accessibilityRole={selected == null ? 'button' : 'checkbox'}
      accessibilityState={selected == null ? undefined : { checked: selected }}
      accessibilityLabel={accessibilityLabel}
      accessibilityActions={moveBy ? [{ name: 'earlier', label: 'Move earlier' }, { name: 'later', label: 'Move later' }] : undefined}
      onAccessibilityAction={moveBy ? ({ nativeEvent }) => {
        if (nativeEvent.actionName === 'earlier') moveBy(-1);
        if (nativeEvent.actionName === 'later') moveBy(1);
      } : undefined}
      accessibilityHint={moveBy ? 'Hold to select. Keep holding to drag.' : selected != null ? 'Toggle selection' : onLongPress ? 'Hold to select this book' : undefined}
      onPress={() => onPress(book)}
      delayLongPress={380}
      onLongPress={() => onLongPress?.(book)}
      style={selected ? { borderWidth: 2, borderColor: selectedColor } : undefined}
      className={`mb-2 flex-row items-center gap-3 rounded-xl border border-line bg-surface px-3 py-3.5 ${pressFeedback}`}>
      <View className="flex-1 min-w-0">
        <Text numberOfLines={2} className="font-ui text-tx text-base font-semibold">{book.title}</Text>
        <Text numberOfLines={1} className="font-ui text-mu text-sm mt-0.5">{book.author?.trim() || t('Unknown author')}</Text>
        {!simplified && <Text className="font-ui text-mu text-[13px] mt-1">{details}</Text>}
        {book.completion_tag && <Text className="font-ui text-tx text-xs mt-1">{t(book.completion_tag === 'finished' ? 'Finished' : 'Unfinished')}</Text>}
        {position && <Text numberOfLines={2} className="font-ui text-tx text-sm mt-2">{position}</Text>}
        <Text className="font-ui text-mu text-[12px] mt-1">{t(position ? 'Last read' : 'Added')} {date}</Text>
        {book.local_uri == null && <Text className="font-ui text-mu text-xs">Not on this device</Text>}
        {(showFormat || showProgressBadge || showProgressBar) && <View className="mt-2 flex-row items-center gap-2">
          {showFormat && <Text className="font-ui text-mu text-[11px] font-semibold">{book.format.toUpperCase()}</Text>}
          {!simplified && showProgressBar && <View className="h-1 flex-1 max-w-[100px] overflow-hidden rounded-full bg-line">
            <View className="h-full rounded-full bg-accent" style={{ width: `${p}%` }} />
          </View>}
          {showProgressBadge && <Text className="font-ui text-mu text-xs">{p}%</Text>}
        </View>}
      </View>
      <View style={{ marginVertical: -6 }}><BookCover key={book.cover_uri} title={book.title} author={book.author} coverUri={book.cover_uri}
        width={72} height={108} radius={6} compact /></View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  coverContainer: {
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#1e293b',
    aspectRatio: 2 / 3,
  },
  blurScrim: {
    backgroundColor: 'rgba(15,17,21,0.45)',
  },
  spineShadow: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 14,
    zIndex: 2,
  },
  spineHighlight: {
    position: 'absolute',
    left: 2,
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.15)',
    zIndex: 3,
  },
  fallbackGradient: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 12,
  },
  fallbackContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 8,
  },
  fallbackCompact: {
    paddingHorizontal: 4,
  },
  ornamentBox: {
    marginBottom: 8,
    opacity: 0.85,
  },
  fallbackTitle: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 17,
    fontFamily: 'serif',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  fallbackTitleCompact: {
    fontSize: 11,
    lineHeight: 14,
  },
  fallbackAuthor: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 6,
    fontFamily: 'serif',
    fontStyle: 'italic',
  },
  coverBorder: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    zIndex: 4,
  },
  badgeContainer: {
    position: 'absolute',
    top: 6,
    left: 6,
    right: 6,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    zIndex: 5,
  },
  badgePill: {
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  badgeFormatText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  badgeProgressPill: {
    backgroundColor: 'rgba(37, 99, 235, 0.85)',
    borderColor: 'rgba(255,255,255,0.25)',
  },
  badgeProgressText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  badgeNotLocalPill: {
    backgroundColor: 'rgba(220, 38, 38, 0.85)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  badgeNotLocalText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '600',
  },
  cardWrapper: {
    flex: 1,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 4,
    elevation: 3,
  },
  cardCoverFrame: {
    width: '100%',
    aspectRatio: 2 / 3,
    position: 'relative',
    overflow: 'hidden',
  },
  compactOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 6,
    paddingBottom: 6,
    paddingTop: 24,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    zIndex: 6,
  },
  compactTitle: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 14,
  },
  coverProgressBarBackground: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    overflow: 'hidden',
    zIndex: 7,
  },
  coverProgressBarFill: {
    height: '100%',
  },
  cardDetails: {
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 10,
  },
  cardTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 18,
  },
  cardAuthor: {
    fontSize: 12,
    marginTop: 2,
  },
});
