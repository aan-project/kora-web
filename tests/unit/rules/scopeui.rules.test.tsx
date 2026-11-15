// Rule guards: the interface of the evaluation per entity (ids: docs/design-system/rules-register.md, section UI, P6c stage 3, owner decision 2026-10-29). Components rendered to markup; the flows in the browser are in tests/e2e/rules/scopeui.spec.ts.
import { beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { translate } from '../../../src/i18n';
import { createSeed } from '../../../src/domain/data/seed';
import { TODAY, dAdd } from '../../../src/domain/data/dates';
import { FEATURES, SCOPE_KINDS, entFields, ftRepo, type EntRepo } from '../../../src/domain/features';
import { L, emptyEnt, makeEntityRepo, writeEntRaw, type EntData, type Goal, type HoldingX } from '../../../src/domain/entities';
import { INT_OPTIONAL, INT_SOURCES, intDefault, intFail, intLoad, intMigrate, intRestore, intRows, intSetThr, intView } from '../../../src/domain/integration/status';
import { SR_FIELDS, SR_DERIVED, runDaily, srCatalog, srContentDiff, srContent, srErr, srEval, srEntLabel, srEntVal, srSeed, type SrBranch, type SrData, type SrGroup, type SrLeaf, type SrRelBlock, type SrRule, type SrScope } from '../../../src/domain/rules';
import { srAnyAdd, srAnyDel, srAnyLv, srBlockAdd, srBlockDel, srBlockRel, srEntAddLeaf, srEntDelLeaf, srEntSetField, srEntSetOp, srEntSetRef, srEntSetVal, srSetScopeKind, srTgInfo } from '../../../src/domain/rules';
import { EntEvidence, entWhyF } from '../../../src/features/rules/EntEvidence';
import { ScopeSection, type ScopeActions } from '../../../src/features/rules/ScopeSection';
import { RunSource } from '../../../src/features/opportunities/OppDetailParts';

let U = 0;
const lf = (f: string, op: string, v: string, v2 = ''): SrLeaf => ({ t: 'c', id: 'c' + ++U, f, op, v, v2 });
const gp = (op: 'and' | 'or', ...kids: (SrLeaf | SrGroup)[]): SrGroup => ({ t: 'g', id: 'g' + ++U, op, kids });
const sc = (kind: string, ...kids: (SrLeaf | SrGroup)[]): SrScope => ({ kind, tree: gp('and', ...kids) });
const blk = (rel: string, ...kids: (SrLeaf | SrGroup)[]): SrRelBlock => ({ id: 'b' + ++U, rel, tree: gp('and', ...kids) });
const br = (lv: string, rel: string | undefined, ...kids: (SrLeaf | SrGroup)[]): SrBranch => ({ id: 'a' + ++U, lv, ...(rel ? { rel } : {}), tree: gp('and', ...kids) });
const S0 = createSeed(), C1 = S0.CUS[0]!.id, G = { cool: 30, stale: 2, cap: 10 };
const off = (n: number): string => dAdd(n);
const goal = (o: Partial<Goal> = {}): Goal => ({ id: 'G1', cid: C1, name: 'x', kind: 'other', targetAmount: 1, targetDate: off(500), startDate: off(-500), status: 'active', fundedAmount: 0.3, ...o });
const hx = (o: Partial<HoldingX> = {}): HoldingX => ({ id: 'H1', cid: C1, productCode: 'TD', goalLink: L.id('G1'), maturityDate: off(10), maturityAmount: 0.8, instruction: 'none', assetClass: 'deposit', return30dPct: null, ...o });
const craft = (data: Partial<EntData>): EntRepo => makeEntityRepo({ on: true, cus: S0.CUS, opps: S0.OPPS, today: TODAY, src: { name: 'test', load: () => ({ ...emptyEnt(), ...data }) } });
const QUIET = S0.OPPS.filter((o) => o.type !== 'investment');
const noop = new Proxy({}, { get: () => () => undefined }) as unknown as ScopeActions;
const view = (lang: 'en' | 'id', node: React.ReactElement): string => { localStorage.setItem('kora.react.prefs', JSON.stringify({ lang })); return renderToStaticMarkup(<PrefsProvider>{node}</PrefsProvider>); };
const draft = (o: Record<string, unknown> = {}) => ({ scope: undefined, relationBlocks: undefined, anyOf: undefined, tree: gp('and', lf('aum', 'gte', '0')), name: 'x', type: 'investment', obj: 'o', g: { ...G }, w: null, recs: null, ...o }) as never;
const errOf = (S: Record<string, unknown>) => srErr(S as never, true, undefined, [], undefined, undefined);
const PACK = { v: 1, on: true };
beforeEach(() => { localStorage.clear(); });

describe('Gate of the pack (UI-01)', () => {
  it('[UI-01] with the pack off the evaluation per entity renders nothing; with the pack on it renders the control, and the sections once there is a scope', () => {
    const S = draft(); expect(view('en', <ScopeSection S={S} E={{}} sh={false} A={noop} />)).toBe('');
    writeEntRaw(PACK); const on = view('en', <ScopeSection S={S} E={{}} sh={false} A={noop} />); expect(on).toContain('Evaluate per'); expect(on).not.toContain('Related records'); expect(on).not.toContain('Any of');
    const w = view('en', <ScopeSection S={draft({ scope: sc('goals') })} E={{}} sh={false} A={noop} />); expect(w).toContain('Related records'); expect(w).toContain('Any of'); expect(w).toContain('Conditions on the instance');
  });
  it('[UI-01] the evidence renders only for an instance: a signal of a customer rule has no section of an entity', () => {
    const o = runDaily({ rules: [{ ...srSeed()[0]!, status: 'active' } as SrRule], d: { CUS: S0.CUS, OPPS: [], TXN: S0.TXN }, date: TODAY, signals: [], confirm: [srSeed()[0]!.id] }).opportunities[0];
    if (o) { expect(view('en', <RunSource o={o} canRule />)).not.toContain('Triggering entity'); }
    expect(o).toBeDefined();
  });
});

describe('The conditions and the relation blocks (UI-02, UI-03)', () => {
  it('[UI-03] [UI-02] the editor operations: choosing a kind, adding and changing a condition, a relation block, removing; changing the kind clears what depended on the old one', () => {
    const S: Record<string, any> = {}; srSetScopeKind(S as never, 'goals'); expect(S.scope.kind).toBe('goals');
    srEntAddLeaf(S as never, { w: 'scope' }); const c = S.scope.tree.kids[0] as SrLeaf; expect(c.f).toBe('status'); expect(c.v).toBe('active');   // the first field of the kind, its first value
    srEntSetField(S as never, { w: 'scope' }, c.id, 'days_behind_schedule'); expect([c.f, c.op, c.v]).toEqual(['days_behind_schedule', 'gt', '']);
    srEntSetOp(S as never, { w: 'scope' }, c.id, 'btw'); srEntSetVal(S as never, { w: 'scope' }, c.id, 'v', '10'); srEntSetVal(S as never, { w: 'scope' }, c.id, 'v2', '20'); expect([c.op, c.v, c.v2]).toEqual(['btw', '10', '20']);
    srBlockAdd(S as never); expect(S.relationBlocks[0].rel).toBe('holdings'); const b = S.relationBlocks[0] as SrRelBlock; expect(srTgInfo(S as never, { w: 'block', id: b.id })!.kind).toBe('holdings');
    srBlockRel(S as never, b.id, 'portfolios'); expect(b.rel).toBe('portfolios'); expect(srTgInfo(S as never, { w: 'block', id: b.id })!.kind).toBe('portfolios'); expect((b.tree.kids[0] as SrLeaf).f).toBe('risk_level');
    for (let i = 0; i < 6; i++) srBlockAdd(S as never); expect(S.relationBlocks.length).toBe(4);   // at most 4
    srBlockDel(S as never, b.id); expect(S.relationBlocks.length).toBe(3); srEntDelLeaf(S as never, { w: 'scope' }, c.id); expect(S.scope.tree.kids.length).toBe(0);
    srAnyAdd(S as never); srAnyLv(S as never, S.anyOf[0].id, 'scope'); srAnyAdd(S as never); expect(S.anyOf.map((a: SrBranch) => a.lv)).toEqual(['scope', 'customer']);
    srSetScopeKind(S as never, 'portfolios'); expect(S.relationBlocks).toBeUndefined(); expect(S.anyOf.map((a: SrBranch) => a.lv)).toEqual(['customer']);   // the block and the branch of the old kind go; the customer branch stays
    srSetScopeKind(S as never, ''); expect(S.scope).toBeUndefined(); expect(S.anyOf).toBeUndefined();
  });
  it('[UI-03] the refusals are shown under the controls with their messages, in English and Indonesian', () => {
    writeEntRaw(PACK);
    const empty = blk('holdings'), s = sc('goals', lf('colour', 'is', 'red')), S = draft({ scope: s, relationBlocks: [empty] }), E = errOf(S as never);
    const en = view('en', <ScopeSection S={S} E={E as never} sh A={noop} />), id = view('id', <ScopeSection S={S} E={E as never} sh A={noop} />);
    expect(en).toContain('A relation block needs at least one condition.'); expect(en).toContain('This attribute or feature does not exist for this kind of entity.');
    expect(id).toContain('Blok relasi butuh minimal satu kondisi.'); expect(id).toContain('Atribut atau fitur ini tidak ada pada jenis entitas ini.');
    const hidden = view('en', <ScopeSection S={S} E={E as never} sh={false} A={noop} />); expect(hidden).not.toContain('A relation block needs at least one condition.');   // shown after the user acted (touched)
    const five = Array.from({ length: 5 }, () => blk('holdings', lf('days_to_maturity', 'lte', '30'))); expect(view('en', <ScopeSection S={draft({ scope: sc('goals'), relationBlocks: five })} E={errOf(draft({ scope: sc('goals'), relationBlocks: five }) as never) as never} sh A={noop} />)).toContain('At most 4 relation blocks.');
  });
  it('[UI-03] every message of the validation of an entity exists in both languages', () => {
    for (const k of ['sr.v.sc.kind', 'sr.v.sc.rel', 'sr.v.sc.fld', 'sr.v.sc.empty', 'sr.v.sc.cust', 'sr.v.sc.cycle', 'sr.v.sc.depth', 'sr.v.sc.maxb', 'sr.v.sc.ref', 'sr.v.sc.entfld', 'sr.v.any.count', 'sr.v.any.noscope', 'sr.v.any.lv', 'sr.v.any.empty'])
      (['en', 'id'] as const).forEach((l) => { const x = translate(l, k); expect(x, `${l} ${k}`).not.toBe(k); expect(x.length, `${l} ${k}`).toBeGreaterThan(8); });
  });
});

describe('The group "Any of" (UI-04)', () => {
  it('[UI-04] a customer branch can compare with another field; the group is shown with its branches and the refusals of PE-15', () => {
    writeEntRaw(PACK); const S: Record<string, any> = {}; srSetScopeKind(S as never, 'goals'); srAnyAdd(S as never); const a = S.anyOf[0] as SrBranch, c = a.tree.kids[0] as SrLeaf;
    srEntSetField(S as never, { w: 'any', id: a.id }, c.id, 'obligations_due_30d'); srEntSetRef(S as never, { w: 'any', id: a.id }, c.id, { f: 'cash_available', k: '' }); expect(c.ref).toEqual({ f: 'cash_available', k: '' });
    srEntSetRef(S as never, { w: 'any', id: a.id }, c.id, null); expect(c.ref).toBeUndefined();
    const one = draft({ scope: sc('goals'), anyOf: S.anyOf }), E = errOf(one as never);
    const html = view('en', <ScopeSection S={one} E={E as never} sh A={noop} />); expect(html).toContain('Branch 1'); expect(html).toContain('The OR across the levels needs 2 to 4 branches.'); expect(html).toContain('Level of the branch');
    expect(html).toContain('id="scrf' + c.id + '"'); srAnyDel(S as never, a.id); expect(S.anyOf).toBeUndefined();
    const ind = view('id', <ScopeSection S={one} E={E as never} sh A={noop} />); expect(ind).toContain('Cabang 1'); expect(ind).toContain('OR lintas level butuh 2 sampai 4 cabang.');
  });
});

describe('The field catalogue of an entity (UI-05)', () => {
  it('[UI-05] each kind offers its own attributes then its features with a category, never a customer field; the customer catalogue never offers a field of an entity', () => {
    const customer = new Set<string>([...SR_FIELDS.map((f) => f[0]), ...SR_DERIVED.map((f) => f[0])]), cat = srCatalog(intDefault(), undefined, true).map((f) => f[0]);
    for (const k of [...SCOPE_KINDS, 'benchmarks'] as const) {
      const F = entFields(k); expect(F.length, k).toBeGreaterThan(1); F.forEach((f) => expect(customer.has(f.id), `${k} ${f.id}`).toBe(false));
      const i = F.findIndex((f) => !f.attr); if (i >= 0) { expect(F.slice(0, i).every((f) => f.attr)).toBe(true); expect(F.slice(i).every((f) => !f.attr && !!f.cat)).toBe(true); }   // attributes first, then the features with their category
      F.forEach((f) => expect(cat.includes(f.id), `${k} ${f.id}`).toBe(false));
    }
    expect(entFields('goals').filter((f) => !f.attr).map((f) => f.id)).toEqual(['days_behind_schedule', 'progress_gap_pts', 'funding_gap_amount', 'funding_gap_pct', 'days_to_target', 'is_active']);
  });
});

describe('The labels in the i18n files (UI-06)', () => {
  it('[UI-06] every attribute and feature of every kind has a label in English and Indonesian, every enumerated value too, and every category; the labels of the features are the ones of the catalogue', () => {
    const cats = new Set<string>();
    for (const k of [...SCOPE_KINDS, 'benchmarks'] as const) for (const f of entFields(k)) {
      (['en', 'id'] as const).forEach((l) => { const x = translate(l, 'sr.efld.' + f.id); expect(x, `${l} ${f.id}`).not.toBe('sr.efld.' + f.id); expect(x.length).toBeGreaterThan(2); });
      (f.values ?? []).forEach((v) => (['en', 'id'] as const).forEach((l) => expect(translate(l, 'sr.eval.' + v), `${l} ${v}`).not.toBe('sr.eval.' + v)));
      if (f.cat) cats.add(f.cat);
    }
    cats.forEach((c) => (['en', 'id'] as const).forEach((l) => expect(translate(l, 'ft.cat.' + c), `${l} ${c}`).not.toBe('ft.cat.' + c)));
    FEATURES.filter((f) => f.level === 'entity').forEach((f) => { expect(translate('en', 'sr.efld.' + f.id)).toBe(f.label.en); expect(translate('id', 'sr.efld.' + f.id)).toBe(f.label.id); });
    expect(srEntLabel('goals', 'target_amount', 'en')).toBe('Target amount'); expect(srEntLabel('goals', 'target_amount', 'id')).toBe('Nominal target'); expect(srEntLabel('goals', 'nope', 'en')).toBe('nope');
    expect(srEntVal('goals', 'status', 'paused', 'id')).toBe('dijeda'); expect(srEntVal('policies', 'policy_type', 'gadget', 'en')).toBe('gadget');
  });
});

describe('The result and the evidence (UI-07, UI-08)', () => {
  const data = { goals: [goal({ id: 'G1' }), goal({ id: 'G2', status: 'paused' })], holdings: [hx({ id: 'H1', goalLink: L.id('G1') })] };
  const rule = { type: 'investment', miss: 'ne', g: { ...G }, tree: gp('and'), scope: sc('goals', lf('status', 'is', 'active')), relationBlocks: [blk('holdings', lf('maturity_amount', 'gte', '0.5'))], anyOf: [br('customer', undefined, lf('aum', 'lt', '0')), br('scope', undefined, lf('target_amount', 'gte', '1'))], why: 'Goal {target_amount}, holding {holdings_maturity_amount}' };
  const d: SrData = { CUS: S0.CUS, OPPS: QUIET, TXN: S0.TXN, ENT: craft(data) };
  it('[UI-07] one row per instance with the three states, the summary line counts instances, and the evidence lists the values, the related record and the branches that held', () => {
    const ev = srEval(rule as never, d); expect(ev.ent).toEqual({ kind: 'goals', evaluated: 2, matched: 1, nomatch: 1, ne: 0 });
    const row = ev.all.find((x) => x.ent!.id === 'G1')!, en = view('en', <EntEvidence ev={row.ent as never} />), id = view('id', <EntEvidence ev={row.ent as never} />);
    expect(en).toContain('Triggering entity'); expect(en).toContain('Goal'); expect(en).toContain('G1'); expect(en).toContain('Target amount'); expect(en).toContain('Rp 1,000,000,000'); expect(en).toContain('Its product holdings'); expect(en).toContain('H1'); expect(en).toContain('Maturity amount'); expect(en).toContain('Rp 800,000,000');
    expect(en).toContain('Branches that held'); expect(en).toContain('Branch 1'); expect(en).toContain('did not hold'); expect(en).toContain('Branch 2'); expect(en).toContain('held');
    expect(id).toContain('Entitas pemicu'); expect(id).toContain('Nominal target'); expect(id).toContain('Kepemilikan produk terkait'); expect(id).toContain('Cabang yang terpenuhi');
    expect(ev.all.map((x) => x.st)).toEqual(['match', 'nomatch']);
    const cause = srEval({ ...rule, scope: sc('policies', lf('policy_status', 'is', 'active')), relationBlocks: undefined, anyOf: undefined } as never, { ...d, ENT: undefined });
    expect(cause.ne).toBe(S0.CUS.length); expect(new Set(cause.all.map((x) => x.why))).toEqual(new Set(['off'])); ['off', 'source', 'link', 'invalid', 'none', 'sla', 'zero', 'inactive', 'cash'].forEach((w) => (['en', 'id'] as const).forEach((l) => expect(translate(l, 'sr.rn.x.' + w)).not.toBe('sr.rn.x.' + w)));
  });
  it('[UI-08] the section "Triggering entity" of the Opportunity Detail: for each signal with an instance; the "Why?" is filled with the fields of the instance', () => {
    const o = runDaily({ rules: [{ ...srSeed()[0]!, id: 'SRL-P1', name: 'Scoped', status: 'active', ver: 1, w: null, recs: null, from: '', to: '', ...rule, rc: undefined } as unknown as SrRule], d, date: TODAY, signals: [] }).opportunities[0]!;
    const html = view('en', <RunSource o={o} canRule />); expect(html).toContain('Triggering entity'); expect(html).toContain('Goal'); expect(html).toContain('G1'); expect(html).toContain('Goal Rp 1,000,000,000, holding Rp 800,000,000'); expect(html).not.toContain('{target_amount}');
    expect(Object.keys(entWhyF(o.src!.signals[0]!.ent as never))).toEqual(expect.arrayContaining(['target_amount', 'holdings_maturity_amount']));
    expect(view('id', <RunSource o={o} canRule />)).toContain('Entitas pemicu');
  });
});

describe('The insurance system as a source (UI-09)', () => {
  it('[UI-09] an optional source: the five sources and the schema are unchanged, a state without it is connected and fresh, the commands act on it, a valid stored one is kept and an invalid one is dropped', () => {
    expect(INT_SOURCES.length).toBe(5); expect(INT_OPTIONAL).toEqual(['Insurance System']); const I = intDefault(); expect(Object.keys(I.src).length).toBe(5); expect(I.v).toBe(1); expect(intRows(I, TODAY).length).toBe(5);
    expect(intView(I, TODAY)['Insurance System']).toMatchObject({ conn: 'connected', data: 'fresh' });
    const f = intFail(I, 'Insurance System', true); expect(f.ok).toBe(true); expect(f.state.src['Insurance System']!.conn).toBe('disconnected'); expect(Object.keys(f.state.src).length).toBe(6); expect(intView(f.state, TODAY)['Insurance System']!.data).toBe('missing');
    expect(intRestore(f.state, 'Insurance System', true).state.src['Insurance System']!.conn).toBe('connected'); expect(intLoad(I, 'Insurance System', TODAY, true).state.src['Insurance System']!.last).toBe(TODAY);
    expect(intSetThr(I, 'Insurance System', '5', true).state.src['Insurance System']!.thr).toBe(5); expect(intFail(I, 'Insurance System', false).kind).toBe('denied'); expect(intFail(I, 'Nowhere', true).kind).toBe('unknown');
    const keep = intMigrate(JSON.parse(JSON.stringify(f.state))); expect(keep.recovered).toBe(false); expect(keep.state.src['Insurance System']!.conn).toBe('disconnected');
    const bad = JSON.parse(JSON.stringify(f.state)); bad.src['Insurance System'] = { conn: 'weird' }; const m = intMigrate(bad); expect(m.recovered).toBe(false); expect(m.state.src['Insurance System']).toBeUndefined();
    expect(intMigrate({ ...JSON.parse(JSON.stringify(I)), v: 2 }).recovered).toBe(true);   // DI-08 unchanged
  });
  it('[UI-09] a rule that reads policies cannot be evaluated while the source is disconnected (the source named) or older than the limit (stale); the other rules are not touched', () => {
    const down = intFail(intDefault(), 'Insurance System', true).state, rule = { type: 'investment', miss: 'ne', g: { ...G }, tree: gp('and'), scope: sc('policies', lf('policy_status', 'is', 'active')) };
    const ev = srEval(rule as never, { CUS: S0.CUS, OPPS: QUIET, TXN: S0.TXN, INT: down, ENT: ftRepo(S0.CUS, S0.OPPS, down, TODAY) }); expect(ev.matched + ev.nomatch).toBe(0); expect(ev.ne).toBe(S0.CUS.length); expect(ev.srcs!.down).toEqual(['Insurance System']);
    const goals = srEval({ ...rule, scope: sc('goals', lf('status', 'is', 'active')) } as never, { CUS: S0.CUS, OPPS: QUIET, TXN: S0.TXN, INT: down, ENT: ftRepo(S0.CUS, S0.OPPS, down, TODAY) }); expect(goals.srcs).toBeUndefined(); expect(goals.matched).toBeGreaterThan(0);
    const old = intDefault(); old.src['Insurance System'] = { conn: 'connected', last: off(-10), thr: 2 }; const st = srEval(rule as never, { CUS: S0.CUS, OPPS: QUIET, TXN: S0.TXN, INT: old, ENT: ftRepo(S0.CUS, S0.OPPS, old, TODAY) });
    expect(st.matched + st.nomatch).toBe(0); expect(st.neStale).toBe(S0.CUS.length); expect(st.srcs!.stale).toEqual(['Insurance System']);
  });
});

describe('Versions and the initial state (UI-10, UI-11)', () => {
  it('[UI-10] the diff shows the scope, the relation blocks and the group "Any of" with the labels of the entities and of their values, in both languages', () => {
    const a = srContent({ ...srSeed()[0]! } as never), b = srContent({ ...srSeed()[0]!, scope: sc('policies', lf('policy_type', 'is', 'gadget'), lf('days_to_expiry', 'lte', '30')), relationBlocks: [blk('cases', lf('case_type', 'is', 'claim'))], anyOf: [br('customer', undefined, lf('aum', 'gte', '1')), br('scope', undefined, lf('renewal_confirmed', 'is', 'false'))] } as never);
    const en = srContentDiff(a, b, 'en'), id = srContentDiff(a, b, 'id');
    expect(en.map((x) => x[0])).toEqual(['sr.f.scope', 'sr.f.any', 'sr.f.relations']);
    expect(en[0]![2]).toBe('Insurance policy: Policy type = gadget AND Days to expiry ≤ 30 days'); expect(en[2]![2]).toBe('Its cases: Case type = claim'); expect(en[1]![2]).toMatch(/^Customer: .* ≥ Rp 1,000,000,000 OR The instance: Renewal confirmed = No$/);
    expect(id[0]![2]).toBe('Polis asuransi: Jenis polis = gadget AND Hari menuju berakhir ≤ 30 hari'); expect(id[2]![2]).toBe('Kasus terkait: Jenis kasus = klaim'); expect(id[1]![2]).toContain('Instansnya: Perpanjangan dikonfirmasi = ');
    ['sr.f.scope', 'sr.f.relations', 'sr.f.any'].forEach((k) => (['en', 'id'] as const).forEach((l) => expect(translate(l, k)).not.toBe(k)));
  });
  it('[UI-11] the initial state: the seed rules give the same result whatever the optional source holds; the screens of a customer rule have no entity', () => {
    const I = intDefault(), J = intFail(intDefault(), 'Insurance System', true).state, K = intDefault(); K.src['Insurance System'] = { conn: 'connected', last: off(-10), thr: 2 };
    for (const r of srSeed()) { const a = srEval(r, { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN, INT: I }), b = srEval(r, { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN, INT: J }), c = srEval(r, { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN, INT: K }); expect({ ...b, ms: 0 }, r.id).toEqual({ ...a, ms: 0 }); expect({ ...c, ms: 0 }, r.id).toEqual({ ...a, ms: 0 }); }
    expect(intRows(J, TODAY).map((x) => x.name)).toEqual([...INT_SOURCES]);   // the list of the five is the same
  });
});
