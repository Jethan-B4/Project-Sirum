import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { strToU8, zipSync } from 'fflate';
import { createHash } from 'node:crypto';

export const FileMode = { ReadOnly: 'read' };
export const cacheDirectory = 'file:///cache/';
export const documentDirectory = 'file:///files/';
const data = new Map();
const closed = [];
const changes = [];
const unlinked = [];
let seekUnavailable = false;
export class File {
  constructor(...path) { this.uri = path.join('/'); }
  get exists() { return data.has(this.uri); }
  async bytes() { return data.get(this.uri); }
  text() { return new TextDecoder().decode(data.get(this.uri)); }
  async digest() { return createHash('sha256').update(data.get(this.uri)).digest('hex'); }
  create() {}
  async write(bytes) { data.set(this.uri, bytes); }
  delete() { data.delete(this.uri); }
  open(mode) {
    assert.equal(mode, 'read');
    if (seekUnavailable && this.uri.startsWith('content:')) throw new Error('Cannot seek');
    const bytes = data.get(this.uri);
    return { size: bytes.length, offset: 0, close: () => closed.push(this.uri),
      async readBytes(n) {
        await new Promise(resolve => setImmediate(resolve));
        const begin = this.offset;
        this.offset += n;
        return bytes.subarray(begin, begin+n);
      } };
  }
}
export class Directory { get size() { return 100; } }
export const makeDirectoryAsync = async () => {};
export const deleteAsync = async uri => { unlinked.push(uri); };
let stored;
let legacy = 'First';
export const chapters = { list: async () => [{ chapter_index: 0, source_href: 'a.xhtml' }] };
export const access = { retainBook: async () => true };
export const releaseUnusedBook = async () => {};
export const readChapterFile = async () => legacy;
export const getDb = async () => ({
  async getFirstAsync() { return stored; },
  async runAsync(...params) { changes.push(params); return { changes: 1 }; },
});
const pdfRenders = [];
export const requireOptionalNativeModule = () => ({
  pdfPageContent: async (_, index, links) => {
    if (index === 2) throw Error('Damaged text layer');
    if (index === 3) return {};
    const area = { top: 0.5, bottom: 0.6, left: 0.1, right: 0.8 };
    return { text: '  Page\r\n' + index, links: links ? [
      { ...area, href: 'https://example.com' }, { ...area, href: '1' },
      { ...area, href: 'file:///local' }, { ...area, href: 'javascript:test' },
      { ...area, href: '0', right: 1.1 },
    ] : [] };
  },
  pdfPageCount: async uri => uri.includes('invalid') ? 0 : 12,
  renderPdfPage: async (_, index, file) => {
    pdfRenders.push(index);
    data.set(file, new Uint8Array(3));
    return { width: 800, height: 1000 };
  },
});
const mocks = ['expo', 'expo-file-system','expo-file-system/legacy','@/db/client','@/db/repositories/chapters',
  '../library/bookAccess','../library/importer','@/formats/chapterStorage'];
const hook = registerHooks({ resolve(name, context, next) {
  if (mocks.includes(name)) return { url: import.meta.url, shortCircuit: true };
  if (name.startsWith('@/')) return next(new URL('../src/' + name.slice(2) + '.ts', import.meta.url).href, context);
  if (name.startsWith('.') && !context.parentURL?.includes('node_modules') && !name.endsWith('.ts')) return next(name + '.ts', context);
  return next(name, context);
}});
let sourceBook, linkPrivateCopy, retireExtraction;
test.before(async () => {
  ({ sourceBook } = await import('../src/formats/sourceBook.ts'));
  ({ linkPrivateCopy, retireExtraction } = await import('../src/features/settings/reduceStorage.ts'));
});

const book = zipSync({
  'META-INF/container.xml': strToU8('<container><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>'),
  'OPS/a.xhtml': strToU8('<html><body><p>First</p><img src="art.png"></body></html>'),
  'OPS/b.xhtml': strToU8('<p>Second</p>'),
  'OPS/art.png': new Uint8Array([1,2,3,4]),
});
const id = '00000000-0000-0000-0000-000000000012';
const root = documentDirectory + 'books/' + id;
const uri = 'content://provider/book';
const hash = createHash('sha256').update(book).digest('hex');
const doc = { id, local_uri: uri, format: 'epub', content_hash: hash };
data.set(uri, book);

test('concurrent archive reads seek independently and only viewing a page caches its image', async () => {
  const reader = sourceBook(doc);
  const [first, second] = await Promise.all([reader.read('a.xhtml', false), reader.read('b.xhtml')]);
  assert.equal(first.text, 'First');
  assert.equal(second.text, 'Second');
  assert.equal(data.size, 1);
  const rendered = await reader.read('a.xhtml');
  const image = reader.dir + '/' + rendered.navigation.images[0].file;
  assert.deepEqual([...data.get(image)], [1,2,3,4]);
  reader.close();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(closed, [uri]);
  assert.ok(unlinked.includes(reader.dir));
});

test('changed linked files cannot silently replace the document for saved highlights', async () => {
  const reader = sourceBook({ ...doc, content_hash: '0'.repeat(64) });
  await assert.rejects(reader.read('a.xhtml'), /changed/);
  reader.close();
});

test('legacy storage retains mismatched text and only removes a verified private duplicate', async () => {
  const privatePath = root + '/original.epub';
  data.set(privatePath, book);
  stored = { ...doc, local_uri: privatePath, text_dir: root + '/chapters', chapter_count: 1 };
  legacy = 'Different';
  assert.equal(await retireExtraction(stored, () => {}), null);
  assert.equal(changes.length, 0);
  assert.ok(!unlinked.includes(stored.text_dir));
  assert.equal(await linkPrivateCopy(uri, () => {}), false);
  assert.ok(data.has(privatePath));
  legacy = 'First';
  assert.equal(await linkPrivateCopy(uri, () => {}), true);
  assert.ok(unlinked.includes(stored.text_dir));
  assert.equal(changes[0][1], root + '/source');
  assert.equal(changes[1][1], uri);
  assert.ok(!data.has(privatePath));
  assert.ok(data.has(uri));
});
test('a streamable EPUB without reader seek access keeps its private original', async () => {
  const privatePath = root + '/original.epub';
  data.set(privatePath, book);
  stored = { ...doc, local_uri: privatePath, text_dir: root + '/source', chapter_count: 1 };
  const before = changes.length;
  seekUnavailable = true;
  try {
    await assert.rejects(linkPrivateCopy(uri, () => {}), /Cannot seek/);
    assert.equal(changes.length, before);
    assert.ok(data.has(privatePath));
  } finally { seekUnavailable = false; }
});
test.after(() => hook.deregister());

test('PDF indexes use stable page offsets and only render requested pages with bounded caching', async () => {
  const { importPdf, pdfPageCount } = await import('../src/formats/pdf.ts');
  await assert.rejects(pdfPageCount('file:///invalid.pdf'), /unlocked/);
  const uri = 'file:///valid.pdf';
  const book = importPdf(await pdfPageCount(uri), { title: 'Letters', contentHash: 'a'.repeat(64), sizeBytes: 123 });
  assert.equal(book.charCount, 12);
  assert.equal(book.chapters[3].title, 'Page 4');
  assert.equal(book.chapters[3].startOffset, 3);
  const reader = sourceBook({ id: 'pdf', format: 'pdf', local_uri: uri });
  assert.equal((await reader.read('1', false)).text, 'Page\n1');
  assert.deepEqual(pdfRenders, []);
  const first = await reader.read('0');
  assert.equal(first.navigation.images[0].alt, 'Page 1');
  assert.equal(first.navigation.images[0].aspect, 0.8);
  assert.equal(first.text, 'Page\n0');
  assert.deepEqual(first.navigation.pdfLinks.map(area => area.href), ['https://example.com', '1']);
  await assert.rejects(reader.read('2', false), /Damaged/);
  await reader.read('0');
  assert.deepEqual(pdfRenders, [0]);
  for (let i = 1; i < 12; i++) {
    const page = await reader.read(String(i));
    if (i === 2 || i === 3) {
      assert.equal(page.navigation.pdfTextAvailable, false);
      assert.equal(page.navigation.images[0].alt, 'Page ' + (i + 1));
    }
  }
  assert.equal(unlinked.filter(uri => uri.startsWith(reader.dir + '/')).length, 7);
  assert.ok(!unlinked.includes(reader.dir + '/page-0.jpg'));
  reader.close();
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(unlinked.includes(reader.dir));
});

test('linked Markdown and TXT share reader and search offsets without extracted copies', async () => {
  const { importTxt } = await import('../src/formats/txt/importTxt.ts');
  const raw = '# Notes\r\n\r\n- **Café** at dawn\n- [Go](https://example.org)\n- ![Map](file:///local.png)';
  for (const format of ['md', 'txt']) {
    const local_uri = 'content://provider/notes.' + format;
    const bytes = strToU8(raw);
    const contentHash = createHash('sha256').update(bytes).digest('hex');
    data.set(local_uri, bytes);
    const before = data.size;
    const index = importTxt({ title: 'Notes', contentHash, sizeBytes: bytes.length }, format);
    assert.equal(index.format, format);
    assert.equal(index.chapters.length, 1);
    assert.equal(index.chapters[0].text, '');
    const reader = sourceBook({ id, local_uri, format, content_hash: contentHash });
    const { text, navigation } = await reader.read(null);
    if (format === 'md') {
      assert.equal(text, 'Notes\nCafé at dawn\nGo\nMap');
      assert.equal(navigation.paragraphs[0].heading, true);
      assert.equal(navigation.links[0].href, 'https://example.org');
      assert.equal(navigation.images.length, 0);
      assert.equal(navigation.paragraphs[1].marker, '•');
    } else assert.equal(text, raw.replaceAll('\r', ''));
    assert.equal((await reader.read(null, false)).text, text);
    reader.close();
    assert.equal(data.size, before);
  }
});
