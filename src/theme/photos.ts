import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { uuid } from '@/lib/uuid';
import { averageColor, type Photo } from './personal';

export function photoUri(photo: Photo) {
  return new File(Paths.document, photo.file).uri;
}

export function discardPhoto(photo?: Photo) {
  if (!photo) return;
  try { new File(Paths.document, photo.file).delete(); } catch { /* Already unavailable. */ }
}

async function resize(uri: string, limit: number) {
  const context = ImageManipulator.manipulate(uri, { maxWidth: limit, maxHeight: limit });
  const image = await context.renderAsync().finally(() => context.release());
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.86 }).finally(() => image.release());
  return new File(saved.uri);
}

export async function pickPhoto(kind: 'avatar' | 'wallpaper'): Promise<Photo | undefined> {
  const pick = await getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true });
  if (pick.canceled) return;
  const input = new File(pick.assets[0].uri);
  let scaled: File | undefined;
  let sample: File | undefined;
  try {
    if (input.size > 32 * 1024 * 1024) throw new Error('Image exceeds 32 MB');
    scaled = await resize(input.uri, kind === 'avatar' ? 384 : 1600);
    let color = '#587c91';
    if (kind === 'wallpaper') {
      sample = await resize(scaled.uri, 64);
      color = averageColor(await Image.generateBlurhashAsync(sample.uri, [2, 2])) ?? color;
    }
    const file = kind + '-' + uuid() + '.jpg';
    scaled.move(new File(Paths.document, file));
    scaled = undefined;
    return { file, color };
  } finally {
    for (const temp of [input, sample, scaled]) {
      if (temp?.uri.startsWith(Paths.cache.uri.replace(/\/?$/, '/'))) {
        try { temp.delete(); } catch { /* Cache cleanup is best effort. */ }
      }
    }
  }
}

// Keep the previous image until the new preference has been persisted.
export async function replacePhoto(kind: 'avatar' | 'wallpaper', prior: Photo | undefined,
  save: (photo: Photo) => Promise<void>) {
  const photo = await pickPhoto(kind);
  if (!photo) return;
  try { await save(photo); }
  catch (error) { discardPhoto(photo); throw error; }
  discardPhoto(prior);
}
