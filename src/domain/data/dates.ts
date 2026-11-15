// Prototype date helpers (the first prototype section 5a). "Today" is fixed so every demo record is relative to it.
import { TODAY } from '../time.ts';

export { TODAY };
export const dAdd = (n: number): string => { const d = new Date(TODAY + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const diff = (iso: string): number => Math.round((Date.parse(iso) - Date.parse(TODAY)) / 864e5);
export const pad = (p: string, n: number): string => p + '-' + String(n).padStart(4, '0');
