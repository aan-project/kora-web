// Rule guards: the rule pack R01-R20 (ids: docs/design-system/rules-register.md, section RP, owner decision 2026-10-29). The definitions are loaded from the pack (src/domain/rules/pack), never copied here; the expected results are written
// by hand from the text of the scenarios (docs/rules-scenarios-R01-R20.md): M, M2 and B match, N and Bx do not (each for its own cause), D cannot be evaluated.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { createSeed } from '../../../src/domain/data/seed';
import type { Customer, Opportunity } from '../../../src/domain/data/types';
import { TODAY, dAdd } from '../../../src/domain/data/dates';
import { ACT_DEMO_CASES, ENT_DEMO_CASES, actDemo, entDemo, makeEntityRepo } from '../../../src/domain/entities';
import { ftData, ftRepo, ftSource, entFld, relDef } from '../../../src/domain/features';
import { intDefault } from '../../../src/domain/integration/status';
import {
  PACK_ID, PACK_R, SR_FIELDS, SR_DERIVED, SR_PRESETS, runDaily, srDup, srErr, srEval, srFld, srMig, srPackDelete, srPackLoad, srPackMake, srPackRules, srPublishInto, srSeed, type SrCtx, type SrData, type SrRule,
} from '../../../src/domain/rules';
import { loadRules, saveRules } from '../../../src/domain/rules/store';

const S0 = createSeed(), ACTOR = 'Fikri Ramadhan';
const ctx = (rules: SrRule[], role = 'adm', lang: 'en' | 'id' = 'en'): SrCtx => ({ rules, role, actor: ACTOR, lang, d: { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN }, fx: () => false } as unknown as SrCtx);
const def = (k: string) => PACK_R.find((d) => d.key === k)!;
const make = (k: string, lang: 'en' | 'id' = 'en'): SrRule => srPackMake(def(k), lang, 'SRL-P' + k.slice(1), ACTOR, 'adm');
const QUIET = (type: string): Opportunity[] => S0.OPPS.filter((o) => o.type !== type);
const form = (r: SrRule) => ({ ...r, g: { ...r.g } }) as never;
const KEYS = ['R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08', 'R09', 'R10', 'R11', 'R12', 'R13', 'R14', 'R15', 'R16', 'R17', 'R18', 'R20'];
beforeEach(() => { localStorage.clear(); });

describe('The definitions (PK-01)', () => {
  it('[PK-01] there is one definition for each of R01 to R18 and R20 and none for R19; each passes the validation of the stored shape (schema 5), in both languages, within the limits of the fields', () => {
    expect(PACK_R.map((d) => d.key)).toEqual(KEYS); expect(PACK_R.length).toBe(19);
    for (const lang of ['en', 'id'] as const) for (const k of KEYS) {
      const r = make(k, lang), e = srErr(form(r), true, undefined, [], undefined, undefined);
      expect(e, `${k} ${lang}`).toEqual({}); expect(r.name.length, k).toBeLessThanOrEqual(80); expect(r.why.length, k).toBeLessThanOrEqual(200); expect(r.obj.length, k).toBeLessThanOrEqual(200); expect(r.note.length, k).toBeLessThanOrEqual(500);
      expect(r.status).toBe('draft'); expect(r.ver).toBe(0); expect(r.tags.length).toBeLessThanOrEqual(6); expect(JSON.stringify(srMig(JSON.parse(JSON.stringify(r))))).toBe(JSON.stringify(r));   // stable under the migration
    }
    expect(new Set(KEYS.map((k) => make(k).name)).size).toBe(19); expect(new Set(KEYS.map((k) => make(k, 'id').name)).size).toBe(19);
  });
  it('[PK-01] the text "Why?" of each rule uses only fields the rule can fill: a customer field or feature, a field of the instance, or a field of a relation block', () => {
    const cust = new Set<string>([...SR_FIELDS.map((f) => f[0]), ...SR_DERIVED.map((f) => f[0])]);
    for (const d of PACK_R) for (const lang of ['en', 'id'] as const) for (const m of d.why[lang].matchAll(/\{(\w+)\}/g)) {
      const k = m[1] as string, kind = d.scope?.[0], ok = cust.has(k) || (kind && entFld(kind, k)) || (kind && d.blocks?.some(([rel]) => { const t = relDef(kind, rel)?.to; return t && k.startsWith(rel + '_') && entFld(t, k.slice(rel.length + 1)); }));
      expect(!!ok, `${d.key} ${lang} {${k}}`).toBe(true);
    }
  });
  it('[PK-01] a definition names only fields the model has: nothing is added to the evaluator (the conditions of each rule are accepted by the validation, and the fields exist in the catalogues)', () => {
    for (const d of PACK_R) { (d.cust ?? []).flatMap((i): unknown[] => (i[0] === 'or' ? (i as unknown[]).slice(1) : [i])).forEach((l) => expect(!!srFld((l as string[])[0] as string), `${d.key} ${(l as string[])[0]}`).toBe(true)); }
    expect(PACK_R.filter((d) => d.scope).map((d) => d.key)).toEqual(['R02', 'R03', 'R04', 'R06', 'R09', 'R11', 'R12', 'R13', 'R14', 'R15', 'R20']);
  });
});

describe('Loading and deleting (PK-02, PK-03)', () => {
  it('[PK-02] the Administrator loads 19 drafts with the mark of the pack, once: a second load makes none; nothing is published; one entry of the event log; a creation event on each rule', () => {
    const rules = srSeed(), before = rules.length, c = ctx(rules), out = srPackLoad(c, true);
    expect(out.ok).toBe(true); expect(out.logs.length).toBe(1); expect(out.logs[0]).toMatchObject({ cat: 'cfg', a: 'srpackload', m: { n: 19, s: 0 }, ok: true, who: ACTOR }); expect(out.toast).toMatchObject({ key: 'sr.toast.packload', vars: { n: 19, s: 0 } });
    expect(rules.length).toBe(before + 19); const mine = srPackRules(rules); expect(mine.length).toBe(19);
    mine.forEach((r) => { expect(r.status).toBe('draft'); expect(r.ver).toBe(0); expect((r as unknown as { pack: unknown }).pack).toMatchObject({ id: PACK_ID }); expect(r.ev.map((e) => e.act)).toEqual(['created']); expect(r.hist).toEqual([]); expect(r.owner).toBe(ACTOR); });
    expect(new Set(rules.map((r) => r.id)).size).toBe(rules.length);   // the ids are new and unique
    const again = srPackLoad(c, true); expect(rules.length).toBe(before + 19); expect(again.logs[0]).toMatchObject({ a: 'srpackload', m: { n: 0, s: 19 } }); expect(again.toast!.key).toBe('sr.toast.packhave');
    const one = mine[0]!; rules.splice(rules.indexOf(one), 1); const part = srPackLoad(c, true); expect(part.logs[0]).toMatchObject({ m: { n: 1, s: 18 } }); expect(srPackRules(rules).length).toBe(19);   // only the missing one is made again
  });
  it('[PK-02] the pack is made in the language of the Administrator; a role that is not the Administrator is refused (nothing changes); with the entity pack off the command asks first', () => {
    const en = [] as SrRule[], id = [] as SrRule[]; srPackLoad(ctx(en, 'adm', 'en'), true); srPackLoad(ctx(id, 'adm', 'id'), true);
    expect(en[0]!.name).toBe('R01 · Idle funds for 90 days'); expect(id[0]!.name).toBe('R01 · Dana menganggur 90 hari'); expect(en[0]!.obj).not.toBe(id[0]!.obj);
    for (const role of ['rm', 'sup', 'mkt']) { const rules = [] as SrRule[], o = srPackLoad(ctx(rules, role), true), d = srPackDelete(ctx(rules, role)); expect([o.ok, o.denied, rules.length], role).toEqual([false, 'adm.signals', 0]); expect([d.ok, d.denied], role).toEqual([false, 'adm.signals']); }
    const rules = [] as SrRule[], off = srPackLoad(ctx(rules), false); expect(off).toMatchObject({ ok: false, ask: { k: 'packload' }, logs: [] }); expect(rules.length).toBe(0);
  });
  it('[PK-03] Delete removes the rules that carry the mark and nothing else; a copy the user made and the other rules stay; one entry of the event log; a second delete says there is nothing', () => {
    const rules = srSeed(), c = ctx(rules), seed = JSON.stringify(rules); srPackLoad(c, true);
    const mine = srPackRules(rules)[0]!, copy = srDup(mine.id, c); expect(copy.ok).toBe(true); const n = rules.length;
    const dup = rules.find((r) => r.id !== mine.id && r.name.includes(mine.name.slice(0, 20)) && !(r as unknown as { pack?: unknown }).pack)!; expect(dup).toBeTruthy();
    const out = srPackDelete(c); expect(out.ok).toBe(true); expect(out.logs).toEqual([{ cat: 'cfg', a: 'srpackdel', o: { t: 'sr', id: '' }, m: { n: 19 }, d: null, ok: true, who: ACTOR }]); expect(rules.length).toBe(n - 19); expect(rules.includes(dup)).toBe(true);
    expect(srPackRules(rules)).toEqual([]); const none = srPackDelete(c); expect(none.ok).toBe(false); expect(none.toast!.key).toBe('sr.toast.packnone'); expect(none.logs).toEqual([]);
    rules.splice(rules.indexOf(dup), 1); expect(JSON.stringify(rules)).toBe(seed);   // the other rules are exactly what they were
  });
});

describe('Not a seed, not in the initial state (PK-04, PK-10)', () => {
  it('[PK-04] [PK-10] the pack is not in the seed; the stored rules, with the pack in them, load again with their mark and the shape of the model; the seed rules evaluate as they did', () => {
    expect(srSeed().some((r) => 'pack' in r)).toBe(false); expect(JSON.stringify(srSeed()).includes('demo-pack')).toBe(false);
    const rules = srSeed(); srPackLoad(ctx(rules), true); saveRules(rules); const L = loadRules(); expect(L.recovered).toBe('');
    expect(srPackRules(L.rules).length).toBe(19); expect(JSON.stringify(L.rules.map((r) => r.tree))).toBe(JSON.stringify(rules.map((r) => r.tree))); expect(localStorage.getItem('kora.react.srschema')).toBe('6');
    const before = JSON.parse(readFileSync('tests/fixtures/dq/seed-eval-before.json', 'utf8')) as Record<string, { m: number; n: number; ne: number }>;
    for (const pre of SR_PRESETS) for (const r of srSeed()) { const ev = srEval(r, { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN, INT: intDefault() }, { preset: pre }); expect([ev.matched, ev.nomatch, ev.ne], `${pre} ${r.id}`).toEqual([before[`int|${pre}|${r.id}`]!.m, before[`int|${pre}|${r.id}`]!.n, before[`int|${pre}|${r.id}`]!.ne]); }
  });
});

describe('Labels and mapping (PK-05, PK-06)', () => {
  it('[PK-05] R05, R10, R16 and R18 are "activity review" in the name, the text "Why?" and the description, in both languages; the name and the Why never say fraud', () => {
    for (const k of ['R05', 'R10', 'R16', 'R18']) for (const lang of ['en', 'id'] as const) {
      const r = make(k, lang), word = lang === 'en' ? 'activity review' : 'tinjauan aktivitas';
      expect(r.name.toLowerCase(), `${k} ${lang}`).toContain(word); expect(r.why.toLowerCase(), `${k} ${lang}`).toContain(word); expect(r.obj.toLowerCase(), `${k} ${lang}`).toContain(word); expect(r.obj.toLowerCase(), `${k} ${lang}`).toContain('fraud'); expect(r.tags).toContain('activity-review');
      expect(/fraud/i.test(r.name + ' ' + r.why)).toBe(false);
    }
    for (const k of KEYS.filter((x) => !['R05', 'R10', 'R16', 'R18'].includes(x))) { expect(make(k).name.toLowerCase()).not.toContain('activity review'); expect(make(k).tags).not.toContain('activity-review'); }
  });
  it('[PK-06] the cooldown is 14 days for R20 and 30 for the others; the type and the severity are the proposal; the number of rules by type is 4, 4 and 11', () => {
    expect(Object.fromEntries(PACK_R.map((d) => [d.key, d.cool]))).toEqual(Object.fromEntries(KEYS.map((k) => [k, k === 'R20' ? 14 : 30]))); KEYS.forEach((k) => expect(make(k).g.cool).toBe(k === 'R20' ? 14 : 30));
    const T = { R01: 'investment', R02: 'retention', R03: 'maturity', R04: 'investment', R05: 'retention', R06: 'retention', R07: 'retention', R08: 'investment', R09: 'retention', R10: 'retention', R11: 'maturity', R12: 'maturity', R13: 'investment', R14: 'retention', R15: 'retention', R16: 'retention', R17: 'retention', R18: 'retention', R20: 'maturity' };
    const V = { R01: 'medium', R02: 'medium', R03: 'high', R04: 'medium', R05: 'medium', R06: 'high', R07: 'high', R08: 'medium', R09: 'high', R10: 'high', R11: 'high', R12: 'high', R13: 'medium', R14: 'medium', R15: 'medium', R16: 'medium', R17: 'high', R18: 'medium', R20: 'high' };
    expect(Object.fromEntries(PACK_R.map((d) => [d.key, d.type]))).toEqual(T); expect(Object.fromEntries(PACK_R.map((d) => [d.key, d.sev]))).toEqual(V);
    const n = (t: string) => PACK_R.filter((d) => d.type === t).length; expect([n('investment'), n('maturity'), n('retention')]).toEqual([4, 4, 11]);
  });
});

describe('The proof on the demo anchors (PK-07)', () => {
  const ALL = Array.from({ length: 19 }, (_, i) => ({ id: 'CUS-' + String(i + 1).padStart(4, '0') })).concat(Array.from({ length: 100 }, (_, i) => ({ id: 'CUS-' + String(i + 101).padStart(4, '0') })));
  const cus = (id: string): Customer => ({ id, name: id, seg: 'Affluent', risk: 'Moderate', aum: 3, ten: 5, rm: 'RM A', last: dAdd(-10), st: 'new', age: 40, status: 'active', since: dAdd(-900) });
  const opp = (id: string, i: number): Opportunity => ({ id: 'OPP-S' + (100 + i), cid: id, type: 'campaign', pri: 'medium', score: 5, status: 'completed', created: dAdd(-200), expiry: dAdd(-170), due: dAdd(-190), product: 'Fixed Income', a: 0, b: 0, ch: 'phone', rm: 'RM A' });
  const want = (label: string): 'match' | 'nomatch' | 'ne' => (/^(M|M2|B|B2)$/.test(label) ? 'match' : /^(N\d|Bx\d?)$/.test(label) ? 'nomatch' : 'ne');
  const actAnchors = (r: string): { label: string; id: string }[] => Object.entries(ACT_DEMO_CASES).flatMap(([id, ls]) => ls.filter((l) => l.startsWith(r + ':')).map((l) => ({ label: l.slice(r.length + 1), id })));
  const entAnchors = (r: string): { label: string; id: string }[] => Object.entries(ENT_DEMO_CASES).flatMap(([id, ls]) => ls.filter((l) => l.startsWith(r + ':')).map((l) => ({ label: l.slice(r.length + 1), id })));
  const FT = { act: actDemo(TODAY), ent: entDemo(ALL, TODAY), today: TODAY };
  /** the failing fields of the conditions of a row: the causes of a no match */
  const fails = (res: unknown): string[] => { const o: string[] = []; const w = (n: any): void => { if (n.n?.t === 'c') { if (n.st === 'fail') o.push(n.n.f); } else (n.kids ?? []).forEach(w); }; if (res) w(res); return o; };
  const nomatchCauses = (ev: ReturnType<typeof srEval>, ids: string[]): Set<string> => new Set(ids.flatMap((id) => { const x = ev.all.find((r) => r.c.id === id)!; return fails(x.res); }));

  // the customer rules over the activity customers (CUS-0101 and after): the anchors of EN-12
  for (const k of ['R01', 'R05', 'R08', 'R10', 'R16', 'R17', 'R18']) it(`[PK-07] ${k}: the rule of the pack gives match for M and B, no match for N and Bx (not all for the same cause), and "cannot be evaluated" for D`, () => {
    const list = actAnchors(k), ids = [...new Set(list.map((a) => a.id))], d: SrData = { CUS: ids.map(cus), OPPS: ids.map(opp), TXN: [], FT }, ev = srEval(make(k) as never, d), bad: string[] = [];
    list.forEach(({ label, id }) => { const row = ev.all.find((x) => x.c.id === id)!; if (row.st !== want(label)) bad.push(`${k}:${label} ${id} expected ${want(label)} got ${row.st} (${row.why})`); });
    expect(bad).toEqual([]);
    expect(list.some((a) => a.label === 'M')).toBe(true); expect(list.some((a) => a.label === 'B')).toBe(true); expect(list.filter((a) => want(a.label) === 'nomatch').length).toBeGreaterThanOrEqual(2); expect(list.some((a) => want(a.label) === 'ne')).toBe(true);
    const causes = nomatchCauses(ev, list.filter((a) => /^N\d$/.test(a.label)).map((a) => a.id)); expect(causes.size, `${k} the causes of no match`).toBeGreaterThanOrEqual(2);
    ev.all.filter((x) => x.st === 'ne').forEach((x) => expect(['history', 'missing']).toContain(x.why));   // D is never 0 or false
  });
  it('[PK-07] R07: the customers of the entity cases (complaints in 30 days); with the CRM source down every customer cannot be evaluated', () => {
    const labels: Record<string, string[]> = { M: ['CUS-0009'], N1: ['CUS-0010'], N2: ['CUS-0011'], N3: ['CUS-0012'], B: ['CUS-0013'], Bx: ['CUS-0014'] };
    const ids = Object.values(labels).flat(), d: SrData = { CUS: ids.map(cus), OPPS: ids.map(opp), TXN: [], FT }, ev = srEval(make('R07') as never, d);
    Object.entries(labels).forEach(([label, [id]]) => expect(ev.all.find((x) => x.c.id === id)!.st, label).toBe(want(label))); expect(nomatchCauses(ev, ['CUS-0010', 'CUS-0011']).size).toBe(2);   // 2 complaints (count), 3 of different categories (category)
    const I = intDefault(); I.src['CRM'] = { ...(I.src['CRM'] as object), conn: 'disconnected', last: null } as never; const down = srEval(make('R07') as never, { ...d, INT: I });
    expect([down.matched, down.nomatch, down.ne, down.srcs?.down]).toEqual([0, 0, ids.length, ['CRM']]);
  });
  // the entity rules over the seed customers with the entity demo data: the anchors of EN-10
  const SD: SrData = { CUS: S0.CUS, OPPS: S0.OPPS.filter((o) => o.type === 'campaign'), TXN: S0.TXN, FT: ftData(S0.CUS, TODAY), ENT: ftRepo(S0.CUS, S0.OPPS, undefined, TODAY) };
  const FA = { act: actDemo(TODAY), ent: entDemo(S0.CUS, TODAY), today: TODAY };
  for (const k of ['R02', 'R03', 'R04', 'R06', 'R09', 'R12', 'R13', 'R14', 'R15', 'R20']) it(`[PK-07] ${k}: the rule of the pack gives, for every anchor, match for M, M2 and B, no match for N and Bx, and "cannot be evaluated" for D`, () => {
    const ev = srEval(make(k) as never, k === 'R20' ? { ...SD, FT: FA } : SD), list = entAnchors(k), bad: string[] = [];
    list.forEach(({ label, id }) => { if (!want(label) || label.startsWith('D@')) return; const row = ev.all.find((x) => x.ent?.id === id); if (!row) { bad.push(`${k}:${label} ${id} has no row`); return; } if (row.st !== want(label)) bad.push(`${k}:${label} ${id} expected ${want(label)} got ${row.st} (${row.why})`); });
    expect(bad).toEqual([]); expect(list.filter((a) => want(a.label) === 'match').length).toBeGreaterThanOrEqual(2); expect(list.filter((a) => want(a.label) === 'nomatch').length).toBeGreaterThanOrEqual(2); if (k !== 'R15') expect(list.some((a) => a.label === 'D')).toBe(true);   // R15: the missing data is the source of a category, proved with the CRM down below
    expect(ev.all.every((x) => x.ent || x.st === 'ne')).toBe(true);
  });
  it('[PK-07] R15 with the CRM source down: every customer cannot be evaluated; R12 with the insurance system down the same (the source named)', () => {
    const I = intDefault(); I.src['CRM'] = { ...(I.src['CRM'] as object), conn: 'disconnected', last: null } as never; const r15 = srEval(make('R15') as never, { ...SD, INT: I, ENT: ftRepo(S0.CUS, S0.OPPS, I, TODAY) }); expect([r15.matched, r15.nomatch, r15.ne, r15.srcs?.down]).toEqual([0, 0, S0.CUS.length, ['CRM']]);
    const J = intDefault(); J.src['Insurance System'] = { conn: 'disconnected', last: null, thr: 2 }; const r12 = srEval(make('R12') as never, { ...SD, INT: J, ENT: ftRepo(S0.CUS, S0.OPPS, J, TODAY) }); expect([r12.matched, r12.nomatch, r12.ne, r12.srcs?.down]).toEqual([0, 0, S0.CUS.length, ['Insurance System']]);
  });
  it('[PK-07] R11: the holdings of the scenario in the entity repository: M, M2 and B match; N1 to N4 and Bx to Bx3 do not; D cannot be evaluated', () => {
    const cust = Array.from({ length: 10 }, (_, i) => cus('CUS-' + String(141 + i).padStart(4, '0'))), d: SrData = { CUS: cust, OPPS: [], TXN: [], FT, ENT: makeEntityRepo({ on: true, cus: cust, opps: [], today: TODAY, src: ftSource }) };
    const ev = srEval(make('R11') as never, d), W: Record<string, string> = { 'HX-0201': 'match', 'HX-0202': 'nomatch', 'HX-0203': 'nomatch', 'HX-0204': 'nomatch', 'HX-0205': 'match', 'HX-0206': 'nomatch', 'HX-0207': 'nomatch', 'HX-0208': 'nomatch', 'HX-0209': 'ne', 'HX-0210': 'match', 'HX-0211': 'nomatch' };
    expect(Object.fromEntries(ev.all.map((x) => [x.ent!.id, x.st]))).toEqual(W);
  });
  it('[PK-07] the cooldown: the same signal inside the cooldown of the rule is not made again (30 days for R07, 14 days for R20, N5); after it, it is', () => {
    const sig = (rule: string, cid: string, ent: string | undefined, days: number) => [{ id: 'x', rule, ver: 1, run: 'RUN-old', cid, type: 'retention', sev: 'high', date: dAdd(-days), opp: 'OPP-9999', ...(ent ? { ent } : {}) }] as never;
    const r07 = { ...make('R07'), id: 'SRL-R07', status: 'active', ver: 1 } as SrRule, r20 = { ...make('R20'), id: 'SRL-R20', status: 'active', ver: 1 } as SrRule;
    const d07: SrData = { CUS: [cus('CUS-0009')], OPPS: [], TXN: [], FT }, d20: SrData = { ...SD, FT: FA, OPPS: [] };
    expect(runDaily({ rules: [r07], d: d07, date: TODAY, signals: sig('SRL-R07', 'CUS-0009', undefined, 20), confirm: ['SRL-R07'] }).signals.length).toBe(0); expect(runDaily({ rules: [r07], d: d07, date: TODAY, signals: sig('SRL-R07', 'CUS-0009', undefined, 31), confirm: ['SRL-R07'] }).signals.length).toBe(1);
    const run20 = (days: number) => runDaily({ rules: [r20], d: d20, date: TODAY, signals: sig('SRL-R20', 'CUS-0019', 'GL-0141', days), confirm: ['SRL-R20'] }).signals.map((s) => s.ent); expect(run20(10)).not.toContain('GL-0141'); expect(run20(15)).toContain('GL-0141');
  });
});

describe('Draft, publish and run (PK-08)', () => {
  const publish = (r: SrRule): SrRule => { const c = ctx([r]); srPublishInto(r, c); return r; };
  it('[PK-08] a draft of the pack takes no part in the daily run', () => {
    const rules = [] as SrRule[]; srPackLoad(ctx(rules), true);
    const out = runDaily({ rules, d: { CUS: S0.CUS, OPPS: S0.OPPS.filter((o) => o.type === 'campaign'), TXN: S0.TXN, FT: ftData(S0.CUS, TODAY), ENT: ftRepo(S0.CUS, S0.OPPS, undefined, TODAY) }, date: TODAY, signals: [] });
    expect(out.signals).toEqual([]); expect(out.opportunities).toEqual([]); expect(out.runSummary.rules).toEqual([]);
  });
  const run = (k: string, type: string) => { const r = publish(make(k)); expect(r.status).toBe('active'); return runDaily({ rules: [r], d: { CUS: S0.CUS, OPPS: QUIET(type), TXN: S0.TXN, FT: ftData(S0.CUS, TODAY), ENT: ftRepo(S0.CUS, S0.OPPS, undefined, TODAY) }, date: TODAY, signals: [], confirm: [r.id] }); };
  it('[PK-08] R07 (a customer rule), published and run: one signal for each customer that meets it and one opportunity for each', () => {
    const o = run('R07', 'retention'); expect(o.signals.map((s) => s.cid).sort()).toEqual(['CUS-0001', 'CUS-0009', 'CUS-0013']);   // CUS-0001 has 3 complaints, 2 of one category
    expect(o.signals.every((s) => s.ent === undefined)).toBe(true); expect(o.opportunities.length).toBe(3);
  });
  it('[PK-08] R04 (an entity rule), published and run: one signal for each late goal that is active, merged into one opportunity for each customer', () => {
    const o = run('R04', 'investment'), MATCH = ['GL-0001', 'GL-0005', 'GL-0006', 'GL-0007', 'GL-0101', 'GL-0104', 'GL-0121', 'GL-0122', 'GL-0124', 'GL-0125', 'GL-0126', 'GL-0127', 'GL-0141', 'GL-0142', 'GL-0143', 'GL-0144', 'GL-0145', 'GL-0146', 'GL-0147', 'GL-0149'];
    expect(o.signals.map((s) => s.ent).sort()).toEqual(MATCH); expect(new Set(o.signals.map((s) => s.cid))).toEqual(new Set(['CUS-0001', 'CUS-0003', 'CUS-0004', 'CUS-0019'])); expect(o.opportunities.length).toBe(4);
    const big = o.opportunities.find((x) => x.cid === 'CUS-0019')!; expect(big.src!.signals.length).toBe(MATCH.filter((g) => !['GL-0001', 'GL-0005', 'GL-0006', 'GL-0007'].includes(g)).length);
  });
  it('[PK-08] R09 (a rule with the group "Any of"), published and run: the portfolios whose risk profile has expired or exceeds the limit', () => {
    const o = run('R09', 'retention'); expect(o.signals.map((s) => s.ent).sort()).toEqual(['PF-0001', 'PF-0101', 'PF-0102', 'PF-0105']); expect(o.opportunities.map((x) => x.cid).sort()).toEqual(['CUS-0001', 'CUS-0011']);
    expect(o.opportunities.find((x) => x.cid === 'CUS-0011')!.src!.signals.map((g) => g.ent!.any!.passed.length)).toEqual([1, 1, 1]);   // one branch held in each of the three signals of CUS-0011 (PF-0101 and PF-0105: expired; PF-0102: exceeds the limit)
  });
});
