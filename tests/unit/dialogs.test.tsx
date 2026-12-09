// M7 slice 7.3b: the Outcome, Reschedule, Assign and Dismiss drawers equal the prototype (outDrawer / rscDrawer / asgDrawer / disDrawer) and the domain effects equal the prototype's save flows
// (baseline/golden/dialogs.json, captured from the frozen oracle).
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/dialogs.json';
import { outCheck, outEffect, outErr, rscClash, rscErr, rscOpen, type OutForm } from '../../src/domain/activities';
import { asgApply, asgOpen, disApply, disOpen } from '../../src/domain/opportunities';
import { protoCan } from './helpers/protoPerms';
import type { RoleKey } from '../../src/domain/roles/roles';
import { translate } from '../../src/i18n';
import { fill } from '../../src/i18n/fill';
import { dfmt } from '../../src/lib/dateFormat';
import { sameCanon, normAs } from './helpers/canon';
import { actdenyOf, allFx, dlgData, permOfKind, renderDlg, withOutcome, type DlgCase } from './helpers/dialogsFixture';

const cases = golden.cases as unknown as DlgCase[];
const name = (c: DlgCase) => `${c.kind} [${c.role} ${c.lang} ${allFx(c).join('+')}${c.save ? ' save' : ''}${c.sc ? ' ' + c.sc : ''} ${(c.ids ?? [c.aid]).join(',')} ${JSON.stringify(c.set)}]`.slice(0, 220);
/** Rule XR-02: "Converted" is no longer a choice of the drawer, so the cases of the oracle that show it have no markup to compare (their domain checks below stay). */
const conv = (c: DlgCase): boolean => /"outcome":"converted"|"cs":"converted"/.test(JSON.stringify([c.set, c.out0, c.after?.out]));
const formOf = (c: DlgCase) => (c.kind === 'asg' ? c.asg0! : c.kind === 'dis' ? c.dis0! : c.kind === 'rsc' ? c.rsc0! : c.out0!);
beforeEach(() => { localStorage.clear(); });

describe('golden provenance', () => { it('oracle, no page errors', () => { expect(golden.meta.pageErrors).toEqual([]); expect(cases.length).toBe(249); }); });

describe('markup equals the prototype', () => {
  for (const c of cases.filter((x) => x.html && !conv(x))) {
    it(name(c), () => { sameCanon(renderDlg(c, dlgData(c), formOf(c)), c.html!); });
  }
});

describe('markup after the save equals the prototype', () => {
  for (const c of cases.filter((x) => x.html1 && !conv(x))) {
    it(name(c), () => {
      let HD = dlgData(c), f = (c.kind === 'asg' ? c.after!.asg : c.kind === 'dis' ? c.after!.dis : c.kind === 'rsc' ? c.after!.rsc : c.after!.out) as OutForm;
      if (c.kind === 'out' && c.after!.out!.done) HD = withOutcome(HD, formOf(c) as OutForm);
      if (c.kind === 'out') f = c.after!.out!;
      sameCanon(renderDlg(c, HD, f), c.html1!);
    });
  }
});

describe('opening', () => {
  for (const c of cases.filter((x) => x.kind !== 'out')) {
    it(name(c), () => {
      const HD = dlgData(c), D = HD.seed, role = c.role as RoleKey, sess = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' }[c.role]!, af = { actdeny: actdenyOf(c, c.fx), noteam: c.fx.some((f) => f.endsWith(':noteam')) };
      const allowed = protoCan(role, permOfKind(c.kind), af);
      const open = c.kind === 'asg' ? asgOpen(c.ids!, D.OPPS) : c.kind === 'dis' ? disOpen(c.ids!, D.OPPS, role, sess, af) : rscOpen(c.ids!, D.ACTS, role, sess, af);
      expect(c.opened).toBe(allowed && !!open);
      const t = (k: string) => translate(c.lang as 'en' | 'id', k);
      if (!c.opened) expect(normAs(String(c.toast0))).toBe(normAs(String(!allowed ? t('perm.action') : t(c.kind === 'asg' ? 'asg.none' : c.kind === 'dis' ? 'dis.none' : 'rsc.none'))));
      else {
        const g = formOf(c) as unknown as Record<string, unknown>, o = open as unknown as Record<string, unknown>;
        expect(g.ids).toEqual(o.ids);
        if (c.kind === 'asg') expect(g.skip).toBe(o.skip);
        if (c.kind === 'rsc') expect(g.dt).toBe(c.set.dt ?? o.dt);
      }
    });
  }
});

describe('save flows', () => {
  const t = (c: DlgCase, k: string) => translate(c.lang as 'en' | 'id', k);
  for (const c of cases.filter((x) => x.save && x.opened && x.kind !== 'out')) {
    it(name(c), () => {
      const HD = dlgData(c), D = HD.seed, role = c.role as RoleKey, af = { actdeny: actdenyOf(c) }, a = c.after!;
      if (!protoCan(role, permOfKind(c.kind), af)) { expect(a.toast).toBe(t(c, 'perm.action')); expect(a.open).toBe(true); return; }
      if (c.kind === 'asg') {
        const G = c.asg0!;
        if (!G.rm) { expect(a.asg!.touched).toBe(true); expect(a.open).toBe(true); return; }
        const r = asgApply(G, D.OPPS, D.ACTS);
        if (r.err) { expect(a.asg!.err).toBe(r.err); expect(a.open).toBe(true); return; }
        expect(r.opps.map((o) => [o.id, o.rm, o.status])).toEqual((a.opps as unknown as [string, string, string][]).map(([id, rm, st]) => [id, rm, st === 'assigned' ? D.OPPS.find((o) => o.id === id)!.status : st]));   // OS-01 (2026-12-01): assigning changes the owner only, the status stays (the prototype made New opportunities Assigned; its Assigned ones are In Progress here) expect(r.acts.map((x) => [x.id, x.rm, x.state])).toEqual(a.acts);
        expect(a.toast).toBe(fill(t(c, 'asg.done'), { n: r.n, rm: G.rm })); expect(a.open).toBe(false);
      } else if (c.kind === 'dis') {
        const Dm = c.dis0!;
        if (!Dm.reason) { expect(a.dis!.touched).toBe(true); expect(a.open).toBe(true); return; }
        const r = disApply(Dm, D.OPPS);
        expect(r.opps.map((o) => [o.id, o.status, o.dismissReason ?? null])).toEqual((a.opps as unknown as [string, string, unknown][]).map(([id, st, why]) => [id, st === 'assigned' ? D.OPPS.find((o) => o.id === id)!.status : st, why]));   // OS-01: the oracle's Assigned is In Progress here expect(a.toast).toBe(fill(t(c, 'dis.done'), { n: r.n })); expect(a.open).toBe(false);
      } else {
        const R = c.rsc0!;
        if (rscErr(R)) { expect(a.rsc!.touched).toBe(true); expect(a.open).toBe(true); return; }
        const clash = rscClash(R, D.ACTS);
        if (clash) { expect(a.rsc!.err).toBe(clash); expect(a.open).toBe(true); return; }
        const d = R.dt.slice(0, 10), at = R.dt.slice(11);
        expect(D.ACTS.map((x) => (R.ids.includes(x.id) ? [x.id, d, at] : [x.id, x.due, x.at]))).toEqual(a.acts);
        expect(normAs(String(a.toast))).toBe(normAs(fill(t(c, 'rsc.done'), { n: R.ids.length, d: dfmt(d, c.lang as 'en' | 'id') + ' · ' + at })));   // AS-05: Task is the prototype's Activity expect(a.open).toBe(false);
      }
    });
  }
  for (const c of cases.filter((x) => x.save && x.kind === 'out')) {
    it(name(c), () => {
      const HD = dlgData(c), D = HD.seed, O = { ...c.out0!, touched: true, err: '' }, a = c.after!, A = D.ACTS.find((x) => x.id === O.aid)!;
      const dup = allFx(c).includes('activity-outcome:duplicate'), sv = allFx(c).includes('activity-outcome:save');
      if (O.busy) { expect(a.n).toEqual(a.n0); return; }
      if (Object.keys(outErr(O)).length) { expect(a.out!.touched).toBe(true); expect(a.n).toEqual(a.n0); return; }
      const code = outCheck(A, dup);
      if (code) { expect(a.out!.err).toBe(code); expect(a.n).toEqual(a.n0); return; }
      if (sv) { expect(a.out!.err).toBe('save'); expect(a.n).toEqual(a.n0); return; }
      const ef = outEffect(O, A, D.OPPS[A.oi]!, D.ACTS, D.OUTS);
      expect(JSON.parse(JSON.stringify(ef.out))).toEqual(a.lastOut); expect(JSON.parse(JSON.stringify(ef.act))).toEqual(a.act); expect(ef.status).toBe(a.o);
      expect([D.OUTS.length + 1, D.ACTS.length + (ef.followUp ? 1 : 0)]).toEqual(a.n);
      if (ef.followUp) expect(JSON.parse(JSON.stringify(ef.followUp))).toEqual(a.lastAct);
      expect(a.out!.done).toBe(true);
    });
  }
});
