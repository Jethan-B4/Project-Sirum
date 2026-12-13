import { File, Paths } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';
import type { ReleaseApk } from './githubRelease';

export async function verifiedApkFile(apk: ReleaseApk, cacheName: string, progress: (message: string) => void) {
  const file = new File(Paths.cache, cacheName);
  const matches = async () => file.exists && file.size === apk.size && await file.digest('SHA-256') === apk.digest;
  if (await matches()) return file;
  if (file.exists) file.delete();
  let previous = -1;
  await File.downloadFileAsync(apk.url, file, {
    onProgress: ({ bytesWritten }) => {
      const percent = Math.min(100, Math.floor(100 * bytesWritten / apk.size));
      if (percent !== previous) { previous = percent; progress(`Downloading… ${percent}%`); }
    },
  });
  progress('Verifying the downloaded APK…');
  if (!await matches()) throw new Error('Incomplete or invalid APK');
  return file;
}

export function openApkInstaller(file: File) {
  return startActivityAsync('android.intent.action.VIEW', {
    data: file.contentUri, type: 'application/vnd.android.package-archive', flags: 1,
  });
}
