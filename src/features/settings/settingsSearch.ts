import { settingsTabs } from './settingsTabs.ts';

// The section and group names are the same English keys rendered by the controls.
// Keep the index independent of the mounted pages (some start storage or account work).
type Entry = {
  page: string;
  section: string;
  labels?: string[];
  keywords?: string;
  group?: string;
  android?: boolean;
};

const entries: Entry[] = [
  { page: 'Appearance', section: 'App language', keywords: 'locale English Filipino Español Français 中文 简体中文 Português Deutsch 日本語 Bahasa Indonesia' },
  { page: 'Appearance', section: 'Personalize', labels: ['Pick a custom color', 'Use image from device', 'Animate themes'], keywords: 'theme wallpaper background picture photo nature halloween ocean robotic space snowy' },
  { page: 'Appearance', section: 'Theme', labels: ['Pure black dark mode', 'Sepia theme', 'Light', 'Dark', 'System'], keywords: 'accent color colour palette OLED AMOLED dynamic teal rose plum amber' },
  { page: 'Appearance', section: 'Navigation layout', labels: ['Show profile icon in headers', 'Bottom bar', 'Side drawer'], keywords: 'menu tabs' },
  { page: 'Appearance', section: 'Button size', labels: ['Compact', 'Standard', 'Large'], keywords: 'controls toolbar icons smaller larger' },
  { page: 'Appearance', section: 'Date format', labels: ['Day first', 'Month first'] },
  { page: 'Appearance', section: 'Time format', keywords: 'clock 12 24 hour' },
  { page: 'Appearance', section: 'Screen transitions', labels: ['Transition style', 'Quick', 'Balanced', 'Relaxed', 'Fade', 'Slide left', 'Slide up', 'Zoom'], keywords: 'motion animation speed opening closing sliding popping' },
  { page: 'Appearance', section: 'Loading animation', keywords: 'lazy loading shimmer skeleton placeholders main menu reader both neither' },
  { page: 'Appearance', section: 'Show scrollbars', keywords: 'scroll bars indicators' },
  { page: 'Appearance', section: 'App font', keywords: 'typeface system serif humanist mono' },
  { page: 'Library', section: 'Library layout', labels: ['Grid', 'List', 'Columns', 'Show title and author', 'Show file type', 'Book length', 'Estimated pages', 'Chapters'], keywords: 'format badge details' },
  { page: 'Library', section: 'Book counts', labels: ['Library total', 'Category counts', 'All tab only', 'Active only'], keywords: 'number entries header counter active categories tabs' },
  { page: 'Library', section: 'Library order', labels: ['Recently opened first', 'Sort by field', 'Refresh order and clear placements'], keywords: 'reorder fixed' },
  { page: 'Library', section: 'Reading progress', labels: ['Badge and bar', 'Hide both'], keywords: 'percentage' },
  { page: 'Library', section: 'Cover fit', labels: ['Show full cover', 'Fill frame'], keywords: 'crop thumbnail image' },
  { page: 'Library', section: 'Android home screen', labels: ['Show book shortcuts and widget titles'], keywords: 'launcher icon covers progress author format', android: true },
  { page: 'Categories', section: 'Categories', keywords: 'new add delete edit organize books reorder move drag drop grip handle position tabs' },
  { page: 'Reader', section: 'Contents panel', labels: ['Show highlighted text', 'Show attached notes'], keywords: 'annotations expand' },
  { page: 'Reader', section: 'Chapter navigation', labels: ['Turn with edge taps', 'Next chapter button', 'Page and chapter turns', 'Transition speed', 'Slide with turn', 'Page turn', 'Zoom in', 'Fade'], keywords: 'page turn swipe animation transition style sliding pop popping' },
  { page: 'Reader', section: 'Progress display', labels: ['Scrolling percentage', 'Paged progress', 'Page label', 'Chapter count in the progress bar'], keywords: 'number whole book current chapter' },
  { page: 'Reader', section: 'Reading display', labels: ['Theme', 'Customize reading theme'], keywords: 'page background color style text colors' },
  { page: 'Reader', section: 'Reading display', group: 'Typography', labels: ['Font', 'Weight', 'Text size', 'Line height', 'Use book line spacing'], keywords: 'font size typeface reading neuton lora alegreya sans atkinson literata lato' },
  { page: 'Reader', section: 'Reading display', group: 'Page layout', labels: ['Paragraph spacing adjustment', 'Indent the first line', 'Indent length', 'Margin', 'Flow', 'Text align', 'Paged', 'Scrolled', 'Continuous'], keywords: 'alignment justify' },
  { page: 'Reader', section: 'Reading display', group: 'Chapter headings', labels: ['Alignment', 'Customize header divider', 'Divider style', 'Divider length'], keywords: 'space above below direction' },
  { page: 'Reader', section: 'Brightness', keywords: 'dim light auto screen' },
  { page: 'Import and storage', section: 'Import method', labels: ['Read local books in place', 'Scan device', 'Manual import'], keywords: 'linked private copy', android: true },
  { page: 'Import and storage', section: 'Device scan', labels: ['Allow device scan', 'Manage device access'], keywords: 'all files storage permissions', android: true },
  { page: 'Import and storage', section: 'Storage access', labels: ['Allow storage access', 'Forget folder'], keywords: 'scan folder permissions', android: true },
  { page: 'Import and storage', section: 'Storage usage', labels: ['Simple', 'Comprehensive', 'Clear temporary files', 'Reduce book storage'], keywords: 'chart graph cache space size installed app user data cleanup' },
  { page: 'Import and storage', section: 'Storage usage', group: 'Link existing books', keywords: 'private copies originals', android: true },
  { page: 'Import and storage', section: 'Storage usage', group: 'Storage by book', keywords: 'file size' },
  { page: 'Backups', section: 'Reading data backup', labels: ['Backup folder', 'Export backup', 'Import backup', 'Restore backup'], keywords: 'save transfer json' },
  { page: 'Backups', section: 'Reading data backup', labels: ['Automatic backup', 'Daily', 'Weekly'], keywords: 'schedule frequency', android: true },
  { page: 'Sync', section: 'Account', labels: ['Sign in with Google', 'Sign out on this device'], keywords: 'login logout' },
  { page: 'Sync', section: 'Reading data', labels: ['Sync now', 'Remove cloud data…'], keywords: 'online supabase delete cloud copy' },
  { page: 'Help', section: 'Getting started', labels: ['Reader Guide', 'Replay welcome tour'], keywords: 'offline manual tutorial search guide' },
  { page: 'Help', section: 'Frequently asked questions', keywords: 'faq troubleshooting EPUB TXT PDF Markdown' },
  { page: 'About', section: 'Sirum', keywords: 'app version' },
  { page: 'About', section: 'App updates', labels: ['Check for updates', 'Last release notes'], keywords: 'download apk changelog' },
  { page: 'About', section: 'Notifications', labels: ['Open Android settings'], keywords: 'alerts permissions', android: true },
  { page: 'About', section: 'Developer and support', keywords: 'github issue bug contact source code' },
  { page: 'About', section: 'Privacy', keywords: 'personal data' },
  { page: 'About', section: 'Licenses', labels: ['Reader font licenses'], keywords: 'notices' },
];

const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

export function findSettings(query: string, platform: string, t: (label: string) => string) {
  const phrase = normalize(query);
  if (!phrase) return [];
  const terms = phrase.split(/\s+/);
  // Prefix matching keeps "count" from matching "account". Scripts without
  // word separators can still match any part of a translated label.
  const matches = (s: string) => terms.every(term => /^[a-z0-9]+$/.test(term)
    ? s.split(/[^a-z0-9]+/).some(word => word.startsWith(term))
    : s.includes(term));
  const searchable = (label: string) => normalize(label + ' ' + t(label));
  return entries.flatMap(entry => {
    if ((entry.android && platform !== 'android') || (entry.page === 'Backups' && platform === 'web')) return [];
    const { page, section, group, labels = [] } = entry;
    const tab = settingsTabs[page]?.find(item => item.sections.includes(section))?.label;
    const base = [page, tab ?? '', section, group ?? ''].map(searchable).join(' ');
    const options = labels.map(searchable);
    if (!matches([base, ...options, normalize(entry.keywords ?? '')].join(' '))) return [];
    const titles = labels.filter((_, i) => matches(options[i]));
    if (!titles.length || matches(searchable(group ?? section))) titles.push(group ?? section);
    return titles.map(title => {
      const score = [title, t(title)].some(s => normalize(s).startsWith(phrase)) ? 0 : matches(searchable(title)) ? 1 : 2;
      return { ...entry, title, score };
    });
  }).sort((a, b) => a.score - b.score).filter((item, index, list) =>
    index === list.findIndex(other => other.page === item.page && other.title === item.title));
}
