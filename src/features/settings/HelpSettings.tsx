import { useWelcomeTour } from './WelcomeTour';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { PrimaryButton, Section } from '@/components/ui/controls';
import { ProjectLinks } from './ProjectLinks';
import { SettingsPage } from './SettingsPage';

const questions = [
  ['Which books can I import?', 'Sirum reads reflowable DRM-free EPUBs, plain TXT files and unlocked PDFs. Choose files in Import, review the selection, then tap Add to library. Android also supports folder scans.'],
  ['Why did an import fail?', 'Open Import history below the scan or file picker controls to see the filename, time, outcome and reason. For a cloud file, download a local copy first. Use unlocked PDFs. Swipe between pages and use Zoom to inspect details. PDF text selection and search are unavailable.'],
  ['How do I organize several books?', 'Hold a book, then tap more entries. Hold a toolbar icon for its description. Add to keeps other categories. Move to replaces them.'],
  ['Where are my books and notes stored?', 'Books, progress and annotations are stored locally. Uninstalling Sirum or clearing app storage can erase them. Keep your original book files backed up.'],
  ['Do I need to reinstall or sync to save space?', 'Keep Sirum installed and choose Update. We recommend exporting a reading data backup first. Sync is optional. Startup clears old temporary files. For older books, open Settings → Import and storage → Reduce book storage. Check your place in a book before linking any originals.'],
  ['How do I sync between devices?', 'In a configured mobile build, open Settings → Sync, sign in with the same Google account on each device and tap Sync now. Import the original books on both devices. The latest reading positions and edits win. Book files, covers and search history stay local. Deletions do not propagate.'],
  ['Why does Sirum use more space than the APK?', 'Android can read local files in place. Keep linked files where they are and import the same file again if you move it. For older imports use Settings → Import and storage → Reduce book storage, then Link existing books. Private copies and pending updates can exceed 100 MB. Android’s Clear storage can erase your library and notes.'],
  ['How do I open books from the home screen?', 'Enable Show book shortcuts and widget titles in Settings → Library and add the Sirum Library widget or hold the app icon. Supported launchers show up to three titles with cover art. Turn it off to hide them.'],
  ['Where does Sirum save backups?', 'Open Settings → Backups and tap Export backup. On Android, the first picker suggests your book scan folder if you have selected one. Tap Use this folder to keep books and backups together, or choose another destination. Reading data backup shows the saved path. Each device updates one file in the chosen folder. Keep a separate copy if you need an older version. Choose Daily or Weekly on Android for automatic backups, or Off for manual exports.'],
  ['How do I restore my reading data?', 'Import the original books, choose the folder containing your backups, and tap Import backup. Select a detected file or browse for another copy. Review its details and tap Restore backup. Identical books match even when renamed. If books are missing, import them and restore again.'],
  ['How do I change the reading layout?', 'Tap the passage, then Aa. Choose Typography or Layout for per-book settings. Settings → Reader controls the defaults.'],
  ['How do I check for updates?', 'Open Settings → About → App updates. You can read the last release notes offline. Production Android builds can download and open the verified APK.'],
];
export default function HelpSettings() {
  const { replay } = useWelcomeTour();
  const [open, setOpen] = useState('');
  return <SettingsPage title="Help">
    <Section title="Getting started"><PrimaryButton label="Replay welcome tour" onPress={replay} /></Section>
    <Section title="Frequently asked questions">{questions.map(([q,a]) => <Pressable key={q} accessibilityRole="button"
      accessibilityState={{ expanded: open === q }} onPress={() => setOpen(open === q ? '' : q)} className="border-b border-line py-3">
      <Text className="font-ui text-tx font-semibold">{q}</Text>{open === q && <Text className="mt-2 font-ui text-mu">{a}</Text>}
    </Pressable>)}</Section>
    <ProjectLinks />
  </SettingsPage>;
}
