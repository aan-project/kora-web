// Marketing records kept in the browser (prototype `kora.mkt`, React key `mkt`); an invalid or missing value falls back to the seed.
import { readJSON, writeJSON } from '../../lib/reactStorage.ts';
import { createMkt, normalizeMk, validMk, type MktStore } from './seed.ts';

const KEY = 'mkt';
export function loadMkt(): MktStore { const m = readJSON<unknown>(KEY, null); return validMk(m) ? normalizeMk(m) : createMkt(); }
export const saveMkt = (m: MktStore): void => { writeJSON(KEY, m); };
