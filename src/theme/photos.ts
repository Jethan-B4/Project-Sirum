import { launchImageLibraryAsync } from 'expo-image-picker';
import type { Crop } from './crop';
import { File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat, type ImageRef } from 'expo-image-manipulator';
import { uuid } from '@/lib/uuid';
import { averageColor, type Photo } from './personal';

export function photoUri(photo: Photo) {
  return new File(Paths.document, photo.file).uri;
}

export function discardPhoto(photo?: Photo) {
  if (!photo) return;
  try { new File(Paths.document, photo.file).delete(); } catch { /* Already unavailable. */ }
}

export type PictureKind = 'avatar' | 'wallpaper';
export type FramePicture = (image: ImageRef, kind: PictureKind) => Promise<Crop | undefined>;

async function render(source: string | ImageRef, limit: number, rect?: Crop) {
  const context = ImageManipulator.manipulate(source, rect ? undefined : { maxWidth: limit, maxHeight: limit });
  try {
    if (rect) {
      context.crop(rect);
      if (Math.max(rect.width, rect.height) > limit) {
        context.resize(rect.width >= rect.height ? { width: limit } : { height: limit });
      }
    }
    return await context.renderAsync();
  } finally { context.release(); }
}

async function encode(image: ImageRef, format = SaveFormat.JPEG) {
  try {
    const saved = await image.saveAsync({ format, compress: 0.86 });
    return new File(saved.uri);
  } finally { image.release(); }
}

async function pickPhoto(kind: PictureKind, frame: FramePicture): Promise<Photo | undefined> {
  const pick = await launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: false,
    allowsEditing: false, quality: 1, exif: false });
  if (pick.canceled) return;
  const input = new File(pick.assets[0].uri);
  let source: ImageRef | undefined;
  let scaled: File | undefined;
  let sample: File | undefined;
  try {
    if (input.size > 32 * 1024 * 1024) throw new Error('Image exceeds 32 MB');
    // Preview and crop the very same oriented, bounded native bitmap.
    source = await render(input.uri, kind === 'avatar' ? 1280 : 2048);
    const rect = await frame(source, kind);
    if (!rect) return;
    const png = pick.assets[0].mimeType === 'image/png' || /\.png$/i.test(pick.assets[0].fileName ?? input.uri);
    const format = png ? SaveFormat.PNG : SaveFormat.JPEG;
    scaled = await encode(await render(source, kind === 'avatar' ? 384 : 1600, rect), format);
    let color = '#587c91';
    if (kind === 'wallpaper') {
      sample = await encode(await render(scaled.uri, 64), format);
      color = averageColor(await Image.generateBlurhashAsync(sample.uri, [2, 2])) ?? color;
    }
    const file = kind + '-' + uuid() + (png ? '.png' : '.jpg');
    scaled.move(new File(Paths.document, file));
    scaled = undefined;
    return { file, color };
  } finally {
    source?.release();
    for (const temp of [input, sample, scaled]) {
      if (temp?.uri.startsWith(Paths.cache.uri.replace(/\/?$/, '/'))) {
        try { temp.delete(); } catch { /* Cache cleanup is best effort. */ }
      }
    }
  }
}

// Keep the previous image until the new preference has been persisted.
export async function replacePhoto(kind: PictureKind, prior: Photo | undefined, frame: FramePicture,
  save: (photo: Photo) => Promise<void>) {
  const photo = await pickPhoto(kind, frame);
  if (!photo) return;
  try { await save(photo); }
  catch (error) { discardPhoto(photo); throw error; }
  discardPhoto(prior);
}
