import { Directory, File, Paths } from 'expo-file-system';
import { documents, type LibraryDocument } from '@/db/repositories/documents';

function fileName(file: File) {
  // Android document providers can encode the entire path in the last URI segment.
  try {
    const name = decodeURIComponent(file.name).split('/').pop() ?? file.name;
    if (!file.uri.startsWith('content:')) return name;
    const leaf = name.split(':').pop();
    // Some document providers expose only an opaque ID, e.g. msf:38.
    return leaf && /\.[^./]+$/.test(leaf) ? leaf : undefined;
  } catch { return file.name; }
}

export async function removeDeviceFiles(books: LibraryDocument[], includeOriginal: boolean) {
  const originals = includeOriginal ? (await Directory.pickDirectoryAsync()).list()
    .filter((entry): entry is File => entry instanceof File) : [];
  const removed: string[] = [];
  const errors: string[] = [];
  const digests = new Map<string, string>();
  for (const book of books) {
    try {
      if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(book.id)) throw new Error('Invalid book directory.');
      const directory = new Directory(Paths.document, 'books', book.id);
      let original: File | undefined;
      if (includeOriginal) {
        const matches: File[] = [];
        for (const file of originals) {
          const name = fileName(file);
          if (book.import_name && name && name !== book.import_name) continue;
          if (!file.exists || (book.size_bytes && file.size && book.size_bytes !== file.size)) continue;
          const hash = digests.get(file.uri) ?? await file.digest('SHA-256');
          digests.set(file.uri, hash);
          if (hash === book.content_hash) matches.push(file);
        }
        if (matches.length !== 1) throw new Error(matches.length ? 'Multiple matching originals in this folder.' : 'Matching original missing from this folder.');
        original = matches[0];
      }
      await documents.setRemoved([book.id], true, true);
      removed.push(book.id);
      if (book.local_uri?.startsWith('content:')) {
        const uri = book.local_uri;
        await import('./importer').then(module => module.releaseUnusedBook(uri)).catch(() => {});
      }
      // Startup recovery can reclaim the private directory if this cleanup is interrupted.
      try {
        if (directory.exists) directory.delete();
      } catch {
        errors.push(book.title + ' — Removed from the library. Sirum will retry deleting its copy on startup.');
      }
      if (original) {
        try {
          // The provider may have changed the file while the transaction was committing.
          if (await original.digest('SHA-256') !== book.content_hash) throw new Error('Original file changed.');
          original.delete();
        } catch {
          errors.push(book.title + ' — Removed from the library. Check the original in the chosen folder and delete it there if needed.');
        }
      }
    } catch (error) {
      errors.push(book.title + ' — ' + (error instanceof Error ? error.message : 'Could not remove files.'));
    }
  }
  return { removed, errors };
}
