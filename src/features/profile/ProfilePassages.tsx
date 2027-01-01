import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useChrome } from '@/components/chrome/app-bar';
import { bookmarks, type BookmarkRow } from '@/db/repositories/bookmarks';
import { chapters } from '@/db/repositories/chapters';
import { documents, type ProfileBook } from '@/db/repositories/documents';
import { highlights, type HighlightRow } from '@/db/repositories/highlights';
import { readChapterFile } from '@/formats/chapterStorage';
import { fromSource, sourceBook } from '@/formats/sourceBook';
import { chapterFileStem } from '@/formats/types';
import { DEFAULT_READING_STYLE, normalizeStylePatch, readerBookKey, SettingKeys, type ReadingStyle } from '@/lib/settingsKeys';
import { useAppTheme } from '@/theme/ThemeProvider';
import { ThemePalettes } from '@/theme/palette';
import { ContentsPanel } from '../reader/ContentsPanel';
import { BASE_FONT_SIZE, readingFontFamily } from '../reader/ReadingStyleEditor';
import { resolvePageColors } from '../reader/themeColor';
import { contentsWidth } from '../reader/useContentsEdge';
import { useSettings } from '../settings/SettingsProvider';

type Selection = { book: ProfileBook; initial: 'ann' | 'bm' };

async function catalog(id: string) {
  const [doc, rows, marks, notes] = await Promise.all([
    documents.getById(id), chapters.list(id), bookmarks.list(id), highlights.list(id),
  ]);
  if (!doc || doc.deleted_at) throw new Error('Book unavailable');
  return { doc, rows, marks, notes };
}

export function ProfilePassages({ selection, close, refresh }: {
  selection: Selection; close(): void; refresh(): void;
}) {
  const { book, initial } = selection;
  const { id } = book;
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { toast } = useChrome();
  const { name, paper } = useAppTheme();
  const { getJson, setJson } = useSettings();
  const [data, setData] = useState<Awaited<ReturnType<typeof catalog>>>();
  const writes = useRef(new Set<string>());
  const doc = data?.doc;
  const source = useMemo(() => doc?.local_uri && fromSource(doc.text_dir) ? sourceBook(doc) : null, [doc]);
  useEffect(() => {
    source?.activate();
    return () => source?.close();
  }, [source]);
  useEffect(() => {
    let active = true;
    catalog(id).then(value => { if (active) setData(value); }).catch(() => {
      if (active) { toast('Could not load saved passages'); close(); }
    });
    return () => { active = false; };
  }, [id, close, toast]);
  const rows = data?.rows;
  const read = useCallback(async (index: number) => {
    if (source && rows) return (await source.read(rows[index].source_href, false)).text;
    if (!doc?.text_dir) throw new Error('Missing chapter');
    return readChapterFile(doc.text_dir + '/' + chapterFileStem(index) + '.txt');
  }, [source, rows, doc]);

  async function updateNote(key: string, value: string) {
    if (writes.current.has(key)) return false;
    writes.current.add(key);
    try {
      const saved = await highlights.update(key, { note: value.trim() || null });
      setData(old => old && { ...old, notes: old.notes.map(h => h.id === key ? saved : h) });
      refresh();
      return true;
    } catch { toast('Note could not be saved'); return false; }
    finally { writes.current.delete(key); }
  }
  async function remove(key: string, type: 'notes' | 'marks') {
    if (writes.current.has(key)) return;
    writes.current.add(key);
    const repo = type === 'notes' ? highlights : bookmarks;
    const label = type === 'notes' ? 'Highlight' : 'Bookmark';
    try {
      await repo.softDelete(key);
      setData(old => old && { ...old, [type]: old[type].filter(row => row.id !== key) });
      refresh();
      toast(label + ' removed', { label: 'Undo', onPress: async () => {
        try {
          await repo.restore(key);
          const items: HighlightRow[] | BookmarkRow[] = await repo.list(id);
          setData(old => old && { ...old, [type]: items });
          refresh();
        } catch { toast(label + ' could not be restored'); }
      } }, 5000);
    } catch { toast(label + ' could not be removed'); }
    finally { writes.current.delete(key); }
  }

  const style = { ...DEFAULT_READING_STYLE, ...normalizeStylePatch(getJson<Partial<ReadingStyle>>(SettingKeys.readerStyle)),
    ...normalizeStylePatch(getJson<Partial<ReadingStyle>>(readerBookKey(id))) };
  const page = paper ?? resolvePageColors(style, ThemePalettes[name].bg);
  const fontSize = BASE_FONT_SIZE * style.size / 100;
  const widthKey = 'device.contentsWidth.' + id;
  return <GestureHandlerRootView accessibilityViewIsModal style={[StyleSheet.absoluteFill, { zIndex: 30 }]}>
    {data ? <ContentsPanel visible savedOnly={{ title: book.title, initial, open: passage => {
      if (doc?.local_uri) void documents.touchOpened(id).catch(() => {});
      router.push({ pathname: '/reader/[id]', params: { id, passage } });
    } }} panelWidth={contentsWidth(width, getJson<number>(widthKey))}
      onSaveWidth={value => setJson(widthKey, value).catch(() => toast('Could not save the panel width'))}
      onClose={close} chapters={data.rows} currentIndex={0} fixedPages={book.format === 'pdf'}
      bookmarks={data.marks} highlights={data.notes} readChapter={read} pageColor={page.bg}
      passageStyle={{ color: page.tx, fontFamily: readingFontFamily(style.fam), fontSize, fontWeight: style.wt,
        lineHeight: Math.round(fontSize * (style.bookLineHeight ? 1.25 : style.lh)), textAlign: style.align }}
      onDeleteHighlight={key => remove(key, 'notes')} onDeleteBookmark={key => remove(key, 'marks')}
      onUpdateHighlightNote={updateNote} /> :
      <Pressable accessibilityLabel="Cancel loading passages" onPress={close} className="flex-1 justify-center bg-black/40">
        <ActivityIndicator />
      </Pressable>}
  </GestureHandlerRootView>;
}
