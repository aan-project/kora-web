// M10 slice 10.1: marketing operations equal the frozen prototype (baseline/golden/marketing-ops.json, captured by tools/m10_capture_ops.py).
// The program (brief saves / submits, request reviews, conversions, segment saves, add-to-audience) is replayed on the React domain; after every step the whole store, activities and opportunity statuses are compared.
import { describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/marketing-ops.json';
import { createSeed } from '../../src/domain/data';
import type { SeedData } from '../../src/domain/data/types.ts';
import {
  addToSegment, applyAudSave, applyBriefSave, applyReview, audDupOf, briefApiFail, briefErr, briefPre, canTrans, cancelBrief, convertRequest, createMkt, critErr, critHas, initAud, initBrief, mkCrit,
  reviewApiFail, reviewPre, setSegStatus, type AudForm, type BriefForm, type MktStore, type ReviewKind,
} from '../../src/domain/marketing';
import { SCEN } from '../../src/scenarios/registry.ts';

const TODAY = '2026-10-03', json = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const g = golden as unknown as { pairs: string[][]; errCases: { full: boolean; patch: Record<string, string> }[]; trans: boolean[]; errs: Record<string, string>[]; prog: Prog[]; steps: Step[] };
interface Prog { op: string; role?: string; form?: Record<string, unknown>; submit?: boolean; id?: string; kind?: ReviewKind; reason?: string; notes?: string; sc?: string[]; status?: 'active' | 'archived'; seg?: string; cids?: string[] }
interface Step { op: string; err?: string; tr?: string[] | null; done?: string; bid?: string | null; touched?: boolean; saved?: string; mode?: string; closed?: boolean; snap: { segs: unknown; briefs: unknown; reqs: unknown; mkacts: unknown; acts: string[]; opps: string[] } }
const NAMES: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
const onFor = (screens: string[], ids: string[] = []) => (fx: string): boolean => SCEN.some((s) => screens.includes(s[1]) && s[2] === fx && ids.includes(s[0]));

describe('canTrans and briefErr equal the oracle', () => {
  it('the 36 status pairs', () => { g.pairs.forEach((p, i) => expect(canTrans(p[0], p[1])).toBe(g.trans[i])); });
  it('briefErr over every field rule, partial and full', () => {
    g.errCases.forEach((c, i) => {
      const base = { name: 'N', obj: 'conversion', seg: 'SEG-001', ch: 'email', msg: 'm', start: '2026-10-01', end: '2026-10-09', metric: 'x', due: '2026-10-20', notes: '', rdesc: '', pri: 'medium', otype: '', product: '' };
      const B = { ...initBrief(createMkt(), null), ...base, ...c.patch } as BriefForm;
      expect(briefErr(createMkt(), B, c.full)).toEqual(g.errs[i]);
    });
  });
});

describe('the replayed program equals the oracle step by step', () => {
  const mk: MktStore = createMkt(); let seed: SeedData = createSeed();
  const snap = () => json({ segs: mk.segs, briefs: mk.briefs, reqs: mk.reqs, mkacts: mk.acts, acts: seed.ACTS.map((a) => a.id), opps: seed.OPPS.map((o) => o.status) });
  g.prog.forEach((p, i) => {
    it(`step ${i} ${p.op}${p.kind ? ' ' + p.kind : ''}${p.sc ? ' [' + p.sc.join(',') + ']' : ''}`, () => {
      const want = g.steps[i], sess = NAMES[p.role || 'mkt'], r: Partial<Step> = {};
      if (p.op === 'brief') {
        const B = initBrief(mk, p.id || null); Object.assign(B, p.form);
        B.touched = true; B.full = !!p.submit; B.err = ''; B.last = !!p.submit;
        const on = onFor(['engagement-brief'], p.sc), pre = briefPre(mk, B, !!p.submit, { dupsubmit: on('dupsubmit'), trans: on('trans') });
        if (pre === 'invalid') { /* the drawer shows field errors */ } else if (pre) { B.err = pre.err; B.tr = pre.tr; } else {
          const f = briefApiFail(!!p.submit, on);
          if (f) B.err = f; else { const { brief } = applyBriefSave(mk, B, !!p.submit, { sessName: sess, today: TODAY, lang: 'en' }); B.id = brief.id; B.done = brief.status; }
        }
        Object.assign(r, { err: B.err, tr: B.tr || null, done: B.done, bid: B.id, touched: B.touched });
      } else if (p.op === 'review') {
        const q = mk.reqs.find((x) => x.id === p.id)!, kind = p.kind!, on = onFor(['engagement-request'], p.sc); let err = '', touched = false;
        const pre = reviewPre(q, kind, p.reason || '', on);
        if (pre === 'reason') touched = true; else if (pre === 'dup') err = 'dup'; else if (!pre) {
          const f = reviewApiFail(kind, on);
          if (f) err = f; else if (kind === 'conv') { const c = convertRequest(mk, q, seed, { lang: 'en', today: TODAY }); if (!c.n) err = 'convnone'; else seed = c.seed; }
          else applyReview(mk, q, kind as 'accept', { sessName: sess, today: TODAY, reason: p.reason || '', notes: p.notes || '' });
        }
        Object.assign(r, { err, touched, mode: 'view' });
      } else if (p.op === 'cancel') { cancelBrief(mk, p.id!, TODAY); }
      else if (p.op === 'segstatus') { setSegStatus(mk, p.id!, p.status!, TODAY); }
      else if (p.op === 'aud') {
        const A: AudForm = initAud(mk, p.seg ? { seg: p.seg } : {}, { sessName: sess, today: TODAY }), f = p.form as Partial<AudForm> & { crit?: Record<string, string> };
        Object.assign(A, f, { crit: mkCrit({ ...A.crit, ...(f.crit || {}) }) }); if (!p.seg && f.inc) A.inc = f.inc.slice(); if (f.name === undefined) A.name = '';
        A.err = ''; if (!critHas(A.crit) && !A.inc.length) A.err = 'empty'; else if (Object.keys(critErr(A.crit)).length) A.err = 'crit'; else A.mode = 'save';
        r.mode = A.mode; r.err = A.err;
        if (A.mode === 'save') {
          A.touched = true; A.err = ''; const nm = (A.name || '').trim();
          if (!nm || audDupOf(mk, A) || (A.desc || '').length > 300) { /* shows the field error */ }
          else if (onFor(['audience-builder'], p.sc)('savefail')) A.err = 'save';
          else A.saved = applyAudSave(mk, A, TODAY);
          r.err = A.err; r.saved = A.saved; r.touched = A.touched;
        }
      } else if (p.op === 'toa') {
        let err = '', closed = false;
        if (!p.seg) err = 'toa.v'; else { const add = addToSegment(mk, p.seg, p.cids!, TODAY); if (!add.length) err = 'toa.already'; else closed = true; }
        r.err = err; r.closed = closed;
      }
      (['err', 'tr', 'done', 'bid', 'touched', 'saved', 'mode', 'closed'] as const).forEach((k) => { if (k in want) expect(r[k] ?? (k === 'err' || k === 'done' || k === 'saved' ? '' : r[k])).toEqual(want[k]); });
      expect(snap()).toEqual(want.snap);
    });
  });
});
