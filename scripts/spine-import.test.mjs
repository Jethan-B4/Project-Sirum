import test from 'node:test';
import assert from 'node:assert/strict';
import { strToU8, zipSync } from 'fflate';
import { zipDirectory } from '../src/formats/epub/zipDirectory.ts';
import { indexEpub } from '../src/formats/epub/packageIndex.ts';
import { shouldTurn } from '../src/features/reader/swipe.ts';
import { extractChapterHtml } from '../src/formats/epub/chapterHtml.ts';
import { resumePosition } from '../src/features/reader/resume.ts';
import { searchBook } from '../src/features/reader/searchBook.ts';

const container = strToU8('<container><rootfiles><rootfile full-path="OPS/main.opf"/></rootfiles></container>');
const pkg = strToU8('<package><metadata><title>Example</title></metadata><manifest>' +
  '<item id="one" href="1.html" media-type="application/xhtml+xml"/><item id="two" href="2.html" media-type="application/xhtml+xml"/>' +
  '<item id="nav" href="nav.xhtml" properties="nav"/><item id="art" href="cover.png" properties="cover-image"/>' +
  '</manifest><spine><itemref idref="one"/><itemref idref="two"/><itemref linear="no" idref="nav"/></spine></package>');
const fixture = () => zipSync({
  'META-INF/container.xml': container, 'OPS/main.opf': pkg,
  'OPS/nav.xhtml': strToU8('<nav><a href="2.html#id">Second <em>chapter</em></a></nav>'),
  'OPS/cover.png': new Uint8Array([32, 5, 55]),
  'OPS/1.html': strToU8('<p>some text</p>'), 'OPS/2.html': strToU8('<p>🌙 café needle</p>'),
  'OPS/unused.jpg': [new Uint8Array(2000000), { level: 0 }],
});
const open = bytes => zipDirectory(bytes.length, async (p, n) => bytes.subarray(p, p+n));

test('EPUB import reads the directory, package, cover and navigation only', async () => {
  const bytes = fixture();
  let read = 0;
  const archive = await zipDirectory(bytes.length, async (p, n) => {
    read += n;
    return bytes.subarray(p, p+n);
  });
  const opened = [];
  const book = await indexEpub({ ...archive, get(name) { opened.push(name); return archive.get(name); } }, {});
  assert.equal(book.title, 'Example');
  assert.deepEqual([...book.coverData], [32, 5, 55]);
  assert.equal(book.chapters.length, 2);
  assert.equal(book.chapters[1].title, 'Second chapter');
  assert.equal(book.chapters[0].text, '');
  assert.ok(read < 70000);
  assert.ok(!opened.some(name => /html$/.test(name) && !name.endsWith('nav.xhtml')));
  const rows = book.chapters.map(ch => ({ chapter_index: ch.index, char_count: ch.charCount, start_offset: ch.startOffset }));
  const results = [];
  await searchBook(rows, 'needle', async i => extractChapterHtml(new TextDecoder().decode(await archive.get('OPS/' + book.chapters[i].sourceHref))).text,
    () => false, hits => results.push(...hits));
  assert.equal(results[0].chapterIndex, 1);
  assert.equal(results[0].chapterOffset, '🌙 café '.length);
  const saved = { chapter_index: 1, char_offset: rows[1].start_offset + results[0].chapterOffset };
  assert.equal(resumePosition(rows, saved).offset, results[0].chapterOffset);
});

test('damaged or unsupported archives fail safely without expanding skipped entries', async () => {
  const archive = fixture();
  const zip = await open(archive);
  const entry = zip.entries.get('OPS/unused.jpg');
  archive[entry.at + 2000] ^= 1;
  assert.equal((await indexEpub(zip, {})).title, 'Example');
  await assert.rejects(zip.get('OPS/unused.jpg'), /archive rejected/i);
  await assert.rejects(open(archive.subarray(0, -1)), /archive rejected/i);
  await assert.rejects(open(zipSync({ '../x': strToU8('invalid') })), /escapes/);
  const forged = fixture();
  const tail = new DataView(forged.buffer);
  tail.setUint32(tail.getUint32(forged.length - 6, true) + 24, 1, true);
  await assert.rejects((await open(forged)).get('META-INF/container.xml'), /archive rejected/i);
});

test('metadata-only import still rejects DRM and unknown XML declarations', async () => {
  const drm = zipSync({ 'META-INF/container.xml': container, 'OPS/main.opf': pkg,
    'META-INF/encryption.xml': strToU8('<EncryptionMethod Algorithm="unsupported"/>') });
  await assert.rejects(indexEpub(await open(drm), {}), /DRM/);
  await assert.rejects(indexEpub(await open(zipSync({
    'META-INF/container.xml': strToU8('<!DOCTYPE a><container/>'),
  })), {}), /DOCTYPE/);
});

test('chapter gestures distinguish quick flicks, diagonal scrolling, reversals and cancellation', () => {
  assert.equal(shouldTurn(400, -22, 3, -650, false), true);
  assert.equal(shouldTurn(400, 88, 2, 30, false), true);
  assert.equal(shouldTurn(400, 9, 0, 1300, false), false);
  assert.equal(shouldTurn(400, -100, -90, -800, false), false);
  assert.equal(shouldTurn(400, -120, 0, 800, false), false);
  assert.equal(shouldTurn(400, -120, 0, -800, true), false);
});
