import { requireOptionalNativeModule } from 'expo';
import type { ChapterNavigation } from '../types';

const native = requireOptionalNativeModule<{
  bookImages?(dir: string, requested: string[] | null): Promise<number>;
}>('SirumTextActions');

export async function compactImages(dir: string) {
  return await native?.bookImages?.(dir, null).catch(() => 0) ?? 0;
}

export async function prepareImages(dir: string | null | undefined, nav: ChapterNavigation | null) {
  if (dir && nav?.images?.length) {
    await native?.bookImages?.(dir, nav.images.map(image => image.file)).catch(() => {});
  }
}
