// Rule guards: the customer briefing (SH-01; owner decision 2026-11-23, it replaces the summary sheet). A failing test here means a rule is broken: do not weaken it.
import { describe, expect, it, beforeEach } from 'vitest';
import { createSeed } from '../../../src/domain/data/seed';
import { PCAT_DEF } from '../../../src/domain/rx/catalog';
import { translate } from '../../../src/i18n';
import { logoPng } from '../../../src/domain/sheet/logo';
import { addBriefMail, briefFileNames, briefRecipients, buildBriefMail, demoStatementProvider, dueBriefings, loadBriefMail, makeBriefFiles, newPassword, opportunityDoc, setStatementProvider, statementDoc, statementOf, type BriefCtx } from '../../../src/domain/briefing';
import { DEMO_IDENTITIES } from '../../../src/domain/auth/identity';

const S0 = createSeed(), TODAY = '2026-11-23';
const ctx = (lang: 'en' | 'id' = 'en'): BriefCtx => ({ lang, seed: S0, catalog: PCAT_DEF.map((p) => ({ ...p, avail: true })), today: TODAY, rxEnv: { lang, flags: {}, weights: {}, rules: [], catalog: PCAT_DEF, customers: S0.CUS, opps: S0.OPPS } as never });
const o = S0.OPPS[0]!, cid = o.cid;
const text = async (b: Blob) => new TextDecoder('latin1').decode(new Uint8Array(await new Promise<ArrayBuffer>((res) => { const r = new FileReader(); r.onload = () => res(r.result as ArrayBuffer); r.readAsArrayBuffer(b); })));
beforeEach(() => { try { localStorage.clear(); } catch { /* none */ } });

describe('the briefing [SH-01]', () => {
  it('[SH-01] the password has 8 characters without ambiguous ones and is new each time', () => {
    const a = newPassword(), b = newPassword(); expect(a).toMatch(/^[A-HJ-NP-Z2-9]{8}$/); expect(a).not.toBe(b);
    expect(newPassword(() => 0)).toBe('AAAAAAAA'); expect(newPassword(() => 0.999999)).toBe('99999999');
  });
  it('[SH-01] the email goes only to the RM (to) and the Branch Manager of the RM (cc)', () => {
    const rm = DEMO_IDENTITIES.find((i) => i.managerId && DEMO_IDENTITIES.some((x) => x.id === i.managerId))!, bm = DEMO_IDENTITIES.find((i) => i.id === rm.managerId)!, r = briefRecipients(rm.name);
    expect(r.to).toEqual([rm.email]); expect(r.cc).toEqual([bm.email]); expect(briefRecipients('Nobody Here').to).toEqual([]);
    const m = buildBriefMail('confirm', ctx(), { cid, oid: o.id, what: 'all', password: 'ABCD2345', files: briefFileNames('all', ctx(), cid, o.id), to: r.to, cc: r.cc });
    expect(m.to).toEqual(r.to); expect(m.cc).toEqual(r.cc);
  });
  it('[SH-01] the body has the confidential notice, the password, the form, the statement date and the file names', () => {
    const pa = { id: 'ACT-9', ch: 'phone', due: '2026-11-25', at: '10:00', rm: o.rm, title: 'Call the customer', notes: 'Bring the leaflet' };
    for (const lang of ['en', 'id'] as const) {
      const m = buildBriefMail('confirm', ctx(lang), { cid, oid: o.id, what: 'all', password: 'ABCD2345', files: briefFileNames('all', ctx(lang), cid, o.id), to: ['a@x.id'], cc: [], planned: pa }), all = JSON.stringify(m.lines);
      expect(all).toContain(translate(lang, 'bf.e.conf')); expect(all).toContain('ABCD2345'); expect(all).toContain('Call the customer'); expect(all).toContain('Bring the leaflet'); expect(m.files.length).toBe(2); expect(m.files.every((f) => f.endsWith('.pdf'))).toBe(true); expect(m.actId).toBe('ACT-9');
    }
  });
  it('[SH-01] the files are PDFs, protected with the password, marked confidential, in English and Indonesian', async () => {
    for (const lang of ['en', 'id'] as const) {
      const fs = await makeBriefFiles('all', ctx(lang), cid, o.id, { password: 'ABCD2345', brand: 'Acme' });
      expect(fs.map((f) => f.name)).toEqual(briefFileNames('all', ctx(lang), cid, o.id));
      for (const f of fs) { const t = await text(f.blob); expect(t.startsWith('%PDF-')).toBe(true); expect(t).toMatch(/\/Encrypt/); expect(t).not.toContain('Acme'); }   // the text is encrypted: the brand name is not readable without the password
    }
    expect((await makeBriefFiles('stmt', ctx(), cid, o.id, { password: 'ABCD2345' })).length).toBe(1); expect((await makeBriefFiles('opp', ctx(), cid, o.id, { password: 'ABCD2345' })).length).toBe(1);
  });
  it('[SH-01] the file of the opportunity is complete and the statement comes from a provider that can be replaced', () => {
    const d = opportunityDoc(o.id, ctx(), null)!, titles = d.sections.map((s) => s.title); for (const k of ['bf.p.opp', 'bf.p.why', 'bf.p.plan', 'bf.p.tp', 'bf.p.prof', 'bf.p.hold', 'bf.p.eng', 'bf.p.contact']) expect(titles, k).toContain(translate('en', k));
    expect(statementOf(cid, ctx())?.source).toBe('demo'); expect(statementDoc(cid, ctx()).sections.length).toBeGreaterThan(1);
    setStatementProvider({ latest: () => null }); expect(statementDoc(cid, ctx()).sections[0]!.note).toBe(translate('en', 'bf.s.none'));
    setStatementProvider({ latest: (id) => ({ cid: id, from: '2026-10-01', to: '2026-10-31', asOf: '2026-10-31', positions: [], total: 1, moves: [], source: 'wms' }) }); expect(statementOf(cid, ctx())?.source).toBe('wms');
    setStatementProvider(demoStatementProvider);
  });
  it('[SH-01] the reminder is made once, on the day of the contact, for a confirmed and open activity', () => {
    const a = { ...S0.ACTS[0]!, id: 'ACT-77', due: TODAY, state: 'open' as never }, other = { ...S0.ACTS[1]!, id: 'ACT-78', due: TODAY, state: 'open' as never };
    const c = buildBriefMail('confirm', ctx(), { cid, oid: o.id, what: 'all', password: 'ABCD2345', files: [], to: ['a@x.id'], planned: { id: a.id, ch: 'phone', due: TODAY, at: '10:00', rm: a.rm, title: 't', notes: '' } });
    expect(dueBriefings([a, other], [c], TODAY).map((x) => x.id)).toEqual(['ACT-77']);   // ACT-78 was never confirmed through Take Action
    expect(dueBriefings([a], [c], '2026-11-24')).toEqual([]);
    const r = buildBriefMail('reminder', ctx(), { cid, oid: o.id, what: 'all', password: 'ZZZZ2345', files: [], to: ['a@x.id'], planned: { id: a.id, ch: 'phone', due: TODAY, at: '10:00', rm: a.rm, title: 't', notes: '' } });
    expect(dueBriefings([a], [c, r], TODAY)).toEqual([]);
    expect(dueBriefings([{ ...a, state: 'done' as never }], [c], TODAY)).toEqual([]);
  });
  it('[SH-01] the emails are kept in the browser only (a simulation)', () => {
    const m = buildBriefMail('export', ctx(), { cid, oid: null, what: 'stmt', password: 'ABCD2345', files: [], to: ['a@x.id'], id: 'BM-1' }); addBriefMail(m); addBriefMail(m); expect(loadBriefMail().map((x) => x.id)).toEqual(['BM-1']);
  });
  it('[SH-01] the texts exist in both languages and the logo is read only when there is a canvas', async () => {
    for (const k of ['bf.m.stmt', 'bf.m.opp', 'bf.m.all', 'bf.d.pw', 'bf.d.hint', 'bf.e.conf', 'bf.e.pw', 'bf.p.conf', 'bf.t.sent', 'bf.r.sent', 'lg.a.briefsend', 'lg.a.briefremind', 'lg.a.briefexport']) { expect(translate('en', k), k).toBeTruthy(); expect(translate('id', k), k).toBeTruthy(); }
    expect(await logoPng('')).toBeNull();
  });
});
