import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { strFromU8, strToU8 } from 'fflate';
import { documents, type LibraryDocument } from '@/db/repositories/documents';
import { scanEntries } from '@/formats/epub/archiveEntries';
import { assertArchiveCompressedSize, MAX_ARCHIVE_TOTAL_BYTES } from '@/formats/epub/archiveSafety';
import { packagePath, resolvePath } from '@/formats/epub/importEpub';
import { epubWriter } from '@/formats/epub/coverArchive';
import { coverPackage, textBookEntries } from '@/formats/epub/coverPackage';
import { readText } from '@/formats/txt/readText';
import { uuid } from '@/lib/uuid';

async function readEntry(uri: string, path: string) {
  let data: Uint8Array | undefined;
  await scanEntries(uri, name => name === path ? bytes => { data = bytes; } : undefined, () => !!data);
  if (!data) throw new Error('The EPUB is missing ' + path);
  return data;
}

async function embeddedCover(source: File, unique: string) {
  assertArchiveCompressedSize(source.size);
  const path = packagePath(await readEntry(source.uri, 'META-INF/container.xml'));
  const plan = coverPackage(strFromU8(await readEntry(source.uri, path)), unique);
  return { ...plan, path, imagePath: resolvePath(path.slice(0, Math.max(0, path.lastIndexOf('/'))), plan.href) };
}

async function exportBook(book: LibraryDocument, source: File, image: File, folder: Directory,
  plan: Awaited<ReturnType<typeof embeddedCover>> | undefined, unique: string) {
  const title = (book.import_name || book.title).replace(/\.(epub|txt|pdf|md)$/i, '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(0, 80) || 'Book';
  const output = folder.createFile(title + ' - edited cover ' + unique.slice(0, 8) + '.epub', 'application/epub+zip');
  try {
    const handle = output.open(FileMode.WriteOnly);
    try {
      const { add, finish } = epubWriter(data => handle.writeBytesSync(data));
      if (plan) {
        await scanEntries(source.uri, name => {
          // Signatures on the source archive cannot attest to a derived edition.
          if (name === 'META-INF/signatures.xml' || name === 'mimetype' || name === plan.imagePath) return;
          return bytes => add(name, name === plan.path ? strToU8(plan.xml) : bytes, /\.(jpe?g|png|gif|webp|mp[34]|woff2?)$/i.test(name));
        }, () => false, MAX_ARCHIVE_TOTAL_BYTES);
      } else {
        if (book.format !== 'txt' && book.format !== 'md') throw new Error('This format cannot be exported as text.');
        const entries = textBookEntries(book.title, readText(await source.bytes(), book.format).text, unique);
        for (const [name, content] of Object.entries(entries)) add(name, strToU8(content));
      }
      add(plan?.imagePath ?? 'cover.jpg', await image.bytes(), true);
      finish();
    } finally { handle.close(); }
  } catch (error) { try { output.delete(); } catch { /* The provider may have disconnected. */ } throw error; }
  return output;
}

export async function editCover(book: LibraryDocument, pickedUri: string, folder?: Directory) {
  if (!book.local_uri) throw new Error('Import the book on this device before editing its cover.');
  const source = new File(book.local_uri);
  const unique = uuid();
  const plan = folder && book.format === 'epub' ? await embeddedCover(source, unique) : undefined;
  const context = ImageManipulator.manipulate(pickedUri, { maxWidth: 1200, maxHeight: 1200 });
  const image = await context.renderAsync().finally(() => context.release());
  const raster = await image.saveAsync({ format: plan?.png ? SaveFormat.PNG : SaveFormat.JPEG, compress: 0.9 }).finally(() => image.release());
  const temp = new File(raster.uri);
  const local = new File(Paths.document, 'books', book.id, 'user-cover-' + unique + (plan?.png ? '.png' : '.jpg'));
  let exported: File | undefined;
  try {
    if (folder) exported = await exportBook(book, source, temp, folder, plan, unique);
    await temp.copy(local, { overwrite: false });
    await documents.updateLocalCover(book.id, local.uri, raster.width, raster.height);
  } catch (error) {
    try { if (local.exists) local.delete(); } catch { /* Preserve the original failure. */ }
    if (exported) throw new Error('Saved ' + exported.name + ' in the chosen folder. Updating the Library cover failed.');
    throw error;
  } finally {
    try { if (temp.exists) temp.delete(); } catch { /* Cache cleanup must not change the save result. */ }
  }
  if (book.cover_uri) {
    const old = new File(book.cover_uri);
    if (old.parentDirectory.uri === local.parentDirectory.uri && /^user-cover-[\da-f-]+\.(png|jpg)$/i.test(old.name)) {
      try { if (old.exists) old.delete(); } catch { /* The new cover is already committed. */ }
    }
  }
  return exported?.name;
}
