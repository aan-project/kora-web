// Rule guards: the response history of a customer and the suggestion in Take Action (RS-06 to RS-09 with RS-04, RS-05 and RS-10, owner approval 2026-11-19 of docs/superpowers/specs/2026-11-19-customer-response-design.md, stage 2).
// A failing test here means a rule is broken: do not weaken it.
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { OverviewTab } from '../../../src/features/customers/Cust360Tabs';
import { tabSetup, type TabCase } from '../helpers/c360TabsFixture';
import { RESP_MIN, RESP_MONTHS, respHistory, respSuggest } from '../../../src/domain/response/history';
import { initTake } from '../../../src/domain/opportunities';
import { respIsOff, respOffLoad, respOffSet } from '../../../src/domain/response/off';
import { createSeed } from '../../../src/domain/data/seed';
import { dAdd } from '../../../src/domain/data/dates';
import type { Activity, Opportunity, Outcome } from '../../../src/domain/data/types';

const en = JSON.parse(readFileSync('src/i18n/en.json', 'utf8')) as Record<string, string>;
const id = JSON.parse(readFileSync('src/i18n/id.json', 'utf8')) as Record<string, string>;
const TODAY = dAdd(0);

/** A customer with its opportunities (indexes 0 and 1 are CUS-A, 2 is CUS-B) and one activity plus one outcome per row of `rows`. */
function world(rows: { cid?: string; key: string; ch?: string; at?: string; why?: string; fuAt?: string; ago?: number; remarks?: string }[]) {
  const opps = [{ id: 'OPP-1', cid: 'CUS-A' }, { id: 'OPP-2', cid: 'CUS-A' }, { id: 'OPP-3', cid: 'CUS-B' }] as unknown as Opportunity[];
  const acts: Activity[] = [], outs: Outcome[] = [];
  rows.forEach((r, i) => {
    const oi = r.cid === 'CUS-B' ? 2 : i % 2;
    acts.push({ id: 'ACT-' + (i + 1), oi, ch: (r.ch ?? 'phone') as Activity['ch'], at: r.at ?? '10:00', due: TODAY, state: 'done', rm: 'x', created: TODAY, outcome: r.key, title: '', notes: '' });
    outs.push({ id: 'OUT-' + (i + 1), aid: 'ACT-' + (i + 1), oi, key: r.key, remarks: r.remarks ?? '', nextFu: '', cs: 'pending', product: '', amt: 0, date: dAdd(-(r.ago ?? 5) + 0), ...(r.why ? { why: r.why } : {}), ...(r.fuAt ? { fuAt: r.fuAt } : {}) });
  });
  return { opps, acts, outs };
}

describe('Response history (RS)', () => {
  it('[RS-06] a pattern needs at least three interactions of the customer in the last twelve months; fewer only count', () => {
    expect(RESP_MIN).toBe(3); expect(RESP_MONTHS).toBe(12);
    const w = world([{ key: 'follow_up', why: 'busy' }, { key: 'not_interested', why: 'busy' }]);
    const a = respHistory('CUS-A', w.outs, w.acts, w.opps); expect(a.n).toBe(2); expect(a.enough).toBe(false); expect(a.why).toBe(''); expect(a.channel).toBe(''); expect(a.time).toBe('');
    const w3 = world([{ key: 'follow_up', why: 'busy' }, { key: 'not_interested', why: 'busy' }, { key: 'no_response' }]);
    expect(respHistory('CUS-A', w3.outs, w3.acts, w3.opps).enough).toBe(true);
    const old = world([{ key: 'follow_up' }, { key: 'follow_up' }, { key: 'follow_up', ago: 400 }]); expect(respHistory('CUS-A', old.outs, old.acts, old.opps)).toMatchObject({ n: 2, enough: false });
    const other = world([{ key: 'follow_up' }, { key: 'follow_up', cid: 'CUS-B' }, { key: 'follow_up' }]); expect(respHistory('CUS-A', other.outs, other.acts, other.opps).n).toBe(2);
    expect(respHistory('CUS-Z', w3.outs, w3.acts, w3.opps)).toMatchObject({ n: 0, enough: false });
  });

  it('[RS-07] the most common reason needs two answers with the same reason; remarks are never read', () => {
    const w = world([{ key: 'not_interested', why: 'no_need', remarks: 'secret' }, { key: 'not_interested', why: 'busy' }, { key: 'follow_up', why: 'busy' }, { key: 'no_response' }]);
    expect(respHistory('CUS-A', w.outs, w.acts, w.opps).why).toBe('busy');
    const one = world([{ key: 'not_interested', why: 'no_need' }, { key: 'not_interested', why: 'busy' }, { key: 'no_response' }]); expect(respHistory('CUS-A', one.outs, one.acts, one.opps).why).toBe('');
    const r1 = world([{ key: 'follow_up', why: 'busy', remarks: 'a' }, { key: 'follow_up', why: 'busy', remarks: 'b' }, { key: 'no_response' }]);
    const r2 = world([{ key: 'follow_up', why: 'busy', remarks: 'zzz' }, { key: 'follow_up', why: 'busy', remarks: 'yyy' }, { key: 'no_response' }]);
    expect(respHistory('CUS-A', r1.outs, r1.acts, r1.opps)).toEqual(respHistory('CUS-A', r2.outs, r2.acts, r2.opps));
  });

  it('[RS-08] the best channel is where the customer answered most (at least twice); "no response" does not count as an answer', () => {
    const w = world([{ key: 'interested', ch: 'whatsapp' }, { key: 'follow_up', ch: 'whatsapp' }, { key: 'no_response', ch: 'phone' }, { key: 'no_response', ch: 'phone' }]);
    expect(respHistory('CUS-A', w.outs, w.acts, w.opps).channel).toBe('whatsapp');
    const one = world([{ key: 'interested', ch: 'whatsapp' }, { key: 'no_response', ch: 'phone' }, { key: 'no_response', ch: 'phone' }]); expect(respHistory('CUS-A', one.outs, one.acts, one.opps).channel).toBe('');
  });

  it('[RS-08] the usual time is the time the customer asked for, else the time of the answered contacts (at least twice)', () => {
    const asked = world([{ key: 'follow_up', fuAt: '14:30' }, { key: 'no_response', at: '09:00' }, { key: 'no_response', at: '09:00' }]);
    expect(respHistory('CUS-A', asked.outs, asked.acts, asked.opps).time).toBe('14:30');
    const seen = world([{ key: 'interested', at: '16:00' }, { key: 'need_info', at: '16:00' }, { key: 'no_response', at: '09:00' }]); expect(respHistory('CUS-A', seen.outs, seen.acts, seen.opps).time).toBe('16:00');
    const none = world([{ key: 'interested', at: '16:00' }, { key: 'need_info', at: '11:00' }, { key: 'no_response', at: '09:00' }]); expect(respHistory('CUS-A', none.outs, none.acts, none.opps).time).toBe('');
  });

  it('[RS-10] the numbers are confirmed by the owner: three interactions in twelve months, and with fewer the pattern stays empty', () => {
    expect(RESP_MIN).toBe(3); expect(RESP_MONTHS).toBe(12);
    const two = world([{ key: 'interested', at: '16:00' }, { key: 'interested', at: '16:00' }]); const h = respHistory('CUS-A', two.outs, two.acts, two.opps);
    expect(h.n).toBe(2); expect(h.enough).toBe(false); expect(h.channel).toBe(''); expect(h.time).toBe('');
  });

  it('[RS-09] Take Action gets a suggestion only when there is a pattern; a meeting is never suggested; nothing is overwritten', () => {
    const D = createSeed(), o = D.OPPS[0]!, T0 = initTake(o, 'en');
    expect(respSuggest(T0, { n: 2, enough: false, why: '', channel: 'whatsapp', time: '14:30' })).toEqual(T0);
    const T1 = respSuggest(T0, { n: 4, enough: true, why: '', channel: 'whatsapp', time: '14:30' });
    expect(T1.ch).toBe('whatsapp'); expect(T1.dt.endsWith('T14:30')).toBe(true); expect(T1.dt.slice(0, 10)).toBe(T0.dt.slice(0, 10)); expect(T1.sug).toEqual({ ch: 'whatsapp', at: '14:30' });
    const T2 = respSuggest(T0, { n: 4, enough: true, why: '', channel: 'meeting' as never, time: '' }); expect(T2).toEqual(T0);
    const T3 = respSuggest({ ...T0, notes: 'typed', action: 'mine' }, { n: 4, enough: true, why: '', channel: 'email', time: '' }); expect(T3.notes).toBe('typed'); expect(T3.action).toBe('mine'); expect(T3.ch).toBe('email'); expect(T3.dt).toBe(T0.dt);
  });

  it('[RS-04] [RS-05] on the seed nothing changes: no customer has three interactions, and the text exists in English and Indonesian', () => {
    const D = createSeed(); for (const c of D.CUS) expect(respHistory(c.id, D.OUTS, D.ACTS, D.OPPS).enough).toBe(false);
    for (const k of ['rs.title', 'rs.n', 'rs.why', 'rs.ch', 'rs.time', 'rs.wait', 'rs.none', 'rs.note', 'take.sug']) { expect(en[k], k).toBeTruthy(); expect(id[k], k).toBeTruthy(); }
  });

  it('[RS-08] the card Response history is on the Overview: before a pattern it says how many interactions there are, with a pattern it shows the reason, the channel Badge and the time', () => {
    const base = { name: 't', tab: 'overview', role: 'rm', lang: 'en', id: 'CUS-0005', fx: [], st: 'ok', table: null, x: {}, ok: true } as TabCase;
    const s = tabSetup(base), D = s.D, oi = D.OPPS.findIndex((o) => o.cid === 'CUS-0005');
    const html = (outs: typeof D.OUTS, acts: typeof D.ACTS) => renderToStaticMarkup(<PrefsProvider><OverviewTab x={{ ...s.x, data: { ...D, OUTS: outs, ACTS: acts } }} /></PrefsProvider>);
    const few = html([], []); expect(few).toContain('Response history'); expect(few).toContain('A pattern shows after 3 interactions'); expect(few).toContain('Built only from recorded outcomes'); expect(few).not.toContain('Most common reason');
    const w = world([{ key: 'follow_up', why: 'busy', ch: 'whatsapp', fuAt: '14:30' }, { key: 'not_interested', why: 'busy', ch: 'whatsapp' }, { key: 'interested', ch: 'whatsapp' }]);
    const rows = w.outs.map((o) => ({ ...o, oi })), acts = w.acts.map((a) => ({ ...a, oi }));
    const many = html(rows, acts); expect(many).toContain('Most common reason'); expect(many).toContain('Not a good time (busy)'); expect(many).toContain('Answers best by'); expect(many).toContain('Usual time'); expect(many).toContain('14:30'); expect(many).toMatch(/class="bdg[^"]*"[^>]*>[^<]*WhatsApp/); expect(many).toContain('Turn off for this customer');   // RS-11
  });

  it('[RS-11] the RM can turn the pattern off for one customer: only his id is kept, the card says so, and Take Action stops suggesting; turning it on again restores it', () => {
    localStorage.clear(); expect(respOffLoad()).toEqual([]); expect(respIsOff('CUS-0005')).toBe(false);
    expect(respOffSet('CUS-0005', true)).toBe(true); expect(respOffSet('CUS-0005', true)).toBe(true); expect(respOffLoad()).toEqual(['CUS-0005']); expect(respIsOff('CUS-0005')).toBe(true); expect(respIsOff('CUS-0006')).toBe(false);
    localStorage.setItem('kora.react.respoff', JSON.stringify({ a: 1 })); expect(respOffLoad()).toEqual([]);   // a value that is not a list is ignored
    localStorage.setItem('kora.react.respoff', JSON.stringify(['CUS-0005', 7, 'CUS-0005'])); expect(respOffLoad()).toEqual(['CUS-0005']);
    const base = { name: 't', tab: 'overview', role: 'rm', lang: 'en', id: 'CUS-0005', fx: [], st: 'ok', table: null, x: {}, ok: true } as TabCase, s = tabSetup(base), D = s.D;
    const html = () => renderToStaticMarkup(<PrefsProvider><OverviewTab x={{ ...s.x, data: { ...D, OUTS: [], ACTS: [] } }} /></PrefsProvider>);
    const off = html(); expect(off).toContain('Turned off by the RM for this customer'); expect(off).toContain('Turn on again'); expect(off).not.toContain('A pattern shows after 3 interactions');
    expect(respOffSet('CUS-0005', false)).toBe(true); expect(respOffLoad()).toEqual([]);
    const on = html(); expect(on).not.toContain('Turned off by the RM'); expect(on).not.toContain('Turn off for this customer');   // no pattern: nothing to turn off
    for (const k of ['rs.turnOff', 'rs.turnOn', 'rs.off']) { expect(en[k], k).toBeTruthy(); expect(id[k], k).toBeTruthy(); }
    localStorage.clear();
  });
});
