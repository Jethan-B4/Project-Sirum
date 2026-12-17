import { gzipSync, gunzipSync, strFromU8, strToU8 } from 'fflate';

// Bound temporary allocations on the JS thread. Tiny files already fit in a filesystem block.
export const maxChapterBytes = 1024 * 1024;
export function packChapter(text: string) {
  if (text.length < 1024 || text.length > maxChapterBytes) return;
  const bytes = strToU8(text);
  if (bytes.length <= 4096 || bytes.length > maxChapterBytes) return;
  const packed = gzipSync(bytes, { level: 1 });
  return packed.length + 1024 < bytes.length ? packed : undefined;
}

export function unpackChapter(bytes: Uint8Array) {
  const size = bytes.length >= 18 ? new DataView(bytes.buffer, bytes.byteOffset).getUint32(bytes.length - 4, true) : 0;
  if (!size || size > maxChapterBytes) throw new Error('Invalid chapter size');
  const raw = gunzipSync(bytes, { out: new Uint8Array(size) });
  if (raw.length !== size) throw new Error('Incomplete chapter');
  return strFromU8(raw);
}
