import { Inflate, strFromU8 } from 'fflate';
import { ArchiveRejectedError, assertArchiveCompressedSize, createArchiveGuard, MAX_ARCHIVE_ENTRY_BYTES } from './archiveSafety.ts';

type Read = (at: number, count: number) => Promise<Uint8Array>;
type Entry = { at: number; size: number; packed: number; method: number; crc: number };
const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.length);
function check(condition: boolean): asserts condition {
  if (!condition) throw new ArchiveRejectedError('damaged or unsupported ZIP directory or entry.');
}

const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let i = 0; i < 8; i++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value;
});

/** Read the central directory once. Local headers can omit lengths (data descriptors).
 * No entry names are ever used as device paths. Reject multi-volume, encrypted and ZIP64 files. */
export async function zipDirectory(size: number, read: Read) {
  assertArchiveCompressedSize(size);
  const tailSize = Math.min(size, 65557);
  const tail = view(await read(size - tailSize, tailSize));
  let p = tailSize - 22;
  while (p >= 0 && (tail.getUint32(p, true) !== 0x06054b50 || p + 22 + tail.getUint16(p + 20, true) !== tailSize)) p--;
  check(p >= 0 && tail.getUint32(p + 4, true) === 0);
  const count = tail.getUint16(p + 10, true);
  const length = tail.getUint32(p + 12, true);
  const start = tail.getUint32(p + 16, true);
  check(count === tail.getUint16(p + 8, true) && count < 65535 && start + length === size - tailSize + p && length <= 16 * 1024 * 1024);
  const data = await read(start, length);
  const dir = view(data);
  const guard = createArchiveGuard();
  const entries = new Map<string, Entry>();
  let offset = 0;
  for (let i = 0; i < count; i++) {
    check(offset + 46 <= length && dir.getUint32(offset, true) === 0x02014b50);
    const u16 = (n: number) => dir.getUint16(offset + n, true);
    const u32 = (n: number) => dir.getUint32(offset + n, true);
    const end = offset + 46 + u16(28);
    const next = end + u16(30) + u16(32);
    check(next <= length && !(u16(8) & 1) && u16(34) === 0);
    const raw = strFromU8(data.subarray(offset + 46, end));
    const name = guard(raw, u32(24));
    const entry = { at: u32(42), size: u32(24), packed: u32(20), crc: u32(16), method: u16(10) };
    check(entry.at + 30 + entry.packed <= start && entry.packed <= MAX_ARCHIVE_ENTRY_BYTES + 65536);
    if (!raw.endsWith('/')) entries.set(name, entry);
    offset = next;
  }
  check(offset === length);
  async function get(name: string) {
    const entry = entries.get(name);
    if (!entry) return;
    const { at, packed, size, method } = entry;
    const header = view(await read(at, 30));
    check(header.getUint32(0, true) === 0x04034b50 && header.getUint16(8, true) === method);
    const from = at + 30 + header.getUint16(26, true) + header.getUint16(28, true);
    check(from + packed <= start && (method === 8 || (method === 0 && packed === size)));
    const bytes = await read(from, packed);
    check(bytes.length === packed);
    const out = method === 0 ? bytes : new Uint8Array(size);
    if (method === 8) {
      let written = 0;
      const decoder = new Inflate(piece => {
        check(written + piece.length <= size);
        out.set(piece, written);
        written += piece.length;
      });
      for (let i = 0; i < bytes.length; i += 8192) {
        decoder.push(bytes.subarray(i, i + 8192), i + 8192 >= bytes.length);
      }
      check(written === size);
    }
    let crc = -1;
    for (let i = 0; i < out.length; i++) crc = crcTable[(crc ^ out[i]) & 255] ^ (crc >>> 8);
    check((~crc >>> 0) === entry.crc);
    return out;
  }
  return { entries, get };
}
export type Archive = Awaited<ReturnType<typeof zipDirectory>>;
