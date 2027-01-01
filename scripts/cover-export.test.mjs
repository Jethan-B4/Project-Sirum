import assert from 'node:assert/strict';
import test from 'node:test';
import { unzipSync, strToU8, strFromU8 } from 'fflate';
import { XMLParser } from 'fast-xml-parser';
import { coverPackage, textBookEntries } from '../src/formats/epub/coverPackage.ts';
import { epubWriter } from '../src/formats/epub/coverArchive.ts';

test('a permanent cover reuses the image already linked by an EPUB 2 cover page', () => {
  const xml = '<package version="2.0"><metadata><meta name="cover" content="c"/></metadata><manifest><item id="c" href="art/a&amp;b.png" media-type="image/png"/></manifest></package>';
  assert.deepEqual(coverPackage(xml, 'test'), { xml, png: true, href: 'art/a&b.png' });
});

test('a coverless package retains ordered metadata, namespace, spine and inline markup', () => {
  const xml = '<opf:package version="3.0" xmlns:opf="http://www.idpf.org/2007/opf"><opf:metadata><title>A &amp; B</title></opf:metadata><opf:manifest><opf:item id="text" href="body.xhtml"/></opf:manifest><opf:spine><opf:itemref idref="text"/></opf:spine></opf:package>';
  const plan = coverPackage(xml, 'test');
  const pkg = new XMLParser({ ignoreAttributes: false, removeNSPrefix: true }).parse(plan.xml).package;
  assert.equal(pkg.metadata.title, 'A & B');
  assert.equal(pkg.manifest.item[1]['@_properties'], 'cover-image');
  assert.equal(pkg.metadata.meta['@_content'], pkg.manifest.item[1]['@_id']);
  assert.equal(pkg.spine.itemref['@_idref'], 'text');
  assert.equal(pkg.manifest.item[1]['@_href'], plan.href);
});

test('new covers can keep PNG transparency and existing JPEG links keep their required type', () => {
  const xml = '<package version="3.0"><metadata/><manifest><item id="text" href="x.xhtml"/></manifest></package>';
  const fresh = coverPackage(xml, 'first', true);
  assert.equal(fresh.href, 'sirum-cover-first.png');
  assert.match(fresh.xml, /media-type="image\/png"/);
  const text = textBookEntries('A', 'B', 'test', true);
  assert.match(text['book.opf'], /href="cover.png" properties="cover-image" media-type="image\/png"/);
  const existing = textBookEntries('A', 'B', 'test')['book.opf'];
  assert.deepEqual(coverPackage(existing, 'new', true), { xml: existing, href: 'cover.jpg', png: false });
});

test('a TXT cover export is a readable EPUB with a stored first mimetype, image and escaped passage', () => {
  const chunks = [];
  const writer = epubWriter(bytes => chunks.push(bytes));
  const image = Uint8Array.of(255, 216, 255, 217);
  const entries = textBookEntries('A & B', 'x < y\nNext line', 'test');
  for (const [path, content] of Object.entries(entries)) writer.add(path, strToU8(content));
  writer.add('cover.jpg', image, true);
  writer.finish();
  const bytes = Buffer.concat(chunks);
  assert.equal(bytes.readUInt16LE(8), 0);
  assert.equal(bytes.subarray(30, 38).toString(), 'mimetype');
  const files = unzipSync(bytes);
  assert.equal(strFromU8(files.mimetype), 'application/epub+zip');
  assert.deepEqual(files['cover.jpg'], image);
  assert.match(strFromU8(files['text.xhtml']), /x &lt; y<br\/>Next line/);
  assert.match(strFromU8(files['book.opf']), /properties="cover-image"/);
});
