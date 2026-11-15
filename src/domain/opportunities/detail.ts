// Opportunity detail rules (prototype canTake + the scenario flags of the `opportunity-detail` screen).
import type { Opportunity } from '../data/types.ts';
import type { RxFlag } from '../rx';

/** Scenario flags of the opportunity-detail screen that change what the page shows (keys = the scenario ids' third field). */
export interface OppDetailFlags {
  expired: boolean; missing: boolean; stale: boolean; assigned: boolean; nosignal: boolean; odside: boolean; odnoact: boolean; actdeny: boolean; rxdeny?: boolean; declined?: boolean; /** an execution request waits for its confirmation: Take Action is closed (rule XR-12) */ awaiting?: boolean;
  rx: Readonly<Partial<Record<RxFlag, boolean>>>;
}
/** The owner shown when the "assigned to someone else" scenario is on. */
export const ASSIGNED_OWNER = 'Rizky Pratama';
/** An opportunity can be acted on while it is open, not expired and not taken over by another RM. */
export const canTakeOpp = (o: Pick<Opportunity, 'status'>, f: Pick<OppDetailFlags, 'expired' | 'assigned'> & { /** an execution request is waiting for its confirmation (rule XR-12) */ awaiting?: boolean }): boolean => !['completed', 'dismissed', 'expired'].includes(o.status) && !f.expired && !f.assigned && !f.awaiting;
/** Active tab: the stored one, else the recommendation tab for roles that may see recommendations; that tab falls back to "why" without the permission. */
export const detailTab = (stored: string | undefined, rxView: boolean): string => { const t = stored || (rxView ? 'rec' : 'why'); return t === 'rec' && !rxView ? 'why' : t; };
