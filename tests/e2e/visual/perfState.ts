// A stored run state (schema 2) for the visual snapshots of the performance of the rules (PM-14): nine opportunities per rule with the outcomes of a demo profile, so that the Performance card
// shows Not enough data (young), Healthy (SRL-003) or Needs review (SRL-002) without 14 clicks of Advance. Built by hand with the same fields the app writes; the demo date is 2026-10-20.
type Tok = 'untouched' | 'dismissed' | 'expired' | 'interested' | 'need_info' | 'follow_up' | 'no_response' | 'converted';
const POOR: Tok[] = ['untouched', 'untouched', 'dismissed', 'dismissed', 'untouched', 'expired', 'untouched', 'dismissed', 'interested'];
const HEALTHY: Tok[] = ['converted', 'interested', 'interested', 'need_info', 'follow_up', 'no_response', 'converted', 'interested', 'dismissed'];
const SRL2 = [['CUS-0005', 'Andi Wijaya'], ['CUS-0017', 'Maya Putri'], ['CUS-0018', 'Andi Wijaya'], ['CUS-0001', 'Andi Wijaya'], ['CUS-0008', 'Rizky Pratama'], ['CUS-0014', 'Dewi Lestari'], ['CUS-0016', 'Dewi Lestari'], ['CUS-0011', 'Rizky Pratama'], ['CUS-0013', 'Dewi Lestari']];
const SRL3 = [['CUS-0002', 'Andi Wijaya'], ['CUS-0003', 'Maya Putri'], ['CUS-0004', 'Rizky Pratama'], ['CUS-0006', 'Dewi Lestari'], ['CUS-0007', 'Andi Wijaya'], ['CUS-0009', 'Maya Putri'], ['CUS-0010', 'Rizky Pratama'], ['CUS-0012', 'Dewi Lestari'], ['CUS-0015', 'Andi Wijaya']];
const NOTE = 'Demo outcome (simulated)';

export type PerfKind = 'young' | 'healthy' | 'review';
export function perfState(kind: PerfKind): string {
  const created = kind === 'young' ? '2026-10-17' : '2026-10-03', opps: unknown[] = [], ov: Record<string, unknown> = {}, sim: string[] = []; let n = 91, a = 100;   // the run opportunities come after the 60 seed opportunities (since 2.25)
  const add = (rule: string, name: string, type: string, who: string[][], toks: Tok[]) => who.forEach(([cid, rm], i) => {
    const id = 'OPP-00' + String(n++), t = toks[i]!, sid = `SIG-${created}-${rule}-${cid}`;
    opps.push({ id, cid, type, pri: 'medium', score: 66, status: 'new', created, expiry: '2026-11-17', due: created, product: 'Mutual Fund', a: 0, b: 60, ch: 'phone', rm,
      src: { run: 'RUN-' + created, date: created, signals: [{ id: sid, rule, ver: 1, sev: 'medium', name, why: 'No transaction for {days_since_txn}; last contact {days_since_contact} ago.' }], F: { days_since_txn: 63, days_since_contact: 31 } } });
    if (kind === 'young' || t === 'untouched') return;
    sim.push(id);
    if (t === 'dismissed') { ov[id] = { status: 'dismissed', rm, dismissReason: 'declined', acts: [], outs: [] }; return; }
    if (t === 'expired') { ov[id] = { status: 'expired', rm, acts: [], outs: [] }; return; }
    const aid = 'ACT-0' + a++, conv = t === 'converted';
    ov[id] = { status: conv ? 'completed' : 'in_progress', rm,
      acts: [{ id: aid, ch: 'phone', due: '2026-10-06', at: '10:00', state: 'done', rm, created: '2026-10-06', outcome: t, title: '', notes: NOTE, done: '2026-10-06' }],
      outs: [{ id: 'OUT-0' + a, aid, key: t, remarks: NOTE, nextFu: '', cs: conv ? 'converted' : 'pending', product: conv ? 'Mutual Fund' : '', amt: 0, date: '2026-10-06' }] };
  });
  if (kind !== 'healthy') add('SRL-002', 'No transaction for 30 days', 'inactivity', SRL2, POOR);
  if (kind !== 'young') add('SRL-003', 'Product maturing within 30 days', 'maturity', SRL3, HEALTHY);
  return JSON.stringify({ v: 2, today: '2026-10-20', runs: [], signals: [], opps, exp: [], ov, flags: [], seen: {}, sim });
}
