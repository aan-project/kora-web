// Opportunity Kanban (docs/design-system/kanban-spec.md): columns, card order, card menu and the remembered view. Pure except for the storage helpers.
import { readJSON, writeJSON } from '../../lib/reactStorage.ts';
import { RANK } from '../data/derive.ts';
import type { OppStatus } from '../data/types.ts';

export type OppView = 'kanban' | 'table';
/** Column order of the board: one lane per status key (labels are `os.*`). */
export const KB_STATUSES: readonly OppStatus[] = ['new', 'assigned', 'in_progress', 'completed', 'dismissed', 'expired'];
/** Cards in these columns cannot be taken or dismissed any more. */
export const KB_CLOSED: ReadonlySet<string> = new Set(['completed', 'dismissed', 'expired']);

/** Order inside a column (same as the table's default): priority rank, then score descending, then due ascending. */
export const kbOrder = (a: { pri: string; score: number; due: string }, b: { pri: string; score: number; due: string }): number =>
  (RANK[b.pri] ?? 0) - (RANK[a.pri] ?? 0) || b.score - a.score || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0);

export interface KbPerms { export: boolean; dismiss: boolean }
/** Actions of a card's More menu: Export, then Dismiss unless the opportunity is already closed. Empty = no More button. */
export function kbMenu(status: string, perms: KbPerms): string[] {
  const m: string[] = [];
  if (perms.export) m.push('export');
  if (perms.dismiss && !KB_CLOSED.has(status)) m.push('dismiss');
  return m;
}
export const KB_MENU_ICON: Readonly<Record<string, string>> = { export: 'file_download', dismiss: 'block' };

/** Remembered choice, one key per user: `kora.react.oppview.<user>`. */
const viewKey = (user: string | null | undefined): string => 'oppview.' + (String(user ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'guest');
export function loadOppView(user: string | null | undefined): OppView {
  return readJSON<unknown>(viewKey(user), null) === 'table' ? 'table' : 'kanban';
}
export const saveOppView = (user: string | null | undefined, v: OppView): void => { writeJSON(viewKey(user), v); };
