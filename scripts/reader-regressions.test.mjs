import assert from 'node:assert/strict';
import test from 'node:test';
import { dragCharacter, caretOnLine, characterSelection, heldPassage, measuredLine, noteMarkers } from '../src/features/reader/textSelection.ts';

test('handles select inside a word in either direction and preserve grapheme clusters', () => {
  const text = 'shelf e\u0301 👩🏽‍💻';
  assert.equal(text.slice(...Object.values(characterSelection(text, 3, 1))), 'hel');
  assert.deepEqual(characterSelection(text, 2, 2), { start: 2, end: 3 });
  assert.equal(text.slice(...Object.values(characterSelection(text, 7, 6))), 'e\u0301');
  assert.equal(text.slice(...Object.values(characterSelection(text, 10, text.length - 1))), '👩🏽‍💻');
  const line = measuredLine({ offset: 0, length: 3, prefix: 0, x: 4, width: 20 }, 'Wil',
    new Map([['W', 14], ['i', 2], ['l', 4]]));
  assert.equal(caretOnLine(line, 18), 1);
  assert.equal(caretOnLine(line, 20), 2);
  assert.equal(caretOnLine(line, 24), 3);
});

test('a continuous hold keeps its first word through forward and backward drags', () => {
  const text = 'first word\nlast 😊';
  assert.deepEqual(heldPassage(text, 7, 7), { start: 6, end: 10 });
  assert.deepEqual(heldPassage(text, 7, 12), { start: 6, end: 15 });
  assert.deepEqual(heldPassage(text, 7, 2), { start: 0, end: 10 });
  assert.deepEqual(heldPassage(text, 7, 17), { start: 6, end: 18 });
});

test('book typography resolves the body face relative to its stylesheet without changing offsets', async () => {
  const { extractChapterHtml } = await import('../src/formats/epub/chapterHtml.ts');
  const assets = { css: new Map([['OPS/css/main.css',
    '@font-face {font-family: Body; src:url(../fonts/Body.ttf)} body{font-family:"Body", serif} h1{font-family:sans-serif}']]),
    fonts: new Map([['OPS/fonts/Body.ttf', 'font-0.ttf']]), images: new Map() };
  const html = '<link rel="stylesheet" href="../css/main.css"><body><h1>Title</h1><p id="here">Normal prose.</p></body>';
  const result = extractChapterHtml(html, 'OPS/text/ch.xhtml', assets);
  assert.deepEqual(result.navigation.bookFont, { families: ['body', 'serif'], file: 'font-0.ttf' });
  assert.equal(result.text, 'Title\nNormal prose.');
  assert.equal(result.text.slice(result.navigation.anchors[0][1]), 'Normal prose.');
});
import { chunkChapter, findChunkForOffset, paragraphRows, plainParagraphs } from '../src/text/chunk.ts';
import { resumePosition } from '../src/features/reader/resume.ts';
import { bookSliderDestination, pagedSliderDestination, chapterTurnDestination, displayPercent, pageLayout, passageScrollEnd, visibleReadingOffset, progressLabel } from '../src/text/position.ts';
import { formatBytes } from '../src/lib/formatBytes.ts';

test('a chapter scrub stays in its chapter and a whole-book scrub lands on the matching local page', () => {
  assert.deepEqual(pagedSliderDestination(50, 7, 9, []), { index: 7, page: 5, fraction: 0.5 });
  assert.deepEqual(pagedSliderDestination(100, 7, 1, []), { index: 7, page: 1, fraction: 0 });
  const ends = [3, 4, 11];
  assert.deepEqual(pagedSliderDestination(20, 2, 7, ends), { index: 0, page: 3, fraction: 1 });
  assert.deepEqual(pagedSliderDestination(30, 2, 7, ends), { index: 1, page: 1, fraction: 0 });
  assert.deepEqual(pagedSliderDestination(100, 0, 3, ends), { index: 2, page: 7, fraction: 1 });
});

test('file sizes use decimal units and distinguish missing from empty files', () => {
  assert.deepEqual([undefined, 0, 999, 1000, 1_500_000, 2_000_000_000].map(formatBytes),
    ['Unavailable', '0 B', '999 B', '1.0 kB', '1.5 MB', '2.0 GB']);
});

test('paged layout pads only the partial final screen and stays stable after padding', () => {
  assert.deepEqual(pageLayout(245, 700, 20), { stride: 680, total: 1, padding: 0 });
  assert.deepEqual(pageLayout(1380, 700, 20), { stride: 680, total: 2, padding: 0 });
  const partial = pageLayout(1384, 700, 20);
  assert.deepEqual(partial, { stride: 680, total: 3, padding: 676 });
  assert.deepEqual(pageLayout(1384 + partial.padding, 700, 20), { stride: 680, total: 3, padding: 0 });
});

test('the final reading position depends only on content and the viewport', () => {
  assert.equal(passageScrollEnd({ top: 800, height: 140 }, 600), 340);
  assert.equal(passageScrollEnd({ top: 80, height: 140 }, 600), 0);
});
import { searchBook } from '../src/features/reader/searchBook.ts';
import { canPromoteNeighbor, createChapterCache } from '../src/features/reader/chapterCache.ts';
import { consumePassage, rememberPassage } from '../src/features/reader/readerHistory.ts';

test('Back history preserves book and footnote offsets and skips duplicate or stationary jumps', () => {
  const origin = { chapter: 1, offset: 319 };
  const distant = { chapter: 250, offset: 19 };
  const note = { path: 'notes.xhtml', offset: 19 };
  let history = rememberPassage([], origin, distant);
  assert.equal(rememberPassage(history, origin, distant), history);
  assert.equal(rememberPassage(history, distant, { ...distant }), history);
  history = rememberPassage(history, distant, note);
  history = rememberPassage(history, note, { chapter: 250, offset: 80 });
  assert.deepEqual([...history].reverse(), [note, distant, origin]);
  const restored = consumePassage(history, note);
  assert.equal(consumePassage(restored, note), restored);
  assert.deepEqual(restored, [origin, distant]);
  for (let offset = 0; offset < 120; offset++) history = rememberPassage(history, { chapter: 1, offset });
  assert.equal(history.length, 100);
  assert.deepEqual(history[0], { chapter: 1, offset: 20 });
});
import { characterRangeAt, decodeHighlightStyle, encodeHighlightStyle, moveRangeEdge, offsetOnLine, passageTokens, selectionEndpoints, selectionStyle, underlineBand, wordRangeAt } from '../src/features/reader/textSelection.ts';
import { SettingDefaults, SettingKeys } from '../src/lib/settingsKeys.ts';
import {
  ArchiveRejectedError,
  assertArchiveCompressedSize,
  assertNoXmlDoctype,
  ncxWithoutStandardDtd,
  createArchiveGuard,
  MAX_ARCHIVE_COMPRESSED_BYTES,
  normalizeArchivePath,
} from '../src/formats/epub/archiveSafety.ts';

test('EPUB archive paths reject traversal, absolute paths and duplicate normalized names', () => {
  assert.equal(normalizeArchivePath('./OPS\\chapter.xhtml'), 'OPS/chapter.xhtml');
  for (const name of ['../outside', 'OPS/../../outside', '/absolute', '\\absolute', 'C:\\outside', 'OPS/\0chapter']) {
    assert.throws(() => normalizeArchivePath(name), ArchiveRejectedError);
  }
  const guard = createArchiveGuard();
  assert.equal(guard('./OPS/chapter.xhtml', 12), 'OPS/chapter.xhtml');
  assert.throws(() => guard('OPS\\chapter.xhtml', 12), /duplicate entry/);
});

test('EPUB archive guard caps declared per-entry and total expanded sizes', () => {
  const guard = createArchiveGuard();
  assert.throws(() => guard('large.bin', 64 * 1024 * 1024 + 1), /per-entry size limit/);
  const total = createArchiveGuard();
  for (let i = 0; i < 8; i++) total(`part-${i}.bin`, 64 * 1024 * 1024);
  assert.throws(() => total('overflow.bin', 1), /total uncompressed size limit/);
});

test('EPUB archives cap compressed size and reject XML document type declarations', () => {
  assert.doesNotThrow(() => assertArchiveCompressedSize(MAX_ARCHIVE_COMPRESSED_BYTES));
  assert.throws(() => assertArchiveCompressedSize(MAX_ARCHIVE_COMPRESSED_BYTES + 1), /compressed file exceeds/);
  assert.doesNotThrow(() => assertNoXmlDoctype('<package><metadata /></package>'));
  assert.throws(() => assertNoXmlDoctype('<!DOCTYPE package [<!ENTITY x "x">]><package />'), /DOCTYPE declarations/);
});

test('reader progress labels keep simple percentages and optionally include chapter counts', () => {
  assert.equal(progressLabel(42, 'chapter', 4, 23, false), '42%');
  assert.equal(progressLabel(42, 'chapter', 4, 23, true), 'Ch. 5 of 23 · 42%');
  assert.equal(progressLabel(42, 'book', 4, 23, false), '42% of book');
});

test('chapter swipes return to the previous chapter end and respect book boundaries', () => {
  assert.deepEqual(chapterTurnDestination(4, -1, 23), { index: 3, fraction: 1 });
  assert.deepEqual(chapterTurnDestination(4, 1, 23), { index: 5, fraction: 0 });
  assert.equal(chapterTurnDestination(0, -1, 23), null);
  assert.equal(chapterTurnDestination(22, 1, 23), null);
});

test('reader selection resolves Unicode words and preserves highlight color plus underline', () => {
  const text = '🧙 café reading';
  assert.deepEqual(characterRangeAt(text, 1), { start: 0, end: 2 });
  assert.deepEqual(wordRangeAt(text, text.indexOf('café') + 2), { start: text.indexOf('café'), end: text.indexOf('café') + 4 });
  assert.deepEqual(wordRangeAt(text, text.indexOf('reading') + 4), { start: text.indexOf('reading'), end: text.length });
  assert.deepEqual(wordRangeAt('🧙 cafe\u0301', 6), { start: 3, end: 8 });
  assert.equal(wordRangeAt(text, text.indexOf(' ')), null);
  assert.deepEqual(decodeHighlightStyle(encodeHighlightStyle({ color: '#70d5b1', underline: true })),
    { color: '#70d5b1', underline: true });
  assert.equal(encodeHighlightStyle({ color: null, underline: true }), null);
  assert.equal(encodeHighlightStyle({ color: null, underline: false }), null);
});

test('selection handles account for paragraph indentation and the exclusive end at a line break', () => {
  const lines = [
    { offset: 100, length: 4, prefix: 2, x: 10, y: 40, width: 60, height: 20 },
    { offset: 104, length: 5, prefix: 0, x: 10, y: 60, width: 50, height: 20 },
  ];
  assert.equal(offsetOnLine(lines[0], 10), 100);
  assert.equal(offsetOnLine(lines[0], 50), 102);
  assert.equal(offsetOnLine(lines[1], 500), 108);
  assert.deepEqual(selectionEndpoints(lines, 100, 104), {
    start: { x: 30, top: 40, bottom: 60 }, end: { x: 70, top: 40, bottom: 60 },
  });
  assert.deepEqual(wordRangeAt('紅梨 fruit', 1), { start: 1, end: 2 });
});

test('underline ink scales with type and stays within each wrapped line', () => {
  const line = { y: 0, height: 24, ascender: 18, capHeight: 12.5 };
  assert.deepEqual(underlineBand(line, 2), { top: 18.5, bottom: 20.5 });
  assert.deepEqual(underlineBand({ ...line, y: 24 }, 2), { top: 42.5, bottom: 44.5 });
  assert.deepEqual(underlineBand({ y: 48, height: 46, ascender: 43, capHeight: 25 }, 2), { top: 90, bottom: 94 });
});

test('a first underline can be saved without picking a swatch, and edits open with their own style', () => {
  const initial = SettingDefaults[SettingKeys.readerHighlightStyle];
  const draft = selectionStyle(null, initial);
  assert.deepEqual(draft, { color: '#f4e88b', underline: false });
  const active = encodeHighlightStyle({ ...draft, underline: true });
  assert.equal(active, 'u:#f4e88b');
  assert.deepEqual(selectionStyle('#83c4ed', active), { color: '#83c4ed', underline: false });
  assert.deepEqual(selectionStyle('u:', '#83c4ed'), { color: '#83c4ed', underline: true });
  assert.deepEqual(selectionStyle(null, active), { color: '#f4e88b', underline: true });
});

test('tapped range endpoints retain exact chapter offsets across paragraphs and repeated words', () => {
  const chapter = '梨 🍐 pears.\n\nTwo pears, cafe\u0301.';
  const tokens = [...passageTokens(chapter)];
  assert.equal(tokens.map(m => m[0]).join(''), chapter);
  const bounds = token => ({ start: token.index, end: token.index + token[0].length });
  const start = bounds(tokens.find(m => m[0] === '🍐'));
  const end = bounds(tokens.findLast(m => m[0] === 'pears'));
  const range = moveRangeEdge(start, 'end', end);
  assert.equal(chapter.slice(range.start, range.end), '🍐 pears.\n\nTwo pears');
  const last = bounds(tokens.find(m => m[0] === 'cafe\u0301'));
  assert.deepEqual(moveRangeEdge(range, 'start', last), last);
  assert.deepEqual(moveRangeEdge(last, 'end', start), start);
});

test('dismissing distant previews releases their chapters, while a committed jump keeps its neighbors', async () => {
  const reads = [];
  const cache = createChapterCache(async index => {
    reads.push(index);
    return { index };
  }, () => true);
  cache.focus(2);
  const neighbor = cache.load(3);
  assert.equal(cache.peek(3), undefined);
  assert.equal(cache.load(3), neighbor);
  assert.equal(await neighbor, cache.peek(3));
  const preview = await cache.load(45);
  assert.equal(cache.peek(45), undefined);
  assert.notEqual(await cache.load(45), preview);
  cache.focus(45, preview);
  assert.equal(cache.peek(45), preview);
  assert.equal(cache.peek(3), undefined);
  assert.equal(await cache.load(45), preview);
  await cache.load(3);
  assert.deepEqual(reads, [3, 45, 45, 3]);
});

test('drag frames share a speculative read, retry after failure and reuse a prepared chapter', async () => {
  const requests = [];
  const cache = createChapterCache(() => new Promise((resolve, reject) => requests.push({ resolve, reject })), () => true);
  for (let frame = 0; frame < 30; frame++) assert.equal(cache.preview(1), undefined);
  assert.equal(requests.length, 1);
  requests[0].reject(new Error('temporarily unavailable'));
  await Promise.resolve();
  assert.equal(cache.preview(1), undefined);
  const committed = cache.load(1);
  const page = { index: 1 };
  requests[1].resolve(page);
  assert.equal(await committed, page);
  assert.equal(cache.preview(1), page);
  assert.equal(requests.length, 2);
});

test('stale preload failures preserve newer reads and incomplete presentation can be retried', async () => {
  const requests = [];
  const cache = createChapterCache(() => new Promise((resolve, reject) => requests.push({ resolve, reject })),
    page => !!page.nav);
  const stale = cache.load(1);
  cache.focus(8);
  cache.focus(0);
  const replacement = cache.load(1);
  requests[0].reject(new Error('read failed'));
  await assert.rejects(stale, /read failed/);
  assert.equal(cache.load(1), replacement);
  requests[1].resolve({ nav: null });
  assert.equal((await replacement).nav, null);
  assert.equal(cache.peek(1), undefined);
  const retry = cache.load(1);
  requests[2].resolve({ nav: {} });
  assert.deepEqual(await retry, { nav: {} });
  assert.equal(cache.load(1), retry);
});

const chapters = Array.from({ length: 600 }, (_, i) => ({
  chapter_index: i,
  title: 'Chapter ' + (i + 1),
  start_offset: i * 2000,
  char_count: 2000,
}));

test('book scrubber seeks across uneven chapters and includes textless endpoint covers', () => {
  const rows = [0, 300, 100, 0].map((char_count, index) => ({ char_count, start_offset: [0, 0, 300, 400][index] }));
  for (const [value, index, fraction] of [[0, 0, 0], [37.5, 1, 0.5], [75, 2, 0], [87.5, 2, 0.5], [100, 3, 1]]) {
    assert.deepEqual(bookSliderDestination(value, rows, 400), { index, fraction });
  }
  assert.equal(displayPercent(0.999), 99);
  assert.equal(displayPercent(1), 100);
});

test('centered EPUB part titles retain their alignment, scale and canonical offsets', async () => {
  const { extractChapterHtml } = await import('../src/formats/epub/chapterHtml.ts');
  const { text, navigation } = extractChapterHtml('<style>.MsoNormal4{text-align:center}.large{font-size:1.67em}</style>' +
    '<p class="MsoNormal4"><b><span class="large">PART I</span></b></p>' +
    '<p class="MsoNormal4"><b><span class="large">“THE SPARK”</span></b></p><p>Body</p>');
  assert.equal(text, 'PART I\n“THE SPARK”\nBody');
  assert.deepEqual(navigation.paragraphs.map(p => [p.offset, p.align]), [[0, 'center'], [7, 'center'], [19, undefined]]);
  assert.ok(navigation.styles.some(span => span.style.scale === 1.67 && span.style.bold));
});

test('plain-text indentation uses real paragraph starts across chunk cuts and blank lines', () => {
  const text = '🦊'.repeat(1900) + '\n\n  Typed leading spaces\n' + 'More\n'.repeat(65);
  const paragraphs = plainParagraphs(text);
  const rows = chunkChapter(0, text, 0, [], paragraphs).flatMap(chunk => paragraphRows(chunk, paragraphs));
  assert.equal(rows.map(row => row.text).join(''), text);
  assert.deepEqual(rows.filter(row => row.first).map(row => row.startOffset), paragraphs.map(p => p.offset));
  assert.ok(rows.some(row => !row.first && row.text.startsWith('🦊')));
  assert.equal(rows.find(row => row.text.startsWith('  Typed')).startOffset, text.indexOf('  Typed'));
});

test('resume opens the saved chapter even at a shared boundary', () => {
  for (const index of [0, 499, 599]) {
    for (const offset of [0, 83, 2000]) {
      const saved = { chapter_index: index, char_offset: index * 2000 + offset };
      const position = resumePosition(chapters, saved);
      assert.equal(position.index, index);
      assert.equal(position.offset, offset);
    }
  }
  assert.equal(resumePosition(chapters, null).offset, 0);
  assert.equal(resumePosition(chapters, { chapter_index: 0, char_offset: 999000 }).index, 499);
});

test('a long single chapter preserves UTF-16 offsets and complete emoji across chunks', () => {
  const text = ('a'.repeat(2999) + '\u{1f4da}').repeat(600);
  const chunks = chunkChapter(0, text, 0);
  assert.equal(chunks.map((chunk) => chunk.text).join(''), text);
  for (const chunk of chunks) {
    assert.ok(chunk.text.length <= 3000);
    assert.ok(chunk.text.isWellFormed());
    assert.equal(findChunkForOffset(chunks, chunk.startOffset), chunk.chunkIndex);
    assert.equal(
      findChunkForOffset(chunks, chunk.startOffset + chunk.text.length - 1),
      chunk.chunkIndex,
    );
  }
});

test('search finds a literal across a block boundary in chapter 600', async () => {
  const prefix = '\u0130' + 'x'.repeat(32765) + '\u{1f4da}';
  let result;
  let reads = 0;
  await searchBook(
    chapters,
    '[end]',
    async (index) => {
      reads++;
      return index === 599 ? prefix.slice(0, -2) + '[END]' + prefix.slice(-2) : 'other';
    },
    () => false,
    (rows) => {
      result = rows;
    },
  );
  assert.equal(reads, 600);
  assert.equal(result[0].chapterIndex, 599);
  assert.equal(result[0].chapterOffset, prefix.length - 2);
  assert.equal(result[0].match, '[END]');
});

test('search stops reading at the cap and when a newer query supersedes it', async () => {
  let reads = 0;
  let count = 0;
  const read = async () => {
    reads++;
    return 'same same\n'.repeat(100);
  };
  await searchBook(
    chapters,
    'same',
    read,
    () => false,
    (rows) => {
      count = rows.length;
    },
  );
  assert.equal(count, 200);
  assert.equal(reads, 2);
  reads = 0;
  await searchBook(
    chapters,
    'same',
    read,
    () => reads >= 1,
    () => assert.fail('stale result'),
  );
  assert.equal(reads, 1);
});

test('the first selectable result is delivered before any later chapters are read', async () => {
  let reads = 0;
  let selected = false;
  await searchBook(chapters, 'needle', async () => { reads++; return 'needle\nneedle'; },
    () => selected, rows => {
      assert.equal(reads, 1);
      assert.equal(rows.length, 1);
      assert.equal(rows[0].chapterOffset, 0);
      selected = true;
    });
  assert.equal(selected, true);
  assert.equal(reads, 1);
});

test('an unreadable chapter does not hide matches later in the book', async () => {
  let result;
  const skipped = await searchBook(
    chapters.slice(0, 2),
    'word',
    async (index) => {
      if (!index) throw Error('missing file');
      return '\u{1f4da} word';
    },
    () => false,
    (rows) => {
      result = rows;
    },
  );
  assert.equal(skipped, 1);
  assert.equal(result[0].chapterOffset, 3);
});

test('EPUB link ranges preserve repeated labels and exact normalized UTF-16 offsets', async () => {
  const { extractChapterHtml } = await import('../src/formats/epub/chapterHtml.ts');
  const html = '<p>  \u{1f4da}  <a href="../b.xhtml#foot">see <b>this</b></a> see this</p>' +
    '<a name="here"></a><p id="end">e\u0301 <a href="https://example.org">see this</a></p>';
  const { text, navigation } = extractChapterHtml(html);
  assert.equal(text, '\u{1f4da} see this see this\n\u00e9 see this');
  assert.deepEqual(navigation.links.map(({start, end}) => text.slice(start, end)), ['see this', 'see this']);
  assert.equal(navigation.links[1].start, text.lastIndexOf('see this'));
  assert.deepEqual(navigation.anchors, [['here', text.indexOf('\u00e9')], ['end', text.indexOf('\u00e9')]]);
});

test('reader resolves book fragments and keeps external links separate', async () => {
  const { resolveBookLink, plainLinks, linksInRange, linkedPassage } = await import('../src/text/links.ts');
  const sources = ['text/intro.xhtml', 'notes/end%20notes.xhtml'];
  const resolve = (href) => resolveBookLink(href, sources[0], sources, 'OPS');
  assert.deepEqual(resolve('../notes/end%20notes.xhtml#n1'), {kind: 'internal', index: 1, fragment: 'n1', address: 'OPS/notes/end notes.xhtml#n1'});
  assert.equal(resolve('#local').index, 0);
  assert.equal(resolve('https://example.org/test').kind, 'external');
  assert.equal(resolve('notes.xhtml').kind, 'supplement');
  assert.equal(resolve('javascript:alert(1)').kind, 'missing');
  const [link] = plainLinks('A https://example.org/test. End');
  assert.equal(link.href, 'https://example.org/test');
  assert.deepEqual(linksInRange([link], link.start+2, link.end), [link]);
  assert.deepEqual(linksInRange([link], link.end, link.end+4), []);
  const note = 'Opening text\nA complete linked note with all of its explanation.\nFollowing text';
  const noteOffset = note.indexOf('linked');
  assert.equal(linkedPassage(note, noteOffset, [
    { offset: 0 }, { offset: note.indexOf('A complete') }, { offset: note.indexOf('Following') },
  ]), 'A complete linked note with all of its explanation.');
  assert.equal(linkedPassage('First line\nSecond linked line\nThird line', 14), 'Second linked line');
});

test('preview paragraphs include embedded newlines and support incomplete legacy layout data', async () => {
  const { linkedPassage } = await import('../src/text/links.ts');
  const text = 'First\nSecond\nA note\nwith a line break\nLast.';
  const note = text.indexOf('A note');
  const last = text.indexOf('Last.');
  const rows = [{ offset: note }, { offset: last }];
  assert.equal(linkedPassage(text, 0, rows), 'First');
  assert.equal(linkedPassage(text, note, rows), 'A note\nwith a line break');
  assert.equal(linkedPassage(text, last - 1, rows), 'A note\nwith a line break');
  assert.equal(linkedPassage(text, text.length, rows), 'Last.');
  assert.equal(linkedPassage('', 0), '');
});

test('accent foregrounds stay readable for light, dark, and middle-luminance fills', async () => {
  const { contrastText, linkColor, relativeLuminance } = await import('../src/lib/color.ts');
  for (const bg of ['#ffffff','#000000','#777777','#52c98b','#5b46c9','#bfeacf','#1b66b8']) {
    const l = [relativeLuminance(bg), relativeLuminance(contrastText(bg))].sort((a,b)=>b-a);
    assert.ok((l[0]+0.05)/(l[1]+0.05) >= 4.5);
  }
  for (const bg of ['#ffffff', '#000000', '#2b2b2e', '#f1e4c3', '#777777']) {
    const [low, high] = [bg, linkColor(bg)].map(relativeLuminance).sort((a, b) => a - b);
    assert.ok((high + 0.05) / (low + 0.05) >= 4.5);
  }
});

test('publisher CSS, emphasis, images and links share normalized chapter offsets', async () => {
  const { extractChapterHtml } = await import('../src/formats/epub/chapterHtml.ts');
  const assets = {
    css: new Map([['OPS/theme.css', '.poem .voice {font-style: italic} #lead {font-weight:bold; color:white}']]),
    images: new Map([['OPS/art/sun rise.png', {file: 'media-0.png', aspect: 2}]]),
  };
  const source = '<head><link rel="stylesheet" href="../theme.css"/><style>.note {text-decoration:underline}</style></head>' +
    '<section class="poem"><h2>Title</h2><p id="lead">A <a class="voice" href="#end">linked phrase</a>.</p>' +
    '<figure><a href="#end"><img src="../art/sun%20rise.png" alt="Sunrise"/></a></figure>' +
    '<p class="note" id="end" style="font-size:120%">Cafe\u0301</p></section>';
  const { text, navigation } = extractChapterHtml(source, 'OPS/body/ch.xhtml', assets);
  assert.equal(text, 'Title\nA linked phrase.\nCaf\u00e9');
  const span = (label) => navigation.styles.find(s => text.slice(s.start, s.end) === label).style;
  assert.equal(span('Title').bold, true);
  assert.deepEqual(span('linked phrase'), {bold: true, italic: true});
  assert.equal(span('Caf\u00e9').scale, 1.2);
  assert.equal(span('Caf\u00e9').underline, true);
  assert.equal(navigation.links.length, 1);
  assert.deepEqual(navigation.images, [{offset: text.indexOf('Caf'), alt:'Sunrise', file:'media-0.png', href:'#end', aspect:2}]);
  const chunks = chunkChapter(0, text, 0, navigation.images);
  assert.equal(chunks.map(c => c.text).join(''), text);
  assert.equal(chunks[1].image.file, 'media-0.png');
  assert.equal(chunks[2].startOffset, navigation.anchors.find(([id]) => id === 'end')[1]);
});

test('image-only reflowable pages have a renderable chunk without inserting characters', async () => {
  const { extractChapterHtml } = await import('../src/formats/epub/chapterHtml.ts');
  const assets = {css: new Map(), images: new Map([['cover.jpg', {file: 'media-1.jpg'}]])};
  const {text, navigation} = extractChapterHtml('<svg><image xlink:href="cover.jpg"/></svg>' +
    '<img src="https://example.org/cover.jpg"/>', 'page.xhtml', assets);
  assert.equal(text, '');
  const chunks = chunkChapter(0, text, 0, navigation.images);
  assert.equal(chunks.length, 1);
  assert.equal(chunks[0].image.file, 'media-1.jpg');
  assert.equal(chunks[0].startOffset, 0);
});

test('EPUB paragraph gaps, explicit blank lines and nested lists share stable source positions', async () => {
  const { extractChapterHtml } = await import('../src/formats/epub/chapterHtml.ts');
  const source = '<style>p {margin: 0} .spaced {margin-bottom: 2em} ol {list-style-type: upper-alpha}</style>' +
    '<p class="spaced">Cafe\u0301</p><p>Second<br/>line<br/><br/>verse</p><p>&nbsp;</p>' +
    '<ol start="26"><li><p>First</p><p>continued</p><ul><li>Nested</li></ul></li>' +
    '<li value="28"><a href="#note">Next</a></li></ol><blockquote id="note"><p>Quote</p></blockquote>';
  const { text, navigation } = extractChapterHtml(source);
  assert.equal(text, 'Café\nSecond\nline\nverse\nFirst\ncontinued\nNested\nNext\nQuote');
  const rows = paragraphRows(chunkChapter(0, text, 0)[0], navigation.paragraphs);
  const blocks = Object.fromEntries(rows.map((row) => [row.text.trim(), row.paragraph]));
  assert.equal(blocks.Second.gap, 2);
  assert.equal(blocks.line.gap, 0);
  assert.equal(blocks.verse.blankLines, 1);
  assert.equal(blocks.First.blankLines, 1);
  assert.equal(blocks.First.marker, 'Z.');
  assert.equal(blocks.continued.marker, undefined);
  assert.equal(blocks.continued.indent, 1);
  assert.equal(blocks.Nested.indent, 2);
  assert.equal(blocks.Nested.marker, '◦');
  assert.equal(blocks.Next.marker, 'AB.');
  assert.equal(blocks.Quote.indent, 1);
  assert.equal(navigation.links[0].start, text.indexOf('Next'));
  assert.equal(navigation.anchors[0][1], text.indexOf('Quote'));
  assert.equal(rows.map(row => row.text).join(''), text);
});

test('publisher child selectors style only matching paragraphs and list items', async () => {
  const { extractChapterHtml } = await import('../src/formats/epub/chapterHtml.ts');
  const source = '<style>.chapter > .verse p > em {font-weight:bold}' +
    'ol.steps>li {list-style-type:upper-roman}</style>' +
    '<section class="chapter"><div class="verse"><div class="verse"><p><em>Direct</em> ' +
    '<span><em>nested</em></span></p></div></div></section>' +
    '<ol class="steps"><li>Outer<ul><li>Inner</li></ul></li></ol>';
  const { text, navigation } = extractChapterHtml(source);
  assert.equal(text, 'Direct nested\nOuter\nInner');
  const span = (label) => navigation.styles.find(({ start, end }) => text.slice(start, end) === label).style;
  assert.deepEqual(span('Direct'), { bold: true, italic: true });
  assert.deepEqual(span('nested'), { italic: true });
  assert.deepEqual(navigation.paragraphs.map(p => p.marker), [undefined, 'I.', '◦']);
});

test('EPUB heading layout preserves publisher alignment, ornament and hidden navigation labels', async () => {
  const { extractChapterHtml } = await import('../src/formats/epub/chapterHtml.ts');
  const { text, navigation } = extractChapterHtml('<style>h2 { text-align:center; margin:1em auto; ' +
    'font-size:150%; font-variant:small-caps; border-bottom:2px solid; width:15em; max-width:80%; padding-bottom:0.3em }' +
    '.epub-invis { font-size:0 }</style><h1 class="epub-invis" id="anchor">TOC label</h1>' +
    '<h2>The <em>crossing</em></h2><p>First paragraph.</p>');
  assert.equal(text, 'TOC label\nThe crossing\nFirst paragraph.');
  const [hidden, heading, body] = navigation.paragraphs;
  assert.equal(hidden.hidden, true);
  assert.deepEqual(navigation.anchors, [['anchor', 0]]);
  assert.equal(heading.offset, text.indexOf('The crossing'));
  assert.equal(heading.align, 'center');
  assert.equal(heading.widthEm, 22.5);
  assert.equal(heading.centerBlock, true);
  assert.equal(heading.maxWidthPercent, 80);
  assert.equal(heading.ruleBelow, 2);
  assert.equal(body.heading, undefined);
  const emphasis = navigation.styles.find(s => text.slice(s.start, s.end) === 'crossing').style;
  assert.deepEqual(emphasis, { bold: true, scale: 1.5, smallCaps: true, italic: true });
});

test('nested EPUB block margins apply once at their first and last paragraphs', async () => {
  const { extractChapterHtml } = await import('../src/formats/epub/chapterHtml.ts');
  const source = '<p>Before</p><blockquote style="margin-top:2em"><div style="margin-top:1em">' +
    '<p id="first">First</p><p>Second</p></div></blockquote>' +
    '<ul style="margin-block: 3em 2em"><li>Item</li></ul><p><a href="#first">After</a></p>';
  const { text, navigation } = extractChapterHtml(source);
  assert.equal(text, 'Before\nFirst\nSecond\nItem\nAfter');
  assert.deepEqual(navigation.paragraphs.map(p => p.gap), [0, 2, 0.5, 3, 2]);
  assert.equal(navigation.anchors[0][1], text.indexOf('First'));
  assert.equal(text.slice(navigation.links[0].start, navigation.links[0].end), 'After');
});

test('a long EPUB list keeps its numbering through chunk boundaries and renders bounded groups', async () => {
  const { extractChapterHtml } = await import('../src/formats/epub/chapterHtml.ts');
  const source = '<ol reversed>' + '<li>x</li>'.repeat(600) + '<li>' + 'y'.repeat(6400) + '</li></ol>';
  const { text, navigation } = extractChapterHtml(source);
  const chunks = chunkChapter(0, text, 0, [], navigation.paragraphs);
  const rows = chunks.flatMap(chunk => {
    const group = paragraphRows(chunk, navigation.paragraphs);
    assert.ok(group.length <= 40);
    return group;
  });
  assert.equal(rows.map(row => row.text).join(''), text);
  assert.equal(rows[0].paragraph.marker, '601.');
  assert.equal(rows.filter(row => row.first).length, 601);
  assert.equal(rows.at(-1).paragraph.marker, '1.');
  assert.equal(rows.at(-1).first, false);
});

test('TXT keeps typed bullets, indentation and internal blank lines across native text chunks', async () => {
  const { normalizeText } = await import('../src/text/normalize.ts');
  const source = 'x'.repeat(2998) + '\r\n\r\n  • first\r\n    - nested\r\n\r\n\r\n2. second';
  const text = normalizeText(source);
  const chunks = chunkChapter(0, text, 0);
  assert.equal(chunks.map(chunk => chunk.text).join(''), source.replaceAll('\r\n', '\n'));
  assert.deepEqual(chunks.map(chunk => chunk.text.replace(/\n$/, '')).join('\n'), text);
});

test('logger sanitizes sensitive book text, paths, annotations, and auth tokens', async () => {
  const { sanitize, logger, getCrashBreadcrumbs } = await import('../src/lib/logger.ts');
  const rawContext = {
    documentId: 'doc-123',
    local_uri: 'file:///data/user/0/host.exp.exponent/files/books/doc-123/book.epub',
    text_dir: 'file:///data/user/0/host.exp.exponent/files/books/doc-123/text/',
    cover_uri: 'file:///data/user/0/host.exp.exponent/files/books/doc-123/cover.jpg',
    token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    passage: 'Secret book passage text that should never leave the device.',
    note: 'Personal private reading annotation note.',
    safeMetadata: {
      chapterCount: 42,
      format: 'epub',
      error: 'Disk full error',
    },
  };
  const sanitized = sanitize(rawContext);
  assert.equal(sanitized.documentId, 'doc-123');
  assert.equal(sanitized.local_uri, '[redacted]');
  assert.equal(sanitized.text_dir, '[redacted]');
  assert.equal(sanitized.cover_uri, '[redacted]');
  assert.equal(sanitized.token, '[redacted]');
  assert.equal(sanitized.passage, '[redacted]');
  assert.equal(sanitized.note, '[redacted]');
  assert.equal(sanitized.safeMetadata.chapterCount, 42);
  assert.equal(sanitized.safeMetadata.format, 'epub');

  logger.error('Test error event', new Error('Simulated failure'), rawContext);
  const crumbs = getCrashBreadcrumbs();
  assert.ok(crumbs.length > 0);
  const lastCrumb = crumbs.at(-1);
  assert.equal(lastCrumb.level, 'error');
  assert.equal(lastCrumb.msg, 'Test error event');
  assert.equal(lastCrumb.data.local_uri, '[redacted]');
});

test('EPUB 2 standard NCX declaration can be read locally', () => {
  const declaration = '<!DOCTYPE ncx PUBLIC "-//NISO//DTD ncx 2005-1//EN" "http://www.daisy.org/z3986/2005/ncx-2005-1.dtd">';
  const version = '<?xml version="1.0"?>\n';
  assert.equal(ncxWithoutStandardDtd(version + declaration + '<ncx/>'), version + '<ncx/>');
  assert.throws(() => ncxWithoutStandardDtd(declaration.replace('www.daisy.org', 'example.org')), /DOCTYPE/);
  assert.throws(() => ncxWithoutStandardDtd(declaration.slice(0, -1) + ' [<!ENTITY extra "x">]>'), /DOCTYPE/);
});

test('stored header underline settings become divider preferences', async () => {
  const { normalizeStylePatch } = await import('../src/lib/settingsKeys.ts');
  assert.deepEqual(normalizeStylePatch({ headingUnderline: 'on' }), { headingDivider: 'inset', customizeDivider: true, dividerLength: 80 });
  assert.deepEqual(normalizeStylePatch({ headingUnderline: 'off' }), { headingDivider: 'none', customizeDivider: true });
  assert.deepEqual(normalizeStylePatch({ headingUnderline: 'on', headingDivider: 'full' }), { headingDivider: 'full', customizeDivider: true, dividerLength: 100 });
});


test('the final viewport contributes progress gradually and footer travel adds none', () => {
  const positions = [600, 700, 800, 900, 1000, 1100].map(y =>
    visibleReadingOffset(Math.min(750, y / 2), 1000, y, 1000, 400));
  assert.deepEqual(positions, [300, 513, 700, 863, 1000, 1000]);
  assert.equal(visibleReadingOffset(0, 100, 40, 0, 400), 0);
});

test('EPUB paragraphs inherit book line height and keep explicit zero margins', async () => {
  const { extractChapterHtml } = await import('../src/formats/epub/chapterHtml.ts');
  const { text, navigation } = extractChapterHtml(
    '<style>body{line-height:140%} p{margin:0} .short{line-height:1.1}</style><body><p>A</p><p class="short">B</p><p>C</p></body>', 'chapter.xhtml');
  assert.equal(text, 'A\nB\nC');
  assert.deepEqual(navigation.paragraphs.map(p => [p.offset, p.gap, p.lineHeight]), [[0,0,1.4], [2,0,1.1], [4,0,1.4]]);
});

test('authored spacing wins over the fallback, including zero, padding and hard line breaks', async () => {
  const { extractChapterHtml } = await import('../src/formats/epub/chapterHtml.ts');
  const { text, navigation } = extractChapterHtml('<p>A</p><p>B</p><p style="margin-top:0">C<br/>D</p>' +
    '<p style="margin:0.25em 0 1em; padding-block:0.5em 0.25em">E</p><p style="margin-top:0.5em">F</p>');
  assert.equal(text, 'A\nB\nC\nD\nE\nF');
  assert.deepEqual(navigation.paragraphs.map(p => p.gap), [0, 0.5, 0, 0, 0.75, 1.25]);
  assert.deepEqual(navigation.paragraphs.filter(p => p.afterLineBreak).map(p => p.offset), [text.indexOf('D')]);
});

test('reader brightness accepts fine low-light settings and clamps stored values', async () => {
  const { readerBrightnessPercent, brightnessPreference, readingDimOpacity } = await import('../src/lib/settingsKeys.ts');
  assert.equal(brightnessPreference(5), 5);
  assert.equal(brightnessPreference('auto'), 'auto');
  assert.deepEqual(['auto', 100, 10, 1].map(readingDimOpacity), [0, 0, 0, 0.6]);
  assert.ok(readingDimOpacity(5) > 0 && readingDimOpacity(5) < 0.6);
  assert.deepEqual([0, 5, 6, 19, 20, 100, 120, NaN].map(readerBrightnessPercent), [1, 5, 6, 19, 20, 100, 100, 100]);
});

test('brightness restores the foreground baseline and captures it again after background changes', async () => {
  const { createBrightnessSession } = await import('../src/features/reader/brightnessSession.ts');
  let screen = 0.3;
  const writes = [];
  const update = createBrightnessSession({
    async capture() {
      const original = screen;
      return { level: original, async restore() { screen = original; } };
    },
    async set(value) { screen = value; writes.push(value); },
  }, async () => {});
  await update(0.8);
  assert.ok(writes.length > 1 && writes[0] > 0.3 && writes[0] < 0.8);
  assert.deepEqual(writes, [...writes].sort((a, b) => a - b));
  await update(0.6);
  assert.equal(screen, 0.6);
  await update(null);
  assert.equal(screen, 0.3);
  screen = 0.4;
  await update(0.6);
  assert.equal(screen, 0.6);
  await update(null);
  assert.equal(screen, 0.4);
});

test('leaving during the brightness ramp cancels queued steps and restores the baseline', async () => {
  const { createBrightnessSession } = await import('../src/features/reader/brightnessSession.ts');
  const firstWrite = Promise.withResolvers();
  const calls = [];
  const update = createBrightnessSession({
    async capture() { return { level: 0.72, async restore() { calls.push('restore'); } }; },
    async set(value) { calls.push(value); firstWrite.resolve(); },
  });
  const ramp = update(0.21);
  await firstWrite.promise;
  await Promise.all([ramp, update(null)]);
  assert.equal(calls.length, 2);
  assert.ok(calls[0] < 0.72 && calls[0] > 0.21);
  assert.equal(calls[1], 'restore');
});

test('rapid reader exit and re-entry serialize an outstanding native brightness write', async () => {
  const { createBrightnessSession } = await import('../src/features/reader/brightnessSession.ts');
  const started = Promise.withResolvers();
  const finish = Promise.withResolvers();
  const calls = [];
  const update = createBrightnessSession({
    async capture() { return { level: 0.2, async restore() { calls.push('restore'); } }; },
    async set(value) { started.resolve(); await finish.promise; calls.push(value); },
  }, async () => {});
  const first = update(0.6);
  await started.promise;
  const background = update(null);
  const resume = update(0.8);
  finish.resolve();
  await Promise.all([first, background, resume]);
  assert.ok(calls[0] > 0.2 && calls[0] < 0.6);
  assert.equal(calls[1], 'restore');
  assert.ok(calls[2] > 0.2 && calls[2] < 0.8);
  assert.equal(calls.at(-1), 0.8);
});

test('theme hex input, the color field and opacity share the same color model', async () => {
  const { parseHex, fromHsv, toHsv, resolvePageColors } = await import('../src/features/reader/themeColor.ts');
  assert.deepEqual([' #aBc ', '1234', 'A4B50680', '#123456FF', '12345', 'not-a-color'].map(parseHex),
    ['#aabbcc', '#11223344', '#a4b50680', '#123456', null, null]);
  for (const hex of ['#000000', '#ffffff', '#ff0000', '#00ff00', '#0000ff', '#482d97', '#ffaa66']) {
    const { hue, saturation, value } = toHsv(hex);
    assert.equal(fromHsv(hue, saturation, value), hex);
  }
  assert.deepEqual(resolvePageColors({ bg: '#ffffff80', tx: '#ff000080' }, '0 0 0'), { bg: '#808080', tx: '#c04040' });
  assert.deepEqual(resolvePageColors({ bg: '#00000000', tx: '#abcdef00' }, '32 64 128'), { bg: '#204080', tx: '#204080' });
});

test('dragging past the color square follows the nearest edge and resumes inside', async () => {
  const { squareSelection } = await import('../src/features/reader/themeColor.ts');
  const bounds = { left: 30, top: 250, width: 320, height: 320 };
  const read = (x, y) => squareSelection(x, y, bounds);
  assert.deepEqual(read(500, 330), { saturation: 1, value: 0.75 });
  assert.deepEqual(read(500, 620), { saturation: 1, value: 0 });
  assert.deepEqual(read(10, 200), { saturation: 0, value: 1 });
  assert.deepEqual(read(110, 490), { saturation: 0.25, value: 0.25 });
});

test('library progress modes preserve old badge settings and control each indicator independently', async () => {
  const { resolveLibraryProgress, libraryProgressIndicators } = await import('../src/lib/settingsKeys.ts');
  assert.equal(resolveLibraryProgress(undefined, true), 'both');
  assert.equal(resolveLibraryProgress(undefined, false), 'bar');
  for (const [mode, badge, bar] of [['both', true, true], ['badge', true, false], ['bar', false, true], ['none', false, false]]) {
    assert.deepEqual(libraryProgressIndicators[resolveLibraryProgress(mode, !badge)], { showProgressBadge: badge, showProgressBar: bar });
  }
});

test('divider geometry uses window units and clips only at available edges', async () => {
  const { dividerGeometry } = await import('../src/features/reader/dividerGeometry.ts');
  assert.deepEqual(dividerGeometry(400, 360, 25, 'left'), { left: 0, length: 100 });
  assert.deepEqual(dividerGeometry(400, 360, 25, 'right'), { left: 260, length: 100 });
  assert.deepEqual(dividerGeometry(400, 360, 25, 'center'), { left: 130, length: 100 });
  assert.deepEqual(dividerGeometry(400, 360, 100, 'centerLeft'), { left: 0, length: 180 });
  assert.deepEqual(dividerGeometry(400, 360, 1, 'centerRight'), { left: 180, length: 4 });
});

test('dragging filtered books preserves hidden slots and appends new books', async () => {
  const { rankedEntries, mergeVisibleOrder } = await import('../src/features/library/manualOrder.ts');
  const saved = mergeVisibleOrder(['a', 'b', 'c', 'd'], ['d', 'b']);
  assert.deepEqual(saved, ['a', 'd', 'c', 'b']);
  assert.deepEqual(rankedEntries(['e','d','a','f'].map(id => ({ id })), saved).map(b => b.id), ['a','d','e','f']);
});

test('dragging a book reserves its slot while recent and field sorts keep ordering other books', async () => {
  const { applyLibraryPlacements: apply, moveLibraryBook: move } = await import('../src/features/library/manualOrder.ts');
  const base = ['a', 'b', 'c', 'd', 'e'];
  const first = move(base, [], 'e', 'b');
  assert.deepEqual(first, [{ id: 'e', slot: 1 }]);
  assert.deepEqual(apply(base, first), ['a', 'e', 'b', 'c', 'd']);
  assert.deepEqual(apply(['new', 'd', 'b', 'a', 'e', 'c'], first), ['new', 'e', 'd', 'b', 'a', 'c']);
  const next = move(apply(base, first), first, 'c', 'a');
  assert.deepEqual(apply(base, next), ['c', 'a', 'e', 'b', 'd']);
  assert.deepEqual(apply(base, []), base);
});

test('filtered drops use global slots, and removals clamp saved placements without losing books', async () => {
  const { applyLibraryPlacements: apply, moveLibraryBook: move } = await import('../src/features/library/manualOrder.ts');
  const all = ['a', 'hidden', 'b', 'c', 'd'];
  const pins = move(all, [], 'a', 'c');
  assert.deepEqual(apply(all, pins).filter(id => ['a', 'b', 'c'].includes(id)), ['b', 'c', 'a']);
  assert.deepEqual(apply(['d', 'b', 'a'], pins), ['d', 'b', 'a']);
  const legacy = ['d', 'c', 'b', 'hidden', 'a'].map((id, slot) => ({ id, slot }));
  assert.deepEqual(apply(all, legacy), ['d', 'c', 'b', 'hidden', 'a']);
  assert.deepEqual(apply(['a', 'hidden'], legacy), ['hidden', 'a']);
});

test('a dropped book keeps its slot through reading, sorting and importing until refresh', async () => {
  const { moveLibraryBook, applyLibraryPlacements } = await import('../src/features/library/manualOrder.ts');
  const pins = moveLibraryBook(['a','b','c'], [], 'a', 'b');
  for (const order of [['c','b','a'], ['a','c','b'], ['d','b','a','c']]) {
    const result = applyLibraryPlacements(order, pins);
    assert.equal(result[1], 'a');
    assert.deepEqual(result.filter(id => id !== 'a'), order.filter(id => id !== 'a'));
    assert.deepEqual(applyLibraryPlacements(order, []), order);
  }
});

test('only adjacent boundary turns reuse a prepared passage', () => {
  assert.equal(canPromoteNeighbor(1, 2, 0, 850, 'swipe', false), true);
  assert.equal(canPromoteNeighbor(1, 2, 0, 850, 'jump', false), true);
  assert.equal(canPromoteNeighbor(1, 0, 850, 850, 'swipe', false), true);
  assert.equal(canPromoteNeighbor(1, 0, 0, 850, 'jump', false), false);
  assert.equal(canPromoteNeighbor(1, 2, 0, 850, 'jump', true), false);
  assert.equal(canPromoteNeighbor(1, 2, 0, 850, 'slider', false), false);
  assert.equal(canPromoteNeighbor(1, 2, 0, 850, { backTo: {} }, false), false);
  assert.equal(canPromoteNeighbor(1, 3, 0, 850, 'jump', false), false);
});

test('note overlays share measured lines without adding to the height or changing offsets', () => {
  const lines = [
    { offset: 450, y: 0, height: 18, length: 12 },
    { offset: 462, y: 18, height: 34, length: 20 },
  ];
  const original = structuredClone(lines);
  const notes = [450, 460, 462].map(start_offset => ({ start_offset }));
  assert.deepEqual(noteMarkers(notes, []), []);
  assert.deepEqual(noteMarkers(notes, lines), [
    { notes: notes.slice(0, 2), top: 0, size: 18 },
    { notes: notes.slice(2), top: 18, size: 22 },
  ]);
  assert.deepEqual(lines, original);
  assert.equal(noteMarkers(notes, [{ ...lines[0], length: 32 }]).length, 1);
});

test('a handle stays on a rendered character across gaps, indents and reversed drags', () => {
  const text = 'one\n\ntwo\r\nthree\n\nfour';
  const rows = [...text.matchAll(/\w+/g)].map((match, index) => ({
    offset: match.index, length: match[0].length, prefix: index % 2, x: 10, y: index * 40, height: 20, width: 60,
  }));
  for (const fixed of [1, 6, text.length - 1]) {
    for (const x of [-12, 10, 44, 72, 90]) {
      for (let y = -10; y < 160; y += 3) {
        const moving = dragCharacter(rows, fixed, x, y);
        const { start, end } = characterSelection(text, fixed, moving);
        const points = selectionEndpoints(rows, start, end);
        assert.ok(points.start && points.end, 'lost an endpoint at ' + [fixed, x, y]);
      }
    }
  }
  assert.equal(dragCharacter(rows, 1, 0, 130), text.indexOf('four'));
  assert.equal(dragCharacter(rows, 18, 95, 10), 2);
  assert.equal(dragCharacter([], 2, 14, 10), undefined);
});
