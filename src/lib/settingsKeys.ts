// Central definition of the keys stored in the `settings` table (key/value, JSON-encoded,
// synced across devices unless noted). Keep key names, value types, and defaults here so
// every part of the app agrees on them.
//
// IMPORTANT: defaults below are used IN MEMORY ONLY. Never write a default to the database.
// Storing a default would give it a fresh `updated_at`, and under latest-wins sync it could
// overwrite a real choice the user made on another device. A key that is missing from the
// table means "the user has not chosen yet" (which is also what triggers the one-time prompts).

export const screenTransitions = [
  ['slide', 'Slide left'], ['up', 'Slide up'], ['fade', 'Fade'], ['pop', 'Zoom'], ['none', 'None'],
] as const;
export const readerTransitions = [
  ['fade', 'Fade'], ['slide', 'Slide with turn'], ['turn', 'Page turn'], ['pop', 'Zoom in'], ['none', 'None'],
] as const;
export const loadingChoices = [
  ['both', 'Both'], ['main', 'Main menu'], ['reader', 'Reader'], ['none', 'Neither'],
] as const;
export type LoadingArea = 'main' | 'reader';

export function animateLoading(choice: typeof loadingChoices[number][0], area: LoadingArea, reduced: boolean) {
  return !reduced && (choice === 'both' || choice === area);
}

export const SettingKeys = {
  // Reader (synced)
  pageLabel: 'reader.pageLabel',
  pageScope: 'reader.pageScope',
  readerPercentageMode: 'reader.percentageMode',
  readerProgressChapterCount: 'reader.progressChapterCount',
  readerStyle: 'reader.style',
  readerHighlightStyle: 'reader.highlightStyle',
  readerNextButton: 'reader.nextChapterButton',
  readerEdgeTaps: 'reader.edgeTaps',
  expandHighlight: 'reader.expandHighlight',
  // Legacy boolean retained for validating backups and sync snapshots from v1.9.0.
  popupNotes: 'reader.popupNotes',
  expandNote: 'reader.expandNote',
  readerTransition: 'reader.transition',
  readerTransitionSpeed: 'reader.transitionSpeed',

  // Library (synced)
  libraryOrderMode: 'library.orderMode',
  libraryPlacements: 'device.libraryPlacements',
  libraryPlacementBasis: 'device.libraryPlacementBasis',
  libraryManualIds: 'device.libraryManualIds', // Previous development version
  historyManualIds: 'device.historyManualIds',
  historySimplified: 'device.historySimplified',
  language: 'device.language',
  historyOrder: 'device.historyOrder',
  librarySort: 'library.sort',
  librarySortDirection: 'library.sortDirection',
  libraryFilters: 'library.filters',

  // Device-local (prefixed `device.` — stored with dirty = 0, never pushed)
  activeCategory: 'device.activeCategory',
  buttonSize: 'device.buttonSize',
  deviceNavMode: 'device.navMode',
  deviceScrollbars: 'device.scrollbars',
  deviceLibraryLayout: 'device.libraryLayout',
  deviceViewMode: 'device.viewMode',
  headerCount: 'device.headerCount',
  categoryCount: 'device.categoryCount',
  listLength: 'device.listLength',
  linkBooks: 'device.linkBooks',
  deviceGridSize: 'device.gridSize',
  storageView: 'device.storageView',
  deviceImportMethod: 'device.importMethod',
  launcherBooks: 'device.launcherBooks',
  pureBlack: 'device.pureBlack',
  dateFormat: 'device.dateFormat',
  timeFormat: 'device.timeFormat',
  deviceTheme: 'device.theme',
  deviceAccent: 'device.accent',
  deviceAppFont: 'device.appFont',
  deviceProfileIcon: 'device.profileIcon',
  deviceThemeMotion: 'device.themeMotion',
  deviceShowBadges: 'device.showBadges',
  deviceShowFormatBadge: 'device.showFormatBadge',
  deviceShowProgressBadge: 'device.showProgressBadge',
  deviceLibraryProgress: 'device.libraryProgress',
  deviceShowDetails: 'device.showDetails',
  deviceCoverFit: 'device.coverFit',
  deviceSearchHistory: 'device.searchHistory',
  motionStyle: 'device.motionStyle',
  loadingAnimation: 'device.loadingAnimation',
  motionTiming: 'device.motionTiming',
  deviceReaderBrightness: 'device.readerBrightness',
  deviceOnboardingSeen: 'device.onboardingSeen',
} as const;

export type SettingKey = (typeof SettingKeys)[keyof typeof SettingKeys];

/** Per-book reading style override: `reader.book.<documentId>` (synced, JSON partial). */
export function readerBookKey(documentId: string): string {
  return `reader.book.${documentId}`;
}

/** True for keys that must never be pushed to the server (device-local). */
export function isDeviceLocalKey(key: string): boolean {
  return key.startsWith('device.');
}

// --- Value types -------------------------------------------------------------

/** Reader progress label: percentage of the whole book, or of the current chapter only. */
export type PercentageMode = 'book' | 'chapter';
export type HeadingAlignment = 'publisher' | 'left' | 'center' | 'right';
export const dividerOrigins = [
  ['left', 'Left to right'], ['right', 'Right to left'], ['center', 'Center to both edges'],
  ['centerLeft', 'Center to left edge'], ['centerRight', 'Center to right edge'],
] as const;
export const dividerStyles = [
  ['solid', 'Default'], ['double', 'Double line'], ['wave', 'Wavy'], ['diamond', 'Stylish diamond'],
  ['circles', 'Circles at the ends'], ['dashed', 'Dashed'],
] as const;
export type DividerAppearance = {
  dividerLength: number;
  dividerOrigin: typeof dividerOrigins[number][0];
  dividerStyle: typeof dividerStyles[number][0];
};
export type HeadingDivider = 'publisher' | 'inset' | 'full' | 'none';

/**
 * Library ordering:
 *  - 'recent': opening a book moves it to the top (ordered by recency)
 *  - 'fixed' : order comes only from the chosen sort and filters; opening never moves a book
 */
export type LibraryOrderMode = 'recent' | 'fixed';
export type LibraryPlacement = { id: string; slot: number };

export type LibrarySort = 'title' | 'author' | 'added' | 'lastRead' | 'progress';
export type SortDirection = 'asc' | 'desc';

export const documentFormats = ['epub', 'txt', 'pdf', 'md'] as const;
export type DocumentFormat = typeof documentFormats[number];
export type CountVisibility = 'always' | 'active' | 'never';

export function countVisible(mode: CountVisibility, active: boolean) {
  return mode === 'always' || (mode === 'active' && active);
}
export type ReadingStatus = 'unread' | 'inProgress' | 'finished';

export interface LibraryFilters {
  formats?: DocumentFormat[];
  status?: ReadingStatus[];
}

/** Navigation chrome: bottom tab bar, or a hidden side drawer. */
export type NavMode = 'bottom' | 'side' | 'auto';
/** Starting library layout: 2-column captions or 3-column overlays. */
export type LibraryLayout = 'cols2' | 'cols3';
export type ViewMode = 'grid' | 'list';
export type GridSize = 2 | 3 | 4;
export const libraryProgressIndicators = {
  both: { showProgressBadge: true, showProgressBar: true },
  badge: { showProgressBadge: true, showProgressBar: false },
  bar: { showProgressBadge: false, showProgressBar: true },
  none: { showProgressBadge: false, showProgressBar: false },
} as const;
export type LibraryProgress = keyof typeof libraryProgressIndicators;

export function resolveLibraryProgress(stored: unknown, legacyBadge: boolean): LibraryProgress {
  if (stored === 'both' || stored === 'badge' || stored === 'bar' || stored === 'none') return stored;
  return legacyBadge ? 'both' : 'bar';
}
export type ImportMethod = 'scan' | 'manual';
export type AppThemeChoice = 'system' | 'dark' | 'light' | 'sepia';
export const accentChoices = [
  ['green', 'Green'], ['blue', 'Blue'], ['dynamic', 'Dynamic'], ['cappuccin', 'Cappuccin'],
  ['purple', 'Purple'], ['teal', 'Teal'], ['rose', 'Rose'], ['amber', 'Amber'],
] as const;
export type AccentChoice = typeof accentChoices[number][0];
export type AppFontChoice = 'system' | 'serif' | 'humanist' | 'mono';
export type CoverFit = 'full' | 'crop';

/** Auto pages on wide screens and scrolls by chapter on narrow screens. */
export type ReadingFlow = 'auto' | 'paged' | 'scrolled' | 'continuous';
export type TextAlign = 'left' | 'justify';

/**
 * Reading display style. Style only — never changes character offsets.
 * `size` is a percentage of the base font size (60–200, default 100) and
 * `mar` is horizontal margin as a percentage of the reading width (0–10).
 */
export interface ReadingStyle extends DividerAppearance {
  pdfText: boolean;
  fam: 'lora' | 'neuton' | 'alegreyaSans' | 'lato' | 'literata' | 'atkinson' | 'book' | 'serif' | 'sans' | 'mono' | 'condensed' | 'casual' | 'light';
  wt: 400 | 500 | 700;
  size: number; // percent of base size
  lh: number; // line-height multiplier
  mar: number; // horizontal margin, % of reading width
  bg: string; // hex color
  tx: string; // hex color
  flow: ReadingFlow;
  align: TextAlign;
  indentParagraphs: boolean;
  paragraphSpacing: number; // adjustment to book spacing, in em
  indentLength: number; // em spaces
  headingAlign: HeadingAlignment;
  headingDivider: HeadingDivider;
  customizeDivider: boolean;
  dividerTop: number;
  dividerBottom: number;
  bookLineHeight: boolean;
}

export interface SettingValues {
  [SettingKeys.readerHighlightStyle]: string;
  [SettingKeys.readerNextButton]: boolean;
  [SettingKeys.readerEdgeTaps]: boolean;
  [SettingKeys.expandHighlight]: boolean;
  [SettingKeys.popupNotes]: boolean;
  [SettingKeys.expandNote]: boolean;
  [SettingKeys.readerTransition]: typeof readerTransitions[number][0];
  [SettingKeys.readerTransitionSpeed]: 'fast' | 'normal' | 'slow';
  [SettingKeys.readerPercentageMode]: PercentageMode;
  [SettingKeys.readerProgressChapterCount]: boolean;
  [SettingKeys.readerStyle]: ReadingStyle;
  [SettingKeys.libraryOrderMode]: LibraryOrderMode;
  [SettingKeys.libraryPlacements]: LibraryPlacement[];
  [SettingKeys.libraryPlacementBasis]: string;
  [SettingKeys.libraryManualIds]: string[];
  [SettingKeys.historyManualIds]: string[];
  [SettingKeys.historySimplified]: boolean;
  [SettingKeys.language]: import('./translations').Language;
  [SettingKeys.historyOrder]: 'newest' | 'oldest' | 'manual';
  [SettingKeys.librarySort]: LibrarySort;
  [SettingKeys.librarySortDirection]: SortDirection;
  [SettingKeys.libraryFilters]: LibraryFilters;
  [SettingKeys.activeCategory]: string;
  [SettingKeys.pageLabel]: 'fraction' | 'words';
  [SettingKeys.pageScope]: PercentageMode;
  [SettingKeys.buttonSize]: 'compact' | 'standard' | 'large';
  [SettingKeys.deviceNavMode]: NavMode;
  [SettingKeys.deviceScrollbars]: 'both' | 'main' | 'reader' | 'none';
  [SettingKeys.deviceLibraryLayout]: LibraryLayout;
  [SettingKeys.deviceViewMode]: ViewMode;
  [SettingKeys.headerCount]: CountVisibility;
  [SettingKeys.categoryCount]: CountVisibility;
  [SettingKeys.listLength]: 'chapters' | 'pages';
  [SettingKeys.linkBooks]: boolean;
  [SettingKeys.deviceGridSize]: GridSize;
  [SettingKeys.storageView]: 'simple' | 'comprehensive';
  [SettingKeys.deviceImportMethod]: ImportMethod;
  [SettingKeys.launcherBooks]: boolean;
  [SettingKeys.pureBlack]: boolean;
  [SettingKeys.dateFormat]: 'system' | 'day' | 'month';
  [SettingKeys.timeFormat]: 'system' | '12' | '24';
  [SettingKeys.deviceTheme]: AppThemeChoice;
  [SettingKeys.deviceAccent]: AccentChoice;
  [SettingKeys.deviceAppFont]: AppFontChoice;
  [SettingKeys.deviceProfileIcon]: boolean;
  [SettingKeys.deviceThemeMotion]: boolean;
  [SettingKeys.deviceShowBadges]: boolean;
  [SettingKeys.deviceShowFormatBadge]: boolean;
  [SettingKeys.deviceShowProgressBadge]: boolean;
  [SettingKeys.deviceLibraryProgress]: LibraryProgress;
  [SettingKeys.deviceShowDetails]: boolean;
  [SettingKeys.deviceCoverFit]: CoverFit;
  [SettingKeys.deviceSearchHistory]: string[];
  [SettingKeys.motionStyle]: typeof screenTransitions[number][0];
  [SettingKeys.loadingAnimation]: typeof loadingChoices[number][0];
  [SettingKeys.motionTiming]: 'fast' | 'balanced' | 'relaxed';
  [SettingKeys.deviceReaderBrightness]: BrightnessPreference;
  [SettingKeys.deviceOnboardingSeen]: boolean;
}

// --- In-memory defaults (never persisted) -----------------------------------

export type BrightnessPreference = number | 'auto';
export const MIN_READER_BRIGHTNESS = 1;
export function brightnessPreference(value: BrightnessPreference): BrightnessPreference {
  return value === 'auto' ? value : readerBrightnessPercent(value);
}

// Below 10%, darken the rendered page as well, including on displays with a high hardware floor.
export function readingDimOpacity(value: BrightnessPreference) {
  return value === 'auto' ? 0 : Math.max(0, 10 - readerBrightnessPercent(value)) / 9 * 0.6;
}

export function readerBrightnessPercent(value: number) {
  return Number.isFinite(value) ? Math.max(MIN_READER_BRIGHTNESS, Math.min(100, Math.round(value))) : 100;
}

export const DEFAULT_READING_STYLE: ReadingStyle = {
  pdfText: false,
  fam: 'book',
  wt: 400,
  size: 100,
  lh: 1.6,
  mar: 2,
  bg: '#121212',
  tx: '#e6e6e6',
  flow: 'scrolled',
  align: 'justify',
  indentParagraphs: false,
  paragraphSpacing: 0,
  indentLength: 2,
  headingAlign: 'publisher',
  headingDivider: 'publisher',
  customizeDivider: false,
  dividerLength: 80,
  dividerOrigin: 'center',
  dividerStyle: 'solid',
  dividerTop: 4,
  dividerBottom: 0,
  bookLineHeight: true,
};

export const SettingDefaults: SettingValues = {
  [SettingKeys.readerHighlightStyle]: '#f4e88b',
  [SettingKeys.readerNextButton]: true,
  [SettingKeys.readerEdgeTaps]: true,
  [SettingKeys.expandHighlight]: true,
  [SettingKeys.popupNotes]: true,
  [SettingKeys.expandNote]: false,
  [SettingKeys.readerTransition]: 'fade',
  [SettingKeys.readerTransitionSpeed]: 'normal',
  [SettingKeys.readerPercentageMode]: 'book',
  [SettingKeys.readerProgressChapterCount]: true,
  [SettingKeys.readerStyle]: DEFAULT_READING_STYLE,
  [SettingKeys.libraryOrderMode]: 'recent',
  [SettingKeys.libraryPlacements]: [],
  [SettingKeys.libraryPlacementBasis]: '',
  [SettingKeys.libraryManualIds]: [],
  [SettingKeys.historyManualIds]: [],
  [SettingKeys.historySimplified]: false,
  [SettingKeys.language]: 'en',
  [SettingKeys.historyOrder]: 'newest',
  [SettingKeys.librarySort]: 'added',
  [SettingKeys.librarySortDirection]: 'desc',
  [SettingKeys.libraryFilters]: {},
  [SettingKeys.activeCategory]: 'all',
  [SettingKeys.pageLabel]: 'fraction',
  [SettingKeys.pageScope]: 'chapter',
  [SettingKeys.buttonSize]: 'compact',
  [SettingKeys.deviceNavMode]: 'bottom',
  [SettingKeys.deviceScrollbars]: 'both',
  [SettingKeys.deviceLibraryLayout]: 'cols2',
  [SettingKeys.deviceViewMode]: 'grid',
  [SettingKeys.headerCount]: 'always',
  [SettingKeys.categoryCount]: 'always',
  [SettingKeys.listLength]: 'chapters',
  [SettingKeys.linkBooks]: true,
  [SettingKeys.deviceGridSize]: 2,
  [SettingKeys.storageView]: 'simple',
  [SettingKeys.deviceImportMethod]: 'scan',
  [SettingKeys.launcherBooks]: false,
  [SettingKeys.pureBlack]: true,
  [SettingKeys.dateFormat]: 'system',
  [SettingKeys.timeFormat]: 'system',
  [SettingKeys.deviceTheme]: 'system',
  [SettingKeys.deviceAccent]: 'green',
  [SettingKeys.deviceAppFont]: 'system',
  [SettingKeys.deviceProfileIcon]: true,
  [SettingKeys.deviceThemeMotion]: true,
  [SettingKeys.deviceShowBadges]: true,
  [SettingKeys.deviceShowFormatBadge]: true,
  [SettingKeys.deviceShowProgressBadge]: true,
  [SettingKeys.deviceLibraryProgress]: 'both',
  [SettingKeys.deviceShowDetails]: true,
  [SettingKeys.deviceCoverFit]: 'crop',
  [SettingKeys.deviceSearchHistory]: [],
  [SettingKeys.motionStyle]: 'slide',
  [SettingKeys.loadingAnimation]: 'both',
  [SettingKeys.motionTiming]: 'balanced',
  [SettingKeys.deviceReaderBrightness]: 100,
  [SettingKeys.deviceOnboardingSeen]: false,
};

// --- Related constants -------------------------------------------------------

/** A book counts as "finished" when its book-wide percent is at or above this value (0 to 1). */
export const FINISHED_THRESHOLD = 0.99;

// --- Typed helpers for (de)serializing values to the JSON text column ---------

export function serializeSetting<K extends keyof SettingValues>(
  _key: K,
  value: SettingValues[K]
): string {
  return JSON.stringify(value);
}

/** Returns the parsed value, or `undefined` if the stored text is missing or invalid. */
export function parseSetting<K extends keyof SettingValues>(
  key: K,
  raw: string | null | undefined
): SettingValues[K] | undefined {
  if (raw == null) return undefined;
  try {
    const value = JSON.parse(raw);
    if (key === SettingKeys.motionStyle && value === 'fromLeft') return 'slide' as SettingValues[K];
    // Older backups used "lazy" for a fade with animated placeholders.
    if (value === 'lazy' && (key === SettingKeys.motionStyle || key === SettingKeys.readerTransition)) {
      return 'fade' as SettingValues[K];
    }
    return value as SettingValues[K];
  } catch {
    return undefined;
  }
}

/** Value to use at runtime: the stored choice if present, otherwise the in-memory default. */
export function resolveSetting<K extends keyof SettingValues>(
  key: K,
  raw: string | null | undefined
): SettingValues[K] {
  return parseSetting(key, raw) ?? SettingDefaults[key];
}

type SettingsSnapshot = { raw: Record<string, string>; values: SettingValues };

// Keep object settings stable across unrelated writes and full database reloads.
// Derived values (screen width, legacy badge preferences) belong to the provider.
export function settingsSnapshot(raw: Record<string, string>, previous?: SettingsSnapshot): SettingsSnapshot {
  const values = { ...SettingDefaults };
  for (const key of Object.keys(SettingDefaults) as SettingKey[]) {
    if (raw[key] === undefined) continue;
    const value = previous?.raw[key] === raw[key] ? previous.values[key] : resolveSetting(key, raw[key]);
    (values as Record<SettingKey, unknown>)[key] = value;
  }
  return { raw, values };
}

/** Parse a per-book reading style override (`reader.book.<id>`); `undefined` if absent/invalid. */
export function parseBookStyle(raw: string | null | undefined): Partial<ReadingStyle> | undefined {
  if (raw == null) return undefined;
  try {
    const v = JSON.parse(raw) as Partial<ReadingStyle>;
    return v && typeof v === 'object' ? v : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Normalize a stored style patch to current units. Styles saved before the
 * percentage change stored `size` in pt (14–28) and `mar` in px (0–48);
 * current values are percentages (size 60–200, mar 0–10).
 */
export function normalizeStylePatch(
  patch: Partial<ReadingStyle> | undefined
): Partial<ReadingStyle> | undefined {
  if (!patch) return patch;
  const { headingUnderline, ...out } = patch as Partial<ReadingStyle> & { headingUnderline?: string };
  if (!out.headingDivider && headingUnderline) {
    if (headingUnderline === 'on') out.headingDivider = 'inset';
    if (headingUnderline === 'off') out.headingDivider = 'none';
    if (headingUnderline === 'publisher') out.headingDivider = 'publisher';
  }
  if (out.customizeDivider === undefined && out.headingDivider) out.customizeDivider = out.headingDivider !== 'publisher';
  if (out.dividerLength === undefined && (out.headingDivider === 'full' || out.headingDivider === 'inset')) {
    out.dividerLength = out.headingDivider === 'full' ? 100 : 80;
  }
  if (out.dividerLength !== undefined) {
    if (Number.isFinite(out.dividerLength)) out.dividerLength = Math.max(1, Math.min(100, Math.round(out.dividerLength)));
    else delete out.dividerLength;
  }
  if (!dividerOrigins.some(([key]) => key === out.dividerOrigin)) delete out.dividerOrigin;
  if (!dividerStyles.some(([key]) => key === out.dividerStyle)) delete out.dividerStyle;
  if (out.bookLineHeight === undefined && out.lh !== undefined) out.bookLineHeight = false;
  for (const key of ['dividerTop', 'dividerBottom'] as const) {
    const value = out[key];
    if (value !== undefined) {
      if (Number.isFinite(value)) out[key] = Math.max(0, Math.min(48, Math.round(value)));
      else delete out[key];
    }
  }
  if (out.paragraphSpacing !== undefined) {
    out.paragraphSpacing = Number.isFinite(out.paragraphSpacing) ? Math.max(-1, Math.min(2, out.paragraphSpacing)) : 0;
  }
  if (out.indentLength !== undefined) {
    out.indentLength = Number.isFinite(out.indentLength) ? Math.max(1, Math.min(4, Math.round(out.indentLength))) : 2;
  }
  if (typeof out.size === 'number' && out.size > 0 && out.size <= 30) {
    out.size = Math.round((out.size / 18) * 100);
  }
  if (typeof out.mar === 'number' && out.mar > 10) {
    out.mar = Math.min(10, Math.round(out.mar / 4));
  }
  if (out.headingAlign !== undefined && !['publisher', 'left', 'center', 'right'].includes(out.headingAlign)) {
    delete out.headingAlign;
  }
  if (out.headingDivider !== undefined && !['publisher', 'inset', 'full', 'none'].includes(out.headingDivider)) {
    delete out.headingDivider;
  }
  return out;
}
