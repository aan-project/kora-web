// Problem reports (rules IR-01 to IR-07). A report is a record that is only added to: its text never changes, its status comes from its events.
import type { RoleKey } from '../roles/roles.ts';

export type IssueKind = 'bug' | 'data' | 'idea';
export type IssueStatus = 'new' | 'exported' | 'held';
export interface IssueEvent { at: string; by: string; type: 'created' | 'held' | 'released' | 'exported'; reason?: string; batch?: string }
export interface IssueReport {
  /** RPT-0001, in order */ id: string; at: string; kind: IssueKind; role: RoleKey; name: string;
  /** the screen the person was on (a hash, no customer in it) */ page: string; appVersion: string; lang: 'en' | 'id';
  /** the last error message of the app, if any */ lastError: string; what: string; expected: string; events: readonly IssueEvent[];
}
/** The status is read from the events: created or released = new, held = held, exported = exported. */
export function statusOf(r: Pick<IssueReport, 'events'>): IssueStatus {
  let s: IssueStatus = 'new';
  for (const e of r.events) s = e.type === 'held' ? 'held' : e.type === 'exported' ? 'exported' : 'new';
  return s;
}
