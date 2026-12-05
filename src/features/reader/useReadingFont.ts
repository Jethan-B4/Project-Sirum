import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { getLoadedFonts, loadAsync } from 'expo-font';
import type { ReadingStyle } from '@/lib/settingsKeys';
import type { ChapterNavigation } from '@/formats/types';
import { readingFontFamily } from './ReadingStyleEditor';

/** Register each publication's local font under its own name, even if two books call it "Body". */
export function useReadingFont(choice: ReadingStyle['fam'], font: ChapterNavigation['bookFont'], dir?: string | null) {
  const uri = choice === 'book' && dir && font?.file ? dir + '/' + font.file : undefined;
  const alias = uri ? 'Sirum-' + encodeURIComponent(uri) : '';
  const [loaded, setLoaded] = useState('');
  useEffect(() => {
    if (!uri) return;
    let active = true;
    loadAsync(alias, uri).then(() => { if (active) setLoaded(alias); }).catch(() => {});
    return () => { active = false; };
  }, [alias, uri]);
  return uri && loaded === alias ? alias : fallbackFamily(choice, font);
}

function fallbackFamily(choice: ReadingStyle['fam'], font: ChapterNavigation['bookFont']) {
  if (choice !== 'book' || !font) return readingFontFamily(choice);
  const installed = getLoadedFonts();
  for (const name of font.families) {
    const native = installed.find(f => f.toLowerCase() === name);
    if (native) return native;
    if (/^(serif|georgia|times new roman|times|garamond)$/.test(name)) return readingFontFamily('serif');
    if (/^(sans-serif|arial|helvetica|system-ui|roboto)$/.test(name)) return readingFontFamily('sans');
    if (/^(monospace|courier( new)?|menlo)$/.test(name)) return readingFontFamily('mono');
  }
  if (Platform.OS === 'web') return font.families.join(', ');
  return readingFontFamily(choice);
}
