import { readChapterFile } from '../chapterStorage';
import { scanEntries } from './archiveEntries';
import * as FS from 'expo-file-system/legacy';
import { strFromU8 } from 'fflate';
import { extractChapterHtml } from './chapterHtml';
import { cacheAsset, emptyAssets, isPublicationAsset, loadAssets, saveAssets } from './publicationAssets';
import type { PublicationAssets } from './publisherStyle';
import { packagePath, resolvePath } from './importEpub';
import { chapterFileStem, PRESENTATION_VERSION, presentationFile, type ChapterNavigation } from '../types';
import type { ChapterRow } from '@/db/repositories/chapters';

const repairs = new Map<string, Promise<ChapterNavigation>>();
let lastPackage: { uri: string; directory: Promise<string> } | undefined;
const preparingAssets = new Map<string, Promise<PublicationAssets>>();

function cachePath(dir: string, index: number) {
  return dir + '/' + presentationFile(index);
}

async function assetsFor(uri: string, dir: string) {
  let work = preparingAssets.get(dir);
  if (!work) {
    work = loadAssets(dir).catch(async () => {
      const assets = await loadAssets(dir, true).catch(() => emptyAssets());
      await scanEntries(uri, (name) => isPublicationAsset(name) && !assets.images.has(name)
        ? (bytes) => cacheAsset(assets, dir, name, bytes) : undefined, () => false);
      await saveAssets(dir, assets);
      return assets;
    }).finally(() => preparingAssets.delete(dir));
    preparingAssets.set(dir, work);
  }
  return work;
}

export async function readSupplement(uri: string, path: string, dir: string) {
  const assets = await assetsFor(uri, dir);
  let result: ReturnType<typeof extractChapterHtml> | undefined;
  await scanEntries(uri, (name) => name === path
    ? (bytes) => { result = extractChapterHtml(strFromU8(bytes), path, assets); } : undefined, () => !!result);
  if (!result || (!result.text && !result.navigation.images?.length)) throw new Error('Linked section is unavailable');
  return result;
}

function packageDirectory(uri: string) {
  if (lastPackage?.uri === uri) return lastPackage.directory;
  const directory = (async () => {
    let opf: string | undefined;
    await scanEntries(uri, name => name === 'META-INF/container.xml'
      ? bytes => { opf = packagePath(bytes); } : undefined, () => !!opf);
    if (!opf) throw new Error('EPUB package could not be located');
    return opf.slice(0, Math.max(0, opf.lastIndexOf('/')));
  })();
  lastPackage = { uri, directory };
  void directory.catch(() => { if (lastPackage?.directory === directory) lastPackage = undefined; });
  return directory;
}

async function repairChapter(uri: string, dir: string, row: ChapterRow) {
  if (!row.source_href) throw new Error('Missing chapter source');
  const [packageDir, assets] = await Promise.all([packageDirectory(uri), assetsFor(uri, dir)]);
  const path = resolvePath(packageDir, row.source_href);
  const image = assets.images.get(path);
  let section: { text: string; navigation: ChapterNavigation } | undefined;
  if (image) {
    section = { text: '', navigation: { links: [], anchors: [], images: [{ ...image, offset: 0, alt: '' }] } };
  } else {
    await scanEntries(uri, name => name === path
      ? bytes => { section = extractChapterHtml(strFromU8(bytes), path, assets); } : undefined, () => !!section);
  }
  const stem = dir + '/' + chapterFileStem(row.chapter_index);
  if (!section || section.text !== await readChapterFile(stem + '.txt')) throw new Error('Chapter offsets changed');
  const navigation = { ...section.navigation, presentationVersion: PRESENTATION_VERSION, packageDir };
  const file = cachePath(dir, row.chapter_index);
  await FS.writeAsStringAsync(file + '.tmp', JSON.stringify(navigation));
  await FS.moveAsync({ from: file + '.tmp', to: file });
  return navigation;
}

export async function chapterNavigation(uri: string, dir: string, rows: ChapterRow[], index: number): Promise<ChapterNavigation> {
  const path = cachePath(dir, index);
  try { return JSON.parse(await readChapterFile(path)); } catch {}
  const pending = repairs.get(path);
  if (pending) return pending;
  const work = repairChapter(uri, dir, rows[index]).catch(async error => {
    const stem = dir + '/' + chapterFileStem(index);
    for (const suffix of ['.presentation-v7.json', '.presentation-v6.json', '.presentation-v5.json', '.presentation-v4.json',
      '.presentation-v3.json', '.presentation-v2.json', '.presentation.json', '.links.json']) {
      try { return JSON.parse(await readChapterFile(stem + suffix)) as ChapterNavigation; } catch {}
    }
    throw error;
  }).finally(() => repairs.delete(path));
  repairs.set(path, work);
  return work;
}
