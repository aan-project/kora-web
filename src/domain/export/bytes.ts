// Byte helpers of the file writers (prototype CRC_T, crc32, u8). Pure.
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export const crc32 = (b: Uint8Array): number => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]!) & 255]! ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
export const u8 = (s: string): Uint8Array => new TextEncoder().encode(s);
export const concat = (parts: readonly Uint8Array[]): Uint8Array => { const n = parts.reduce((a, p) => a + p.length, 0), out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
