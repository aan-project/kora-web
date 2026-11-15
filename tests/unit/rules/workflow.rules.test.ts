// Rule guards: no maker-checker, an Administrator publishes or rejects with a reason, the old shape is migrated (RL-02, RL-03, RL-04; owner decision 2026-10-30). A failing test is a broken rule: do not weaken it.
import { readFileSync, readdirSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { createSeed } from '../../../src/domain/data/seed';
import { loadRules, saveRules, dropOldCfg } from '../../../src/domain/rules/store';
import { SR_SCHEMA, SR_STS, SR_WF, srMig, srUidGet, type SrRule } from '../../../src/domain/rules/model';
import { srSeed } from '../../../src/domain/rules/seed';
import { srEval } from '../../../src/domain/rules/eval';
import { srInit } from '../../../src/domain/rules/form';
import * as W from '../../../src/domain/rules/workflow';
import type { RoleKey } from '../../../src/domain/roles/roles';
import { RXW_DEF } from '../../../src/domain/rx/weights';
import { translate } from '../../../src/i18n';

const S0 = createSeed(), D = { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN };
const WHO: Record<string, string> = { adm: 'Fikri Ramadhan', rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni' };
const ctx = (rules: SrRule[], role: RoleKey): W.SrCtx => ({ rules, role, actor: WHO[role]!, lang: 'en', d: D, fx: () => false });
const find = (rules: SrRule[], id: string): SrRule => rules.find((r) => r.id === id)!;
beforeEach(() => { localStorage.clear(); });

describe('no maker-checker [RL-02]', () => {
  it('[RL-02] a work version is a draft, a proposal or a rejected proposal; there is no approved or changes status, no review command and no approval option', () => {
    expect([...SR_STS]).toEqual(['draft', 'proposed', 'rejected', 'scheduled', 'active', 'paused', 'archived']); expect(SR_WF).toEqual(['draft', 'proposed', 'rejected']);
    for (const k of ['srDecideCheck', 'srDecideApply', 'srAssign', 'srQueueRows']) expect(Object.keys(W), k).not.toContain(k);
    const src = readdirSync('src/features/rules').filter((f) => f.endsWith('.tsx')).map((f) => readFileSync('src/features/rules/' + f, 'utf8')).join('\n');
    for (const x of ['sr.tab.queue', 'sr.gov.appr', 'sr.rv.approve', 'sr.rv.reviewer', "'srReview'", 'onAssign', 'SrGovDrawer', 'ruleApproval', 'cfg.appr']) expect(src, x).not.toContain(x);
    localStorage.setItem('kora.react.srcfg', '{"appr":true}'); dropOldCfg(); expect(localStorage.getItem('kora.react.srcfg')).toBeNull();
  });
  it('[RL-02] an Administrator publishes a draft or a proposal directly, also their own; the other roles propose and cannot publish; a rejected proposal is revised first', () => {
    const rules = srSeed(), draft = find(rules, 'SRL-007'), prop = find(rules, 'SRL-006'), rej = find(rules, 'SRL-008');
    expect(W.srMenuItems(draft, 'adm', WHO.adm!).map((x) => x[0])).toContain('srPublish'); expect(W.srMenuItems(prop, 'adm', WHO.adm!).map((x) => x[0])).toEqual(expect.arrayContaining(['srPublish', 'srReject']));
    expect(W.srPrimary(prop, 'adm', WHO.adm!)?.act).toBe('srpublish'); expect(W.srPrimary(draft, 'rm', WHO.rm!)?.act).toBe('sredit');
    for (const r of ['rm', 'sup', 'mkt'] as const) { expect(W.srMenuItems(prop, r, WHO[r]!).map((x) => x[0]), r).not.toEqual(expect.arrayContaining(['srPublish'])); expect(W.srPublishCheck('SRL-006', false, ctx(rules, r))?.denied, r).toBe('sig.publish'); }
    expect(W.srMenuItems(rej, 'adm', WHO.adm!).map((x) => x[0])).not.toContain('srPublish'); expect(W.srPublishCheck('SRL-008', false, ctx(rules, 'adm'))?.err).toBe('preapp');
    const c = ctx(rules, 'adm'); expect(W.srPublishCheck('SRL-006', true, c)).toBeNull(); const out = W.srPublishApply('SRL-006', c); expect(out.ok).toBe(true); expect(find(rules, 'SRL-006').status).toMatch(/active|scheduled/); expect(find(rules, 'SRL-006').hist.at(-1)!.ap).toBeNull();
  });
});

describe('an Administrator rejects a proposal with a reason [RL-03]', () => {
  it('[RL-03] the reason is required; the proposal becomes rejected and keeps the reason, a rule event and an event-log entry; the proposer sees it, revises, and proposes again', () => {
    const rules = srSeed(), a = ctx(rules, 'adm');
    expect(W.srRejectCheck('SRL-006', '   ', a)).toMatchObject({ ok: false, touched: true }); expect(find(rules, 'SRL-006').status).toBe('proposed');
    expect(W.srRejectCheck('SRL-006', 'The threshold is too low.', a)).toBeNull();
    const out = W.srRejectApply('SRL-006', ' The threshold is too low. ', a), r = find(rules, 'SRL-006');
    expect(out.ok).toBe(true); expect(out.toast?.key).toBe('sr.toast.reject'); expect(out.logs.map((l) => [l.cat, l.a, l.m])).toEqual([['biz', 'srreject', { r: 'The threshold is too low.' }]]);
    expect(r.status).toBe('rejected'); expect(r.dec).toMatchObject({ kind: 'rejected', by: WHO.adm, reason: 'The threshold is too low.' }); expect(r.rej).toBe('The threshold is too low.');
    expect(r.ev.at(-1)).toMatchObject({ act: 'rejected', by: WHO.adm, note: 'The threshold is too low.' });
    const sup = ctx(rules, 'sup'); expect(W.srVisible(r, 'sup', WHO.sup!)).toBe(true); expect(W.srCanEdit(r, 'sup', WHO.sup!)).toBe(true); expect(W.srCanEdit(r, 'rm', WHO.rm!)).toBe(false);
    // saving keeps it rejected (the reason stays in view); sending it again unchanged is refused; with a change it is a resubmission
    const S: any = srInit('SRL-006', { rules, role: 'sup', actor: WHO.sup!, weights: { ...RXW_DEF } });
    const same = W.srSaveCheck('submit', S, false, sup); expect(same.stop).toBe(true); expect(same.err).toBe('resub');
    S.obj = 'Raise the threshold to 2'; const sv = W.srSaveApply('save', S, sup); expect(sv.status).toBe('rejected');
    const chk = W.srSaveCheck('submit', S, false, sup); expect(chk.stop).toBe(false); const ap = W.srSaveApply('submit', S, sup);
    expect(ap.status).toBe('proposed'); expect(find(rules, 'SRL-006').ev.at(-1)!.act).toBe('resubmitted'); expect(ap.out.logs.map((l) => l.a)).toEqual(['srpropose']);
  });
  it('[RL-03] only a proposal can be rejected, only by a role that publishes; the Admin does not need a reason to publish', () => {
    const rules = srSeed();
    expect(W.srRejectCheck('SRL-006', 'x', ctx(rules, 'rm'))?.denied).toBe('sig.publish'); expect(W.srRejectCheck('SRL-006', 'x', ctx(rules, 'sup'))?.denied).toBe('sig.publish');
    expect(W.srRejectCheck('SRL-001', 'x', ctx(rules, 'adm'))?.err).toBe('trans'); expect(W.srRejectCheck('SRL-007', 'x', ctx(rules, 'adm'))?.err).toBe('trans');
    expect(W.srRejectCheck('SRL-006', 'x', ctx(rules, 'adm'))).toBeNull();
    expect(translate('en', 'sr.rv.reasonH')).toMatch(/Required to reject/);
  });
});

describe('the old shape is migrated [RL-04]', () => {
  it('[RL-04] the seed has the rejected and proposed rules; a stored changes becomes rejected with its reason, approved becomes proposed, appr and reviewer are dropped, history and events stay; the result of a live rule does not change', () => {
    const seed = srSeed(); expect(find(seed, 'SRL-008').status).toBe('rejected'); expect(find(seed, 'SRL-009').status).toBe('proposed'); expect(SR_SCHEMA).toBe(6);
    const old = JSON.parse(JSON.stringify(seed)) as SrRule[]; const a = find(old, 'SRL-008'), b = find(old, 'SRL-009'), r4 = find(old, 'SRL-004');
    a.status = 'changes'; (a as any).dec = null; (a as any).rej = ''; (a as any).reviewer = 'Siti Nurhaliza'; b.status = 'approved'; (b as any).appr = { by: 'Siti Nurhaliza', at: '2026-10-01', note: 'ok' }; (b as any).submitted = null;
    (r4.rev as any).status = 'approved'; (r4.rev as any).reviewer = 'x'; (r4.rev as any).appr = { by: 'x' };
    const evA = JSON.stringify(a.ev), histB = JSON.stringify(b.hist), m = old.map((r) => srMig(r));
    const ma = find(m, 'SRL-008'), mb = find(m, 'SRL-009'), mr4 = find(m, 'SRL-004');
    expect(ma.status).toBe('rejected'); expect(ma.dec).toMatchObject({ kind: 'rejected', by: 'Siti Nurhaliza' }); expect(ma.dec!.reason).toMatch(/AUM threshold is too low/); expect(ma.rej).toMatch(/AUM threshold/); expect(ma).not.toHaveProperty('reviewer');
    expect(mb.status).toBe('proposed'); expect(mb).not.toHaveProperty('appr'); expect(mb.submitted).toBeTruthy(); expect(mr4.rev!.status).toBe('proposed'); expect(mr4.rev).not.toHaveProperty('appr'); expect(mr4.rev).not.toHaveProperty('reviewer');
    expect(JSON.stringify(ma.ev)).toBe(evA); expect(JSON.stringify(mb.hist)).toBe(histB); expect(ma.ev.map((e) => e.act)).toContain('changes');
    for (const id of ['SRL-001', 'SRL-002', 'SRL-003', 'SRL-004', 'SRL-005']) expect(JSON.stringify(srEval(find(m, id), D, {}, () => false).rows.map((x) => x.c.id)), id).toBe(JSON.stringify(srEval(find(srSeed(), id), D, {}, () => false).rows.map((x) => x.c.id)));
    // a browser that holds the old shape: loaded, migrated, saved with the new schema
    localStorage.setItem('kora.react.srules', JSON.stringify(old)); localStorage.setItem('kora.react.srschema', '5');
    const L = loadRules(); expect(L.recovered).toBe(''); expect(find(L.rules, 'SRL-008').status).toBe('rejected'); expect(find(L.rules, 'SRL-009').status).toBe('proposed'); expect(srUidGet()).toBeGreaterThan(0);
    saveRules(L.rules); expect(localStorage.getItem('kora.react.srschema')).toBe('6');
  });
});
