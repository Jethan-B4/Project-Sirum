import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import { Image } from 'expo-image';

export type Usage = {
  app: number;
  data: number;
  cache: number;
  installer?: number;
  originals?: number;
  illustrations?: number;
  derived?: number;
  bookBytes?: Record<string, number>;
};

export const storage = requireOptionalNativeModule<{
  getStorageUsage?(): Promise<Usage | null>;
  trimTemporaryFiles?(): Promise<void>;
}>('SirumTextActions');

const imageCleanup = 'sirum.legacyImageCacheCleared.v1';

export async function trimTemporaryFiles(manual = false) {
  // Only a standalone build with our Android module owns this cache.
  if (!storage?.trimTemporaryFiles) return false;
  const trimmed = await storage.trimTemporaryFiles().then(() => true, () => false);
  if (!manual && await AsyncStorage.getItem(imageCleanup).catch(() => null) === '1') return trimmed;
  if (!await Image.clearDiskCache().catch(() => false)) return false;
  await AsyncStorage.setItem(imageCleanup, '1').catch(() => {});
  return trimmed;
}

export function summarizeBooks<T extends { id: string; deleted_at: string | null; size_bytes: number | null; text_dir?: string | null }>(
  rows: T[], usage?: Usage | null,
) {
  let retained = 0;
  let olderImports = 0;
  const books = [];
  for (const row of rows) {
    if (row.text_dir?.endsWith('/chapters')) olderImports++;
    const bytes = usage?.bookBytes?.[row.id];
    if (row.deleted_at !== null) {
      retained += bytes ?? 0;
    } else {
      // Older native builds can report only the imported file size.
      books.push({ ...row, bytes: usage?.bookBytes ? bytes ?? null : row.size_bytes });
    }
  }
  books.sort((a, b) => (b.bytes ?? -1) - (a.bytes ?? -1));
  return { books, retained, olderImports };
}

/** Android and iOS both include cache in the data total. */
export function storageBreakdown(usage: Usage) {
  const cache = Math.min(usage.cache, usage.data);
  return { total: usage.app + usage.data, app: usage.app, user: usage.data - cache, cache };
}
