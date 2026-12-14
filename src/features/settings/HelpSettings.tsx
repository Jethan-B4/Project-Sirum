import { useWelcomeTour } from './WelcomeTour';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { PrimaryButton, Section } from '@/components/ui/controls';
import { ProjectLinks } from './ProjectLinks';
import { SettingsPage } from './SettingsPage';

const questions = [
  ['Which books can I import?', 'Sirum reads reflowable, DRM-free EPUB and plain TXT files. Choose files in Import, review the selection, then tap Add to library. Android also supports folder scans.'],
  ['Why did an import fail?', 'Open Import history below the scan or file picker controls to see the filename, time, outcome and reason. For a cloud file, download a local copy first. DRM-protected books and PDF text extraction are unsupported.'],
  ['How do I organize several books?', 'Hold a book, then tap more entries. Hold a toolbar icon for its description. Add to keeps other categories. Move to replaces them.'],
  ['Where are my books and notes stored?', 'Books, progress and annotations are stored locally. Uninstalling Sirum or clearing app storage can erase them. Keep your original book files backed up.'],
  ['Where does Sirum save backups?', 'Open Settings → Import and storage and tap Export backup. On Android, the first picker suggests your book scan folder if you have selected one. Tap Use this folder to keep books and backups together, or choose another destination. Reading data backup shows the saved path. Each folder keeps its own rotating copies. Choose Daily or Weekly on Android for automatic backups, or Off for manual exports.'],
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
