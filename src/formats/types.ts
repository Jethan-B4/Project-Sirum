export interface BookLink {
  start: number;
  end: number;
  href: string;
}

export const PRESENTATION_VERSION = 8 as const;
export const DEFAULT_PARAGRAPH_GAP_EM = 0.5;

export type PdfLink = { href: string; left: number; right: number; top: number; bottom: number };

export interface ChapterNavigation {
  pdfLinks?: PdfLink[];
  pdfTextAvailable?: boolean;
  packageDir?: string;
  links: BookLink[];
  anchors: [string, number][];
  presentationVersion?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | typeof PRESENTATION_VERSION;
  bookFont?: { families: string[]; file?: string };
  paragraphs?: ChapterParagraph[];
  styles?: { start: number; end: number; style: PublisherStyle }[];
  images?: ChapterImage[];
}

/** Layout at a canonical character offset. List labels and spacing occupy no characters. */
export interface ChapterParagraph {
  afterLineBreak?: boolean;
  lineHeight?: number;
  offset: number;
  gap: number; // space above, in reader font units
  blankLines: number;
  indent: number; // list and quotation nesting depth
  marker?: string;
  heading?: boolean;
  align?: 'left' | 'center' | 'right' | 'justify';
  ruleBelow?: number;
  widthEm?: number;
  maxWidthPercent?: number;
  centerBlock?: boolean;
  paddingBelow?: number;
  hidden?: boolean;
}

export function chapterFileStem(index: number) {
  return String(index).padStart(4, '0');
}

export function presentationFile(index: number) {
  return chapterFileStem(index) + `.presentation-v${PRESENTATION_VERSION}.json`;
}

export interface PublisherStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  scale?: number;
  smallCaps?: boolean;
}

export interface ChapterImage {
  offset: number;
  file: string;
  alt: string;
  href?: string;
  aspect?: number;
}

export interface Chapter {
  index: number;        // 0-based position in spine order
  title: string;        // TOC label, first heading, or "Section N"
  navigation?: ChapterNavigation;
  sourceHref?: string;  // EPUB spine item path / PDF outline target
  startOffset: number;  // base for local UTF-16 offsets, including reserved space for on-demand sections
  charCount: number;
  text: string;         // empty in a metadata-only index
}

export interface ImportedBook {
  format: import('../lib/settingsKeys').DocumentFormat;
  title: string;
  author?: string;
  contentHash: string;    // SHA-256 hex
  sizeBytes: number;
  encoding?: string;      // TXT and Markdown
  normalizationVersion: number;
  charCount: number;      // sum of section ranges, estimated until decoded for on-demand books
  coverData?: Uint8Array; // raw image bytes, saved to cover.jpg locally
  chapters: Chapter[];
}
