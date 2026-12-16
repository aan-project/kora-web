// Which picture a person of the bank has (rule PIC-02): the same number, set and tint as KoraAvatar of Kora Apps, from a stable hash of the full name.
export type AvatarSet = 'm' | 'f';
const COUNT = 40;
const TINTS = ['brand', 'info', 'success', 'warning', 'purple', 'cyan'] as const;
/** The set of the demo people (owner 2026-12-14). Everyone else gets the set from the hash; the user form has no gender field. */
const DEMO_SET: Record<string, AvatarSet> = { 'Andi Wijaya': 'm', 'Rizky Pratama': 'm', 'Maya Putri': 'f', 'Dewi Lestari': 'f', 'Yohanes Setiawan': 'm', 'Fikri Ramadhan': 'm' };
const FILES = import.meta.glob('../../assets/avatars/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** FNV-1a, 32 bit, over the UTF-16 units. */
function seedHash(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}
export function avatarOf(name: string): { n: number; set: AvatarSet; tint: (typeof TINTS)[number] } {
  const h = seedHash(name);
  return { n: (h % COUNT) + 1, set: DEMO_SET[name] ?? (((h >>> 16) % 2 === 0) ? 'm' : 'f'), tint: TINTS[Math.floor(h / COUNT) % TINTS.length]! };
}
export const avatarSrc = (set: AvatarSet, n: number): string => FILES[`../../assets/avatars/avatar_${set}_${String(n).padStart(2, '0')}.svg`] ?? '';
