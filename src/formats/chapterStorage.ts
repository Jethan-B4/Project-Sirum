import { File } from 'expo-file-system';
import * as FS from 'expo-file-system/legacy';
import { maxChapterBytes, packChapter, unpackChapter } from './chapterCompression';

export async function readChapterFile(uri: string) {
  if (new File(uri).exists) {
    try { return await FS.readAsStringAsync(uri); }
    catch (error) { if (!new File(uri + '.gz').exists) throw error; }
  }
  const compressed = new File(uri + '.gz');
  return unpackChapter(await compressed.bytes());
}

export async function writeChapterFile(uri: string, text: string) {
  const packed = packChapter(text);
  if (!packed) return FS.writeAsStringAsync(uri, text);
  const file = new File(uri + '.gz');
  file.create();
  await file.write(packed);
}

// Only compact private, derived chapter files. Verify the read-back before replacing a plain file.
export async function compactChapters(dir: string) {
  if (!FS.documentDirectory || !dir.startsWith(FS.documentDirectory + 'books/') ||
    !/^[\da-f-]+\/chapters$/i.test(dir.slice((FS.documentDirectory + 'books/').length))) return 0;
  let saved = 0;
  let lastYield = Date.now();
  for (const name of await FS.readDirectoryAsync(dir)) {
    if (!/^\d{4,}\.(?:txt|presentation-v\d+\.json)$/.test(name)) continue;
    const plain = new File(dir, name);
    const size = plain.size;
    if (size <= 4096 || size > maxChapterBytes) continue;
    const text = await plain.text();
    const packed = packChapter(text);
    if (packed) {
      const target = new File(plain.uri + '.gz');
      const temp = new File(target.uri + '.tmp');
      try {
        temp.create({ overwrite: true });
        await temp.write(packed);
        if (unpackChapter(await temp.bytes()) !== text) throw new Error('Chapter verification failed');
        if (!target.exists) await temp.move(target);
        else if (unpackChapter(await target.bytes()) !== text) throw new Error('Conflicting chapter data');
        plain.delete();
        saved += size - packed.length;
      } finally {
        // File.move changes the instance URI. Only clean up the original staging name.
        await FS.deleteAsync(target.uri + '.tmp', { idempotent: true }).catch(() => {});
      }
    }
    if (Date.now() - lastYield > 16) {
      await new Promise(resolve => setTimeout(resolve, 0));
      lastYield = Date.now();
    }
  }
  return saved;
}
