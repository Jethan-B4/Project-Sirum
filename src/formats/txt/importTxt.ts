import { NORMALIZATION_VERSION } from '@/text/normalize';
import type { ImportedBook } from '../types';

/** Reserve space for chapter-local UTF-16 positions. The reader normalizes the
 * original file at open time, so an import never saves a second text file. */
export function importTxt(opts: { title: string; contentHash: string; sizeBytes: number }, format: 'txt' | 'md' = 'txt'): ImportedBook {
  const { title, sizeBytes } = opts;
  if (!sizeBytes) throw new Error('The text file is empty.');
  return {
    ...opts, format, encoding: 'auto', normalizationVersion: NORMALIZATION_VERSION,
    charCount: sizeBytes, chapters: [{ index: 0, title, text: '', startOffset: 0, charCount: sizeBytes }],
  };
}
