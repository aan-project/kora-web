// Seed records of the prototype (section 5a, "single relational source"), ported value for value. `createSeed()` builds a FRESH set every time
// (the prototype mutates these arrays; the React app keeps its own copy per session). The pseudo-random generator is re-seeded on every call,
// so the output is identical on every call and equal to the prototype's (see tests/unit/domainData.test.ts against the oracle golden).
import { TEAM } from '../roles/roles.ts';
import { dAdd, diff, pad } from './dates.ts';
import type { Activity, Channel, Customer, Engagement, Opportunity, Outcome, SeedData, Transaction } from './types.ts';

export const RMS: readonly string[] = TEAM.members;

type CusRow = [string, string, string, number, number, number, number, string];
const CUS_ROWS: CusRow[] = [
  ['Budi Santoso', 'Priority', 'Moderate', 4.8, 7, 0, -13, 'progress'], ['Siti Rahma', 'Affluent', 'Conservative', 2.1, 4, 0, -6, 'new'], ['Rina Pratama', 'Mass', 'Aggressive', 0.6, 2, 1, -35, 'done'],
  ['Agus Hartono', 'Priority', 'Moderate', 6.2, 9, 1, -4, 'new'], ['Dewi Anggraini', 'Affluent', 'Moderate', 3.4, 5, 0, -31, 'progress'], ['Hendra Kusuma', 'Priority', 'Aggressive', 8.9, 11, 2, -12, 'done'],
  ['Maya Safitri', 'Mass', 'Conservative', 0.4, 1, 2, -76, 'new'], ['Fajar Nugroho', 'Affluent', 'Growth', 2.8, 3, 1, -23, 'progress'], ['Lina Wijaya', 'Priority', 'Conservative', 5.5, 8, 0, -31, 'new'],
  ['Rudi Hermawan', 'Mass', 'Moderate', 0.9, 2, 2, -51, 'done'], ['Sari Indah', 'Affluent', 'Conservative', 1.9, 6, 1, -28, 'progress'], ['Bambang Susilo', 'Priority', 'Moderate', 7.1, 10, 0, -4, 'new'],
  ['Nadia Putri', 'Affluent', 'Moderate', 2.6, 3, 3, -18, 'new'], ['Yoga Prakoso', 'Mass', 'Aggressive', 0.7, 1, 3, -44, 'new'], ['Citra Ayu', 'Priority', 'Moderate', 5.9, 6, 0, -9, 'progress'],
  ['Dimas Aditya', 'Affluent', 'Growth', 3.1, 4, 3, -21, 'new'], ['Ratna Sari', 'Mass', 'Conservative', 0.5, 2, 2, -63, 'new'], ['Eko Prasetyo', 'Affluent', 'Moderate', 2.3, 5, 0, -15, 'new'], ['Wulan Dewi', 'Priority', 'Conservative', 4.4, 12, 1, -7, 'new'],
];

// type, priority, score, status, created, expiry, due, product, amount (B), days / pct, channel. Index = customer index.
type OppRow = [string, string, number, string, number, number, number, string, number, number, string];
const OPP_ROWS: OppRow[] = [
  ['investment', 'high', 92, 'assigned', -1, 29, 0, 'Fixed Income', 1.5, 38, 'whatsapp'], ['investment', 'high', 88, 'new', -1, 20, 0, 'Mutual Fund', 0.9, 34, 'phone'],
  ['inactivity', 'medium', 61, 'in_progress', -9, 10, 2, 'Mutual Fund', 0, 35, 'phone'], ['investment', 'medium', 74, 'new', -2, 25, 1, 'Fixed Income', 2.0, 41, 'meeting'],
  ['maturity', 'high', 85, 'in_progress', -3, 9, 1, 'Time Deposit', 1.2, 9, 'phone'], ['retention', 'high', 90, 'in_progress', -5, 12, -1, 'Mutual Fund', 0, 12, 'meeting'],
  ['inactivity', 'low', 42, 'new', -12, 6, 3, 'Mutual Fund', 0, 76, 'email'], ['maturity', 'medium', 70, 'assigned', -4, 14, 2, 'Time Deposit', 0.8, 13, 'phone'],
  ['inactivity', 'medium', 66, 'in_progress', -6, 8, 1, 'Fixed Income', 0, 31, 'whatsapp'], ['campaign', 'low', 38, 'completed', -20, -2, -5, 'Insurance', 0, 0, 'email'],
  ['maturity', 'medium', 68, 'new', -7, 20, 4, 'Fixed Income', 0.9, 24, 'email'], ['retention', 'high', 83, 'in_progress', -2, 26, 0, 'Equity Fund', 0, 9, 'phone'],
  ['investment', 'medium', 72, 'new', -3, 27, 2, 'Equity Fund', 0.7, 33, 'whatsapp'], ['inactivity', 'low', 35, 'dismissed', -25, -3, -8, 'Mutual Fund', 0, 44, 'phone'],
  ['campaign', 'medium', 64, 'in_progress', -1, 30, 5, 'Insurance', 0, 0, 'email'], ['retention', 'medium', 58, 'assigned', -8, 3, 1, 'Mutual Fund', 0, 7, 'phone'],
  ['maturity', 'low', 40, 'expired', -35, -5, -12, 'Time Deposit', 0.4, 0, 'whatsapp'], ['campaign', 'medium', 60, 'in_progress', -6, 17, 2, 'Mutual Fund', 0, 0, 'whatsapp'],
  ['investment', 'high', 86, 'new', 0, 28, 0, 'Fixed Income', 1.1, 36, 'meeting'],
];

// opportunity index, channel, due offset, state, time, outcome
type ActRow = [number, string, number, string, string, string?];
const ACT_ROWS: ActRow[] = [
  [17, 'whatsapp', 0, 'open', '10:00'], [4, 'phone', 0, 'open', '14:00'], [11, 'email', -1, 'open', '11:00'], [14, 'meeting', 2, 'open', '15:00'], [8, 'phone', 0, 'followup', '09:30'],
  [5, 'meeting', 0, 'open', '13:00'], [2, 'phone', 1, 'followup', '10:30'], [9, 'email', -5, 'done', '11:00', 'converted'], [4, 'email', -3, 'done', '09:00', 'interested'],
  [8, 'phone', -6, 'done', '15:00', 'need_info'], [14, 'whatsapp', -1, 'followup', '16:00'],
];

// More demo customers (CUS-0020 and up): 71 more rows, so the lists have 90 customers and the demo RM Andi Wijaya a book of 50. They are made by their own generator and appended after the 19 above,
// so the 19 keep their ids, their values and their random sequence. Most added customers sit outside the thresholds of the 10 seed rules (recent contact and transactions, small amounts,
// a maturity beyond 30 days, an AUM drop under 5%). Fourteen (HIT, seven of them Andi's) match a live rule, so the story runs from the Customers list to the rule result: SRL-001 idle cash (3),
// SRL-003 maturity within 30 days (5), SRL-004 AUM drop (6); each already has an active opportunity of the rule's type, so the daily run makes no new opportunity, and no live rule passes 10%.
// Three more have a short tenure and join the draft SRL-007, which keeps its flood warning as in the prototype (10 of 90). Their opportunities were created more than 14 days ago,
// so they raise no notification; the others fill the lists, the Not matched tab and the paging.
const FIRST = ['Andika', 'Bayu', 'Citra', 'Dian', 'Eka', 'Farah', 'Galih', 'Hana', 'Irfan', 'Jasmine', 'Kevin', 'Laras', 'Mira', 'Naufal', 'Okta', 'Putra', 'Qori', 'Rizky', 'Sekar', 'Tika', 'Umar', 'Vina', 'Wahyu', 'Yuni', 'Zaki'];
const LAST = ['Wibowo', 'Lestari', 'Saputra', 'Hidayat', 'Maharani', 'Setiawan', 'Kurniawan', 'Permata', 'Utama', 'Rahayu', 'Firmansyah', 'Handayani', 'Gunawan'];
const EXTRA = 71;
/** The last 30 added customers (CUS-0061 to CUS-0090) belong to Andi Wijaya, so the demo RM has a book of 50 customers on the Customers page (owner decision 2026-11-03, 2.27). */
const OWN_FROM = 41;
/** Added customers (index from CUS-0020) that match a seed rule: the cash inflow (a, in B) of an idle-cash customer, the maturity days or the AUM drop % (b), or a short tenure (ten, years) for the draft SRL-007, which keeps its flood warning (10 of 90). */
const HIT: Readonly<Record<number, { a?: number; b?: number; ten?: number }>> = { 0: { a: 1.2 }, 4: { a: 1.1 }, 5: { b: 21 }, 13: { b: 26 }, 2: { b: 9 }, 10: { b: 8 }, 14: { b: 11 },
  52: { a: 1.3 }, 45: { b: 22 }, 53: { b: 17 }, 61: { b: 28 }, 42: { b: 9 }, 54: { b: 12 }, 62: { b: 10 },
  43: { ten: 2 }, 47: { ten: 3 }, 67: { ten: 2 } };
/** The RM of an added customer: the drawn one, or Andi Wijaya from OWN_FROM (the draw still happens, so the random sequence stays the same). */
const rmOf = (i: number, drawn: number): number => (i >= OWN_FROM ? RMS.indexOf('Andi Wijaya') : drawn);
/** The tenure (years) of an added customer: the drawn one, or the HIT one (the draw still happens). */
const tenOf = (i: number, drawn: number): number => HIT[i]?.ten ?? drawn;
function extraRows(): { cus: CusRow[]; opps: OppRow[] } {
  let q = 11; const r2 = (): number => (q = (q * 9301 + 49757) % 233280) / 233280;
  const TY = ['investment', 'maturity', 'retention', 'campaign'], PR = ['Fixed Income', 'Mutual Fund', 'Time Deposit', 'Equity Fund', 'Insurance'];
  const ST = ['new', 'assigned', 'in_progress', 'new', 'assigned', 'in_progress', 'completed', 'new', 'dismissed', 'in_progress'], CHN = ['phone', 'whatsapp', 'email', 'meeting'], RK = ['Conservative', 'Moderate', 'Aggressive'];
  const cus: CusRow[] = [], opps: OppRow[] = [];
  for (let i = 0; i < EXTRA; i++) {
    const ty = TY[i % 4], aum = Math.round((0.3 + r2() * 4.6) * 10) / 10, seg = aum >= 3.5 ? 'Priority' : aum >= 1.5 ? 'Affluent' : 'Mass', last = -Math.floor(2 + r2() * 26);
    cus.push([FIRST[i % FIRST.length] + ' ' + LAST[i % LAST.length], seg, RK[Math.floor(r2() * 3)], aum, tenOf(i, 4 + Math.floor(r2() * 9)), rmOf(i, Math.floor(r2() * 4)), last, ['new', 'progress', 'done'][Math.floor(r2() * 3)]]);
    // the amount of an opportunity is never more than half of the AUM, so the portfolio can hold it, and below 1 B
    const st = ST[i % ST.length], closed = st === 'completed' || st === 'dismissed', score = Math.floor(35 + r2() * 60), cap = Math.floor(aum * 5) / 10;
    const a = ty === 'investment' || ty === 'maturity' ? Math.max(0.1, Math.min(Math.round((0.3 + r2() * 0.6) * 10) / 10, cap, 0.9)) : 0;
    const b = ty === 'investment' ? 31 + Math.floor(r2() * 14) : ty === 'maturity' ? 31 + Math.floor(r2() * 30) : ty === 'retention' ? 2 + Math.floor(r2() * 3) : 0;
    const h = HIT[i] ?? {};
    opps.push([ty, score >= 80 ? 'high' : score >= 55 ? 'medium' : 'low', score, st, -Math.floor(15 + r2() * 30), closed ? -Math.floor(1 + r2() * 5) : Math.floor(6 + r2() * 24), closed ? -Math.floor(2 + r2() * 8) : Math.floor(r2() * 5), ty === 'investment' ? PR[Math.floor(r2() * 4)] : PR[(i + 1) % 5], h.a ?? a, h.b ?? b, CHN[i % 4]]);
  }
  return { cus, opps };
}

const PRODS = ['Fixed Income', 'Mutual Fund', 'Time Deposit', 'Equity Fund'];
const TTYPES = ['subscription', 'redemption', 'cash_in', 'cash_out'];
const CATOF: Record<string, string> = { 'Fixed Income': 'cat.fi', 'Mutual Fund': 'cat.fund', 'Time Deposit': 'cat.dep', 'Equity Fund': 'cat.eq', Insurance: 'cat.ins', Cash: 'cat.cash' };

/** Rule OS-01: what the opportunities that were Assigned in the first prototype are. The product has no Assigned status, so they are New; the parity tests with the prototype's recorded pages ask for `in_progress` (tests/unit/helpers/oracleSeed.ts), which keeps the counts the prototype had (not New, still active). */
export const seedCfg: { assigned: 'new' | 'in_progress' } = { assigned: 'new' };
export function createSeed(): SeedData {
  const X = extraRows(), N0 = CUS_ROWS.length;
  const CUS = [...CUS_ROWS, ...X.cus].map((r, i) => ({ id: pad('CUS', i + 1), name: r[0], seg: r[1], risk: r[2], aum: r[3], ten: r[4], rm: RMS[r[5]], last: dAdd(r[6]), st: r[7] })) as unknown as Customer[];
  const OPPS: Opportunity[] = [...OPP_ROWS, ...X.opps].map((r, i) => ({ id: pad('OPP', i + 1), cid: CUS[i].id, type: r[0], pri: r[1], score: r[2], status: r[3] === 'assigned' ? seedCfg.assigned : r[3], created: dAdd(r[4]), expiry: dAdd(r[5]), due: dAdd(r[6]), product: r[7], a: r[8], b: r[9], ch: r[10], rm: CUS[i].rm }) as Opportunity);
  const ACTS: Activity[] = ACT_ROWS.map((r, i) => ({ id: pad('ACT', i + 1), oi: r[0], ch: r[1] as Channel, due: dAdd(r[2]), at: r[4], state: r[3], rm: OPPS[r[0]].rm, created: dAdd(r[2] - 2), outcome: r[5] || '', title: '', notes: '' }) as Activity);
  const OUTS: Outcome[] = [
    { id: pad('OUT', 1), aid: 'ACT-0008', oi: 9, key: 'converted', remarks: '', nextFu: '', cs: 'converted', product: 'Insurance', amt: 0.3, date: dAdd(-5) },
    { id: pad('OUT', 2), aid: 'ACT-0009', oi: 4, key: 'interested', remarks: '', nextFu: '', cs: 'pending', product: '', amt: 0, date: dAdd(-3) },
    { id: pad('OUT', 3), aid: 'ACT-0010', oi: 8, key: 'need_info', remarks: '', nextFu: '', cs: 'pending', product: '', amt: 0, date: dAdd(-6) },
  ];

  let s = 7; const rnd0 = (): number => (s = (s * 9301 + 49757) % 233280) / 233280;
  type Trx = Omit<Transaction, 'id' | 'cur' | 'cat' | 'st'> & Partial<Transaction>;
  const TXN: Trx[] = [];
  let s3 = 3; const r3 = (): number => (s3 = (s3 * 9301 + 49757) % 233280) / 233280;   // the added customers (CUS-0020 and up) have their own sequence
  const txnOf = (from: number, to: number, R: () => number, span: number, fresh: boolean): void => {
    CUS.forEach((c, i) => {
      if (i < from || i >= to) return;
      if (i === 0) { ([['subscription', 'Fixed Income', 0.8, -120], ['subscription', 'Mutual Fund', 0.6, -200], ['redemption', 'Mutual Fund', 0.2, -75]] as const).forEach((x) => TXN.push({ cid: c.id, type: x[0], product: x[1], amt: x[2], date: dAdd(x[3]) })); return; }
      for (let k = 0; k < 4; k++) {
        const ty = TTYPES[Math.floor(R() * 4)];
        TXN.push({ cid: c.id, type: ty, product: ty.indexOf('cash') === 0 ? 'Cash' : PRODS[Math.floor(R() * 4)], amt: Math.max(0.1, Math.round(c.aum * (0.04 + R() * 0.14) * 10) / 10), date: dAdd(-Math.floor(fresh && k === 0 ? 2 + R() * 22 : 5 + R() * span)) });
      }
    });
    OPPS.filter((o, i) => i >= from && i < to && o.type === 'investment').forEach((o) => TXN.push({ cid: o.cid, type: 'cash_in', product: 'Cash', amt: o.a, date: dAdd(-o.b) }));
  };
  txnOf(0, N0, rnd0, 160, false); txnOf(N0, CUS.length, r3, 80, true);
  // inactive customers (or an inactivity opportunity) have no transaction after their last contact
  TXN.forEach((x) => { const i = CUS.findIndex((c) => c.id === x.cid), c = CUS[i]; if ((OPPS[i].type === 'inactivity' || diff(c.last) < -40) && x.type !== 'cash_in' && x.date > c.last) x.date = c.last; });
  TXN.forEach((x, i) => { x.id = pad('TRX', i + 1); x.cur = 'IDR'; x.cat = CATOF[x.product] || 'cat.cash'; x.st = diff(x.date) > -3 ? 'pending' : (i % 17 === 0 ? 'failed' : 'settled'); });
  CUS.forEach((c, i) => { c.age = i === 0 ? 42 : 28 + ((i * 7) % 27); c.status = diff(c.last) < -40 ? 'inactive' : 'active'; c.since = dAdd(-c.ten * 365); });

  const ENG: Engagement[] = [];
  const CH: Channel[] = ['phone', 'whatsapp', 'email', 'meeting'];
  CUS.forEach((c, i) => {
    if (i === 13 || i === 16) return;
    const rnd = i < N0 ? rnd0 : r3;
    const n = 3 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) {
      ENG.push({
        cid: c.id, date: dAdd(-Math.floor(4 + rnd() * 110)), ch: CH[Math.floor(rnd() * 4)],
        act: ['eng.review', 'eng.checkin', 'eng.product', 'eng.service'][Math.floor(rnd() * 4)], subj: ['subj.rebalance', 'subj.maturity', 'subj.newprod', 'subj.service'][Math.floor(rnd() * 4)],
        out: ['interested', 'need_info', 'no_response', 'follow_up', 'not_interested'][Math.floor(rnd() * 5)], fu: rnd() > .6 ? dAdd(Math.floor(rnd() * 14)) : '',
      });
    }
  });
  ENG.forEach((e) => { const c = CUS.find((x) => x.id === e.cid) as Customer; if (e.date > c.last) e.date = c.last; });
  return { CUS, OPPS, ACTS, OUTS, TXN: TXN as Transaction[], ENG };
}

/** Portfolio breakdown of a customer: [product, amount in B]. Port of holdings(c); needs the customer's own opportunity. */
export function holdings(c: Customer, opps: readonly Opportunity[]): [string, number][] {
  if (c.id === 'CUS-0001') return [['Fixed Income', 1.8], ['Mutual Fund', 1.5], ['Cash', 1.5]];
  const W = ({
    Conservative: [['Time Deposit', .4], ['Fixed Income', .3], ['Cash', .2], ['Mutual Fund', .1]],
    Moderate: [['Fixed Income', .3], ['Mutual Fund', .3], ['Time Deposit', .15], ['Equity Fund', .1], ['Cash', .15]],
    Growth: [['Equity Fund', .3], ['Mutual Fund', .35], ['Fixed Income', .2], ['Cash', .15]],
    Aggressive: [['Equity Fund', .4], ['Mutual Fund', .3], ['Fixed Income', .15], ['Cash', .15]],
  } as Record<string, [string, number][]>)[c.risk];
  const rows: [string, number][] = W.map((w) => [w[0], Math.round(c.aum * w[1] * 100) / 100]);
  const o = opps.find((x) => x.cid === c.id);
  // portfolio must support its own opportunity: idle cash for investment, maturing product for maturity
  const key = o && o.a > 0 ? (o.type === 'investment' ? 'Cash' : o.type === 'maturity' ? o.product : '') : '';
  if (key) {
    let r = rows.find((x) => x[0] === key);
    if (!r) { r = [key, 0]; rows.push(r); }
    if (r[1] < (o as Opportunity).a) {
      const add = (o as Opportunity).a - r[1], oth = rows.filter((x) => x !== r), tot = oth.reduce((n, x) => n + x[1], 0) || 1;
      r[1] = (o as Opportunity).a;
      oth.forEach((x) => { x[1] = Math.max(0, Math.round((x[1] - add * x[1] / tot) * 100) / 100); });
    }
  }
  const big = rows.filter((x) => x[0] !== key).reduce((m, x) => x[1] > m[1] ? x : m, ['', -1] as [string, number]);
  big[1] = Math.round((big[1] + c.aum - rows.reduce((n, x) => n + x[1], 0)) * 100) / 100;
  return rows.filter((x) => x[1] > 0);
}

export const txOf = (txn: readonly Transaction[], cid: string): Transaction[] => txn.filter((x) => x.cid === cid).sort((a, b) => b.date.localeCompare(a.date));
export const cusOf = (cus: readonly Customer[], id: string): Customer | undefined => cus.find((c) => c.id === id);
