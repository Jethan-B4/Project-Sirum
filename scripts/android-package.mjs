import { unzipSync } from 'fflate';

export const androidAbis = ['arm64-v8a', 'armeabi-v7a', 'x86', 'x86_64'];

// Read the ZIP directory without inflating a second copy of the app in memory.
// Android keeps the whole APK and extracts the libraries for the selected CPU.
// Compilation, filesystem overhead, user data and cache are measured on device.
export function inspectUniversalApk(bytes) {
  const libraries = new Map(androidAbis.map(abi => [abi, new Map()]));
  // Sirum ships the same native modules for every supported CPU. Check the
  // full set as well as core libraries that must never disappear altogether.
  const required = new Set(['libreactnative.so', 'libhermesvm.so', 'libexpo-modules-core.so', 'libexpo-sqlite.so']);
  unzipSync(bytes, { filter({ name, originalSize, compression }) {
    const match = /^lib\/([^/]+)\/([^/]+\.so)$/.exec(name);
    if (match) {
      const [, abi, lib] = match;
      const group = libraries.get(abi);
      if (!group || group.has(lib) || !originalSize || compression !== 8) {
        throw new Error('Unexpected, duplicate, empty or uncompressed Android library: ' + name);
      }
      required.add(lib);
      group.set(lib, originalSize);
    }
    return false;
  } });
  const sizes = {};
  for (const [abi, group] of libraries) {
    for (const lib of required) {
      if (!group.has(lib)) throw new Error(`Universal APK missing ${lib} for ${abi}.`);
    }
    sizes[abi] = bytes.length + [...group.values()].reduce((sum, size) => sum + size, 0);
  }
  return sizes;
}
