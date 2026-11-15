// Stored (uncompressed) ZIP writer (prototype zipStore). Returns the bytes; the caller wraps them in a Blob.
import { concat, crc32, u8 } from './bytes.ts';
export interface ZipFile { name: string; data: Uint8Array }
export function zipStore(files: readonly ZipFile[]): Uint8Array {
  const le16 = (v: number) => [v & 255, (v >>> 8) & 255], le32 = (v: number) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  const out: Uint8Array[] = [], cen: Uint8Array[] = []; let off = 0;
  files.forEach((f) => {
    const nm = u8(f.name), d = f.data, crc = crc32(d), sz = d.length;
    const lh = new Uint8Array([0x50, 0x4b, 3, 4, ...le16(20), ...le16(0), ...le16(0), ...le16(0), ...le16(0x21), ...le32(crc), ...le32(sz), ...le32(sz), ...le16(nm.length), ...le16(0)]);
    out.push(lh, nm, d);
    cen.push(new Uint8Array([0x50, 0x4b, 1, 2, ...le16(20), ...le16(20), ...le16(0), ...le16(0), ...le16(0), ...le16(0x21), ...le32(crc), ...le32(sz), ...le32(sz), ...le16(nm.length), ...le16(0), ...le16(0), ...le16(0), ...le16(0), ...le32(0), ...le32(off)]), nm);
    off += lh.length + nm.length + sz;
  });
  const cs = cen.reduce((n, a) => n + a.length, 0);
  const end = new Uint8Array([0x50, 0x4b, 5, 6, ...le16(0), ...le16(0), ...le16(files.length), ...le16(files.length), ...le32(cs), ...le32(off), ...le16(0)]);
  return concat([...out, ...cen, end]);
}
