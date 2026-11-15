// Rule guards: the execution request after "customer agreed" (XR-01 to XR-11, owner decision 2026-11-10, Tahap 2). Built on the real seed, the real catalogue and the real dictionaries.
// A failing test here means a rule is broken: do not weaken it.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { OUT_PICK, initOut, outEffect, outErr, outPick } from '../../../src/domain/activities';
import { createSeed } from '../../../src/domain/data/seed';
import { loadHomeData } from '../../../src/domain/home/data';
import { intDefault } from '../../../src/domain/integration/status';
import { ntBuild, type NtCtx } from '../../../src/domain/notifications/notify';
import { DIRECTORY } from '../../../src/domain/products/directory';
import { saveAvail } from '../../../src/domain/products/state';
import { EXEC_CATS, PRODUCT_CATS, type ProductCat } from '../../../src/domain/products/taxonomy';
import { TODAY } from '../../../src/domain/time';
import { translate } from '../../../src/i18n';
import {
  EXEC_SCHEMA, ROUTE_DEFAULT, addWorkDays, availableProducts, buildEmail, candidatesOf, cifOf, emptyExec, loadRoutes, matchRequests, riskCheck, routeErr, saveRoutes, simFeed, workDaysBetween,
  testEmail, xrAwaiting, xErr, xInit, xShown, xrCancel, xrConfirm, xrConversion, xrCreate, xrDeliver, xrSettle, xrTest, formFields, type ExecState, type XVals,
} from '../../../src/domain/execution';
import { ExecRoutingView } from '../../../src/features/integration/ExecRouting';
import { MailDrawer } from '../../../src/features/integration/ExecRouting';
import { XrRequests } from '../../../src/features/opportunities/XrRequestCard';
import { Wizard } from '../../../src/design-system/components/Wizard';

beforeEach(() => { localStorage.clear(); cleanup(); });
const sample = (cat: ProductCat): XVals => {
  const v = xInit(cat); const p = DIRECTORY.find((x) => x.category === cat)!;
  for (const f of formFields(cat)) {
    if (f.type === 'product') v[f.k] = p.code; else if (f.type === 'money' || f.type === 'int' || f.type === 'num') v[f.k] = '1000000'; else if (f.type === 'account') v[f.k] = '4821'; else if (f.type === 'bool') v[f.k] = true; else if (f.type === 'date') v[f.k] = '2026-12-01';
  }
  if (cat === 'stock') { v.otype = 'limit'; v.limitPrice = '4200'; v.qty = '100'; }
  return v;
};
const mk = (cat: ProductCat = 'mf', st: ExecState = emptyExec(), today = '2026-10-05', within = 2) => { const f = sample(cat); return xrCreate(st, { oppId: 'OPP-0001', actId: 'ACT-0001', cid: 'CUS-0002', rm: 'Andi Wijaya', cat, fields: f, today, within }); };

describe('[XR-01] customer agreed makes a request; the opportunity stays in progress until the source confirms it', () => {
  it('[XR-01] the request is created, sent through the route, and then waits; a gateway failure or no address makes it failed with the reason', () => {
    const a = mk(); expect(a.req.id).toBe('REQ-0001'); expect(a.req.status).toBe('failed'); expect(a.req.events.map((e) => e.k)).toEqual(['agreed']);
    const ok = xrDeliver(a.st, a.req.id, { route: ROUTE_DEFAULT.mf, lang: 'en', today: '2026-10-05', by: 'Andi Wijaya' });
    expect(ok.ok).toBe(true); const r = ok.st.reqs[0]!; expect(r.status).toBe('sent'); expect(r.sentAt).toBe('2026-10-05'); expect(r.events.map((e) => e.k)).toEqual(['agreed', 'sent']); expect(ok.st.mail.length).toBe(1);
    const bad = xrDeliver({ ...a.st, mailFail: true }, a.req.id, { route: ROUTE_DEFAULT.mf, lang: 'en', today: '2026-10-05', by: 'x' }); expect(bad.ok).toBe(false); expect(bad.st.reqs[0]!.status).toBe('failed'); expect(bad.st.reqs[0]!.events.at(-1)!.note).toBe('gateway');
    const none = xrDeliver(a.st, a.req.id, { route: { ...ROUTE_DEFAULT.mf, email: '' }, lang: 'en', today: '2026-10-05', by: 'x' }); expect(none.ok).toBe(false); expect(none.st.reqs[0]!.events.at(-1)!.note).toBe('noroute');
    const re = xrDeliver({ ...bad.st, mailFail: false }, a.req.id, { route: ROUTE_DEFAULT.mf, lang: 'en', today: '2026-10-06', by: 'x', resend: true }); expect(re.st.reqs[0]!.status).toBe('sent'); expect(re.st.reqs[0]!.events.at(-1)!.k).toBe('resent');
  });
  it('[XR-01] saving the outcome "agreed" does not complete the opportunity; the RM cancels with a reason only while it is not confirmed', () => {
    const D = createSeed(), A = D.ACTS.find((x) => x.state !== 'done')!, o = D.OPPS[A.oi]!;
    const O = { ...outPick(initOut(A.id), 'agreed', o.product), outcome: 'agreed' }; const ef = outEffect(O, A, { ...o, status: 'assigned' }, D.ACTS, D.OUTS);
    expect(ef.status).toBe('in_progress'); expect(ef.out.key).toBe('agreed'); expect(ef.out.amt).toBe(0);
    const a = mk(); const s = xrDeliver(a.st, a.req.id, { route: ROUTE_DEFAULT.mf, lang: 'en', today: '2026-10-05', by: 'x' }).st;
    expect(xrCancel(s, a.req.id, '  ', '2026-10-06', 'x').reqs[0]!.status).toBe('sent');
    const c = xrCancel(s, a.req.id, 'Customer changed mind', '2026-10-06', 'x'); expect(c.reqs[0]!.status).toBe('cancelled'); expect(c.reqs[0]!.events.at(-1)!.note).toBe('Customer changed mind');
    const done = xrConfirm(s, a.req.id, 'SRC-1', '2026-10-06', 'system'); expect(xrCancel(done, a.req.id, 'late', '2026-10-07', 'x').reqs[0]!.status).toBe('confirmed');
  });
  it('[XR-01] the steps of a request are a column: Wizard vertical, the number with a line, the label and the note', () => {
    const { container } = render(<PrefsProvider><Wizard id="t" variant="vertical" readOnly steps={[{ label: 'A', sub: 'x' }, { label: 'B' }, { label: 'C', err: true }]} cur={1} /></PrefsProvider>);
    expect(container.querySelector('nav.wz.wz-vertical')).toBeTruthy(); expect(container.querySelectorAll('.wz-s').length).toBe(3); expect(container.querySelectorAll('.wz-tx .wz-t').length).toBe(1); expect(container.querySelector('.wz-s.err')).toBeTruthy();
    const css = ['52-login.css'].map((f) => readFileSync('src/design-system/styles/' + f, 'utf8')).join(''); expect(css).toContain('.wz-vertical ol{flex-direction:column');
  });
});

describe('[XR-02] a conversion is only a confirmed request', () => {
  it('[XR-02] the RM picks "Customer agreed" and never "Converted"; the seed has no request and its data is the same', () => {
    expect(OUT_PICK).toContain('agreed'); expect(OUT_PICK).not.toContain('converted' as never);
    const D = loadHomeData(); expect(D.exec.reqs).toEqual([]); expect(D.seed.OUTS.filter((o) => o.key === 'converted').length).toBe(1); expect(D.seed.OUTS[0]!.amt).toBe(0.3);
  });
  it('[XR-02] the confirmation completes the opportunity and writes ONE verified conversion with the product and the amount in billions', () => {
    const D = createSeed(); const oi = D.OPPS.findIndex((o) => o.status === 'in_progress'); const o = D.OPPS[oi]!;
    let st = emptyExec(); const f = sample('mf'); const c = xrCreate(st, { oppId: o.id, actId: D.ACTS.find((a) => a.oi === oi)?.id ?? 'ACT-0001', cid: o.cid, rm: o.rm, cat: 'mf', fields: { ...f, amount: '20000000' }, today: '2026-10-05', within: 2 }); st = xrConfirm(c.st, c.req.id, 'SRC-0001', '2026-10-06', 'system');
    const d = { seed: D, exec: st }; const n = D.OUTS.length; xrSettle(d, [c.req.id], '2026-10-06');
    expect(d.seed.OUTS.length).toBe(n + 1); const out = d.seed.OUTS.at(-1)!; expect(out.key).toBe('converted'); expect(out.cs).toBe('converted'); expect(out.amt).toBeCloseTo(0.02, 6); expect(d.seed.OPPS[oi]!.status).toBe('completed');
    expect(xrConversion(D, { ...c.req, oppId: 'OPP-9999' }, '2026-10-06')).toBeNull();
  });
});

describe('[XR-03] the fields of a category are configuration; a required field is checked before the save', () => {
  it('[XR-03] each of the eight categories has a schema whose first field is the product; an empty form is refused with a message key per required field', () => {
    expect(Object.keys(EXEC_SCHEMA).sort()).toEqual([...PRODUCT_CATS].sort());
    for (const c of EXEC_CATS) { expect(EXEC_SCHEMA[c][0]!.k).toBe('product'); const e = xErr(c, xInit(c)); expect(e.product, c).toBe('v.req'); expect(Object.keys(sample(c)).length).toBeGreaterThan(2); expect(xErr(c, sample(c)), c).toEqual({}); }
  });
  it('[XR-03] the rules of a field: a confirmation must be ticked, an amount is positive, an account is the last four digits, the limit price is needed for a limit order', () => {
    expect(xErr('mf', { ...sample('mf'), prospectus: false }).prospectus).toBe('xr.v.must'); expect(xErr('mf', { ...sample('mf'), amount: '0' }).amount).toBe('v.amt'); expect(xErr('mf', { ...sample('mf'), srcacct: '12' }).srcacct).toBe('xr.v.acct');
    expect(xErr('stock', { ...sample('stock'), limitPrice: '' }).limitPrice).toBe('v.req'); expect(xErr('stock', { ...sample('stock'), otype: 'market', limitPrice: '' })).toEqual({}); expect(xErr('credit', { ...sample('credit'), incomeDocs: false }).incomeDocs).toBe('xr.v.must');
    const O = { ...initOut('ACT-1'), outcome: 'agreed', xc: 'mf', xf: xInit('mf') }; expect(outErr(O).xf?.product).toBe('v.req'); expect(outErr({ ...O, xc: '' }).xc).toBe('v.req'); expect(outErr({ ...O, xf: sample('mf') })).toEqual({});
  });
});

describe('[XR-04] the risk profile holds the save when it has expired or the product is riskier', () => {
  it('[XR-04] riskCheck: no profile needed for a product without risk, expired, higher, fits', () => {
    expect(riskCheck('Moderate', '2026-01-01', 0, '2026-10-05')).toBe(''); expect(riskCheck('Moderate', '2026-01-01', 2, '2026-10-05')).toBe('exp'); expect(riskCheck('Conservative', '2027-01-01', 3, '2026-10-05')).toBe('high');
    expect(riskCheck('Aggressive', '2027-01-01', 3, '2026-10-05')).toBe(''); expect(riskCheck('Moderate', '2026-10-05', 2, '2026-10-05')).toBe('');
  });
});

describe('[XR-05] the email carries only what the execution needs', () => {
  it('[XR-05] one fixed format per category: the subject, the common block, the fields, one closing line; the account is masked and nothing outside the schema reaches it', () => {
    for (const c of EXEC_CATS) for (const lang of ['en', 'id'] as const) {
      const f = { ...sample(c), remarks: 'SECRET-REMARK-0812345', phone: '0812-3456-7890', income: 'Rp 90,000,000', medical: 'DIAGNOSIS' } as XVals, a = xrCreate(emptyExec(), { oppId: 'OPP-1', actId: 'ACT-1', cid: 'CUS-0002', rm: 'Andi Wijaya', cat: c, fields: f, today: '2026-10-05', within: 2 }).req;
      const m = buildEmail(a, ROUTE_DEFAULT[c], lang, ''), text = [m.to, ...m.cc, m.subject, ...m.common.flat(), m.group, ...m.rows.flat(), m.foot].join('\n');
      expect(m.subject, c).toContain(a.id); expect(m.subject.startsWith('[Kora]')).toBe(true); expect(m.common.map((x) => x[0])).toEqual([translate(lang, 'xr.c.cif'), translate(lang, 'xr.c.rm'), translate(lang, 'xr.c.date')]);
      for (const bad of ['SECRET-REMARK', '0812', 'DIAGNOSIS', 'Rp 90,000,000', '90,000,000']) expect(text, `${c} ${lang} ${bad}`).not.toContain(bad);
      expect(text).not.toContain('4821'.padStart(8, '0')); if (formFields(c).some((x) => x.type === 'account')) expect(text).toContain('••••4821');
      expect(m.rows.length).toBeGreaterThan(2); expect(m.foot.length).toBeGreaterThan(20); expect(m.cc[0]).toBe('RM Andi Wijaya');
    }
    expect(cifOf('CUS-0002')).toMatch(/^\d{7}$/); expect(cifOf('CUS-0002')).toBe(cifOf('CUS-0002')); expect(cifOf('CUS-0003')).not.toBe(cifOf('CUS-0002'));
  });
  it('[XR-05] the Administrator reads the mailbox without the values of a request; a test email shows its made-up values', () => {
    const a = mk('mf'); const st = xrDeliver(a.st, a.req.id, { route: ROUTE_DEFAULT.mf, lang: 'en', today: '2026-10-05', by: 'x' }).st; const t = xrTest(st, 'bond', ROUTE_DEFAULT.bond, 'en', '2026-10-05');
    const real = t.st.mail.find((m) => m.kind === 'request')!, test = t.st.mail.find((m) => m.kind === 'test')!;
    const r1 = render(<PrefsProvider><MailDrawer m={real} onClose={() => undefined} /></PrefsProvider>); expect(document.body.textContent).toContain('••••••'); expect(document.body.textContent).not.toContain(a.req.cif); r1.unmount();
    render(<PrefsProvider><MailDrawer m={test} onClose={() => undefined} /></PrefsProvider>); expect(document.body.textContent).not.toContain('••••••'); expect(document.body.textContent).toContain('0000000');
  });
});

describe('[XR-06] execution routing: a group address and the working days to confirm for each category', () => {
  it('[XR-06] the first routing: eight teams of the email sheet, Mutual fund 2 working days, Bonds, Stocks and FX 1, an address is checked, a damaged value gives the defaults back', () => {
    expect(Object.keys(ROUTE_DEFAULT).sort()).toEqual([...PRODUCT_CATS].sort()); expect(ROUTE_DEFAULT.mf.within).toBe(2); expect(ROUTE_DEFAULT.bond.within).toBe(1); expect(ROUTE_DEFAULT.fx.within).toBe(1); expect(ROUTE_DEFAULT.stock.within).toBe(1);
    expect(ROUTE_DEFAULT.mf.email).toBe('investment-specialist@bank'); expect(routeErr(ROUTE_DEFAULT.mf)).toBe(''); expect(routeErr({ ...ROUTE_DEFAULT.mf, email: 'not an address' })).toBe('xr.rt.email'); expect(routeErr({ ...ROUTE_DEFAULT.mf, email: '' })).toBe('');
    expect(routeErr({ ...ROUTE_DEFAULT.mf, within: 0 })).toBe('xr.rt.within'); expect(routeErr({ ...ROUTE_DEFAULT.mf, team: ' ' })).toBe('xr.rt.team');
    expect(loadRoutes()).toEqual(ROUTE_DEFAULT); const n = { ...loadRoutes(), mf: { team: 'X', email: 'x@bank', within: 3 } }; expect(saveRoutes(n)).toBe(true); expect(loadRoutes().mf.within).toBe(3);
    localStorage.setItem('kora.react.execroute', '{broken'); expect(loadRoutes()).toEqual(ROUTE_DEFAULT);
  });
  it('[XR-06] the page: eight rows, the controls only for the Administrator, the counts without a customer name, a test email is a row of the mailbox', () => {
    const a = mk(); const st = xrDeliver(a.st, a.req.id, { route: ROUTE_DEFAULT.mf, lang: 'en', today: '2026-10-05', by: 'x' }).st;
    const A = { onTab() {}, onEdit() {}, onTest() {}, onSim() {}, onFail() {}, onPreview() {} };
    const r = render(<PrefsProvider><ExecRoutingView routes={ROUTE_DEFAULT as never} st={st} today="2026-10-05" canAct tab="routing" A={A} /></PrefsProvider>);
    expect(r.container.querySelectorAll('[data-xr-route]').length).toBe(8); expect(r.container.querySelector('#xr-fail')).toBeTruthy(); expect(r.container.querySelector('[data-testid="xr-test-mf"]')).toBeTruthy(); expect(r.container.textContent).not.toContain('Andi Wijaya'); expect(r.container.textContent).not.toContain(a.req.cif);
    r.unmount(); const ro = render(<PrefsProvider><ExecRoutingView routes={ROUTE_DEFAULT as never} st={st} today="2026-10-05" canAct={false} tab="routing" A={A} /></PrefsProvider>); expect(ro.container.querySelector('#xr-fail')).toBeNull(); expect(ro.container.querySelector('[data-testid="xr-test-mf"]')).toBeNull();
    const t = xrTest(emptyExec(), 'fx', ROUTE_DEFAULT.fx, 'en', '2026-10-05'); expect(t.ok).toBe(true); expect(t.st.mail[0]!.kind).toBe('test'); expect(t.st.mail[0]!.subject.startsWith('[TEST]')).toBe(true);
    expect(xrTest({ ...emptyExec(), mailFail: true }, 'fx', ROUTE_DEFAULT.fx, 'en', '2026-10-05').ok).toBe(false);
  });
  it('[XR-06] Reset demo data clears the requests and gives the first routing back', () => {
    const src = readFileSync('src/features/rules/RulesProvider.tsx', 'utf8'); expect(src).toContain('x.exec = emptyExec()'); expect(src).toContain('clearRoutes()');
  });
  it('[XR-06] Data & Integration has five submenus and the last one is Execution routing', () => {
    const src = readFileSync('src/domain/integration/pages.ts', 'utf8'); expect(src).toContain("'sources', 'signals', 'outbox', 'entities', 'routing'"); expect(translate('en', 'nav.int.routing')).toBe('Execution routing');
  });
});

describe('[XR-07] the source system confirms a request by itself', () => {
  const sent = (cat: ProductCat = 'mf', amount = '20000000') => { const f = { ...sample(cat), amount, nominal: amount, initDeposit: amount, premium: amount, limit: amount }; const a = xrCreate(emptyExec(), { oppId: 'OPP-1', actId: 'ACT-1', cid: 'CUS-0002', rm: 'Andi Wijaya', cat, fields: f, today: '2026-10-05', within: 2 }); return xrDeliver(a.st, a.req.id, { route: ROUTE_DEFAULT[cat], lang: 'en', today: '2026-10-05', by: 'x' }).st; };
  const rec = (st: ExecState, o: Partial<ExecState['feed'][number]> = {}): ExecState => { const r = st.reqs[0]!; return { ...st, feed: [...st.feed, { id: 'SRC-' + (st.feed.length + 1), src: 'Transaction System', cid: r.cid, code: r.code, amount: r.amount, date: '2026-10-06', ...o }] }; };
  it('[XR-07] exactly one fitting record confirms; none leaves it waiting; the amount has a tolerance; an older record, another customer or another product do not fit', () => {
    const base = sent(); expect(matchRequests(base, '2026-10-06').confirmed).toEqual([]);
    const one = matchRequests(rec(base), '2026-10-06'); expect(one.confirmed).toEqual(['REQ-0001']); expect(one.st.reqs[0]!.status).toBe('confirmed'); expect(one.st.reqs[0]!.confirmRef).toBe('SRC-1');
    expect(matchRequests(rec(base, { amount: 20150000 }), '2026-10-06').confirmed.length).toBe(1); expect(matchRequests(rec(base, { amount: 21000000 }), '2026-10-06').confirmed.length).toBe(0);
    for (const bad of [{ date: '2026-10-01' }, { cid: 'CUS-0009' }, { code: 'OTHER' }, { src: 'Core Banking' }]) expect(matchRequests(rec(base, bad), '2026-10-06').confirmed, JSON.stringify(bad)).toEqual([]);
  });
  it('[XR-07] more than one fitting record does not confirm: the request says how many, and the RM picks one; a record is used once', () => {
    const two = rec(rec(sent()), { id: 'SRC-9' }), m = matchRequests(two, '2026-10-06'); expect(m.confirmed).toEqual([]); expect(m.ambiguous).toEqual(['REQ-0001']); expect(m.st.reqs[0]!.cands).toBe(2); expect(candidatesOf(m.st.reqs[0]!, m.st).length).toBe(2);
    const picked = xrConfirm(m.st, 'REQ-0001', 'SRC-9', '2026-10-06', 'Andi Wijaya'); expect(picked.reqs[0]!.status).toBe('confirmed'); expect(picked.reqs[0]!.confirmRef).toBe('SRC-9');
    const used = { ...picked, reqs: [...picked.reqs, { ...picked.reqs[0]!, id: 'REQ-0002', status: 'sent' as const, confirmRef: null }] }; expect(candidatesOf(used.reqs[1]!, used).map((x) => x.id)).toEqual(['SRC-1']);
  });
  it('[XR-07] the simulation of the source load adds a record for every waiting request a day old, but not every fourth; a request whose email did not go is not waited for', () => {
    let st = emptyExec(); for (let i = 0; i < 4; i++) { const a = xrCreate(st, { oppId: 'OPP-' + i, actId: 'ACT-' + i, cid: 'CUS-000' + (i + 2), rm: 'x', cat: 'mf', fields: sample('mf'), today: '2026-10-05', within: 2 }); st = xrDeliver(a.st, a.req.id, { route: ROUTE_DEFAULT.mf, lang: 'en', today: '2026-10-05', by: 'x' }).st; }
    expect(simFeed(st, '2026-10-05').added).toBe(0); const s = simFeed(st, '2026-10-06'); expect(s.added).toBe(3); const m = matchRequests(s.st, '2026-10-06'); expect(m.confirmed.length).toBe(3); expect(m.st.reqs.filter((r) => r.status === 'sent').length).toBe(1);
    const f = xrCreate(emptyExec(), { oppId: 'O', actId: 'A', cid: 'CUS-0002', rm: 'x', cat: 'mf', fields: sample('mf'), today: '2026-10-05', within: 2 }).st; expect(matchRequests({ ...f, feed: [{ id: 'S', src: 'Transaction System', cid: 'CUS-0002', code: f.reqs[0]!.code, amount: f.reqs[0]!.amount, date: '2026-10-06' }] }, '2026-10-06').confirmed).toEqual([]);
  });
});

describe('[XR-08] overdue and the reminders', () => {
  it('[XR-08] working days skip the weekend; overdue is derived: a sent request after its due date; the other statuses show as they are', () => {
    expect(addWorkDays('2026-10-09', 1)).toBe('2026-10-12'); expect(addWorkDays('2026-10-05', 2)).toBe('2026-10-07'); expect(workDaysBetween('2026-10-09', '2026-10-13')).toBe(2);
    const a = mk('mf', emptyExec(), '2026-10-05', 2); const s = xrDeliver(a.st, a.req.id, { route: ROUTE_DEFAULT.mf, lang: 'en', today: '2026-10-05', by: 'x' }).st.reqs[0]!;
    expect(s.dueAt).toBe('2026-10-07'); expect(xShown(s, '2026-10-07')).toBe('waiting'); expect(xShown(s, '2026-10-08')).toBe('overdue'); expect(xShown({ ...s, status: 'failed' }, '2026-10-30')).toBe('failed'); expect(xShown({ ...s, status: 'confirmed' }, '2026-10-30')).toBe('confirmed');
  });
  it('[XR-08] who is reminded: overdue to the RM and the supervisor, email failed to the RM and (as a count) to the Administrator, confirmed to the RM', () => {
    const D = loadHomeData(), NAME = { adm: 'Fikri Ramadhan', rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni' } as const;
    const mkq = (id: string, status: 'sent' | 'failed' | 'confirmed', due: string, conf: string | null = null) => ({ ...mk().req, id, status, dueAt: due, confirmedAt: conf, events: [{ at: TODAY, k: 'agreed' as const, by: 'x' }] });
    const reqs = [mkq('REQ-1', 'sent', '2000-01-01'), mkq('REQ-2', 'failed', TODAY), mkq('REQ-3', 'confirmed', TODAY, TODAY)];
    const ctx = (role: keyof typeof NAME): NtCtx => ({ role, name: NAME[role], actor: NAME[role], today: TODAY, rules: D.rules, run: D.run, int: intDefault(), opps: D.seed.OPPS, acts: D.seed.ACTS, log: [], pack: false, exec: reqs });
    const k = (r: keyof typeof NAME) => ntBuild(ctx(r)).map((n) => n.kind);
    expect(k('rm')).toEqual(expect.arrayContaining(['execOverdue', 'execFailed', 'execConfirmed'])); expect(k('sup')).toContain('execOverdue'); expect(k('sup')).not.toContain('execFailed'); expect(k('adm')).toContain('execFailedAdm'); expect(k('adm')).not.toContain('execOverdue'); expect(k('mkt')).not.toContain('execOverdue');
    expect(ntBuild(ctx('adm')).find((n) => n.kind === 'execFailedAdm')!.a).toEqual({ n: 1 });
    for (const kind of ['execOverdue', 'execFailed', 'execFailedAdm', 'execConfirmed']) for (const l of ['en', 'id'] as const) for (const s of ['t', 'd']) expect(translate(l, `nt.${kind}.${s}`)).not.toBe(`nt.${kind}.${s}`);
  });
});

describe('[XR-09] who sees a request', () => {
  it('[XR-09] the card is shown to the roles that see the opportunity; the Administrator has no opportunity page and sees counts only; the amount is never shown without the opportunity', () => {
    const a = mk(); const s = xrDeliver(a.st, a.req.id, { route: ROUTE_DEFAULT.mf, lang: 'en', today: '2026-10-05', by: 'x' }).st;
    const A = { onResend() {}, onCancel() {}, onPick() {} }; const r = render(<PrefsProvider><XrRequests st={s} oppId="OPP-0001" today="2026-10-05" canAct A={A} /></PrefsProvider>);
    expect(r.container.querySelector('.wz-status')).toBeTruthy(); expect(r.container.querySelectorAll('.wz-s').length).toBe(4); expect(r.container.textContent).toContain('Execution request REQ-0001'); expect(r.container.textContent).toContain('Waiting for confirmation'); expect(r.container.querySelector('.bdg')).toBeTruthy();
    expect(r.container.textContent).toContain('Resend email'); r.unmount();
    const ro = render(<PrefsProvider><XrRequests st={s} oppId="OPP-0001" today="2026-10-05" canAct={false} A={A} /></PrefsProvider>); expect(ro.container.textContent).not.toContain('Resend email'); expect(ro.container.textContent).not.toContain('Cancel request');
    ro.unmount(); expect(render(<PrefsProvider><XrRequests st={s} oppId="OPP-9999" today="2026-10-05" canAct A={A} /></PrefsProvider>).container.innerHTML).toBe('');
    const nav = readFileSync('src/domain/roles/roles.ts', 'utf8'); expect(nav).toMatch(/adm: \{[^}]*nav: \[[^\]]*\]/); expect(/adm: \{[^}]*nav: \[[^\]]*'opportunities'/.test(nav)).toBe(false);
  });
  it('[XR-09] the card of a failed request offers the resend, and the cancel asks for a reason', () => {
    const a = mk(); let n = 0, c = '';
    const r = render(<PrefsProvider><XrRequests st={a.st} oppId="OPP-0001" today="2026-10-05" canAct A={{ onResend: () => { n++; }, onCancel: (_i, w) => { c = w; }, onPick() {} }} /></PrefsProvider>);
    expect(r.container.textContent).toContain('Email failed'); const btn = (x: string) => [...r.container.querySelectorAll('button')].find((b) => (b.textContent ?? '').includes(x))!;
    fireEvent.click(btn('Resend email')); expect(n).toBe(1);
    fireEvent.click(btn('Cancel request')); fireEvent.click(btn('Cancel the request')); expect(c).toBe('');
    fireEvent.change(r.container.querySelector('#xr-why-REQ-0001')!, { target: { value: 'Changed mind' } }); fireEvent.click(btn('Cancel the request')); expect(c).toBe('Changed mind');
  });
});

describe('[XR-10] every status change and every email is in the activity log', () => {
  it('[XR-10] the labels of the actions exist in both languages, and the app writes them (created, sent, failed, resent, confirmed, cancelled, route, test)', () => {
    for (const a of ['xrcreated', 'xrsent', 'xrfailed', 'xrresent', 'xrconfirmed', 'xrcancelled', 'xrroute', 'xrtest']) for (const l of ['en', 'id'] as const) expect(translate(l, 'lg.a.' + a), `${l} ${a}`).not.toBe('lg.a.' + a);
    const files = ['src/features/activities/ActListPage.tsx', 'src/features/opportunities/OppDetailPage.tsx', 'src/features/integration/ExecRouting.tsx'].map((f) => readFileSync(f, 'utf8')).join('\n');
    for (const a of ['xrcreated', 'xrsent', 'xrfailed', 'xrresent', 'xrconfirmed', 'xrcancelled', 'xrroute', 'xrtest']) expect(files, a).toContain("'" + a + "'");
  });
});

describe('[XR-11] the product of the form is an available product of the catalogue', () => {
  it('[XR-11] only the products of the category that are available are offered; switching one off in Products & rates removes it', () => {
    const D = loadHomeData(), all = availableProducts('mf', D.catalog, 'en'); expect(all.length).toBeGreaterThan(2); expect(all.every(([c]) => DIRECTORY.find((p) => p.code === c)!.category === 'mf')).toBe(true);
    const off = DIRECTORY.filter((p) => p.category === 'mf' && !p.engine)[0]!; saveAvail({ [off.code]: false }); const after = availableProducts('mf', D.catalog, 'en'); expect(after.some(([c]) => c === off.code)).toBe(false); expect(after.length).toBe(all.length - 1);
    for (const c of EXEC_CATS) expect(availableProducts(c, D.catalog, 'id').length, c).toBeGreaterThan(0);
  });
});

describe('[XR-05] the test email shows the product row', () => {
  it.each(EXEC_CATS)('%s: a product of the category is in the rows', (cat) => {
    const m = testEmail(cat, ROUTE_DEFAULT[cat], 'en');
    expect(m.rows.length).toBeGreaterThan(0);
    expect(m.rows.some(([, v]) => DIRECTORY.some((p) => p.category === cat && (v === p.en)))).toBe(true);
  });
});

describe('[XR-12] Take Action is closed while a request is open', () => {
  const mk = (): { st: ExecState; id: string } => { const c = xrCreate(emptyExec(), { oppId: 'OPP-0001', actId: 'ACT-1', cid: 'CUS-0001', rm: 'Andi Wijaya', cat: 'td', fields: { product: '' }, today: TODAY, within: 2 }); return { st: c.st, id: c.req.id }; };
  it('failed and waiting block; cancelled and other opportunities do not', () => {
    const { st, id } = mk();
    expect(xrAwaiting(st, 'OPP-0001')).toBe(true);
    expect(xrAwaiting(st, 'OPP-0002')).toBe(false);
    expect(xrAwaiting(xrCancel(st, id, 'wrong product', TODAY, 'Andi Wijaya'), 'OPP-0001')).toBe(false);
  });
  it('canTakeOpp is false for an awaiting opportunity', async () => {
    const { canTakeOpp } = await import('../../../src/domain/opportunities');
    expect(canTakeOpp({ status: 'in_progress' }, { expired: false, assigned: false, awaiting: true })).toBe(false);
    expect(canTakeOpp({ status: 'in_progress' }, { expired: false, assigned: false })).toBe(true);
  });
});
