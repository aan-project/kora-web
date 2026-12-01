// The demo branch of Depok (rules AR-07, AR-08; owner decision 2026-11-20): a second area for the demo. It is a PACK the Administrator switches on in Data & Integration (like the entity pack), never part of the base data,
// so the base records and the oracle goldens stay as they are. ON: a Branch Manager and three RMs of Depok in the identity source (they can sign in), twelve customers of those RMs with their opportunities (four of the customers have
// several, 2 to 4), their transactions and contacts. OFF: nothing of Depok is anywhere. DEMONSTRATION DATA ONLY.
import { LG_ACCTS } from '../auth/authModel.ts';
import { DEMO_IDENTITIES, type Identity } from '../auth/identity.ts';
import { dAdd, diff, pad } from '../data/dates.ts';
import { seedCfg } from '../data/seed.ts';
import type { Channel, Customer, Engagement, Opportunity, SeedData, Transaction } from '../data/types.ts';
import { resetOrgCache } from '../org/store.ts';
import { readRaw, removeKey, writeJSON } from '../../lib/reactStorage.ts';

export const DEPOK_KEY = 'integration.depok';
const day = '2026-10-03T', UNIT = 'Depok Margonda';
export const DEPOK_IDENTITIES: readonly Identity[] = [
  { id: 'U-0008', name: 'Teguh Wibisono', email: 'teguh.wibisono@kora-demo.id', sourceRole: 'DEMO_BRANCH_MANAGER', unit: UNIT, position: 'Branch Manager', status: 'active', lastLogin: day + '08:50:00' },
  { id: 'U-0009', name: 'Dina Marlina', email: 'dina.marlina@kora-demo.id', sourceRole: 'DEMO_RM', managerId: 'U-0008', unit: UNIT, position: 'Senior Relationship Manager', status: 'active', lastLogin: day + '08:36:00' },
  { id: 'U-0010', name: 'Eko Prasetyo', email: 'eko.prasetyo@kora-demo.id', sourceRole: 'DEMO_RM', managerId: 'U-0008', unit: UNIT, position: 'Relationship Manager', status: 'active', lastLogin: day + '08:20:00' },
  { id: 'U-0011', name: 'Fitri Handayani', email: 'fitri.handayani@kora-demo.id', sourceRole: 'DEMO_RM', managerId: 'U-0008', unit: UNIT, position: 'Relationship Manager', status: 'active', lastLogin: day + '09:01:00' },
];
export const DEPOK_RMS: readonly string[] = ['Dina Marlina', 'Eko Prasetyo', 'Fitri Handayani'];
const DEPOK_ACCTS: readonly (readonly [string, string, 'sup' | 'rm'])[] = [['teguh.wibisono', 'Teguh Wibisono', 'sup'], ['dina.marlina', 'Dina Marlina', 'rm']];

/** The stored switch; anything that is not a valid state reads OFF. */
export function getDepokPack(): boolean {
  const raw = readRaw(DEPOK_KEY); if (raw == null) return false;
  try { const v = JSON.parse(raw) as { v?: number; on?: unknown }; return v?.v === 1 && v.on === true; } catch { return false; }
}
export function setDepokPack(on: boolean): boolean { if (!on) { removeKey(DEPOK_KEY); return true; } return writeJSON(DEPOK_KEY, { v: 1, on: true }); }

/** Puts the people of Depok in the identity source and the sign-in accounts (or takes them out): the arrays are the ones the whole app reads. Safe to repeat. */
export function syncDepokIdentities(on: boolean): void {
  const ids = DEMO_IDENTITIES as Identity[], accts = LG_ACCTS as unknown as (readonly [string, string, 'sup' | 'rm' | string])[], have = new Set(DEPOK_IDENTITIES.map((i) => i.id)), key = new Set(DEPOK_ACCTS.map((a) => a[0]));
  for (let i = ids.length - 1; i >= 0; i--) if (have.has(ids[i]!.id)) ids.splice(i, 1);
  for (let i = accts.length - 1; i >= 0; i--) if (key.has(accts[i]![0])) accts.splice(i, 1);
  if (on) { ids.push(...DEPOK_IDENTITIES); accts.push(...DEPOK_ACCTS); }
  resetOrgCache();
}

type Row = readonly [string, string, string, number, number, number, number, string];   // name, segment, risk, AUM (B), tenure, RM, days since the last contact, stage
const CUS: readonly Row[] = [
  ['Ayu Kartika', 'Priority', 'Moderate', 5.2, 8, 0, -9, 'progress'], ['Bagas Permana', 'Priority', 'Growth', 6.8, 10, 0, -14, 'progress'], ['Citra Dewanti', 'Affluent', 'Conservative', 2.6, 5, 0, -21, 'new'], ['Doni Saputra', 'Affluent', 'Moderate', 3.1, 6, 1, -7, 'new'],
  ['Elisa Putri', 'Mass', 'Conservative', 0.7, 2, 1, -45, 'done'], ['Farid Maulana', 'Priority', 'Aggressive', 7.4, 12, 1, -11, 'progress'], ['Gita Rahayu', 'Affluent', 'Moderate', 2.2, 4, 2, -33, 'new'], ['Hari Susanto', 'Mass', 'Growth', 0.9, 3, 2, -18, 'new'],
  ['Intan Permata', 'Priority', 'Conservative', 4.9, 9, 2, -5, 'done'], ['Joko Widodo Putra', 'Affluent', 'Moderate', 3.6, 7, 0, -26, 'progress'], ['Kania Lestari', 'Mass', 'Moderate', 1.1, 2, 1, -52, 'new'], ['Lutfi Ramadhan', 'Affluent', 'Aggressive', 2.9, 4, 2, -15, 'progress'],
];
type Opp = readonly [number, string, string, number, string, number, string, number, string];   // customer index, type, priority, score, status, created days, product, amount (B), channel
const OPPS: readonly Opp[] = [
  [0, 'investment', 'high', 90, 'new', -1, 'Fixed Income', 1.4, 'whatsapp'], [0, 'maturity', 'high', 84, 'assigned', -3, 'Time Deposit', 1.0, 'phone'], [0, 'retention', 'medium', 66, 'in_progress', -6, 'Mutual Fund', 0, 'meeting'], [0, 'campaign', 'low', 48, 'new', -2, 'Insurance', 0.2, 'email'],
  [1, 'investment', 'high', 87, 'assigned', -2, 'Mutual Fund', 1.8, 'meeting'], [1, 'inactivity', 'medium', 60, 'new', -9, 'Equity Fund', 0, 'phone'], [1, 'maturity', 'medium', 72, 'in_progress', -4, 'Time Deposit', 0.9, 'phone'],
  [2, 'investment', 'medium', 70, 'new', -1, 'Fixed Income', 0.8, 'whatsapp'], [2, 'campaign', 'low', 44, 'assigned', -5, 'Insurance', 0.1, 'email'],
  [3, 'maturity', 'high', 82, 'new', -2, 'Time Deposit', 0.7, 'phone'], [3, 'retention', 'medium', 64, 'assigned', -7, 'Mutual Fund', 0, 'whatsapp'], [3, 'investment', 'low', 52, 'new', -3, 'Equity Fund', 0.5, 'email'],
  [4, 'inactivity', 'medium', 58, 'new', -12, 'Mutual Fund', 0, 'phone'], [5, 'investment', 'high', 91, 'in_progress', -2, 'Equity Fund', 2.1, 'meeting'], [6, 'maturity', 'medium', 68, 'new', -4, 'Time Deposit', 0.6, 'phone'], [7, 'campaign', 'low', 46, 'new', -6, 'Insurance', 0.1, 'whatsapp'],
  [8, 'retention', 'high', 80, 'assigned', -3, 'Fixed Income', 0, 'meeting'], [9, 'investment', 'medium', 73, 'new', -1, 'Fixed Income', 1.1, 'phone'], [10, 'inactivity', 'low', 40, 'new', -14, 'Mutual Fund', 0, 'email'], [11, 'investment', 'medium', 69, 'in_progress', -5, 'Equity Fund', 0.9, 'whatsapp'],
];
const CATOF: Record<string, string> = { 'Fixed Income': 'cat.fi', 'Mutual Fund': 'cat.fund', 'Time Deposit': 'cat.dep', 'Equity Fund': 'cat.eq', Insurance: 'cat.ins', Cash: 'cat.cash' };

/** The records of Depok added to a copy of the base data (the base arrays are not touched): the numbers go on after the last base record, so no base id changes. */
export function withDepok(base: SeedData): SeedData {
  const c0 = base.CUS.length, o0 = base.OPPS.length, t0 = base.TXN.length;
  const CUSX: Customer[] = CUS.map((r, i) => ({ id: pad('CUS', c0 + i + 1), name: r[0], seg: r[1], risk: r[2], aum: r[3], ten: r[4], rm: DEPOK_RMS[r[5]]!, last: dAdd(r[6]), st: r[7], age: 30 + ((i * 5) % 25), status: r[6] < -40 ? 'inactive' : 'active', since: dAdd(-r[4] * 365) }) as unknown as Customer);
  const OPPX: Opportunity[] = OPPS.map((o, i) => ({ id: pad('OPP', o0 + i + 1), cid: CUSX[o[0]]!.id, type: o[1], pri: o[2], score: o[3], status: o[4] === 'assigned' ? seedCfg.assigned : o[4], created: dAdd(o[5]), expiry: dAdd(o[5] + 30), due: dAdd(o[5] + 4), product: o[6], a: o[7], b: -o[5] + 20, ch: o[8], rm: CUSX[o[0]]!.rm }) as unknown as Opportunity);
  const TXNX: Transaction[] = []; let s = 5; const rnd = (): number => (s = (s * 9301 + 49757) % 233280) / 233280;
  CUSX.forEach((c) => { for (let k = 0; k < 4; k++) { const ty = ['subscription', 'redemption', 'cash_in', 'subscription'][k]!, p = ty === 'cash_in' ? 'Cash' : ['Fixed Income', 'Mutual Fund', 'Time Deposit'][Math.floor(rnd() * 3)]!; TXNX.push({ cid: c.id, type: ty, product: p, amt: Math.max(0.1, Math.round(c.aum * (0.05 + rnd() * 0.12) * 10) / 10), date: dAdd(-Math.floor(5 + rnd() * 100)) } as unknown as Transaction); } });
  OPPX.filter((o) => o.type === 'investment').forEach((o) => TXNX.push({ cid: o.cid, type: 'cash_in', product: 'Cash', amt: o.a, date: dAdd(-o.b) } as unknown as Transaction));
  TXNX.forEach((x, i) => { const n = t0 + i; x.id = pad('TRX', n + 1); x.cur = 'IDR'; x.cat = CATOF[x.product] || 'cat.cash'; x.st = diff(x.date) > -3 ? 'pending' : 'settled'; });
  const CH: Channel[] = ['phone', 'whatsapp', 'email', 'meeting'], ENGX: Engagement[] = [];
  CUSX.forEach((c, i) => { for (let k = 0; k < 3; k++) ENGX.push({ cid: c.id, date: dAdd(Math.min(-4 - k * 17 - i, diff(c.last))), ch: CH[(i + k) % 4]!, act: ['eng.review', 'eng.checkin', 'eng.product', 'eng.service'][(i + k) % 4]!, subj: ['subj.rebalance', 'subj.maturity', 'subj.newprod', 'subj.service'][(i + 2 * k) % 4]!, out: ['interested', 'need_info', 'no_response', 'follow_up', 'not_interested'][(i + k) % 5]!, fu: '' }); });
  return { ...base, CUS: [...base.CUS, ...CUSX], OPPS: [...base.OPPS, ...OPPX], TXN: [...base.TXN, ...TXNX], ENG: [...base.ENG, ...ENGX] };
}

syncDepokIdentities(getDepokPack());   // the browser keeps the switch: the people of Depok are there from the first read of the organisation
