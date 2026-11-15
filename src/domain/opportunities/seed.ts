// One-shot hand-off from another route to the Opportunities list (prototype: `cust-opps` and the Analytics row links write ui.o and then navigate).
// The list reads the seed when it mounts (peek) and clears it once mounted (take), so a double render in development does not lose it.
import type { OppListState } from './list.ts';

let seed: Partial<OppListState> | null = null;
export const queueOppSeed = (s: Partial<OppListState>): void => { seed = s; };
export const peekOppSeed = (): Partial<OppListState> | null => seed;
export const clearOppSeed = (): void => { seed = null; };
