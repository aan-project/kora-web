// The demo activity data of the P scenarios (rule EN-12): a separate deterministic generator of synthetic customers CUS-0101 and after (outside the seed: they are not among the 19 customers, and nothing here is
// the transaction, balance or AUM data of the golden files). Dates are relative to the demo date it is given. No random value, no clock. Amounts in billions of rupiah (B).
// Test metadata: `ACT_DEMO_TAGS` (record -> R scenarios) and `ACT_DEMO_CASES` (anchor -> `R05:M`), with the labels of EN-10: M match, N1.. no match, B boundary that matches, Bx just below it, D missing data.
import { L, type HoldingX } from './types.ts';
import { emptyAct, type ActData, type Channel, type Txn, type TxKind } from './activity.ts';

const addDays = (iso: string, n: number): string => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const p2 = (n: number): string => String(n).padStart(2, '0');
const C = (n: number): string => 'CUS-' + String(n).padStart(4, '0');

/** The anchors of each scenario: case label -> the customer (or, for R11, the product holding) it is read on. */
const P_ANCHORS: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> = {
  R01: { M: [C(101)], N1: [C(102)], N2: [C(103)], B: [C(104)], Bx: [C(105)], D: [C(106)] },
  R05: { M: [C(111)], N1: [C(112)], N2: [C(113)], B: [C(114)], Bx: [C(115)], Bx2: [C(116)], D: [C(117)] },
  R08: { M: [C(121)], N1: [C(122)], N2: [C(123)], B: [C(124)], Bx: [C(125)], Bx2: [C(127)], D: [C(126)] },
  R10: { M: [C(131)], N1: [C(132)], N2: [C(133)], N3: [C(137)], B: [C(134)], Bx: [C(135)], D: [C(136)] },
  R11: { M: ['HX-0201'], N1: ['HX-0202'], N2: ['HX-0203'], N3: ['HX-0204'], B: ['HX-0205'], Bx: ['HX-0206'], Bx2: ['HX-0207'], Bx3: ['HX-0208'], D: ['HX-0209'], M2: ['HX-0210'], N4: ['HX-0211'] },
  R16: { M: [C(151)], N1: [C(152)], N2: [C(153)], B: [C(154)], B2: [C(158)], Bx: [C(155)], Bx2: [C(156)], D: [C(157)] },
  R17: { M: [C(161)], N1: [C(162)], N2: [C(163)], N3: [C(164)], B: [C(165)], Bx: [C(166)], D: [C(167)], Dz: [C(168)] },
  R18: { M: [C(171)], N1: [C(172)], N2: [C(173)], N3: [C(174)], N4: [C(175)], B: [C(176)], Bx: [C(177)], Bx2: [C(179)], D: [C(178)] },
};
/** The customers the activity data creates (synthetic, outside the seed) and the one existing customer it gives obligations and cash to for R20 N3. */
export const ACT_DEMO_CUSTOMERS: readonly string[] = [...new Set(Object.values(P_ANCHORS).flatMap((c) => Object.values(c).flat()).filter((i) => i.startsWith('CUS-')))].concat(Array.from({ length: 10 }, (_, i) => C(141 + i)));
export const ACT_R20_CUSTOMER = 'CUS-0019';
export const ACT_DEMO_TAGS: Readonly<Record<string, readonly string[]>> = (() => {
  const m: Record<string, string[]> = {}; const add = (id: string, r: string): void => { const l = (m[id] ??= []); if (!l.includes(r)) l.push(r); };
  Object.entries(P_ANCHORS).forEach(([r, c]) => Object.values(c).flat().forEach((id) => add(id, r)));
  ACT_DEMO_CUSTOMERS_R11().forEach((id) => add(id, 'R11')); add(ACT_R20_CUSTOMER, 'R20');
  return m;
})();
function ACT_DEMO_CUSTOMERS_R11(): string[] { return Array.from({ length: 10 }, (_, i) => C(141 + i)); }
export const ACT_DEMO_CASES: Readonly<Record<string, readonly string[]>> = (() => {
  const m: Record<string, string[]> = {};
  Object.entries(P_ANCHORS).forEach(([r, c]) => Object.entries(c).forEach(([k, ids]) => ids.forEach((id) => { (m[id] ??= []).push(r + ':' + k); })));
  return m;
})();

export function actDemo(today: string): ActData {
  const a = emptyAct(); let n = 0;
  const day = (ago: number): string => addDays(today, -ago), at = (ago: number, hm: string): string => day(ago) + 'T' + hm;
  const tx = (cid: string, ago: number, hm: string, kind: TxKind, amount: number, o: { status?: 'settled' | 'failed'; channel?: Channel; logicalId?: string } = {}): void => {
    a.txns.push({ id: 'TX-' + String(++n).padStart(5, '0'), cid, at: at(ago, hm), kind, amount, status: o.status ?? 'settled', channel: o.channel ?? 'mobile', ...(o.logicalId ? { logicalId: o.logicalId } : {}) } as Txn);
  };
  const hm = (i: number, start = 8 * 60, step = 5): string => { const m = start + i * step; return p2(Math.floor(m / 60)) + ':' + p2(m % 60); };
  const cover = (cid: string, txnAgo: number | null, o: { obl?: number | null; due?: boolean } = {}): void => { a.cover.push({ cid, txnFrom: txnAgo === null ? null : day(txnAgo), oblFrom: o.obl == null ? null : day(o.obl), dueSync: !!o.due }); };
  const bal = (cid: string, days: number, f: (ago: number) => number): void => { for (let ago = days - 1; ago >= 0; ago--) a.balances.push({ cid, date: day(ago), cash: f(ago) }); };
  const ob = (cid: string, date: number, amount: number, paid: boolean): void => { a.obligations.push({ id: 'OB-' + String(a.obligations.length + 1).padStart(4, '0'), cid, date: paid ? day(date) : addDays(today, date), amount, paid }); };
  const many = (cid: string, count: number, ago: (i: number) => number, amount: (i: number) => number, kind: TxKind = 'payment', time: (i: number) => string = (i) => hm(i % 60)): void => { for (let i = 0; i < count; i++) tx(cid, ago(i), time(i), kind, amount(i)); };
  const flat = (v: number) => (): number => v;

  /* R01: idle funds for 90 days (the lowest balance of 90 days, and no investment purchase) */
  [101, 102, 103, 104, 105, 106].forEach((k) => cover(C(k), 130));
  bal(C(101), 90, flat(0.08)); bal(C(102), 90, (g) => (g === 40 ? 0.03 : 0.08)); bal(C(103), 90, flat(0.08)); tx(C(103), 20, '10:00', 'investment_purchase', 0.01); bal(C(104), 90, flat(0.05)); bal(C(105), 90, (g) => (g === 10 ? 0.049999999 : 0.06)); bal(C(106), 90 - 30, flat(0.08));

  /* R05: more than 10 transactions in 24 hours, more than Rp100 jt (today's calendar day) */
  [111, 112, 113, 114, 115, 116].forEach((k) => cover(C(k), 130)); cover(C(117), null);
  many(C(111), 13, () => 0, () => 0.01); tx(C(111), 0, '12:00', 'payment', 0.02);
  many(C(112), 13, () => 0, () => 0.003); tx(C(112), 0, '12:00', 'payment', 0.001);
  many(C(113), 6, () => 0, () => 0.05);
  many(C(114), 10, () => 0, () => 0.01); tx(C(114), 0, '12:00', 'payment', 0.000000001);   // 11 transactions, Rp100.000.001
  many(C(115), 10, () => 0, () => 0.02);   // exactly 10
  many(C(116), 10, () => 0, () => 0.009); tx(C(116), 0, '12:00', 'payment', 0.01);   // 11 transactions, exactly Rp100.000.000

  /* R08: idle funds 45 days (balance) and investment activity down 50 % (amount, 60 days against the 60 before) */
  [121, 122, 123, 124, 125, 127].forEach((k) => cover(C(k), 130)); cover(C(126), 80);
  const invest = (k: number, prev: number, cur: number): void => { if (prev) tx(C(k), 100, '10:00', 'investment_purchase', prev); tx(C(k), 30, '10:00', 'investment_purchase', cur); };
  bal(C(121), 90, flat(0.7)); invest(121, 1.0, 0.3);
  bal(C(122), 90, (g) => (g === 20 ? 0.45 : 0.7)); invest(122, 1.0, 0.3);
  bal(C(123), 90, flat(0.7)); invest(123, 0.4, 0.8);
  bal(C(124), 90, flat(0.5)); invest(124, 1.0, 0.5);
  bal(C(125), 90, flat(0.7)); invest(125, 1.0, 0.501);
  bal(C(126), 90, flat(0.7)); invest(126, 0, 0.3);   // the 60 days before are not reported
  bal(C(127), 90, (g) => (g === 20 ? 0.499999999 : 0.7)); invest(127, 1.0, 0.3);

  /* R10: a large inflow then a fast outflow (72 hours from the largest inflow of 30 days) */
  [131, 132, 133, 134, 135, 137].forEach((k) => cover(C(k), 130)); cover(C(136), 10);
  const flow = (k: number, inAmt: number, outs: number[]): void => { tx(C(k), 2, '10:00', 'transfer_in', inAmt); const w: [number, string][] = [[2, '14:00'], [1, '09:00'], [0, '11:00']]; outs.forEach((x, i) => tx(C(k), w[i]![0], w[i]![1], 'transfer_out', x)); };
  flow(131, 0.3, [0.09, 0.09, 0.08]); flow(132, 0.3, [0.04, 0.04, 0.04]); flow(133, 0.3, [0.27]); flow(134, 0.2, [0.05, 0.05, 0.06]); flow(135, 0.2, [0.05, 0.05, 0.059999999]); flow(136, 0.3, [0.09, 0.09, 0.08]); flow(137, 0.2, [0.09, 0.09]);

  /* R11: a large maturity and rising obligations (the holdings are entity records; the obligations are paid in four 30-day periods) */
  const hold = (id: string, k: number, mat: number, amt: number): HoldingX => ({ id, cid: C(k), productCode: 'TD-6M', goalLink: L.none, maturityDate: addDays(today, mat), maturityAmount: amt, instruction: 'none', assetClass: 'deposit', return30dPct: null });
  const obls = (k: number, p0: number, from = 125): void => { ob(C(k), 10, p0, true); ob(C(k), 40, 1.0, true); ob(C(k), 70, 1.0, true); ob(C(k), 100, 1.0, true); cover(C(k), 130, { obl: from }); };
  obls(141, 1.4); obls(142, 1.4); obls(143, 1.4); obls(144, 1.1); obls(145, 1.3); obls(146, 1.4); obls(147, 1.4); obls(148, 1.299); obls(149, 1.4, 60); obls(150, 1.4);
  a.holdings.push(hold('HX-0201', 141, 10, 0.3), hold('HX-0202', 142, 30, 0.3), hold('HX-0203', 143, 10, 0.1), hold('HX-0204', 144, 10, 0.3), hold('HX-0205', 145, 14, 0.25), hold('HX-0206', 146, 15, 0.3), hold('HX-0207', 147, 10, 0.249999999),
    hold('HX-0208', 148, 10, 0.3), hold('HX-0209', 149, 10, 0.3), hold('HX-0210', 150, 10, 0.3), hold('HX-0211', 150, 30, 0.3));

  /* R16: a burst against the history (the average of the 30 days before, with a baseline of at least 14 days) */
  [151, 152, 153, 154, 155, 156].forEach((k) => cover(C(k), 130)); cover(C(157), 8); cover(C(158), 14);
  const burst = (k: number, today24: number[], prior: number, span: number): void => { today24.forEach((x, i) => tx(C(k), 0, hm(i), 'payment', x)); many(C(k), prior, (i) => 1 + (i % span), () => 0.001); };
  const r14 = (x: number, c: number, last: number): number[] => [...Array(c - 1).fill(x), last];
  burst(151, r14(0.0125, 15, 0.025), 120, 30); burst(152, Array(12).fill(0.0125), 300, 30); burst(153, Array(12).fill(0.0025), 120, 30); burst(154, Array(10).fill(0.011), 100, 30);
  burst(155, r14(0.012, 9, 0.014), 90, 30); burst(156, Array(10).fill(0.011), 101, 30); burst(157, r14(0.0125, 15, 0.025), 24, 8); burst(158, r14(0.0125, 15, 0.025), 70, 14);

  /* R17: a change in the composition of the portfolio (30 days, net of the outflows) */
  const snap = (k: number, ago: number, eq: number, fi: number, cash: number): void => { a.snaps.push({ cid: C(k), date: day(ago), equity: eq, fixedIncome: fi, cash, other: 0 }); };
  const std = (k: number, eq: number, fi: number, cash: number): void => { snap(k, 30, 0.5, 0.3, 0.2); snap(k, 0, eq, fi, cash); };
  std(161, 0.3, 0.13, 0.32); std(162, 0.3, 0.17, 0.28); std(163, 0.3, 0.13, 0.32); a.flows.push({ cid: C(163), date: day(10), amount: 0.2, cls: 'equity', kind: 'withdrawal' });
  std(164, 0.45, 0.03, 0.32); std(165, 0.35, 0.15, 0.3); std(166, 0.35, 0.151, 0.3); snap(167, 0, 0.3, 0.13, 0.32); snap(168, 30, 0.5, 0.5, 0); snap(168, 0, 0.3, 0.4, 0.1);

  /* R18: failed transactions across days and channels (7 days, net of the retries of one logical transaction and of the maintenance window) */
  a.maintenance.push({ from: at(4, '00:00'), to: at(4, '23:59') }, { from: at(20, '00:00'), to: at(20, '23:59') });
  [171, 172, 173, 174, 175, 176, 177, 179].forEach((k) => cover(C(k), 130)); cover(C(178), 3);
  const fail = (k: number, l: [number, string, Channel, string?][]): void => l.forEach(([ago, t, ch, lg]) => tx(C(k), ago, t, 'payment', 0.01, { status: 'failed', channel: ch, ...(lg ? { logicalId: lg } : {}) }));
  fail(171, [[5, '10:00', 'mobile'], [3, '10:00', 'web'], [3, '11:00', 'mobile'], [2, '09:00', 'web'], [1, '09:00', 'mobile'], [1, '15:00', 'web']]);
  fail(172, [[1, '09:00', 'mobile'], [1, '10:00', 'web'], [1, '11:00', 'mobile'], [1, '12:00', 'web'], [1, '13:00', 'mobile'], [1, '14:00', 'web']]);
  fail(173, [[5, '10:00', 'mobile'], [3, '10:00', 'mobile'], [3, '11:00', 'mobile'], [2, '09:00', 'mobile'], [1, '09:00', 'mobile'], [1, '15:00', 'mobile']]);
  fail(174, [[4, '09:00', 'mobile'], [4, '10:00', 'web'], [4, '11:00', 'mobile'], [4, '12:00', 'web'], [4, '13:00', 'mobile'], [4, '14:00', 'web']]);
  fail(175, [[3, '10:00', 'mobile', 'LG-175-1'], [3, '10:30', 'mobile', 'LG-175-1'], [3, '11:00', 'mobile', 'LG-175-1'], [2, '09:00', 'web', 'LG-175-2'], [2, '09:20', 'web', 'LG-175-2']]);
  fail(176, [[5, '10:00', 'mobile'], [3, '10:00', 'web'], [3, '11:00', 'mobile'], [2, '09:00', 'web'], [2, '10:00', 'mobile']]);
  fail(177, [[5, '10:00', 'mobile'], [3, '10:00', 'web'], [2, '09:00', 'mobile'], [2, '10:00', 'web']]);
  fail(178, [[2, '09:00', 'mobile'], [2, '10:00', 'web'], [1, '09:00', 'mobile'], [1, '10:00', 'web'], [1, '11:00', 'mobile'], [1, '12:00', 'web']]);
  fail(179, [[3, '10:00', 'mobile'], [3, '11:00', 'web'], [3, '12:00', 'mobile'], [2, '09:00', 'web'], [2, '10:00', 'mobile']]);

  /* R20 N3: the obligations due and the cash of the customer of the R20 goals (F = obligations due in 30 days above the cash available) */
  bal(ACT_R20_CUSTOMER, 1, flat(0.5)); ob(ACT_R20_CUSTOMER, 10, 0.05, false); ob(ACT_R20_CUSTOMER, 20, 0.05, false); cover(ACT_R20_CUSTOMER, null, { due: true });
  return a;
}
