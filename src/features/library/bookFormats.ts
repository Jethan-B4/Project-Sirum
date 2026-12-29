import type { DocumentFormat } from '../../lib/settingsKeys';

const types: Record<string, DocumentFormat> = {
  'text/markdown': 'md', 'text/x-markdown': 'md',
  'application/epub+zip': 'epub', 'text/plain': 'txt', 'application/pdf': 'pdf',
};

export function bookFile(name: string, type?: string | null) {
  const suffix = name.match(/\.(txt|epub|pdf|md)$/i)?.[1].toLowerCase() as DocumentFormat | undefined;
  const ext = suffix ?? types[type?.split(';')[0].trim().toLowerCase() ?? ''];
  return { ext, name: !suffix && ext ? name + '.' + ext : name };
}
