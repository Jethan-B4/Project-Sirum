const repository = 'Jethan-B4/Project-Sirum';
export const latestReleaseUrl = `https://api.github.com/repos/${repository}/releases/latest`;
const stableVersion = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export interface ReleaseApk {
  version: string;
  url: string;
  size: number;
  digest: string;
  notes?: string;
}

interface GitHubRelease {
  tag_name?: string;
  body?: string | null;
  draft?: boolean;
  prerelease?: boolean;
  assets?: { name: string; browser_download_url: string; size: number; digest?: string; state: string }[];
}

/** Compare stable release numbers without lexical ordering (e.g. 1.10 versus 1.9). */
export function compareVersions(version: string, installed: string) {
  if (!stableVersion.test(version) || !stableVersion.test(installed)) throw new Error('Unrecognized release version.');
  const current = installed.split('.').map(Number);
  return version.split('.').map((part, i) => Number(part) - current[i]).find(n => n !== 0) ?? 0;
}

export function availableApk(release: GitHubRelease, installed: string): ReleaseApk | null {
  if (release.draft || release.prerelease) return null;
  const version = release.tag_name?.replace(/^v/, '') ?? '';
  if (compareVersions(version, installed) <= 0) return null;

  const name = `sirum-${version}.apk`;
  const url = `https://github.com/${repository}/releases/download/${release.tag_name}/${name}`;
  const apk = release.assets?.find(asset => asset.name === name && asset.browser_download_url === url);
  if (apk?.state !== 'uploaded' || !Number.isSafeInteger(apk.size) || apk.size <= 0 ||
      apk.size > 100_000_000 || !apk.digest || !/^sha256:[0-9a-f]{64}$/.test(apk.digest)) {
    throw new Error('The release APK is unavailable.');
  }
  const notes = typeof release.body === 'string' ? release.body.trim() : '';
  return { version, url, size: apk.size, digest: apk.digest.slice(7), ...(notes && { notes }) };
}

/** Render common GitHub release-note markup as native text. Links stay inert. */
export function releaseNoteLines(body: string) {
  return body.split(/\r?\n/).map(line => {
    const text = line.trim().replace(/\[([^\]]+)\]\(https?:\/\/[^\s)]+\)/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\x60([^\x60]+)\x60/g, '$1');
    return { heading: /^#{1,6}\s/.test(text), text: text.replace(/^#{1,6}\s+/, '').replace(/^[-*+]\s+/, '• ') };
  }).filter(line => line.text);
}
