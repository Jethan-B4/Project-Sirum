import { strToU8, zipSync } from 'fflate';

/** Write one entry at a time. Keep only the ZIP directory and one packed entry in memory. */
export function epubWriter(write: (bytes: Uint8Array) => void) {
  const directory: Uint8Array[] = [];
  let position = 0;
  function add(name: string, bytes: Uint8Array, store = false) {
    if (directory.length >= 65535) throw new Error('This EPUB has too many files to export.');
    const packed = zipSync({ [name]: bytes }, { level: store ? 0 : 1 });
    // A one-entry ZIP has a local record, central record, then the 22-byte end record.
    const end = new DataView(packed.buffer, packed.byteOffset + packed.length - 22, 22);
    const centralOffset = end.getUint32(16, true);
    const central = packed.slice(centralOffset, packed.length - 22);
    new DataView(central.buffer).setUint32(42, position, true);
    write(packed.subarray(0, centralOffset));
    position += centralOffset;
    directory.push(central);
  }
  add('mimetype', strToU8('application/epub+zip'), true);
  return { add, finish() {
    const size = directory.reduce((sum, record) => sum + record.length, 0);
    const tail = new Uint8Array(size + 22);
    let offset = 0;
    for (const record of directory) { tail.set(record, offset); offset += record.length; }
    const view = new DataView(tail.buffer, size);
    view.setUint32(0, 0x06054b50, true);
    view.setUint16(8, directory.length, true);
    view.setUint16(10, directory.length, true);
    view.setUint32(12, size, true);
    view.setUint32(16, position, true);
    write(tail);
  } };
}
