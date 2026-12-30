import { lexer, walkTokens } from 'marked';
import { headingId } from '../src/components/ui/headingId.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { zipSync } from 'fflate';
import { androidAbis, inspectUniversalApk } from './android-package.mjs';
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
  assert.ok(config.expo.android.versionCode > 16);
  const version = config.expo.version;
  const filename = 'sirum-' + version + '.apk';
  const download = 'https://github.com/Jethan-B4/Project-Sirum/releases/download/v' + version + '/' + filename;
  const candidate = { tag_name: 'v' + version, assets: [{ ...asset, name: filename, browser_download_url: download }] };
  assert.equal(availableApk(candidate, '1.7.0')?.version, version);
  assert.equal(availableApk(candidate, '1.8.0')?.version, version);
  assert.equal(availableApk(candidate, '1.8.1')?.version, version);
  assert.equal(availableApk(candidate, '1.8.2')?.version, version);
  assert.equal(availableApk(candidate, '1.8.3')?.version, version);
  assert.equal(availableApk(candidate, '1.9.0')?.version, version);
  assert.equal(availableApk(candidate, '1.9.1')?.version, version);
  assert.equal(availableApk(candidate, version), null);
});

test('release metadata and the offline changelog agree with the installed version', () => {
  const { version, extra } = configure({ config: config.expo });
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(JSON.parse(read('package.json')).version, version);
  assert.equal(lock.version, version);
  assert.equal(lock.packages[''].version, version);
  assert.equal(extra.readerGuide.split(/\r?\n/)[2], '*Android v' + version + '*');
  assert.equal(extra.releaseNotes, read('docs/changelog-v' + version + '.md').trim());
  assert.equal(extra.releaseNotes.split(/\r?\n/, 1)[0], '# Sirum v' + version);
});

test('release optimization preserves the Room constructor used at WorkManager startup', () => {
  const properties = config.expo.plugins.find(plugin => plugin[0] === 'expo-build-properties');
  assert.match(properties[1].android.extraProguardRules,
    /-keep class androidx\.work\.impl\.WorkDatabase_Impl\s*\{\s*public <init>\(\);\s*\}/);
});

test('release shrinking preserves Expo enum values used across the native bridge', () => {
  const properties = config.expo.plugins.find(plugin => plugin[0] === 'expo-build-properties');
  const rules = properties[1].android.extraProguardRules.split('\n');
  for (const name of ['haptics.arguments.NotificationType', 'haptics.arguments.ImpactStyle',
    'haptics.arguments.HapticType', 'sqlite.SQLAction']) {
    assert.ok(rules.includes(`-keep enum expo.modules.${name} { *; }`), name);
  }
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

test('the updater always requires the signed universal asset, even for releases with legacy variants', () => {
  const arm = { ...asset, name: name.replace('.apk', '-arm64-v8a.apk'), browser_download_url: url.replace('.apk', '-arm64-v8a.apk') };
  const both = { ...release, assets: [arm, asset] };
  assert.equal(availableApk(both, '1.8.0').url, url);
  assert.throws(() => availableApk({ ...release, assets: [arm] }, '1.8.0'));
  assert.throws(() => availableApk({ ...release, assets: [arm, { ...asset, digest: null }] }, '1.8.0'));
});

test('a leftover CPU override cannot change the universal Android release', () => {
  const original = process.env.SIRUM_ANDROID_ABI;
  try {
    process.env.SIRUM_ANDROID_ABI = 'arm64-v8a';
    const android = configure({ config: config.expo }).plugins.find(plugin => plugin[0] === 'expo-build-properties')[1].android;
    assert.deepEqual([...android.buildArchs].sort(), androidAbis);
    assert.equal(android.useLegacyPackaging, true);
    assert.equal(android.enableBundleCompression, true);
    assert.equal(android.enableMinifyInReleaseBuilds, true);
    assert.equal(android.enableShrinkResourcesInReleaseBuilds, true);
  } finally {
    if (original == null) delete process.env.SIRUM_ANDROID_ABI;
    else process.env.SIRUM_ANDROID_ABI = original;
  }
});

test('APK inspection checks every CPU and counts only the selected CPU’s extracted libraries', () => {
  const files = {};
  const libs = ['reactnative', 'hermesvm', 'expo-modules-core', 'expo-sqlite'];
  for (const abi of androidAbis) {
    for (const lib of libs) files[`lib/${abi}/lib${lib}.so`] = new Uint8Array(1024);
  }
  const apk = zipSync(files);
  assert.equal(inspectUniversalApk(apk)['arm64-v8a'], apk.length + libs.length * 1024);
  assert.throws(() => inspectUniversalApk(zipSync(files, { level: 0 })), /uncompressed/);
  const partial = { ...files, 'lib/arm64-v8a/libreader.so': new Uint8Array(128) };
  assert.throws(() => inspectUniversalApk(zipSync(partial)), /libreader.so for armeabi-v7a/);
  delete files['lib/x86/libhermesvm.so'];
  assert.throws(() => inspectUniversalApk(zipSync(files)), /libhermesvm.so for x86/);
  const armOnly = Object.fromEntries(Object.entries(files).filter(([path]) => path.startsWith('lib/arm64-v8a/')));
  assert.throws(() => inspectUniversalApk(zipSync(armOnly)), /Universal APK missing/);
});

test('the offline Reader Guide matches the repository and every local link has a unique heading', () => {
  const { extra } = configure({ config: config.expo });
  const body = readFileSync(new URL('../guide/reader-guide.md', import.meta.url), 'utf8').trim();
  assert.equal(extra.readerGuide, body);
  const headings = lexer(body).filter(t => t.type === 'heading').map(t => headingId(t.text));
  assert.equal(new Set(headings).size, headings.length);
  assert.ok(headings.includes('highlights-and-notes'));
  walkTokens(lexer(body), token => {
    if (token.type === 'link' && token.href.startsWith('#')) assert.ok(headings.includes(token.href.slice(1)), token.href);
    assert.notEqual(token.type, 'html', 'The native guide renderer skips HTML');
  });
});
