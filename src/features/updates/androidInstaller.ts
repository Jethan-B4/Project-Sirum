import { File, Paths } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';
import type { ReleaseApk } from './githubRelease';

export function discardCachedInstaller() {
  try {
    const apk = new File(Paths.cache, 'sirum-update.apk');
    if (apk.exists) apk.delete();
  } catch { /* Android can evict the cache itself. */ }
}

export async function verifiedApkFile(apk: ReleaseApk, cacheName: string, progress: (message: string, percent?: number) => void) {
  const file = new File(Paths.cache, cacheName);
  const matches = async () => file.exists && file.size === apk.size && await file.digest('SHA-256') === apk.digest;
  if (await matches()) return file;
  if (file.exists) file.delete();
  let previous = -1;
  try {
    await File.downloadFileAsync(apk.url, file, {
      onProgress: ({ bytesWritten }) => {
        const percent = Math.min(100, Math.floor(100 * bytesWritten / apk.size));
        if (percent !== previous) { previous = percent; progress(`Downloading… ${percent}%`, percent); }
      },
    });
    progress('Verifying the downloaded APK…');
    if (!await matches()) throw new Error('Incomplete or invalid APK');
    return file;
  } catch (error) {
    try { if (file.exists) file.delete(); } catch { /* Preserve the transfer error. */ }
    throw error;
  }
}

export function openApkInstaller(file: File) {
  return startActivityAsync('android.intent.action.VIEW', {
    data: file.contentUri, type: 'application/vnd.android.package-archive', flags: 1,
  });
}
