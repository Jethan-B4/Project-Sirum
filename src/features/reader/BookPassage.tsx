import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { HeaderDivider } from './HeaderDivider';
import { ChunkedChapter } from './ChunkedChapter';
import { BASE_FONT_SIZE } from './ReadingStyleEditor';
import { useReadingFont } from './useReadingFont';
import type { ReadingStyle } from '@/lib/settingsKeys';
import type { ChapterNavigation } from '@/formats/types';
import { linkColor } from '@/lib/color';
import { chunkChapter, plainParagraphs } from '@/text/chunk';
import { plainLinks, linksInRange } from '@/text/links';
import type { HighlightRow } from '@/db/repositories/highlights';
import type { SelectionAnchor } from './textSelection';

export type LoadedChapter = { index: number; text: string; nav: ChapterNavigation | null };
type PassageProps = Pick<React.ComponentProps<typeof ChunkedChapter>, 'initialOffset' | 'onMove' | 'onDisplayPosition' | 'onToggleControls'
  | 'onPresented' | 'onImage' | 'onScrollStart' | 'onPageTurn' | 'onChapterSwipe' | 'prepareChapter' | 'edgeTaps' | 'footer' | 'paged' | 'onLink'
  | 'safeTop' | 'safeBottom' | 'margin' | 'mediaDir' | 'startPadding' | 'endPadding' | 'onPickRange' | 'selectionLayoutRef'
  | 'onHoldRange' | 'onHoldEnd' | 'onPassageScroll' | 'onPageMetrics' | 'continuation' | 'preview' | 'initialPage' | 'scrubTarget'> & {
    page: LoadedChapter; fixedPage?: boolean; style: ReadingStyle; viewportHeight: number; coverUri?: string | null;
    bookTitle: string; fallbackTitle?: string | null;
      highlights?: (Pick<HighlightRow, 'id' | 'start_offset' | 'end_offset' | 'color' | 'note'>)[];
      onSelectHighlight?: (id: string, anchor: SelectionAnchor) => void;
  };

export function BookPassage({ page, fixedPage, style, viewportHeight, coverUri, bookTitle, fallbackTitle, highlights, onSelectHighlight, ...reader }: PassageProps) {
  const { index } = page;
  const text = fixedPage ? '' : page.text;
  const nav = useMemo(() => !fixedPage && page.nav?.pdfTextAvailable
    ? { ...page.nav, images: undefined } : page.nav, [fixedPage, page.nav]);
  const paragraphs = useMemo(() => nav?.paragraphs?.length ? nav.paragraphs :
    (style.indentParagraphs || style.paragraphSpacing !== 0) ? plainParagraphs(text) : undefined, [nav, style.indentParagraphs, style.paragraphSpacing, text]);
  const chunks = useMemo(() => chunkChapter(index, text, 0, nav?.images, paragraphs), [index, text, nav, paragraphs]);
  const links = useMemo(() => {
    const plain = plainLinks(text);
    if (!nav?.links.length) return plain;
    const extra = plain.filter(link => !linksInRange(nav.links, link.start, link.end).length);
    return extra.length ? [...nav.links, ...extra].sort((a, b) => a.start - b.start) : nav.links;
  }, [nav, text]);
  const embeddedCover = !fixedPage && index === 0 && nav?.images?.length === 1 && !text.trim();
  const fontSize = BASE_FONT_SIZE * style.size / 100;
  const fontFamily = useReadingFont(style.fam, nav?.bookFont, reader.mediaDir);
  return <ChunkedChapter key={fontFamily} {...reader} pageColor={style.bg} chunks={chunks} linkText={text} length={text.length} links={links} linkColor={linkColor(style.bg)}
    fixedPage={fixedPage ? nav?.images?.[0] : undefined} pdfLinks={nav?.pdfLinks}
    customCoverUri={coverUri?.includes('/user-cover-') ? coverUri : undefined}
    coverHeight={embeddedCover ? viewportHeight : undefined} paragraphs={paragraphs} publisherStyles={nav?.styles}
    leadingCover={index === 0 && !embeddedCover && coverUri ? { uri: coverUri, label: bookTitle + ' cover', height: viewportHeight } : undefined}
    headingAlign={style.headingAlign} headingDivider={style.customizeDivider ? style.headingDivider : 'publisher'}
    dividerAppearance={style} paragraphSpacing={style.paragraphSpacing} dividerTop={style.dividerTop} dividerBottom={style.dividerBottom} bookLineHeight={style.bookLineHeight}
    highlights={highlights} onSelectHighlight={onSelectHighlight}
    indent={style.indentParagraphs ? style.indentLength : 0} textStyle={{ color: style.tx, fontFamily, fontSize,
      fontWeight: String(style.wt) as '400', lineHeight: Math.round(fontSize * (style.bookLineHeight ? 1.25 : style.lh)), textAlign: style.align }}>
    {fallbackTitle && text !== fallbackTitle && !text.startsWith(fallbackTitle + '\n') &&
      <View style={{ marginBottom: 8, marginHorizontal: reader.margin }}>
        <Text accessibilityRole="header" style={{ color: style.tx, fontFamily, fontWeight: '600',
          fontSize: fontSize * 1.3,
          ...(style.headingAlign !== 'publisher' && { textAlign: style.headingAlign }) }}>{fallbackTitle}</Text>
        <HeaderDivider appearance={style} mode={style.customizeDivider ? style.headingDivider : 'publisher'} top={style.dividerTop} bottom={style.dividerBottom} margin={reader.margin ?? 0} color={style.tx} />
      </View>}
  </ChunkedChapter>;
}
