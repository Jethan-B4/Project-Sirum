import { File, FileMode } from 'expo-file-system';
import { indexEpub, readPackage } from './packageIndex';
import { zipDirectory, type Archive } from './zipDirectory';

export { resolvePath, packagePath } from './packageIndex';

export async function openArchive(uri: string) {
  const handle = new File(uri).open(FileMode.ReadOnly);
  // Neighbour preloads, search and the reader share this seekable descriptor.
  let pending = Promise.resolve();
  try {
    const zip = await zipDirectory(handle.size ?? 0, (position, count) => {
      const result = pending.then(async () => {
        handle.offset = position;
        const bytes = await handle.readBytes(count);
        if (bytes.length !== count) throw new Error('Incomplete EPUB file.');
        return bytes;
      });
      pending = result.then(() => {}, () => {});
      return result;
    });
    return { ...zip, close: () => handle.close() };
  } catch (error) {
    handle.close();
    throw error;
  }
}

async function withArchive<T>(uri: string, task: (zip: Archive) => Promise<T>) {
  const zip = await openArchive(uri);
  try { return await task(zip); }
  finally { zip.close(); }
}

export function previewEpub(uri: string, canceled: () => boolean) {
  return withArchive(uri, async zip => {
    if (canceled()) return;
    const { title, author, coverData } = await readPackage(zip, 384 * 1024);
    return { title, author, cover: coverData };
  });
}

export function readEpubCover(uri: string) {
  return withArchive(uri, async zip => (await readPackage(zip)).coverData);
}

export function importEpub(uri: string, opts: Parameters<typeof indexEpub>[1]) {
  return withArchive(uri, zip => indexEpub(zip, opts));
}
