// Rule guards: the Signal rule detail page (DT-01 to DT-03; owner decision 2026-10-24, presentation redesign). Ids: docs/design-system/rules-register.md.
import { existsSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { createSeed } from '../../../src/domain/data/seed.ts';
import { RXW_DEF } from '../../../src/domain/rx/weights.ts';
import type { RoleKey } from '../../../src/domain/roles/roles.ts';
import { inScope } from '../../../src/domain/roles/access.ts';
import { srSeed, srSeedMemoReset, type SrListCtx, type SrRule } from '../../../src/domain/rules';
import { inlineFor } from '../helpers/ruleInline';
import { RuleDetailHead, RuleDetailView, type RuleDetailActions } from '../../../src/features/rules/RuleDetailView';
import { UsersView, USERS_LIST0 } from '../../../src/features/admin/UsersView';

const S0 = createSeed(), D = { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN };
const NAMES: Record<string, string> = { adm: 'Fikri Ramadhan', rm: 'Andi Wijaya', sup: 'Yohanes Setiawan' };
const noop = () => undefined;
const A: RuleDetailActions = { onTab: noop, onShow: noop, onResult: noop, onToggle: noop, onPrimary: noop, onReason: noop, onReject: noop, onPublish: noop, onApprove: noop, onEdit: noop, onWithdraw: noop, onDelete: noop, onRestore: noop, onCmp: noop, onRetry: noop, onBack: noop };
beforeEach(() => { srSeedMemoReset(); localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: 'en' })); });
afterEach(cleanup);

function view(role: RoleKey, id: string, opts: { tab?: string; fx?: string[]; cmp?: { a: string; b: string }; act?: Partial<RuleDetailActions>; info?: string } = {}) {
  const name = NAMES[role] as string, on = new Set(opts.fx ?? []);
  const ctx: SrListCtx = { rules: srSeed(), role, actor: name, fx: (k) => on.has(k), d: D, lang: 'en' };
  return render(<PrefsProvider><RuleDetailView ctx={ctx} inline={inlineFor(ctx.rules as SrRule[], 'en', opts.info)} id={id} tab={opts.tab ?? ''} show="" srv={{ err: '', busy: false, touched: false, reason: '' }} cmp={opts.cmp ?? { a: '', b: '' }} weights={RXW_DEF} inScope={(rm: string) => inScope(role, rm, name)} deny={false} actions={{ ...A, ...opts.act }} /></PrefsProvider>).container;
}

describe('signal rule detail [DT]', () => {
  it('[DT-01] the layout of the Opportunity detail, sides and contents swapped (DT-08): the rule identity card and the tabs in the wide column on the left, the lifecycle panel (status, badges, actions, facts, next step), the validity and the rationale as a stack of cards on the right', () => {
    const c = view('adm', 'SRL-001'), root = c.firstElementChild!;
    expect(root.className).toBe('c3 od od-r'); expect([...root.children].map((x) => x.tagName + '.' + x.className.split(' ').slice(0, 3).join('.'))).toEqual(['SECTION.c3m', 'DIV.odside']);
    expect([...root.querySelectorAll('.odside > .card')].map((x) => (x.querySelector('h2') ?? x).textContent)).toEqual(['Active', 'Validity']);   // the lifecycle panel (h2 = the status), Validity; Rationale only when the work version has one
    const id = c.querySelector('[data-testid="sr-identity"]')!; expect(id.className).toBe('card odp'); expect(id.querySelector('h2')!.textContent).toBe('Idle cash > 30 days'); expect(id.querySelector('.c3sub')!.textContent).toBe('SRL-001 · Investment Opportunity');
    expect(id.querySelector('.odbdg .bdg')!.textContent).toBe('High'); expect([...id.querySelectorAll('.odf .dl-item > span:first-child')].map((x) => x.textContent)).toEqual(['Business objective', 'Tags']); expect(id.querySelector('.odnx')!.textContent).toMatch(/never overwritten/);
    const s = c.querySelector('[data-testid="sr-summary"]')!; expect(s.className).toMatch(/^c3l card cpanel/); expect(s.querySelector('h2')!.textContent).toBe('Active'); expect(s.querySelector('[data-testid="sr-summary-status"]')!.textContent).toBe('Active');   // the status is said once: the headline (no second badge with the same word)
    expect([...s.querySelectorAll('.odbdg .bdg')].map((x) => x.textContent)).toEqual(['Ready', 'Last run succeeded']);
    expect([...s.querySelectorAll('.dl-grid .dl-item > span:first-child')].map((x) => x.textContent)).toEqual(['Version', 'Owner', 'Updated', 'Latest result']);
    expect(s.querySelector('[data-testid="sr-summary-result"]')!.textContent).toMatch(/^\d+ matched of \d+ evaluated \(\d+%\)$/); expect(s.querySelector('[data-testid="sr-summary-next"]')).not.toBeNull();
    expect([...s.querySelectorAll('.odmk button')].map((x) => x.textContent!.replace(/^[a-z_]+(?=[A-Z])/, ''))).toEqual(['Pause', 'Propose a change']);
  });
  it('[DT-02] order in the wide column (on the left): alerts, summary card, tabs Overview / Logic / Proposal (work version only) / Versions / Activity log, then the body; Overview is the Latest result card; Logic starts with the AND / OR sentence', () => {
    const c = view('adm', 'SRL-004'), tabs = (x: HTMLElement) => [...x.querySelectorAll('.c3tabs [role="tab"]')].map((e) => (e.textContent ?? '').replace(/\d+$/, '').trim());
    expect(tabs(c)).toEqual(['Overview', 'Logic', 'Proposal', 'Versions', 'Activity log']); expect(tabs(view('adm', 'SRL-001'))).toEqual(['Overview', 'Logic', 'Versions', 'Activity log']);   // 1.84: tab renamed (keputusan owner 2026-10-25), id `ac` unchanged
    cleanup(); const o = view('adm', 'SRL-005'), kids = [...o.querySelector('.c3m')!.children].map((x) => x.className.split(' ')[0]);
    expect(kids).toEqual(['al', 'card', 'c3tabs', 'odbody']);   // alert (paused), summary, tabs, body
    expect([...o.querySelectorAll('.odbody .sect > .secth')].map((x) => (x.querySelector('h2') ?? x).textContent)).toEqual(['Latest result']);
    cleanup(); const l = view('adm', 'SRL-001', { tab: 'lg' }); expect([...l.querySelectorAll('.odbody .sect > .secth')].map((x) => (x.querySelector('h2') ?? x).textContent)).toEqual(['Conditions', 'Message to the RM', 'Recommendations and scoring', 'Safeguards']);
    expect(l.querySelector('.srlead')!.textContent).toMatch(/must be true/);
  });
  it('[DT-03] an Alert only for real conditions (paused, rejected, last run failed); draft, proposed, live, archived: status headline, badges and one next-step line, no Alert', () => {
    const al = (c: HTMLElement) => c.querySelectorAll('.c3m > .al').length;
    for (const [id, role] of [['SRL-007', 'rm'], ['SRL-006', 'sup'], ['SRL-009', 'sup'], ['SRL-001', 'adm'], ['SRL-010', 'adm']] as const) { const c = view(role, id); expect(al(c), id).toBe(0); expect(c.querySelector('[data-testid="sr-summary-next"]'), id).not.toBeNull(); cleanup(); }
    expect(al(view('adm', 'SRL-005'))).toBe(1); cleanup(); expect(al(view('adm', 'SRL-008', { tab: 'ov' }))).toBe(1); cleanup(); expect(al(view('adm', 'SRL-008', { tab: 'rv' }))).toBe(0);   // the Proposal tab has its own alert
    cleanup(); expect(al(view('adm', 'SRL-001', { fx: ['srrun'] }))).toBe(1);
    cleanup(); expect(view('rm', 'SRL-007').querySelector('[data-testid="sr-summary-next"]')!.textContent).toMatch(/send it for approval/); cleanup();
    expect(view('adm', 'SRL-007').querySelector('[data-testid="sr-summary-next"]')!.textContent).toMatch(/send it for approval/);   // nobody publishes a draft (RL-02)
  });
  it('[DT-06] the conditions are one card in the Logic tab and in the Proposal tab: lead sentence, numbered conditions, a foot with the effective logic and (Logic tab) the sources as soft Chips; side="right" does not change the default layout', () => {
    const l = view('adm', 'SRL-001', { tab: 'lg' }), cond = [...l.querySelectorAll('.odbody .sect')].find((x) => x.querySelector('.secth h2')?.textContent === 'Conditions')!;
    expect(cond.querySelector('.srcn .srlead.mut')!.textContent).toMatch(/must be true/); expect(cond.querySelectorAll('.srcn .sbsl .srnm').length).toBeGreaterThanOrEqual(2);
    const foot = cond.querySelector('.cf .srcf')!; expect(foot.querySelector('.sbexp > .mut')!.textContent).toBe('Effective logic'); expect(foot.querySelectorAll('.sbexp .chp.chp-sf.on').length).toBe(1);
    expect(foot.querySelector('.srcf-r > .mut')!.textContent).toBe('Needs data from'); expect(foot.querySelectorAll('.srcf-r .chp.chp-sf.on').length).toBeGreaterThanOrEqual(1);
    cleanup(); const r = view('adm', 'SRL-004', { tab: 'rv' }), lg = [...r.querySelectorAll('.odbody .sect')].find((x) => x.querySelector('.secth h2')?.textContent === 'Rule logic')!;
    expect(lg.querySelector('.srcn .sbsl')).not.toBeNull(); expect(lg.querySelector('.cf .srcf .sbexp .chp')).not.toBeNull(); expect(lg.querySelector('.srcf-r')).not.toBeNull();   // the very same card as in the Logic tab: one component, one set of classes (DT-06)
    const shape = (e: Element) => [...new Set([...e.querySelectorAll('.srcn, .srcn *, .cf, .cf *')].map((x) => x.className).filter((c) => typeof c === 'string' && c && !/\bnum\b/.test(c)))].sort().join('|'); expect(shape(lg)).toBe(shape(cond));
    expect(readFileSync('src/design-system/components/DetailLayout.tsx', 'utf8')).toMatch(/side = 'left'/);
  });
  it('[DT-07] the Proposal card: a read-only Wizard (status variant, no buttons) and the rows under a divider; no .sbstep list', () => {
    const r = view('adm', 'SRL-004', { tab: 'rv' }), card = [...r.querySelectorAll('.odbody .sect')].find((x) => x.querySelector('.secth h2')?.textContent === 'Proposal')!;
    expect(card.querySelector('.srps nav.wz.wz-status')).not.toBeNull(); expect(card.querySelectorAll('.srps .wz-s').length).toBe(4);   // Draft, Proposed, Approved, Published (RL-02) expect(card.querySelectorAll('.srps button').length).toBe(0); expect(card.querySelectorAll('.srps .wz-s[class*="cur"], .srps .wz-s.cur').length).toBe(1);
    expect(card.querySelector('.srpb .dr')).not.toBeNull(); expect(card.querySelector('.sbstep')).toBeNull();
  });
  it('[DT-08] the contents of the two frames are swapped: the rule identity in the wide card (.card.odp, sr-identity), the lifecycle in the panel (.c3l.card.cpanel, sr-summary)', () => {
    const c = view('adm', 'SRL-001'), id = c.querySelector('.c3m > .odp')!, pn = c.querySelector('.odside > .cpanel')!;
    expect(id.getAttribute('data-testid')).toBe('sr-identity'); expect(pn.getAttribute('data-testid')).toBe('sr-summary');
    expect(id.querySelector('h2')!.textContent).toBe('Idle cash > 30 days'); expect(pn.querySelector('h2')!.textContent).toBe('Active');
    expect(pn.querySelector('.odmk .btn')).not.toBeNull(); expect(id.querySelector('.btn')).toBeNull();   // the actions are with the lifecycle
    for (const k of ['sr-summary-name', 'sr-summary-status', 'sr-summary-result', 'sr-summary-next']) expect(pn.querySelector(`[data-testid="${k}"]`), k).not.toBeNull();
    expect(pn.querySelector('.c3sub')!.textContent).toBe('Rule status'); expect(c.textContent).not.toMatch(/Lifecycle/);   // the kicker of the status panel is Rule status, never Lifecycle (2.25)
  });
  it('[DT-09] Compare versions: the two versions on top, the changes as a table Object / Before / After under a divider, with the heading Changes', () => {
    const c = view('adm', 'SRL-004', { tab: 'vr', cmp: { a: 'v1', b: 'rev' } }), card = [...c.querySelectorAll('.odbody .sect')].find((x) => x.querySelector('.secth h2')?.textContent === 'Compare versions')!;
    expect(card.querySelectorAll('.srcm .fld select').length).toBe(2); expect(card.querySelector('.srcm-d h3.grpt')!.textContent).toBe('Changes');   // the group caption (GroupTitle), 2.29
    expect(card.querySelector('[data-testid="sr-diff-imp"]')!.textContent).toMatch(/^Customers matched today\d+\d+ \([+-]\d+\)$/);   // the last row: the customers each version matches today
    expect([...card.querySelectorAll('.srcm-d table th')].map((x) => x.textContent)).toEqual(['Object', 'Before', 'After']); expect(card.querySelectorAll('.srcm-d tbody tr').length).toBeGreaterThan(0);
    expect(card.querySelector('.sbdl')).toBeNull();   // the old list of changes is gone
    cleanup(); const same = view('adm', 'SRL-004', { tab: 'vr', cmp: { a: 'v1', b: 'v1' } }); expect([...same.querySelectorAll('.srcm-d p')].map((x) => x.textContent)).toEqual(['Choose two different versions.']);
  });
  it('[DT-15] the changes of a proposal (Proposal tab) are the table of Compare versions: Object, Before, After, and the customers each version matches today', () => {
    const c = view('adm', 'SRL-004', { tab: 'rv' }), card = [...c.querySelectorAll('.odbody .sect')].find((x) => x.querySelector('.secth h2')?.textContent === 'Changes in this version')!;
    expect(card).toBeTruthy(); expect(card.querySelector('.sbdl, ul')).toBeNull();   // no list any more
    expect(card.querySelector('.srcm-d > p.mut')!.textContent).toBe('Changes from v1 to v2');
    expect([...card.querySelectorAll('table th')].map((x) => x.textContent)).toEqual(['Object', 'Before', 'After']);
    const rows = [...card.querySelectorAll('tbody tr')].map((r) => [...r.querySelectorAll('td')].map((d) => d.textContent));
    expect(rows[0]).toEqual(['Conditions', 'AUM drop ≥ 7%', 'AUM drop ≥ 5%']); expect(rows.at(-1)![0]).toBe('Customers matched today'); expect(rows.at(-1)![2]).toMatch(/^\d+ \([+-]\d+\)$/);
  });
  it('[DT-10] the result of a rule is the Overview tab, not a drawer: no View result in the head or on the Overview, the whole result in a column on the page; the Proposal tab keeps its View result (a drawer)', () => {
    const o = view('adm', 'SRL-001'), res = o.querySelector('#srresinline')!;
    expect(res).not.toBeNull(); expect(res.querySelectorAll('.kpis.k5 .kpi').length).toBe(5); expect(res.querySelector('[role="tablist"], .dtabs')).not.toBeNull(); expect(res.querySelector('tr[data-srx]')).not.toBeNull();   // the customers are rows of a table (DT-12)
    expect([...o.querySelectorAll('button')].some((b) => /View result/.test(b.textContent ?? ''))).toBe(false);
    cleanup(); const head = render(<PrefsProvider><RuleDetailHead ctx={{ rules: srSeed(), role: 'adm', actor: 'Fikri Ramadhan', fx: () => false, d: D, lang: 'en' }} id="SRL-001" actions={{ onResult: noop, onBack: noop }} /></PrefsProvider>).container;
    expect([...head.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? b.textContent)).toEqual(['Back']);   // only the Back icon: no View result
    cleanup(); const p = view('adm', 'SRL-006', { tab: 'rv' }); expect([...p.querySelectorAll('.odbody button')].some((b) => /View result/.test(b.textContent ?? ''))).toBe(true);
  });
  it('[DT-11] the Branch Manager can reject a proposal of someone else from the lifecycle panel (it opens the Proposal tab, where the reason is asked); nobody else gets it', () => {
    const tabs: string[] = [], c = view('sup', 'SRL-004', { act: { onTab: (v: string) => { tabs.push(v); } } }), btn = () => [...c.querySelectorAll('[data-testid="sr-summary"] .odmk button')].map((b) => (b.textContent ?? '').replace(/^[a-z_]+(?=[A-Z])/, ''));
    expect(btn()).toEqual(['Reject', 'Approve']); fireEvent.click([...c.querySelectorAll('[data-testid="sr-summary"] .odmk button')].find((b) => /Reject/.test(b.textContent ?? ''))!); expect(tabs).toEqual(['rv']);
    cleanup(); const own = view('rm', 'SRL-007'); expect([...own.querySelectorAll('[data-testid="sr-summary"] .odmk button')].some((b) => /Reject/.test(b.textContent ?? ''))).toBe(false);
    cleanup(); expect([...view('adm', 'SRL-001').querySelectorAll('[data-testid="sr-summary"] .odmk button')].some((b) => /Reject/.test(b.textContent ?? ''))).toBe(false);   // a live rule has nothing to reject
    cleanup(); expect([...view('adm', 'SRL-004').querySelectorAll('[data-testid="sr-summary"] .odmk button')].some((b) => /Reject|Approve/.test(b.textContent ?? ''))).toBe(false);   // the Administrator does not decide
    cleanup(); expect([...view('sup', 'SRL-006').querySelectorAll('[data-testid="sr-summary"] .odmk button')].some((b) => /Reject|Approve/.test(b.textContent ?? ''))).toBe(false);   // nor does the proposer (RL-06)
  });
  it('[DT-12] the customers of the result on the Overview tab are a table with a button More information per row, which opens a drawer with why, the best recommendation and the rules met', () => {
    const o = view('adm', 'SRL-001'), tb = o.querySelector('#srresinline .tw table')!;
    expect([...tb.querySelectorAll('thead th')].map((x) => x.textContent!.trim())).toEqual(['Customer', 'Segment', 'Risk profile', 'Status', 'Action']);   // no column Values the rule read (owner decision 2026-11-03, 2.25)
    const rows = [...tb.querySelectorAll('tbody tr[data-srx]')]; expect(rows.length).toBe(5);   // the seed: five matching customers (two of the 19 and three of the added customers, 2.27)
    expect(tb.querySelector('tr.srx-d')).toBeNull(); expect(tb.querySelector('button[aria-expanded]')).toBeNull(); expect(o.querySelector('#srresinline .srres')).toBeNull(); expect(o.querySelector('#srresinline .rsc')).toBeNull();   // no rows that open, no cards, no source line
    expect(rows.map((r) => r.querySelector('td:last-child button')!.textContent)).toEqual(Array(5).fill('More information')); expect(o.querySelector('#srresinfo')).toBeNull();
    cleanup(); const d = view('adm', 'SRL-001', { info: 'CUS-0001' }).querySelector('#srresinfo')!;
    expect(d.querySelector('h2')!.textContent).toBe('Budi Santoso');   // transparent: the real name (DT-13)
    expect([...d.querySelectorAll('.srin > .card h2')].map((x) => x.textContent)).toEqual(['Why', 'Best recommendation']); expect(d.querySelectorAll('.srin > .card').length).toBe(2);   // two separate cards, one under the other (2.25)
    const rm = d.querySelector('.card table')!; expect([...rm.querySelectorAll('thead th')].map((x) => x.textContent)).toEqual(['Condition', 'Status', 'Why']);
    expect(rm.closest('.card')!.querySelector('h2')!.textContent).toBe('Rules met'); expect([...rm.querySelectorAll('tbody .bdg')].map((x) => x.textContent!.replace(/^[a-z_]+(?=[A-Z])/, ''))).toEqual(expect.arrayContaining(['Passed'])); expect(rm.querySelectorAll('tbody tr').length).toBeGreaterThanOrEqual(3);   // the group and its two conditions
  });
  it('[DT-13] the data is transparent for every role: real names, the RM and the amounts, also for the Administrator; there is no anonymisation (removed 2.29), not even with an old stored setting', () => {
    const names = (c: HTMLElement) => [...c.querySelectorAll('#srresinline tr[data-srx] td:first-child .fw6')].map((x) => x.textContent);
    const real = ['Budi Santoso', 'Agus Hartono', 'Andika Wibowo', 'Eka Maharani', 'Citra Wibowo'];
    const adm = view('adm', 'SRL-001'); expect(names(adm)).toEqual(real); expect(adm.querySelectorAll('#srresinline tr[data-srx] td:first-child .mut').length).toBe(5);   // the id and the RM
    expect(adm.textContent).not.toMatch(/anonymi[sz]ed|dianonim/i); cleanup();
    localStorage.setItem('kora.react.anondata', 'true');   // the key of the removed setting: ignored
    expect(names(view('adm', 'SRL-001'))).toEqual(real); localStorage.removeItem('kora.react.anondata');
    cleanup(); expect(names(view('rm', 'SRL-001')).length).toBeGreaterThan(0);   // an RM sees his own customers, with real names
    expect(existsSync('src/lib/anonData.ts') || existsSync('src/domain/rules/dummy.ts')).toBe(false);   // the setting and the fictional names are gone
  });
  it('[DT-13] Users & Roles has no Data privacy section and no anonymisation switch', () => {
    const o = render(<PrefsProvider><UsersView role="adm" rows={[]} issues={0} map={{}} sources={[]} canMap onView={noop} onMap={noop} cfg={false} noTeam={false} tsz="md" tab="users" ls={USERS_LIST0} onTab={noop} onField={noop} onQuery={noop} onClearQuery={noop} onFilters={noop} onPage={noop} onRpp={noop} onClear={noop} onRetry={noop} onRefresh={noop} /></PrefsProvider>).container;
    expect([...o.querySelectorAll('.anv-g h2')].map((x) => x.textContent)).not.toContain('Data privacy'); expect([...o.querySelectorAll('[role=tab]')].map((x) => x.textContent)).not.toContain('Data privacy'); expect(o.querySelector('#anon-sw')).toBeNull(); expect(o.textContent).not.toMatch(/Anonymise|anonymisation/i);
  });
  it('[DT-05] one implementation of the detail frame: Opportunity detail and Signal rule detail both use DetailLayout / DetailPanel / DetailSummary, and the rule detail has no layout CSS of its own', () => {
    for (const f of ['src/features/opportunities/OppDetailView.tsx', 'src/features/opportunities/OppDetailParts.tsx', 'src/features/customers/CustPanel.tsx', 'src/features/rules/RuleDetailView.tsx']) expect(readFileSync(f, 'utf8'), f).toMatch(/DetailLayout/);
    const rule = readFileSync('src/design-system/styles/56-rule-detail.css', 'utf8'); expect(rule).not.toMatch(/grid-template|display:grid|display:flex/);
    expect(readFileSync('src/features/design/PatternSections.tsx', 'utf8')).toMatch(/<DetailLayout panel=/);
  });
});
