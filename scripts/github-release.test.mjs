import assert from 'node:assert/strict';
import test from 'node:test';
import { availableApk } from '../src/features/updates/githubRelease.ts';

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

test('the update preserves the complete GitHub Markdown body', () => {
  const body = '## Reader\r\n\r\n- **New** divider\n* [Details](https://example.org/notes)';
  assert.equal(availableApk({ ...release, body }, '1.0.0').notes, body);
  assert.equal(availableApk({ ...release, body: '  ' }, '1.0.0').notes, undefined);
});

test('the installed release includes its complete changelog offline', async () => {
  const { readFile } = await import('node:fs/promises');
  const { default: configure } = await import('../app.config.js');
  const { expo } = JSON.parse(await readFile(new URL('../app.json', import.meta.url), 'utf8'));
  const markdown = await readFile(new URL('../docs/changelog-v' + expo.version + '.md', import.meta.url), 'utf8');
  assert.equal(configure({ config: expo }).extra.releaseNotes, markdown.trim());
});
