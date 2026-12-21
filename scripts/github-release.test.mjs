import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import configure from '../app.config.js';
import { availableApk } from '../src/features/updates/githubRelease.ts';
import config from '../app.json' with { type: 'json' };

const applicationId = config.expo.android.package;
const name = 'sirum-1.10.0.apk';
const url = 'https://github.com/Jethan-B4/Project-Sirum/releases/download/v1.10.0/' + name;
const digest = 'a'.repeat(64);
const asset = { name, browser_download_url: url, state: 'uploaded', size: 5000, digest: 'sha256:' + digest };
const release = { tag_name: 'v1.10.0', assets: [asset] };

test('Android releases update the original Sirum installation', () => {
  assert.equal(applicationId, 'com.jethan44.sirum');
  assert.ok(config.expo.android.versionCode > 10);
  const version = config.expo.version;
  const filename = 'sirum-' + version + '.apk';
  const download = 'https://github.com/Jethan-B4/Project-Sirum/releases/download/v' + version + '/' + filename;
  const candidate = { tag_name: 'v' + version, assets: [{ ...asset, name: filename, browser_download_url: download }] };
  assert.equal(availableApk(candidate, '1.7.0')?.version, version);
  assert.equal(availableApk(candidate, version), null);
});

test('release metadata and the offline changelog agree with the installed version', () => {
  const { version, extra } = configure({ config: config.expo });
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(JSON.parse(read('package.json')).version, version);
  assert.equal(lock.version, version);
  assert.equal(lock.packages[''].version, version);
  assert.equal(extra.releaseNotes, read('docs/changelog-v' + version + '.md').trim());
  assert.equal(extra.releaseNotes.split(/\r?\n/, 1)[0], '# Sirum v' + version);
});

test('release optimization preserves the Room constructor used at WorkManager startup', () => {
  const properties = config.expo.plugins.find(plugin => plugin[0] === 'expo-build-properties');
  assert.match(properties[1].android.extraProguardRules,
    /-keep class androidx\.work\.impl\.WorkDatabase_Impl\s*\{\s*public <init>\(\);\s*\}/);
});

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

test('the updater selects the conventional release filename independently of the Android application ID', () => {
  const packageName = applicationId + '-1.10.0.apk';
  const renamed = { ...asset, name: packageName, browser_download_url: url.replace(name, packageName) };
  assert.throws(() => availableApk({ ...release, assets: [renamed] }, '1.3.0'));
  assert.equal(availableApk({ ...release, assets: [renamed, asset] }, '1.3.0').url, url);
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
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const lock = JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url), 'utf8'));
  for (const version of [pkg.version, lock.version, lock.packages[''].version]) assert.equal(version, expo.version);
  const markdown = await readFile(new URL('../docs/changelog-v' + expo.version + '.md', import.meta.url), 'utf8');
  assert.equal(markdown.split(/\r?\n/, 1)[0], '# Sirum v' + expo.version);
  assert.equal(configure({ config: expo }).extra.releaseNotes, markdown.trim());
});

test('device-specific builds avoid extraction and select the primary ABI with verified universal fallback', () => {
  const original = process.env.SIRUM_ANDROID_ABI;
  try {
    process.env.SIRUM_ANDROID_ABI = 'arm64-v8a';
    const properties = configure({ config: config.expo }).plugins.find(plugin => plugin[0] === 'expo-build-properties')[1].android;
    assert.deepEqual(properties.buildArchs, ['arm64-v8a']);
    assert.equal(properties.useLegacyPackaging, false);
    const arm = { ...asset, name: name.replace('.apk','-arm64-v8a.apk'), browser_download_url: url.replace('.apk','-arm64-v8a.apk') };
    const both = { ...release, assets: [asset, arm] };
    assert.equal(availableApk(both, '1.7.0', ['arm64-v8a','armeabi-v7a']).url, arm.browser_download_url);
    assert.equal(availableApk(both, '1.7.0', ['x86_64']).url, url);
    assert.equal(availableApk(release, '1.7.0', ['arm64-v8a']).url, url);
    delete process.env.SIRUM_ANDROID_ABI;
    const universal = configure({ config: config.expo }).plugins.find(plugin => plugin[0] === 'expo-build-properties')[1].android;
    assert.deepEqual(universal.buildArchs, ['armeabi-v7a', 'arm64-v8a', 'x86', 'x86_64']);
    assert.equal(universal.useLegacyPackaging, true);
    process.env.SIRUM_ANDROID_ABI = 'invalid';
    assert.throws(() => configure({ config: config.expo }), /Unsupported Android ABI/);
    arm.digest = null;
    assert.throws(() => availableApk(both, '1.7.0', ['arm64-v8a']));
  } finally {
    if (original == null) delete process.env.SIRUM_ANDROID_ABI;
    else process.env.SIRUM_ANDROID_ABI = original;
  }
});
