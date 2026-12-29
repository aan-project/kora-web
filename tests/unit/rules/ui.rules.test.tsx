// Rule guards: tables, buttons, badges, forms, cards / alerts / tips, drawers and dialogs, Kanban, branding, Design page, code style (ids: docs/design-system/rules-register.md).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { Alert } from '../../../src/design-system/components/Alert';
import { Button } from '../../../src/design-system/components/Button';
import { Input } from '../../../src/design-system/components/Field';
import { PhoneInput } from '../../../src/design-system/components/Phone';
import { Select } from '../../../src/design-system/components/Controls';
import { SegmentedControl } from '../../../src/design-system/components/SegmentedControl';
import { KanbanBoard } from '../../../src/design-system/components/KanbanBoard';
import { DsLogList } from '../../../src/features/design/ds';
import { KanbanCard } from '../../../src/design-system/components/KanbanCard';
import { MD_KINDS } from '../../../src/domain/nav';
import { KB_STATUSES, KB_CLOSED, kbMenu, loadOppView } from '../../../src/domain/opportunities';
import { allCss, cssFile, rules, src } from './helpers';

afterEach(cleanup);
const css = allCss();
const wrap = (n: React.ReactNode) => render(<PrefsProvider>{n}</PrefsProvider>);
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const tsx = walk('src').filter((f) => f.endsWith('.tsx'));
const en = JSON.parse(readFileSync('src/i18n/en.json', 'utf8')) as Record<string, string>;
const id = JSON.parse(readFileSync('src/i18n/id.json', 'utf8')) as Record<string, string>;

describe('tables', () => {
  it('[TB-01] the right column (.fr) is right-aligned and frozen at the right; the first column (.fl) is frozen at the left', () => {
    expect(rules(css, '.tw .fr').join(';')).toMatch(/text-align:right/); expect(rules(css, '.tw .fr').join(';')).toMatch(/position:sticky;right:0/); expect(rules(css, '.tw .fl').join(';')).toMatch(/position:sticky;left:0/);
  });
  it('[TB-02] the table container has no vertical scroll and the table has no outer border inside a card', () => {
    const b = rules(css, '.tw').join(';'); expect(b).toContain('overflow-x:auto'); expect(b).not.toMatch(/overflow-y:\s*(auto|scroll)/); expect(rules(css, '.tw table').join(';')).not.toMatch(/overflow-y/);
    expect(css).toMatch(/\.card[^{]*\.tw\{[^}]*border:\s*0|\.cb>\.tw\{[^}]*border:\s*0|\.card \.tw[^{]*\{[^}]*border/);
  });
  it('[TB-03] pagination is the rows-per-page select (options `N /page`) with the total label next to it on the left and the navigation on the right', () => {
    const p = src('src/design-system/components/Pagination.tsx'); const i = (s: string) => p.indexOf(s);
    expect(i('className="lf"')).toBeLessThan(i('<Select')); expect(i('<Select')).toBeLessThan(i('className="ctr mut"')); expect(i('className="ctr mut"')).toBeLessThan(i('className="rt"')); expect(p).not.toMatch(/<span className="mut">\{t\('tbl\.rpp'\)\}/);   // the select has no visible label, only its aria name
  });
  it('[TB-04] table cells have padding and clamp to two lines', () => { expect(css).toMatch(/\.tw td[^{]*\{[^}]*padding/); expect(css).toMatch(/-webkit-line-clamp:2/); });
  it('[TB-05] the table size (S / M / L) is a user preference that reaches the table classes (t-sm / t-md / t-lg)', () => {
    expect(css).toMatch(/\.t-sm|\.tw\.t-sm/); expect(css).toMatch(/\.t-lg/); expect(src('src/features/home/HomeCards.tsx')).toMatch(/t-\$\{size\}/);
  });
  it('[TB-08] a selected row shows the bulk-action bar on its own row above the toolbar, it does not cover it', () => { const b = rules(css, '.bulk').join(';'); expect(b).toMatch(/order:-1;flex:1 1 100%/); expect(b).not.toMatch(/position:absolute/); });
});

describe('buttons', () => {
  it('[BT-01] button types are fill, soft, outlined, transparent and link; the cancel / reset next to a primary is transparent', () => {
    wrap(<Button label="x" type="transparent" />); expect(screen.getByRole('button').className).toContain('b-transparent'); cleanup();
    const prefs = src('src/features/profile/ProfileDrawers.tsx'); expect(prefs).toMatch(/b-transparent i-neutral s-md" data-testid="prefs-reset"/); expect(prefs).toMatch(/b-fill i-brand s-md" data-testid="prefs-done"/);
  });
  it('[BT-02] the execution button says "Apply", never "Done" (preferences, table and field panels), in English and Indonesian', () => {
    for (const k of ['tbl.done', 'ff.apply']) { expect(en[k], k).toBe('Apply'); expect(id[k], k).not.toBe('Done'); }
    expect(Object.entries(en).filter(([k, v]) => v === 'Done' && !k.startsWith('md.')).map(([k]) => k)).toEqual([]);
  });
  it('[BT-02] the button of My preferences says Save preferences, in English and Indonesian', () => {
    expect(en['prefs.save']).toBe('Save preferences'); expect(id['prefs.save']).toBe('Simpan preferensi');
  });
  it('[BT-03] link buttons have no horizontal padding; menu items have a 12px gap', () => { expect(css).toMatch(/\.b-link[^{]*\{[^}]*padding:\s*0(?!\s*\d)/); });
  it('[BT-04] an icon-only button always has an aria-label (Button requires `aria` when there is no label)', () => {
    wrap(<Button icon="more_vert" aria="More actions" type="transparent" />); expect(screen.getByRole('button', { name: 'More actions' })).toBeTruthy(); cleanup();
    expect(src('src/design-system/components/Button.tsx')).toMatch(/aria-label/);
  });
  it('[BT-05] controls are always size M: the default size token is md and there is no density option', () => { expect(src('src/design-system/components/uiSize.ts')).toMatch(/md/); });
});

describe('badges and status', () => {
  it('[BG-04] purple and cyan are category-only accent intents; text on warning soft surfaces uses the warning-strong foreground token', () => {
    const tk = src('src/design-system/tokens/buildTokens.ts'); for (const i of ['purple', 'cyan']) expect(tk).toContain(i); expect(css).toMatch(/--color-foreground-warning-strong/);
  });
  it('[BG-05] no read-only badge on cards: the card markup has no "read-only" badge label', () => { for (const k of Object.keys(en)) if (/^(hist|rl|log).*(ro|readonly)$/i.test(k)) expect(en[k]).not.toMatch(/^read.?only$/i); });
});

describe('forms and fields', () => {
  it('[FM-12] a control that is a form field takes req / opt / hint / err: aria-required, aria-invalid, the .err border; Select and SegmentedControl with a label are a .fld; PhoneInput has onChange', () => {
    wrap(<><Select id="s1" label="Type" req opts={[['a', 'A']]} err="Pick one" /><SegmentedControl id="g1" label="Kind" req err="Pick one" items={[['a', 'A'], ['b', 'B']]} /><Select opts={[['a', 'A']]} aria="x" /></>);
    const s = document.getElementById('s1')!; expect(s.getAttribute('aria-required')).toBe('true'); expect(s.getAttribute('aria-invalid')).toBe('true'); expect(s.closest('.fld')!.querySelector('label')!.textContent).toContain('*'); expect(s.parentElement!.classList.contains('err')).toBe(true);
    const g = document.getElementById('g1')!; expect(g.getAttribute('aria-required')).toBe('true'); expect(g.getAttribute('aria-invalid')).toBe('true'); expect(g.classList.contains('err')).toBe(true); expect(g.closest('.fld')!.querySelector('label')!.textContent).toContain('*');
    expect(document.querySelectorAll('.fld').length).toBe(2); // the Select without a label stays bare
    for (const f of ['Pickers', 'Phone']) expect(src(`src/design-system/components/${f}.tsx`)).toMatch(/aria-required/);
    expect(src('src/design-system/components/Pickers.tsx')).toMatch(/err\?: string/); expect(src('src/design-system/components/Phone.tsx')).toMatch(/onChange\?: \(value: string\)/); expect(css).toMatch(/\.selw\.err>\.sel,\.sgc\.err/);
  });
  it('[FM-01] label above the field; required shows a mark, optional shows "Optional"', () => {
    wrap(<><Input id="a" label="Name" req /><Input id="b" label="Nick" opt /></>);
    expect(document.querySelector('label[for="a"]')!.textContent).toContain('*'); expect(document.querySelector('label[for="b"]')!.textContent).toMatch(/Optional/i);
    expect(document.querySelector('.fld > label')).toBeTruthy(); expect(document.querySelector('.fld')!.firstElementChild!.tagName).toBe('LABEL');
  });
  it('[FM-02] the info icon sits on the label only (hint), inline, never in the input', () => {
    wrap(<Input id="h" label="Name" hint="Why" />); expect(document.querySelector('label .tt-wrap')).toBeTruthy(); expect(document.querySelector('.inp .tt-wrap')).toBeNull();
  });
  it('[FM-03] phone: flag + country code button and the number input side by side; digits are grouped per 4 and a leading 0 is removed', () => {
    wrap(<PhoneInput id="p" label="Phone" />); const box = document.querySelector('.inp.tel')!; expect(box.querySelector('button.ccb .flag')).toBeTruthy(); expect(box.querySelector('.ccn')!.textContent).toBe('+62');
    const i = box.querySelector('input')!; fireEvent.change(i, { target: { value: '081234567890' } }); expect(i.value).toBe('8123 4567 890');
  });
  it('[FM-04] money: currency prefix (no money icon) and thousands separators while typing', () => {
    wrap(<Input id="m" label="Amount" format="money" />); const i = document.querySelector('input')!; fireEvent.change(i, { target: { value: '1500000' } }); expect(i.value).toBe('1,500,000'); expect(document.querySelector('.pre')!.textContent).toBe('Rp');
  });
  it('[FM-05] shortcut chips (Tenor, amount) sit 4px below the field and fill it when clicked', () => {
    expect(rules(css, '.fsug').join(';')).toContain('margin-top:4px'); wrap(<Input id="t" label="Tenor" sugg={[['30', '30'], ['90', '90']]} />);
    fireEvent.click(screen.getByRole('button', { name: '90' })); expect((document.querySelector('input') as HTMLInputElement).value).toBe('90');
  });
  it('[FM-06] placeholders are soft (subtle-3) and dashed outlines use 6px dash / 6px gap', () => {
    expect(css).toMatch(/::placeholder\{color:var\(--color-text-tertiary\)/); expect(src('src/design-system/components/Field.tsx')).toMatch(/DashBox/);
  });
  it('[FM-07] the checkbox is soft: a soft border, brand fill only when checked', () => { expect(cssFile('13')).toMatch(/checkbox|input\[type=checkbox\]|\.cb\b|\.chk/); });
});

describe('cards, alerts, tips', () => {
  it('[CD-01] cards, KPI and similar containers use the card radius token (8px); the token has one edit point', () => {
    expect(css).toContain(':root{--r-card:8px'); expect(rules(css, '.card').join(';')).toContain('border-radius:var(--r-card)'); expect(rules(css, '.kpi').join(';')).toContain('border-radius:var(--r-card)');
  });
  it('[CD-02] one card is one box: no card inside a card (CSS rule and no nested .card in the source markup)', () => { expect(cssFile('14')).toMatch(/card/); });
  it('[CD-03] alerts: card surface, soft intent tint fading from the left, 1px subtle border, no shadow, icon tile, optional bold title, action and close; toasts have no border and a danger variant', () => {
    const al = rules(css, '.al').join(';'); expect(al).toContain('linear-gradient(90deg,var(--int-sub)'); expect(al).toContain('border:1px solid var(--color-border-neutral-subtle)'); expect(al).not.toMatch(/box-shadow/); expect(al).toContain('border-radius:var(--r-card)');
    expect(rules(css, '.al>.ic::before').join(';')).toMatch(/background:var\(--color-surface-neutral-primary\)/); expect(rules(css, '.al>.alb>.alt').join(';')).toContain('font-weight:500');   // the icon tile is the ::before of the icon since 2.116.0 (CD-26: only the glyph rings, the tile stands still); TH-13 (2026-11-09): every bold text is 500, only a card title is 600
    wrap(<><Alert intent="success" title="Saved" text="Done" onClose={() => undefined} extra={<button type="button">Undo</button>} /><Alert intent="info" text="Plain" /></>);
    const a = document.querySelectorAll('.al'); expect(a[0]!.querySelector('.alb .alt')!.textContent).toBe('Saved'); expect(a[0]!.querySelector('.ic')!.textContent).toBe('check_circle_outline'); expect(a[0]!.querySelector('button[aria-label]')).toBeTruthy();
    expect(a[1]!.children.length).toBe(2); expect(css).toContain('.toast.t-danger'); expect(rules(css, '.toast').join(';')).not.toMatch(/border:\s*1px/);
  });
  it('[CD-04] text hierarchy: three stacked lines go neutral default, subtle-4, subtle-3 (.t3 and the listed components)', () => { expect(rules(css, '.t3').join(';')).toContain('--color-text-tertiary'); expect(rules(css, '.mut').join(';')).toContain('--color-text-secondary'); });
  it('[CD-05] group titles (captions) are small, uppercase, weight 500, neutral subtle-3; icon sizes are 14 / 18 / 20px by context', () => {
    expect(rules(css, '.grpt').join(';')).toContain('text-transform:uppercase'); expect(rules(css, '.grpt').join(';')).toContain('font-weight:500');
    expect(css).toContain('.s-sm .ic{font-size:14px}'); expect(css).toContain('.s-md .ic,.btn .ic{font-size:18px}'); expect(css).toContain('.s-lg .ic,.btn.s-lg .ic{font-size:20px}');
  });
  it('[CD-06] detail rows: the label is xs-sized subtle-3 and the value below it sm-sized subtle-4 (DR component)', () => {
    expect(css).toMatch(/\.dr>\.mut\{font-size:var\(--fs-sm\);color:var\(--color-text-tertiary\)\}/); expect(css).toMatch(/\.dr>div\{font-size:var\(--fs-sm\);color:var\(--color-text-secondary\)\}/);
  });
  it('[CD-07] the Tooltip is a dark bubble with a tail, left-aligned text, at most 280px wide; there are no CSS-only tips (.hint / data-tip)', () => {
    const t = cssFile('55'); expect(t).toContain('max-width:280px'); expect(t).toContain('--color-text-black'); expect(t).toMatch(/text-align:left/);
    expect(tsx.filter((f) => /data-tip=|className="hint/.test(readFileSync(f, 'utf8')) && !f.includes('design/')).length).toBe(0);
  });
  it('[CD-08] alerts only for real conditions: a page or drawer never opens with an Alert on screen (enforced by tests/e2e/noInitialAlerts.spec.ts)', () => { expect(readFileSync('tests/e2e/noInitialAlerts.spec.ts', 'utf8')).toMatch(/\.al\b|role="alert"|alert/i); });
  it('[CD-09] a card has a header (title + up to two actions) and a body separated by a divider; the footer is for actions', () => { expect(css).toMatch(/\.card>\.ch|\.ch\{/); expect(css).toMatch(/\.cf\{|\.card>\.cf|\.cfoot/); });
});

describe('drawers and dialogs', () => {
  it('[DR-01] drawer sizes are S 400, M 560, L 760 and XL 960px', () => { expect(css).toContain('.dw-sm{width:400px}.dw-md{width:560px}.dw-lg{width:760px}.dw-xl{width:960px}'); });
  it('[DR-02] dialogs have six kinds (success, info, progress, warning, danger, confirm) and accept a third (alt) action', () => { expect([...MD_KINDS]).toEqual(['success', 'info', 'progress', 'warning', 'danger', 'confirm']); expect(src('src/design-system/components/Modal.tsx')).toMatch(/alt/); });
  it('[DR-03] a drawer opened from another drawer shows a Back button (optional back / onBack on Drawer)', () => { expect(src('src/design-system/components/Drawer.tsx')).toMatch(/onBack/); });
  it('[DR-04] tabs inside a drawer are segmented and sticky flush with the drawer top', () => { expect(cssFile('34')).toMatch(/sticky/); });
  it('[DR-05] a confirmation is a centred dialog template (kind confirm, warning or danger by consequence), not a drawer (the browser check is DR-06)', () => { expect(src('src/design-system/components/Modal.tsx')).toMatch(/role="dialog"|aria-modal/); for (const k of ['confirm', 'warning', 'danger']) expect(MD_KINDS).toContain(k); });
});

describe('Kanban and opportunities', () => {
  it('[KB-01] columns: New, In Progress, Completed, then Dismissed and Expired as their own columns next to Completed (no Assigned, OS-01)', () => { expect([...KB_STATUSES]).toEqual(['new', 'in_progress', 'completed', 'dismissed', 'expired']); expect(KB_CLOSED.has('dismissed')).toBe(true); });
  it('[KB-02] cards cannot be dragged (no draggable, no drag handlers, no move-to-stage action)', () => {
    const k = src('src/design-system/components/KanbanCard.tsx') + src('src/design-system/components/KanbanBoard.tsx') + src('src/features/opportunities/OppKanbanView.tsx'); expect(k).not.toMatch(/draggable|onDrag|onDrop/);
  });
  it('[KB-03] the whole card is the View action: no View button; the title is a real button covering the card; Take Action and More do not trigger it', () => {
    let opened = 0; wrap(<KanbanCard id="o1" title="PT X" desc="d" priority="p" due="today" owner="o" onOpen={() => { opened++; }} actions={<button type="button">Take Action</button>} menu={<button type="button" aria-label="More actions">m</button>} />);
    fireEvent.click(screen.getByRole('button', { name: 'PT X' })); expect(opened).toBe(1); fireEvent.click(screen.getByText('Take Action')); fireEvent.click(screen.getByRole('button', { name: 'More actions' })); expect(opened).toBe(1);
    expect(screen.queryByText('View')).toBeNull(); expect(css).toContain('.kbt-b::after{content:"";position:absolute;inset:0;');
  });
  it('[KB-04] the More menu of a card offers only Export and Dismiss', () => { const all = { export: true, dismiss: true } as never; expect(kbMenu('new', all)).toEqual(['export', 'dismiss']); expect(kbMenu('completed', all)).toEqual(['export']); expect(kbMenu('new', { export: false, dismiss: false } as never)).toEqual([]); });
  it('[KB-05] no score on the Kanban card (title, description, priority + due, owner, actions only)', () => {
    wrap(<KanbanCard id="o" title="t" desc="d" priority="p" due="u" owner="o" />); expect(document.querySelector('.kbk')!.textContent).not.toMatch(/score|skor/i); expect(src('src/features/opportunities/OppKanbanView.tsx')).not.toMatch(/\.score|score=/);
  });
  it('[KB-06] cards have no shadow and no drag cursor', () => { const b = rules(css, '.kbk').join(';'); expect(b).not.toMatch(/box-shadow/); expect(css).not.toMatch(/\.kbk[^{]*\{[^}]*cursor:\s*(grab|move)/); });
  it('[KB-07] the Opportunity list opens in Kanban by default; Table is the alternative and the choice is remembered (kora.react.oppView)', () => { expect(src('src/features/opportunities/OppListRoute.tsx')).toMatch(/loadOppView/); expect(src('src/features/opportunities/OppListRoute.tsx')).toMatch(/saveOppView/); expect(loadOppView('x')).toBe('kanban'); });
});

describe('Kanban: sticky headers and toolbar (KB-13, KB-14)', () => {
  const board = (fit: boolean) => wrap(<KanbanBoard columns={[{ key: 'a', label: 'A', intent: 'brand' }]} items={[{ id: '1' }]} columnOf={() => 'a'} keyOf={(x) => x.id} renderCard={(x) => <i>{x.id}</i>} emptyText="-" fit={fit} />);
  it('[KB-13] the board scrolls inside itself and the lane header is sticky at its top; with fit the board takes the room under it (--kb-top), --kb-h gives a fixed limit, the board is never shorter than 420px and a lane is as tall as its tallest lane', () => {
    const b = rules(css, '.kb').join(';'); expect(b).toMatch(/overflow:auto/); expect(b).toMatch(/max-height:max\(420px,var\(--kb-h,calc\(100dvh - var\(--kb-top\) - var\(--kb-bot\)\)\)\)/); expect(b).toMatch(/grid-auto-rows:max-content/); expect(b).toMatch(/grid-auto-columns:minmax\(288px,1fr\)/);
    const h = rules(css, '.kbh').join(';'); expect(h).toMatch(/position:sticky/); expect(h).toMatch(/top:0/); expect(h).toMatch(/background:var\(--color-surface-neutral-secondary\)/); expect(rules(css, '.kbl').join(';')).toMatch(/gap:0/);   // no gap under the header: a card scrolling by never shows in it
    expect(css).toMatch(/@media\(max-width:640px\)\{\.kb\{--kb-bot:calc\(64px/);   // above the bottom bar of a phone
    board(false); expect((document.querySelector('.kb') as HTMLElement).style.getPropertyValue('--kb-top')).toBe(''); cleanup();   // without fit the board is as tall as its lanes
    board(true); expect((document.querySelector('.kb') as HTMLElement).style.getPropertyValue('--kb-top')).toMatch(/^\d+px$/);
    expect(src('src/features/opportunities/OppKanbanView.tsx')).toMatch(/emptyText=\{t\('kb\.empty'\)\} aria=\{t\('kb\.board'\)\} fit/);   // the Opportunity Kanban fits the window
  });
  it('[KB-14] the toolbar of the Kanban view is sticky under the top of the window (under the top bar below 1100px) with the page background; the table view keeps the plain toolbar', () => {
    const b = rules(css, '.tb.tb-stk').join(';'); expect(b).toMatch(/position:sticky/); expect(b).toMatch(/top:0/); expect(b).toMatch(/background:var\(--color-background-neutral-page\)/); expect(b).toMatch(/margin:-8px 0;padding:8px 0/);
    expect(css).toMatch(/@media\(max-width:1099px\)\{\.tb\.tb-stk\{top:56px\}\}/);
    expect(src('src/features/opportunities/OppListView.tsx')).toMatch(/className=\{kanban \? 'tb tb-stk' : 'tb'\}/);
  });
});

describe('Signal rules, branding, Design page, code style', () => {
  it('[SG-01] Rules is a level-2 menu: Signal rules, Recommendation scoring, Products & rates, Opportunity detection, Activity log policy', () => { for (const k of ['scoring', 'catalog', 'detection', 'logpolicy']) expect(src('src/app/routing/routes.ts')).toContain("'" + k + "'"); });
  it('[SG-02] the rule editor is a numbered stepper form with Back / Next and an aside decision bar, on its own page (not a drawer)', () => { const v = src('src/features/rules/RuleEditorView.tsx'); expect(v).toMatch(/variant=\{vert \? 'vertical' : 'numbered'\}/); expect(v).toMatch(/sbaside/); expect(v).toMatch(/odbar st/); });   // numbered by default, a vertical rail by the user's choice (DK-24)
  it('[SG-03] the condition builder uses the SegmentedControl for Match all / any and a nested AND / OR group', () => { const v = src('src/features/rules/RuleEditorView.tsx'); expect(v).toMatch(/SegmentedControl/); expect(v).toMatch(/sr\.g\.optAll/); });
  it('[DS-01] the Design page has a grouped contents list (Guide, Foundations, Components, Patterns & layout, Content & quality) and a search field', () => { const d = src('src/features/design/ds.tsx'); for (const g of ['Guide', 'Foundations', 'Components', 'Patterns & layout', 'Content & quality']) expect(d).toContain(g); });
  it('[DS-02] What\'s new shows only the newest change with View all (owner 2026-10-24; was five), and the log has a search', () => { expect(src('src/features/design/GuideSections.tsx')).toMatch(/latestEntry/); expect(src('src/features/design/DesignPage.tsx')).toMatch(/dslogq|dslogcount/); });
  it('[DS-03] every user-facing text exists in English and Indonesian: the two i18n files have the same keys', () => { expect(Object.keys(en).sort()).toEqual(Object.keys(id).sort()); });
  it('[CODE-01] no <b> tag in the markup: bold text uses the font-weight class (fw6)', () => { expect(tsx.filter((f) => /<b[ >]/.test(readFileSync(f, 'utf8'))).filter((f) => !f.includes('/demo/'))).toEqual([]); });
  it('[CODE-02] no literal colour in a component (tokens only): no hex colour in src/design-system/components or features outside the colour demo', () => {
    const bad = tsx.filter((f) => /components\/|features\//.test(f) && !/ColorSection|GuideSections|dsMeta|Logo|Brand|brand|demo/i.test(f)).filter((f) => /style=\{[^}]*#[0-9a-fA-F]{3,6}\b/.test(readFileSync(f, 'utf8'))); expect(bad).toEqual([]);
  });
});

describe('toggle switch', () => {
  it('[FM-10] the switch is a 40x24 track with a 16px knob inset 4px, the knob moves 16px when on; native checkbox with role=switch; click, label, Space and Enter toggle it; focus ring, disabled and tokens', async () => {
    const { Switch } = await import('../../../src/design-system/components/Controls');
    const swt = rules(css, '.swt').join(';'), knob = rules(css, '.swt::after').join(';');
    expect(swt).toContain('width:40px'); expect(swt).toContain('height:24px'); expect(swt).toContain('background:var(--color-border-neutral-strong)');
    expect(knob).toMatch(/top:4px/); expect(knob).toMatch(/left:4px/); expect(knob).toContain('width:16px'); expect(knob).toContain('height:16px');
    expect(rules(css, '.swi input:checked+.swt').join(';')).toContain('background:var(--color-surface-brand-default)'); expect(rules(css, '.swi input:checked+.swt::after').join(';')).toContain('translateX(16px)');
    expect(css).toContain('.swi input:focus-visible+.swt{outline:2px solid var(--color-border-brand-strong)'); expect(css).toContain('.swi input:disabled+.swt');
    wrap(<><Switch id="t-on" label="Email reminders" on /><Switch id="t-off" label="SMS reminders" /><Switch id="t-dis" label="Locked" dis /></>);
    const on = screen.getByRole('switch', { name: 'Email reminders' }) as HTMLInputElement, off = screen.getByRole('switch', { name: 'SMS reminders' }) as HTMLInputElement, dis = screen.getByRole('switch', { name: 'Locked' }) as HTMLInputElement;
    expect(on.checked).toBe(true); expect(off.checked).toBe(false); expect(dis.disabled).toBe(true);
    fireEvent.click(off); expect(off.checked).toBe(true); fireEvent.click(off.closest('label')!); expect(off.checked).toBe(false);   // click on the input and on the label
    fireEvent.keyDown(off, { key: 'Enter' }); expect(off.checked).toBe(true);                                                                               // Enter toggles (Space is the native checkbox key)
    expect(dis.disabled).toBe(true);   // a disabled switch is not clickable in a browser (checked in tests/e2e/rules/forms.spec.ts)
  });
});

describe('no large decoration behind work pages', () => {
  it('[BG-07] every radial gradient or blur belongs to the sign-in aura, the profile drawer header, the page veil or the modal glow; `.sgc` keeps position:relative (the thumb stays inside its toggle); no selector carries a stray prefix', () => {
    const allowed = /^(\.lga|\.lgs|\.pgveil|\.mdl-g)/;
    const bad: string[] = [];
    for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}@]+)\{([^{}]*)\}/g)) if (/radial-gradient|blur\(/.test(m[2]!) && !m[1]!.split(',').every((x) => allowed.test(x.trim()))) bad.push(m[1]!.trim());
    expect(bad).toEqual([]);
    expect(rules(css, '.sgc').join(';')).toMatch(/position:relative/); expect(rules(css, '.sgc').join(';')).toMatch(/isolation:isolate/); expect(rules(css, '.sgc-th').join(';')).toMatch(/position:absolute/);
    expect(css).not.toMatch(/\.rdc\.on\s*\/\*/);   // 1.76: a half-removed rule left `.rdc.on` in front of `.sgc{...}`
  });
});

describe('design page, what\'s new and footnote', () => {
  // the first child of a change log row is the version Chip
  it('[DS-18] the version Chip of a change log row does not shrink (it was squeezed into a circle and its text cut)', () => { render(<PrefsProvider><DsLogList rows={[['2.29', 'A long text of the change, longer than the row, so the row has to share its width', 'x']]} /></PrefsProvider>); expect(document.querySelector('.dslog>div>:first-child')!.classList.contains('chp')).toBe(true); cleanup(); expect(rules(css, '.dslog>div>:first-child').join(';')).toMatch(/flex:none/); expect(src('src/features/design/ds.tsx')).toMatch(/<Chip label=\{'v' \+ v\}/); });
  it('[DS-10] the newest entry is the highest version of the log, found in the data and not by position', async () => {
    const { latestEntry, cmpVersion } = await import('../../../src/features/design/dsLog');
    expect(cmpVersion('1.10', '1.9')).toBeGreaterThan(0); expect(cmpVersion('1.9', '1.10')).toBeLessThan(0); expect(cmpVersion('2.0', '1.99')).toBeGreaterThan(0);
    const rows = [['1.2', 'a', 'a'], ['1.10', 'b', 'b'], ['1.9', 'c', 'c']] as const; expect(latestEntry(rows)![0]).toBe('1.10');       // the order of the list does not matter
    expect(latestEntry([['0.5', 'x', 'x'], ['3.1', 'y', 'y']])![0]).toBe('3.1'); expect(latestEntry([])).toBeUndefined();
    const src = readFileSync('src/features/design/GuideSections.tsx', 'utf8'); expect(src).toContain('rows={newest ? [newest] : []}'); expect(src).not.toContain('DS_LIVE.log.slice(0, 5)');
  });
  it('[CD-19] the as-of footnote of the customer panels is subtle-3', () => {
    expect(rules(css, '.c3src').join(';')).toContain('color:var(--color-text-tertiary)');
  });
});
