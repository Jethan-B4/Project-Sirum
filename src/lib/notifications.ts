import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import { PermissionsAndroid, Platform } from 'react-native';

type Kind = 'update' | 'import' | 'backup' | 'storage' | 'sync';
const native = Platform.OS === 'android' || Platform.OS === 'ios' ? requireOptionalNativeModule<{
  activityNotice?(kind: Kind, title: string, body: string, progress: number | null): Promise<void>;
}>('SirumTextActions') : null;
export const canNotify = Platform.OS === 'android' && !!native?.activityNotice;
const asked = 'sirum.askedNotifications';
let prompt: Promise<void> | undefined;

async function ask() {
  if (!canNotify || Number(Platform.Version) < 33) return;
  const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  if (await PermissionsAndroid.check(permission) || await AsyncStorage.getItem(asked)) return;
  await PermissionsAndroid.request(permission);
  await AsyncStorage.setItem(asked, '1');
}

export function requestNotices() {
  return prompt ??= ask().catch(() => {}).finally(() => { prompt = undefined; });
}

const last = new Map<Kind, number>();
export function notify(kind: Kind, title: string, body: string, progress: number | null = null) {
  const now = Date.now();
  // Sync emits a small number of named stages. Keep the current one visible during long requests.
  if (kind !== 'sync' && kind !== 'backup' && progress != null && progress !== 0 && now - (last.get(kind) ?? 0) < 400) return;
  if (progress == null) last.delete(kind);
  else last.set(kind, now);
  void native?.activityNotice?.(kind, title, body, progress).catch(() => {});
}
