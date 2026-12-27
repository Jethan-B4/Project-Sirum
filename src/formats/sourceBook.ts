import { isLinkedBook } from '@/formats/bookLocation';
import { File } from 'expo-file-system';
import * as FS from 'expo-file-system/legacy';
import { strFromU8 } from 'fflate';
import type { DocumentRow } from '@/db/repositories/documents';
import { readText } from './txt/readText';
import type { ChapterNavigation } from './types';
import { openArchive, packagePath, resolvePath } from './epub/importEpub';
import { extractChapterHtml } from './epub/chapterHtml';
import { emptyAssets, imageAspect, isPublicationAsset } from './epub/publicationAssets';

export const fromSource = (dir?: string | null) => /\/(spine|source)$/.test(dir ?? '');

async function publication(uri: string) {
  const zip = await openArchive(uri);
  try {
    const container = await zip.get('META-INF/container.xml');
    if (!container) throw new Error('Missing EPUB container.');
    const path = packagePath(container);
    const packageDir = path.slice(0, Math.max(0, path.lastIndexOf('/')));
    const assets = emptyAssets();
    const paths = new Map<string, string>();
    let cssBytes = 0;
    for (const [name, entry] of zip.entries) {
      if (!isPublicationAsset(name)) continue;
      const ext = name.slice(name.lastIndexOf('.')).toLowerCase();
      if (ext === '.css') {
        cssBytes += entry.size;
        if (cssBytes <= 4 * 1024 * 1024) assets.css.set(name, strFromU8((await zip.get(name))!));
      } else {
        const file = 'resource-' + paths.size + ext;
        paths.set(file, name);
        if (ext === '.ttf' || ext === '.otf') assets.fonts!.set(name, file);
        else assets.images.set(name, { file });
      }
    }
    return { ...zip, packageDir, assets, paths };
  } catch (error) { zip.close(); throw error; }
}

/** One descriptor per open reader. No extracted chapter text or presentation files.
 * Media uses a per-session cache, never populated by search or the annotations list. */
export function sourceBook(doc: Pick<DocumentRow, 'local_uri' | 'id' | 'format' | 'content_hash'>) {
  const uri = doc.local_uri!;
  const dir = FS.cacheDirectory + 'sirum-media-' + doc.id + '-' + Date.now();
  let opening: ReturnType<typeof publication> | undefined;
  let verified: Promise<void> | undefined;
  let disposed = false;
  let currentPage = 0;
  const pageSizes = new Map<string, number>();
  let media = Promise.resolve();
  const recent: string[][] = [];
  const cached = new Map<string, number>();
  async function verify() {
    if (isLinkedBook(uri) && await new File(uri).digest('SHA-256') !== doc.content_hash) {
      throw new Error('The linked book changed. Import it again.');
    }
  }
  async function read(href: string | null, render = true, absolute = false) {
    await (verified ??= verify());
    if (disposed) throw new Error('Reader closed.');
    if (doc.format === 'txt' || doc.format === 'md') return readText(await new File(uri).bytes(), doc.format);
    if (!href) throw new Error('Missing chapter path.');
    if (doc.format === 'pdf') {
      const index = Number(href);
      if (!Number.isSafeInteger(index) || index < 0) throw new Error('Invalid PDF page.');
      const { pdfPageContent, renderPdfPage } = await import('./pdf');
      // Search and annotation snippets read only the text layer. A malformed
      // annotation or unsupported extractor must never block a fixed page.
      if (!render) return { text: (await pdfPageContent(uri, index, false)).text, navigation: null };
      const content = pdfPageContent(uri, index, true).catch(() => ({ text: '', links: [], supported: false }));
      const file = 'page-' + index + '.jpg';
      const task = media.then(async () => {
        if (disposed) throw new Error('Reader closed.');
        await FS.makeDirectoryAsync(dir, { intermediates: true });
        const target = new File(dir, file);
        if (!cached.has(file) || !target.exists) {
          const { width, height } = await renderPdfPage(uri, index, target.uri);
          pageSizes.set(file, width / height);
        }
        cached.delete(file);
        cached.set(file, target.size);
        // Keep only a small window for the current page, neighbors and slider previews.
        while (cached.size > 5) {
          const oldest = [...cached.keys()].find(name => Math.abs(Number(name.slice(5, -4)) - currentPage) > 1)!;
          await FS.deleteAsync(dir + '/' + oldest, { idempotent: true });
          cached.delete(oldest);
          pageSizes.delete(oldest);
        }
      });
      media = task.catch(() => {});
      await task;
      const { text, links, supported } = await content;
      const navigation: ChapterNavigation = { anchors: [], links: [], pdfLinks: links, pdfTextAvailable: supported,
        images: [{ file, offset: 0, alt: 'Page ' + (index + 1), aspect: pageSizes.get(file) }] };
      return { text, navigation };
    }
    const zip = await (opening ??= publication(uri));
    const path = absolute ? href : resolvePath(zip.packageDir, href);
    const image = zip.assets.images.get(path);
    const bytes = image ? undefined : await zip.get(path);
    if (!image && !bytes) throw new Error('Missing EPUB chapter.');
    const { text, navigation }: { text: string; navigation: ChapterNavigation } = image
      ? { text: '', navigation: { links: [], anchors: [], images: [{ ...image, offset: 0, alt: '' }] } }
      : extractChapterHtml(strFromU8(bytes!), path, zip.assets);
    navigation.packageDir = zip.packageDir;
    if (!render) return { text, navigation };
    const files = new Set((navigation.images ?? []).map(img => img.file));
    if (navigation.bookFont?.file) files.add(navigation.bookFont.file);
    if (files.size) {
      const materialize = media.then(async () => {
        if (disposed) return;
        await FS.makeDirectoryAsync(dir, { intermediates: true });
        for (const file of files) {
          const target = new File(dir, file);
          if (cached.has(file) && target.exists) continue;
          const raw = await zip.get(zip.paths.get(file)!);
          if (!raw) continue;
          if (/\.[ot]tf$/.test(file)) {
            const magic = raw.length >= 12 ? new DataView(raw.buffer, raw.byteOffset).getUint32(0) : 0;
            if (magic !== 0x00010000 && magic !== 0x4f54544f) continue;
          }
          target.create({ overwrite: true });
          await target.write(raw);
          cached.set(file, raw.length);
          const aspect = imageAspect(raw);
          if (aspect && Number.isFinite(aspect)) {
            const item = zip.assets.images.get(zip.paths.get(file)!);
            if (item) item.aspect = aspect;
            for (const img of navigation.images ?? []) if (img.file === file) img.aspect ??= aspect;
          }
        }
        recent.unshift([...files]);
        recent.length = Math.min(4, recent.length);
        const keep = new Set(recent.flat());
        let total = [...cached.values()].reduce((a, b) => a + b, 0);
        for (const [file, size] of cached) {
          if (total <= 6 * 1024 * 1024) break;
          if (keep.has(file)) continue;
          await FS.deleteAsync(dir + '/' + file, { idempotent: true });
          cached.delete(file);
          total -= size;
        }
      });
      media = materialize.catch(() => {});
      await materialize;
    }
    return { text, navigation };
  }
  return { dir, read, focus(index: number) { currentPage = index; }, activate() { disposed = false; }, close() {
    disposed = true;
    void opening?.then(zip => zip.close()).catch(() => {});
    opening = undefined;
    void media.then(async () => {
      if (disposed && (cached.size || doc.format === 'pdf')) await FS.deleteAsync(dir, { idempotent: true });
    }).catch(() => {});
  } };
}
