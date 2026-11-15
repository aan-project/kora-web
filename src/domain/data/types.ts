export type Segment = 'Priority' | 'Affluent' | 'Mass';
export type Risk = 'Conservative' | 'Moderate' | 'Growth' | 'Aggressive';   // the scale of the bank: src/domain/risk/scale.ts
export type CustStage = 'new' | 'progress' | 'done';
export type Channel = 'phone' | 'whatsapp' | 'email' | 'meeting';
export type OppType = 'investment' | 'maturity' | 'inactivity' | 'retention' | 'campaign';
export type Priority = 'high' | 'medium' | 'low';
export type OppStatus = 'new' | 'assigned' | 'in_progress' | 'completed' | 'dismissed' | 'expired';
export type ActState = 'open' | 'followup' | 'done';

export interface Customer { id: string; name: string; seg: Segment; risk: Risk; aum: number; ten: number; rm: string; last: string; st: CustStage; age: number; status: 'active' | 'inactive'; since: string }
/** One signal that made an opportunity in the daily run (rule RN-02): the rule, its published version and its severity. */
export interface OppSignalRef { id: string; rule: string; ver: number; sev: Priority; /** the name of the rule and its "Why?" template as they were at the run */ name: string; why: string; /** snapshot of the rule's Recommendation candidates at the run (rule RC-09); absent for rules without the block */ rc?: import('../rules/recommendation.ts').RcItem[]; /** rule XS-03: set to 'external' for a signal that came from a source system (no key for a rule signal), with the source, the external reference, the event code and the Kora signal type of the mapping */ origin?: 'external'; source?: string; ref?: string; code?: string; sigType?: OppType; /** rule PE-08: the evidence of the instance a signal of a rule scoped to an entity is about; absent for a customer rule */ ent?: OppEntRef }
/** The instance of an entity (its kind and id), the values of the fields the rule read (`na` the cause of each one without a value) and what each relation block found. */
export interface OppEntRef { kind: string; id: string; v: Record<string, string | number | boolean | null>; na: Record<string, string>; blocks: { id: string; rel: string; st: 'pass' | 'fail' | 'na'; to?: string; rid?: string; v?: Record<string, string | number | boolean | null>; na?: Record<string, string>; why?: string }[]; /** rule PE-16: the branches of the OR across the levels and which of them held; absent for a rule without it */ any?: { passed: string[]; branches: { id: string; lv: string; rel?: string; st: 'pass' | 'fail' | 'na'; to?: string; rid?: string; v?: Record<string, string | number | boolean | null>; na?: Record<string, string>; why?: string }[] } }
/** The source marker of an opportunity made by the daily run (rule RN-09): the run id, the business date, the signals it merges and the facts the rule text is filled with. Seed opportunities have none. */
export interface OppSource { run: string; date: string; signals: OppSignalRef[]; /** rule DQ-08: the opportunity has no number of days / percent (a rule made it and the customer lacks the fact of its type); its texts are the neutral ones. Absent otherwise. */ nn?: true; F: Record<string, string | number | boolean | null> }
export interface Opportunity { id: string; cid: string; type: OppType; pri: Priority; score: number; status: OppStatus; created: string; expiry: string; due: string; product: string; a: number; b: number; ch: Channel; rm: string; dismissReason?: string; src?: OppSource }
export interface Activity { id: string; oi: number; ch: Channel; due: string; at: string; state: ActState; rm: string; created: string; outcome: string; title: string; notes: string; kind?: string; recIds?: string[]; exp?: unknown[]; done?: string; reqId?: string }
export interface Outcome { id: string; aid: string; oi: number; key: string; remarks: string; nextFu: string; cs: string; product: string; amt: number; date: string; recIds?: string[] | null }
export interface Transaction { id: string; cid: string; type: string; product: string; amt: number; date: string; cur: string; cat: string; st: 'pending' | 'failed' | 'settled' }
export interface Engagement { cid: string; date: string; ch: Channel; act: string; subj: string; out: string; fu: string }
export interface SeedData { CUS: Customer[]; OPPS: Opportunity[]; ACTS: Activity[]; OUTS: Outcome[]; TXN: Transaction[]; ENG: Engagement[] }
