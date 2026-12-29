import { documentFormats, type DocumentFormat } from '../../lib/settingsKeys.ts';

/** Both scan sources treat an empty selection as All. Keep the summary in chip order. */
export function toggleScanFormat(selected: readonly DocumentFormat[], type: DocumentFormat) {
  const next = documentFormats.filter(item => item === type ? !selected.includes(item) : selected.includes(item));
  return next.length === documentFormats.length ? [] : next;
}

const types: Record<string, DocumentFormat> = {
  'text/markdown': 'md', 'text/x-markdown': 'md',
  'application/epub+zip': 'epub', 'text/plain': 'txt', 'application/pdf': 'pdf',
};

export function bookFile(name: string, type?: string | null) {
  const suffix = name.match(/\.(txt|epub|pdf|md)$/i)?.[1].toLowerCase() as DocumentFormat | undefined;
  const ext = suffix ?? types[type?.split(';')[0].trim().toLowerCase() ?? ''];
  return { ext, name: !suffix && ext ? name + '.' + ext : name };
}
