import { requireOptionalNativeModule } from 'expo';
import type { ImportedBook } from './types';

type PdfModule = {
  pdfPageCount?(uri: string): Promise<number>;
  renderPdfPage?(uri: string, index: number, target: string, thumbnail: boolean): Promise<{width: number; height: number}>;
};
const native = requireOptionalNativeModule<PdfModule>('SirumTextActions');

export async function pdfPageCount(uri: string) {
  if (!native?.pdfPageCount || !native.renderPdfPage) throw new Error('PDF reading requires a native Sirum build.');
  const count = await native.pdfPageCount(uri).catch(() => 0);
  if (!Number.isSafeInteger(count) || count < 1) throw new Error('Cannot open this PDF. Choose an unlocked local PDF.');
  if (count > 20000) throw new Error('This PDF exceeds the 20,000 page limit.');
  return count;
}

// One unit per fixed page keeps saved positions stable across screen sizes.
export function importPdf(count: number, options: { title: string; contentHash: string; sizeBytes: number }): ImportedBook {
  return { ...options, format: 'pdf', normalizationVersion: 1, charCount: count,
    chapters: Array.from({ length: count }, (_, index) => ({
      index, title: 'Page ' + (index + 1), sourceHref: String(index), startOffset: index, charCount: 1, text: '',
    })) };
}

export async function renderPdfPage(uri: string, index: number, target: string, thumbnail = false) {
  if (!native?.renderPdfPage) throw new Error('PDF reading requires a native Sirum build.');
  return native.renderPdfPage(uri, index, target, thumbnail);
}
