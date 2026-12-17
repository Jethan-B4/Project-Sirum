import { XMLParser } from 'fast-xml-parser';
import * as fflate from 'fflate';
import * as htmlparser2 from 'htmlparser2';
import { assertNoXmlDoctype, ncxWithoutStandardDtd } from './archiveSafety.ts';
import type { Archive } from './zipDirectory';
import { NORMALIZATION_VERSION } from '../../text/normalize.ts';
import type { Chapter, ImportedBook } from '../types';

export function resolvePath(baseDir: string, relativePath: string): string {
  const raw = relativePath.split('#')[0].split('?')[0];
  let clean = raw;
  try { clean = decodeURIComponent(raw.replace(/%(?![a-f\d]{2})/gi, '%25')); }
  catch { /* Some publishers store a literal percent-encoded-looking filename. */ }
  const combined = baseDir ? `${baseDir}/${clean}` : clean;
  const parts = combined.split('/');
  const stack: string[] = [];
  for (const part of parts) {
    if (part === '.' || !part) continue;
    if (part === '..') {
      stack.pop();
    } else {
      stack.push(part);
    }
  }
  return stack.join('/');
}

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  processEntities: false,
});

function parseXml(xml: string) {
  assertNoXmlDoctype(xml);
  return xmlParser.parse(xml);
}

export function packagePath(containerBytes: Uint8Array): string {
  const containerXml = fflate.strFromU8(containerBytes);
  const containerObj = parseXml(containerXml);
  const rootfiles = containerObj?.container?.rootfiles?.rootfile;
  const rootfileList = Array.isArray(rootfiles) ? rootfiles : [rootfiles];
  const mainRootfile = rootfileList.find(
    (rf: any) => rf?.['@_media-type'] === 'application/oebps-package+xml' || rf?.['@_full-path']
  );
  return (mainRootfile?.['@_full-path'] || 'OEBPS/content.opf')
    .replace(/^\.\//, '')
    .replace(/^\//, '');
}

function packageInfo(entry: (name: string) => Uint8Array | undefined) {
  // 1. Check for DRM
  const encryptionBytes = entry('META-INF/encryption.xml');
  if (encryptionBytes) {
    const encXml = fflate.strFromU8(encryptionBytes);
    // Font obfuscation algorithms are standard and allowed. Other encryption = DRM.
    const hasDrm = /<(?:\w+:)?EncryptionMethod[^>]+Algorithm=["']([^"']+)["']/gi;
    let match: RegExpExecArray | null;
    while ((match = hasDrm.exec(encXml)) !== null) {
      const algo = match[1];
      if (
        algo !== 'http://www.idpf.org/2008/embedding' &&
        algo !== 'http://ns.adobe.com/pdf/enc/digital/1.0/'
      ) {
        throw new Error('This EPUB is protected by DRM and cannot be read.');
      }
    }
  }

  // 2. Find package document from META-INF/container.xml
  const containerBytes = entry('META-INF/container.xml');
  if (!containerBytes) {
    throw new Error('Invalid EPUB: META-INF/container.xml is missing.');
  }
  const opfPath = packagePath(containerBytes);
  const opfBytes = entry(opfPath);
  if (!opfBytes) {
    throw new Error(`Invalid EPUB: package document at "${opfPath}" not found.`);
  }

  const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/')) : '';
  const opfXml = fflate.strFromU8(opfBytes);
  const opfObj = parseXml(opfXml);
  const pkg = opfObj?.package;
  if (!pkg) {
    throw new Error('Invalid EPUB: <package> element missing in OPF.');
  }

  // 3. Check for fixed-layout
  const metadata = pkg.metadata || {};
  const metaList = Array.isArray(metadata.meta) ? metadata.meta : metadata.meta ? [metadata.meta] : [];
  for (const m of metaList) {
    if (m?.['@_property'] === 'rendition:layout' && m?.['#text'] === 'pre-paginated') {
      throw new Error('Fixed-layout (pre-paginated) EPUBs are not supported yet.');
    }
  }

  // 5. Parse manifest
  const manifestItems = pkg.manifest?.item;
  const manifestList: any[] = Array.isArray(manifestItems)
    ? manifestItems
    : manifestItems
      ? [manifestItems]
      : [];

  const manifestById = new Map<string, { href: string; mediaType: string; properties?: string }>();
  for (const it of manifestList) {
    if (it?.['@_id'] && it?.['@_href']) {
      manifestById.set(it['@_id'], {
        href: it['@_href'],
        mediaType: it['@_media-type'] || '',
        properties: it['@_properties'] || '',
      });
    }
  }

  // 6. Find cover image
  let coverHref: string | undefined;

  // EPUB 3 cover-image property
  for (const [, item] of manifestById) {
    if (item.properties?.includes('cover-image')) {
      coverHref = item.href;
      break;
    }
  }

  // EPUB 2 meta name="cover"
  if (!coverHref) {
    for (const m of metaList) {
      if (m?.['@_name'] === 'cover' && m?.['@_content']) {
        const item = manifestById.get(m['@_content']);
        if (item) {
          coverHref = item.href;
          break;
        }
      }
    }
  }

  // Manifest item id="cover" or id="cover-image"
  if (!coverHref) {
    const candidate = manifestById.get('cover') || manifestById.get('cover-image');
    if (candidate && candidate.mediaType.startsWith('image/')) {
      coverHref = candidate.href;
    }
  }

  const coverPath = coverHref ? resolvePath(opfDir, coverHref) : undefined;
  return { opfDir, pkg, metadata, manifestById, coverPath };
}

function metadataText(raw: unknown): string | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const text = value && typeof value === 'object' && '#text' in value ? value['#text'] : value;
  return typeof text === 'string' ? text.trim() || undefined : undefined;
}

export async function readPackage(zip: Archive, coverLimit = 8 * 1024 * 1024) {
  const container = await zip.get('META-INF/container.xml');
  if (!container) throw new Error('Missing EPUB container.');
  const path = packagePath(container);
  const opf = await zip.get(path);
  const encryption = await zip.get('META-INF/encryption.xml');
  const info = packageInfo(name => name === path ? opf : name === 'META-INF/container.xml' ? container :
    name === 'META-INF/encryption.xml' ? encryption : undefined);
  const cover = info.coverPath;
  const coverData = cover && (zip.entries.get(cover)?.size ?? Infinity) <= coverLimit ? await zip.get(cover) : undefined;
  const { metadata } = info;
  return { ...info, coverData, title: metadataText(metadata.title), author: metadataText(metadata.creator) };
}

export async function indexEpub(zip: Archive, opts: { title: string; contentHash: string; sizeBytes: number }): Promise<ImportedBook> {
  const { opfDir, pkg, manifestById, title, author, coverData } = await readPackage(zip);
  // 7. Parse Table of Contents
  const tocMap = new Map<string, string>(); // resolved spine href -> TOC title

  // Look for EPUB 3 nav document
  let navHref: string | undefined;
  for (const [, item] of manifestById) {
    if (item.properties?.includes('nav')) {
      navHref = item.href;
      break;
    }
  }

  if (navHref) {
    const navPath = resolvePath(opfDir, navHref);
    const navBytes = await zip.get(navPath);
    if (navBytes) {
      const navHtml = fflate.strFromU8(navBytes);
      const navDir = navPath.includes('/') ? navPath.slice(0, navPath.lastIndexOf('/')) : '';
      let target = '', label = '';
      const navParser = new htmlparser2.Parser({
        onopentag(name, attrs) {
          if (name === 'a' && attrs.href) {
            target = resolvePath(navDir, attrs.href);
            label = '';
          }
        },
        ontext(text) { if (target) label += text; },
        onclosetag(name) {
          if (name !== 'a') return;
          if (target && label.trim() && !tocMap.has(target)) tocMap.set(target, label.trim());
          target = '';
        },
      });
      navParser.write(navHtml);
      navParser.end();
    }
  }

  // Look for EPUB 2 NCX
  const spineTocId = pkg.spine?.['@_toc'];
  let ncxHref: string | undefined;
  if (spineTocId) {
    ncxHref = manifestById.get(spineTocId)?.href;
  }
  if (!ncxHref) {
    for (const [, item] of manifestById) {
      if (item.mediaType === 'application/x-dtbncx+xml') {
        ncxHref = item.href;
        break;
      }
    }
  }

  if (ncxHref) {
    const ncxPath = resolvePath(opfDir, ncxHref);
    const ncxBytes = await zip.get(ncxPath);
    if (ncxBytes) {
      const ncxXml = fflate.strFromU8(ncxBytes);
      const ncxObj = parseXml(ncxWithoutStandardDtd(ncxXml));
      const ncxDir = ncxPath.includes('/') ? ncxPath.slice(0, ncxPath.lastIndexOf('/')) : '';
      const extractNavPoints = (points: any) => {
        if (!points) return;
        const list = Array.isArray(points) ? points : [points];
        for (const p of list) {
          const src = p?.content?.['@_src'];
          const label = p?.navLabel?.text;
          if (src && label && typeof label === 'string') {
            const target = resolvePath(ncxDir, src);
            if (!tocMap.has(target)) {
              tocMap.set(target, label.trim());
            }
          }
          if (p?.navPoint) {
            extractNavPoints(p.navPoint);
          }
        }
      };
      extractNavPoints(ncxObj?.ncx?.navMap?.navPoint);
    }
  }

  // 8. Spine items extraction
  const itemrefs = pkg.spine?.itemref;
  const spineList: any[] = Array.isArray(itemrefs) ? itemrefs : itemrefs ? [itemrefs] : [];

  const chapters: Chapter[] = [];
  let currentOffset = 0;
  for (const ref of spineList) {
    if (ref?.['@_linear'] === 'no') continue;
    const item = manifestById.get(ref?.['@_idref']);
    if (!item) continue;
    const path = resolvePath(opfDir, item.href);
    const entry = zip.entries.get(path);
    if (!entry || !entry.size) continue;
    const image = /\.(?:png|jpe?g|gif|webp|avif|svg)$/i.test(path);
    if (!image && !/html|xml|text\/plain/i.test(item.mediaType) && !/\.x?html?$/i.test(path)) continue;
    // A UTF-8 source byte range reserves space for exact UTF-16 offsets without
    // decoding the section. A separator keeps empty/image sections addressable.
    const charCount = image ? 1 : entry.size + 1;
    const index = chapters.length;
    chapters.push({ index, title: tocMap.get(path) || 'Section ' + (index + 1),
      sourceHref: item.href, startOffset: currentOffset, charCount, text: '' });
    currentOffset += charCount;
  }
  if (!chapters.length) throw new Error('No readable sections found in this EPUB.');
  return { ...opts, format: 'epub', title: title ?? opts.title, author, coverData,
    normalizationVersion: NORMALIZATION_VERSION, chapters, charCount: currentOffset };
}
