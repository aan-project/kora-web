// One-shot hand-offs from another route to the Activities and Customers lists (prototype: the Analytics links write ui.a / ui.c and then navigate; the Opportunities list has its own in domain/opportunities/seed.ts).
// A list reads its seed when it mounts (peek) and clears it once mounted, so a double render in development does not lose it.
import type { ActListState } from './activities/list.ts';
import type { CustListState } from './custList.ts';

let act: Partial<ActListState> | null = null, cust: Partial<CustListState> | null = null;
export const queueActSeed = (s: Partial<ActListState>): void => { act = s; };
export const peekActSeed = (): Partial<ActListState> | null => act;
export const clearActSeed = (): void => { act = null; };
export const queueCustSeed = (s: Partial<CustListState>): void => { cust = s; };
export const peekCustSeed = (): Partial<CustListState> | null => cust;
export const clearCustSeed = (): void => { cust = null; };

/** Reports → Analytics: the "Analytics › channel" link sets the channel filter of Analytics (prototype `ui.an.f.ch = d.ch` before navigating). */
let an: string | null = null;
export const queueAnSeed = (ch: string): void => { an = ch; };
export const peekAnSeed = (): string | null => an;
export const clearAnSeed = (): void => { an = null; };
