import assert from 'node:assert/strict';
import test from 'node:test';
import { availableApk, releaseNoteLines } from '../src/features/updates/githubRelease.ts';

const url = 'https://github.com/Jethan-B4/Project-Sirum/releases/download/v1.10.0/sirum-1.10.0.apk';
const digest = 'a'.repeat(64);
const asset = { name: 'sirum-1.10.0.apk', browser_download_url: url, state: 'uploaded', size: 5000, digest: 'sha256:' + digest };
const release = { tag_name: 'v1.10.0', assets: [asset] };

test('compares stable native versions numerically and skips drafts and prereleases', () => {
  assert.deepEqual(availableApk(release, '1.9.20'), { version: '1.10.0', url, size: 5000, digest });
  for (const installed of ['1.10.0', '1.10.1', '2.0.0']) assert.equal(availableApk(release, installed), null);
  for (const flag of ['draft', 'prerelease']) assert.equal(availableApk({ ...release, [flag]: true }, '1.0.0'), null);
});

test('requires a complete, size-limited APK from the tagged repository with a SHA-256 digest', () => {
  for (const change of [{ browser_download_url: 'https://example.org/app.apk' }, { state: 'new' },
    { size: 0 }, { size: 100_000_001 }, { digest: null }, { name: 'other.apk' }]) {
    assert.throws(() => availableApk({ ...release, assets: [{ ...asset, ...change }] }, '1.0.0'));
  }
  assert.throws(() => availableApk({ ...release, assets: [] }, '1.0.0'));
});

test('the update carries release notes and makes GitHub headings and bullets readable', () => {
  const body = '## Reader\r\n\r\n- **New** divider\n* [Details](https://example.org/notes)';
  assert.equal(availableApk({ ...release, body }, '1.0.0').notes, body);
  assert.deepEqual(releaseNoteLines(body), [
    { heading: true, text: 'Reader' }, { heading: false, text: '• New divider' }, { heading: false, text: '• Details' },
  ]);
  assert.equal(availableApk({ ...release, body: '  ' }, '1.0.0').notes, undefined);
});
