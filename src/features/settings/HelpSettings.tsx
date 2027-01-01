import { SlideReveal } from '@/components/ui/SlideReveal';
import { useWelcomeTour } from './WelcomeTour';
import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { RippleButton } from '@/components/ui/RippleButton';
import { ScrollView, Text, View } from 'react-native';
import { ButtonRow, PrimaryButton, Section } from '@/components/ui/controls';
import { Icon } from '@/components/ui/icon';
import { useAppTheme } from '@/theme/ThemeProvider';
import { ProjectLinks } from './ProjectLinks';
import { SettingsPage } from './SettingsPage';

const pages = [
  { title: 'Import and files', questions: [
    ['Which books can I import?', 'Choose a DRM-free EPUB, unlocked PDF, TXT or Markdown (.md) file in Import. On Android, tap More beside File types to filter both scan pages. Swipe between Shared storage and Scan folder. Check the files you want, then tap Add to library at the bottom right. You can also use Open with → Sirum in your file manager.'],
    ['Why did an import fail?', 'Open Import history below the scan or file picker controls to see the filename, time, outcome and reason. For a cloud file, download a local copy first.'],
    ['How do I read Markdown or plain text?', 'Use UTF-8 or UTF-16 with a byte order mark. Save as .md for formatted headings, lists and emphasis, or .txt to keep the original punctuation. Linked images show their description.'],
    ['Can I search or highlight a PDF?', 'On Android 15 or later, search a PDF with embedded text or choose Aa → Text to select and highlight passages. Aa → Original returns to the printed page. Scans and older Android devices keep the original view and zoom.'],
  ] },
  { title: 'Library and reading', questions: [
    ['How do I organize several books?', 'Hold a book, then tap more entries. Open More to change completion status or organize your selection. Mark as finished moves to 100%. Mark as unfinished moves to 0%. Bookmark your place before confirming. Tap New category to make a destination here. Add to keeps existing categories. Move to replaces them and is available when selecting books inside a custom category.'],
    ['How do I reorder categories?', 'Hold a category tab in Library until it lifts, then drag sideways. In Settings → Categories, hold the three-line handle and drag up or down, or tap the handle to choose a position. All always stays first.'],
    ['How do I hide book counts?', 'Open Settings → Library → Indicators → Book counts. The Library total counts every book once across categories. Show it on All, always or never. Category counts have a separate setting.'],
    ['How do I open books from the home screen?', 'Enable Show book shortcuts and widget titles in Settings → Library → Order and add the Sirum Library widget or hold the app icon. The widget shows up to three covers with titles, progress, format and author. Turn it off to hide them.'],
    ['Where is my reading profile?', 'Tap your picture in Library or your name in Settings. Profile shows the books, progress and saved passages on this device. You can change the picture even as Guest.'],
    ['Can I use a background picture?', 'Open Settings → Appearance → Theme → Personalize. Choose a look, a custom color or an image from your device. Switch Main menu and Reader independently. Turn Reader off to restore your saved page colors.'],
    ['How do I change the reading layout?', 'Tap the passage, then Aa. Choose Typography or Layout for per-book settings. Settings → Reader controls the defaults.'],
  ] },
  { title: 'Backups and sync', questions: [
    ['Where are my books and notes stored?', 'Books, progress and annotations are stored locally. Uninstalling Sirum or clearing app storage can erase them. Keep your original book files backed up.'],
    ['Where does Sirum save backups?', 'Open Settings → Backups, tap Export backup and confirm. On Android, the first picker suggests your book scan folder if you have selected one. Tap Use this folder to keep books and backups together, or choose another destination. Reading data backup shows the saved path. Each device updates one file in the chosen folder. Keep a separate copy if you need an older version. Choose Daily or Weekly on Android for automatic backups, or Off for manual exports.'],
    ['How do I restore my reading data?', 'Import the original books, choose the folder containing your backups, and tap Import backup. Select a detected file or browse for another copy. Review its details and tap Restore backup. Identical books match even when renamed. If books are missing, import them and restore again.'],
    ['How do I sync between devices?', 'In a configured mobile build, open Settings → Sync, sign in with the same Google account on each device and tap Sync now. Confirm the account and preference choice. Import the original books on both devices. The latest reading positions and edits win. Book files, covers and search history stay local. Deletions do not propagate.'],
  ] },
  { title: 'Settings and updates', questions: [
    ['How can I find a setting?', 'Tap the magnifying glass in Settings. Try “font size”, “brightness” or “backup”. Tap a result to jump to that section. Go back to return to your results.'],
    ['Do I need to reinstall or sync to save space?', 'Keep Sirum installed and choose Update. We recommend exporting a reading data backup first. Sync is optional. Startup clears old temporary files. For older books, open Settings → Import and storage → Reduce book storage. Check your place in a book before linking any originals.'],
    ['Why does Sirum use more space than the APK?', 'Android can read local files in place. Keep linked files where they are and import the same file again if you move it. For older imports use Settings → Import and storage → Reduce book storage, then Link existing books. Private copies and pending updates can exceed 100 MB. Android’s Clear storage can erase your library and notes.'],
    ['How do I check for updates?', 'Open Settings → About → App updates. You can read the last release notes offline. Production Android builds can download and open the verified APK.'],
  ] },
];

function Questions() {
  const { colors, accent } = useAppTheme();
  const [open, setOpen] = useState('');
  const [page, setPage] = useState(0);
  const [width, setWidth] = useState(0);
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  return <View onLayout={e => setWidth(e.nativeEvent.layout.width)}>
    <View className="flex-row items-center flex-wrap justify-between">
      <Text accessibilityLiveRegion="polite" className="font-ui text-mu text-sm">{pages[page].title}</Text>
      <View className="flex-row">
        {pages.map(({ title }, i) => <RippleButton circle key={title} accessibilityRole="tab"
          accessibilityLabel={title + ', ' + (i + 1) + ' of ' + pages.length} accessibilityState={{ selected: page === i }}
          style={{ width: 32, height: 44, alignItems: 'center', justifyContent: 'center' }}
          onPress={() => pager.current?.scrollTo({ x: i * width, animated: false })}>
          <View style={{ width: i === page ? 16 : 7, height: 7, borderRadius: 4,
            backgroundColor: i === page ? accent.hex : colors.mu, opacity: i === page ? 1 : 0.55 }} />
        </RippleButton>)}
      </View>
    </View>
    {width > 0 && <ScrollView key={width} ref={pager} horizontal pagingEnabled nestedScrollEnabled
      showsHorizontalScrollIndicator={false} contentOffset={{ x: page * width, y: 0 }}
      onScroll={e => {
        const next = Math.max(0, Math.min(pages.length - 1, Math.round(e.nativeEvent.contentOffset.x / width)));
        if (next !== page) { setOpen(''); setPage(next); }
      }} scrollEventThrottle={32}>
      {pages.map(({ title, questions }, i) => <View key={title} style={{ width }}
        accessibilityElementsHidden={i !== page} importantForAccessibility={i === page ? 'auto' : 'no-hide-descendants'}>
        {questions.map(([q, a]) => <RippleButton key={q} accessibilityRole="button"
          accessibilityState={{ expanded: open === q }} onPress={() => setOpen(open === q ? '' : q)}
          className="border-t border-line min-h-12 justify-center py-3">
          <View className="flex-row items-center gap-2">
            <Text className="flex-1 font-ui text-tx font-semibold">{q}</Text>
            <Icon name={open === q ? 'chevron-up' : 'chevron-down'} size={17} tone="muted" />
          </View>
          <SlideReveal expanded={open === q}><Text className="mt-2 font-ui text-mu">{a}</Text></SlideReveal>
        </RippleButton>)}
      </View>)}
    </ScrollView>}
  </View>;
}

export default function HelpSettings() {
  const { replay } = useWelcomeTour();
  const router = useRouter();
  return <SettingsPage title="Help">
    <Section title="Getting started" description="Search the offline Reader Guide for a word or phrase, or replay the tour.">
      <ButtonRow>
        <PrimaryButton label="Reader Guide" onPress={() => router.push('/settings-guide')} />
        <PrimaryButton ghost label="Replay welcome tour" onPress={replay} />
      </ButtonRow>
    </Section>
    <Section title="Frequently asked questions"><Questions /></Section>
    <ProjectLinks />
  </SettingsPage>;
}
