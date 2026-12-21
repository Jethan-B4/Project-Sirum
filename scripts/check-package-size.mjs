import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { inspectUniversalApk } from './android-package.mjs';

const limit = 100_000_000;
const extensions = new Set(['.aab', '.apk', '.ipa']);
const files = process.argv.slice(2);

function collect(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) collect(path);
    else if (extensions.has(extname(path))) files.push(path);
  }
}

if (files[0] === '--eas') {
  if (process.env.EAS_BUILD_PROFILE !== 'production') process.exit(0);
  files.pop();
  if (process.env.EAS_BUILD_PLATFORM === 'android') {
    collect('android/app/build/outputs/bundle/release');
    collect('android/app/build/outputs/apk/release');
    if (files.length !== 1 || extname(files[0]) !== '.apk') {
      throw new Error('Android production must build one universal APK.');
    }
  } else {
    collect('ios/build');
    collect('build');
    files.push(...readdirSync('.').filter((name) => extname(name) === '.ipa'));
  }
}

if (!files.length) throw new Error('Provide the release AAB, APK or IPA to measure.');
for (const file of files) {
  const stat = statSync(file);
  if (!stat.isFile() || !extensions.has(extname(file).toLowerCase()) || !stat.size) {
    throw new Error('Expected a nonempty release package at ' + file);
  }
  console.log(file + ' weighs ' + stat.size.toLocaleString('en-US') + ' bytes.');
  if (stat.size > limit) throw new Error('Release package exceeds the 100 MB limit.');
  if (extname(file) === '.apk') {
    const sizes = inspectUniversalApk(readFileSync(file));
    for (const [abi, bytes] of Object.entries(sizes)) {
      console.log(`${abi} APK plus extracted libraries: ${(bytes / 1e6).toFixed(2)} MB before Android compilation.`);
    }
    if (Math.max(...Object.values(sizes)) > 50_000_000) {
      console.warn('Above the 50 MB installation goal. Measure App installation on Android.');
    }
  }
}
