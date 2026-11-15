// The scenario registry and engine rules equal the frozen prototype (golden: baseline/golden/scenarios.json, captured from the oracle by tools/m4_capture_scen.py).
import { describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/scenarios.json';
import en from '../../src/i18n/en.json';
import id from '../../src/i18n/id.json';
import { SCEN, SCM, SCT } from '../../src/scenarios/registry';
import { API_FAST_MS, API_SLOW_MS, SC_GROUPS, apiPlan, scAny, scHeal, scOn, scenariosOf, screensWithScenarios } from '../../src/scenarios/model';

const count = (xs: string[]) => xs.reduce<Record<string, number>>((a, k) => ((a[k] = (a[k] ?? 0) + 1), a), {});

describe('registry equals the oracle', () => {
  it('golden provenance', () => {
    expect(golden.meta.oracleSha256).toBe('9f7510b624e29b653548026064d327f489c4edeaf57f73ac602402c4eb5d4474');
    expect(golden.meta.pageErrors).toEqual([]);
  });
  it('197 rows, same order, ids unique', () => {
    expect(SCEN.length).toBe(197);   // 200 until 2026-10-30: rd-self, rd-pre and rd-unauth were removed with the maker-checker (RL-02)
    expect(SCEN.map((s) => [...s])).toEqual(golden.scen);
    expect(new Set(SCEN.map((s) => s[0])).size).toBe(197);
  });
  it('metadata and EN / ID texts are identical', () => {
    expect(JSON.parse(JSON.stringify(SCM))).toEqual(golden.scm);
    expect(JSON.parse(JSON.stringify(SCT.en))).toEqual(golden.sct.en);
    expect(JSON.parse(JSON.stringify(SCT.id))).toEqual(golden.sct.id);
  });
  it('counts per group and per screen equal the blueprint (confirmed from source)', () => {
    expect(count(SCEN.map((s) => SCM[s[0]]!.g))).toEqual({ data: 64, net: 41, perm: 29, val: 30, biz: 23, ui: 10 });
    expect(count(SCEN.map((s) => s[1]))).toEqual({ 'opportunity-detail': 22, home: 16, 'signal-rule': 16, analytics: 13, 'opportunity-list': 12, 'customer-360': 10, 'audience-builder': 10, 'take-action': 9, 'engagement-brief': 9, activities: 8, administration: 8, 'signal-rule-detail': 5, 'customer-list': 7, rules: 7, reports: 7, login: 6, 'activity-outcome': 6, 'engagement-request': 6, export: 6, design: 4, users: 4, marketing: 3, audit: 1, mylog: 1, integration: 1 });
    expect(screensWithScenarios().length).toBe(25);
    expect(SC_GROUPS.length).toBe(6);
  });
  it('every i18n key the panel needs exists in both languages (known prototype quirk: severity "medium" has no label, 3 scenarios)', () => {
    const missing: string[] = [];
    for (const [lang, d] of [['en', en], ['id', id]] as const) {
      const keys = new Set<string>();
      for (const m of Object.values(SCM)) [m.cmp, 'trg.' + m.trg, 'rec.' + m.rec, 'sev.' + m.sv, 'grp.' + m.g].forEach((k) => keys.add(k));
      SCEN.forEach((s) => keys.add('scr.' + s[1]));
      keys.forEach((k) => { if (!(k in (d as Record<string, string>))) missing.push(lang + ':' + k); });
    }
    expect(missing.sort()).toEqual(['en:sev.medium', 'id:sev.medium']);
    expect(Object.values(SCM).filter((m) => m.sv === 'medium').length).toBe(3);
  });
});

describe('scOn / scAny / scHeal equal the oracle', () => {
  const active = new Set<string>(golden.on.ids);
  it('scOn over every (screen, effect) pair of the registry', () => {
    expect(SCEN.map((s) => [s[1], s[2], scOn(active, s[1], s[2])])).toEqual(golden.on.on);
  });
  it('scAny for every effect name', () => {
    expect(golden.on.any.map(([f]) => [f, scAny(active, f as string)])).toEqual(golden.on.any);
  });
  it('scHeal per screen: what is removed and what stays', () => {
    for (const [scr, h] of Object.entries(golden.heal)) {
      const after = scHeal(new Set(h.before), scr);
      expect([...after]).toEqual(h.after);
    }
    expect(Object.keys(golden.heal).length).toBe(25);
  });
  it('scHeal does not mutate its input', () => {
    const a = new Set(['lg-invalid']); scHeal(a, 'login'); expect([...a]).toEqual(['lg-invalid']);
  });
  it('scenariosOf lists a screen; no screen = none', () => {
    expect(scenariosOf('login').length).toBe(6); expect(scenariosOf(null)).toEqual([]); expect(scenariosOf('nope')).toEqual([]);
  });
});

describe('fake API plan equals the oracle for all 256 subsets of the 8 flags it reads', () => {
  it('delay 600 / 3500 ms and rejection reason', () => {
    expect(golden.api.length).toBe(256);
    for (const c of golden.api) {
      const on = new Set(c.fx);
      const p = apiPlan((f) => on.has(f));
      expect({ k: c.k, slow: p.delay === API_SLOW_MS, out: p.reject ? { reject: p.reject } : { ok: 'ok' } }).toEqual({ k: c.k, slow: c.slow, out: c.out });
    }
    expect([API_FAST_MS, API_SLOW_MS]).toEqual([600, 3500]);
  });
});
