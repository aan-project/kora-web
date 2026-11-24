// Rule guard DK-01 (owner decision 2026-11-11): adding or editing data is a form PAGE, never a drawer or a dialog with a form.
// The scanner reads src/features (not the Design page): a `<Drawer>` with two form controls or more and a Save / Add / Create / Update / Draft / Submit button is a finding unless it is in tools/dk01_allowlist.json
// (contextual actions of DK-04 and the conversions that are still waiting: none now: every conversion is done and only the two contextual actions stay; the list only shrinks).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PAGE_LAYOUT } from '../../../src/app/routeKey';
import { MD_KINDS } from '../../../src/domain/nav';
import { allCss, src } from './helpers';

type Allow = { file: string; title: string; reason: string; stage: string };
const allow = JSON.parse(readFileSync('tools/dk01_allowlist.json', 'utf8')) as Allow[];
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk('src/features').filter((f) => f.endsWith('.tsx') && !f.includes('/design/'));
const FIELD = /<(Input|Textarea|Select|DateField|MultiSelect|PhoneInput|RichSelect|SegmentedControl|GroupedNumberInput|PasswordInput|TagInput)\b/g;
const SAVE = /onSave\b|\.(save|add|create|submit|update|draft)'/;

function block(src: string, i: number): string {
  const re = /<Drawer[\s>]|<\/Drawer>/g; re.lastIndex = i; let d = 0;
  for (let m: RegExpExecArray | null; (m = re.exec(src));) { d += m[0][1] === '/' ? -1 : 1; if (!d) return src.slice(i, m.index + 9); }
  return src.slice(i);
}
const titleOf = (b: string): string => /title=\{?(?:fill\()?(?:t\()?'([^']+)'/.exec(b)?.[1] ?? /title=\{?([A-Za-z_.]+)/.exec(b)?.[1] ?? '?';
function found(): { file: string; title: string }[] {
  const out: { file: string; title: string }[] = [];
  for (const f of files) {
    const s = readFileSync(f, 'utf8');
    for (const m of s.matchAll(/<Drawer\b/g)) {
      const b = block(s, m.index!);
      if ((b.match(FIELD) || []).length >= 2 && SAVE.test(b)) out.push({ file: f.replace('src/features/', ''), title: titleOf(b) });
    }
  }
  return out;
}

describe('decisions: add and edit are form pages', () => {
  it('[DK-01] no drawer holds a form with a Save button, except the contextual actions (DK-04) and the conversions listed in tools/dk01_allowlist.json', () => {
    const bad = found().filter((x) => !allow.some((a) => a.file === x.file && a.title === x.title));
    expect(bad, 'a drawer with a form and a Save button: build a form page (DK-01) or, for a contextual action, add it to tools/dk01_allowlist.json with the reason').toEqual([]);
  });
  it('[DK-01] every entry of the allowlist is still a finding (the list only shrinks: remove an entry when its drawer is converted)', () => {
    const now = found();
    const stale = allow.filter((a) => !now.some((x) => x.file === a.file && x.title === a.title));
    expect(stale).toEqual([]);
  });
  it('[DK-01] every allowlist entry has a reason and a stage (keep, 1, 2, 3, 4)', () => {
    for (const a of allow) { expect(a.reason.length).toBeGreaterThan(10); expect(['keep', '1', '2', '3', '4']).toContain(a.stage); }
  });
});

const blocksOf = (re: RegExp): string[] => files.flatMap((f) => { const t = readFileSync(f, 'utf8'); return [...t.matchAll(/<Drawer\b/g)].map((m) => block(t, m.index!)).filter((b) => re.test(b)); });

// The other decisions: each is guarded by a structural check of the part of the app that carries it (the visual and behaviour checks are the existing rule tests named in the register).
describe('decisions: the one surface of each intent', () => {
  it('[DK-02] a flow with several steps is a stepper form page: Wizard exists and is never inside a drawer', () => {
    expect(src('src/design-system/components/Wizard.tsx')).toMatch(/onStep/); expect(blocksOf(/<Wizard\b/).filter((b) => !/id="tk-steps"/.test(b))).toEqual([]);   // the one exception: the Take Action drawer (DK-32)
  });
  it('[DK-32] the Take Action drawer is the one drawer with the vertical Wizard: size lg, three steps, Next becomes Confirm, errors turn the step red', () => {
    const d = src('src/features/opportunities/TakeDrawer.tsx'); expect(d).toContain('size="lg"'); expect(d).toContain('<Wizard id="tk-steps" variant="vertical"'); expect(d).toMatch(/t\('tk\.next'\)/); expect(d).toContain('firstBad'); expect(d).toContain('err: sh && bad(');
    expect(blocksOf(/<Wizard\b/).length).toBe(1);
  });
  it('[DK-03] changing one value is a control in place: the Switch is controlled and reports its change', () => { expect(src('src/design-system/components/Controls.tsx')).toMatch(/checked\?: boolean; onChange\?: \(v: boolean\) => void/); });
  it('[DK-04] a contextual action is a centred dialog or a drawer sm: the Drawer has the size sm and the dialog template exists', () => {
    expect(src('src/design-system/components/Drawer.tsx')).toMatch(/'sm'/); expect(src('src/design-system/components/Modal.tsx')).toMatch(/Dialog/);
  });
  it('[DK-05] a bulk action is a bulk bar in its own row above the table (the .bulk bar exists in the table kit)', () => { expect(allCss()).toMatch(/\.bulk\b/); });
  it('[DK-06] export is a drawer: the Export drawer is a Drawer', () => { expect(src('src/features/export/ExportDrawer.tsx')).toMatch(/<Drawer\b/); });
  it('[DK-07] settings are a page of cards: the Branding page is made of Cards with a footer', () => { expect(src('src/features/admin/BrandingView.tsx')).toMatch(/<Card\b[^>]*footer=|footer=\{/); });
  it('[DK-08] a list of records is the List pattern: every main list has the search combo and the standard Pagination', () => {
    for (const f of ['customers/CustListView', 'opportunities/OppListView', 'activities/ActListView', 'rules/RulesKitTable']) { const t = src(`src/features/${f}.tsx`); expect(t, f).toMatch(/<SearchBar\b/); expect(t, f).toMatch(/<Pagination\b/); }
  });
  it('[DK-09] one record in full is a detail page: the detail and editor pages declare the layout detail', () => { for (const k of ['oppd', 'custd', 'ruled', 'rulee', 'catalogd'] as const) expect(PAGE_LAYOUT[k], k).toBe('detail'); });
  it('[DK-10] a quick look is a read-only drawer: the read-only drawers of Users hold no form field', () => {
    const b = blocksOf(/title=\{u\.name\}/); expect(b.length).toBeGreaterThan(0); for (const x of b) expect(x.match(FIELD) || []).toEqual([]);
  });
  it('[DK-11] search, filter and columns are drawers of the size sm opened from the toolbar', () => { expect(src('src/features/shared/ColumnsDrawer.tsx')).toMatch(/size="sm"/); expect(src('src/features/customers/CustDrawers.tsx')).toMatch(/size="sm"/); });
  it('[DK-12] the history of events is the Activity log list (LogList)', () => { expect(src('src/features/log/LogList.tsx')).toMatch(/export function LogList/); });
  it('[DK-13] confirmations are centred dialogs by consequence (danger, confirm, warning)', () => { for (const k of ['danger', 'confirm', 'warning']) expect([...MD_KINDS]).toContain(k); });
  it('[DK-14] success is a toast and every data area has its empty and error state: the toast, the empty state and the error state exist', () => {
    expect(src('src/app/providers/ToastProvider.tsx')).toMatch(/useToast/); const st = src('src/design-system/components/States.tsx'); expect(st).toMatch(/EmptyState/); expect(st).toMatch(/ErrorState/);
  });
  it('[DK-15] every page declares ONE layout of the catalogue (the page layout table is exhaustive and holds only list or detail)', () => { const v = Object.values(PAGE_LAYOUT); expect(v.length).toBeGreaterThan(10); for (const x of v) expect(['list', 'detail']).toContain(x); });
  it('[DK-17] on a form page the card title is never the page title: every FormShell names its card (`cardTitle`) or its groups (`groups`), and none passes the page title', () => {
    const shells = files.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/<FormShell\b[\s\S]*?>/g)].map((m) => ({ f, tag: m[0] })));
    expect(shells.length).toBeGreaterThanOrEqual(5);   // 7 until 2026-11-20: the audience and brief forms of Marketing are gone
    for (const { f, tag } of shells) { expect(tag, f).toMatch(/cardTitle=|groups=|\.\.\.cols/); expect(tag, f).not.toMatch(/cardTitle=\{title\}/); }
    const fs = src('src/features/shared/FormShell.tsx'); expect(fs).not.toMatch(/<Card title=\{title\}/); expect(fs).toMatch(/aside/);
  });
  it('[DK-27] one rule for a form page: no page that goes through FormShell puts GroupTitle captions in a card or the buttons in a card footer, and FormShell keeps the buttons in the card of actions without a header', () => {
    for (const f of files.filter((x) => /\.tsx$/.test(x) && /<FormShell\b/.test(readFileSync(x, 'utf8')) && !x.endsWith('FormShell.tsx'))) { const s = readFileSync(f, 'utf8'); expect(s, f).not.toMatch(/<GroupTitle\b/); expect(s, f).not.toMatch(/<Card\b[^>]*\bfooter=/); }
    const fs = src('src/features/shared/FormShell.tsx'); expect(fs).toContain('<Card title="" body={<div className="stpa">{nav}</div>} />'); expect(fs).not.toMatch(/<Card[^>]*footer=/); expect(fs).toContain("kind=\"warning\"");
  });
  it('[DK-28] a step of a stepper form holds one or more cards: a group gives `cards` (each with its own title) or a `body` (one card titled like the step), and the steps are sections of one stack', () => {
    const fs = src('src/features/shared/FormShell.tsx');
    expect(fs).toContain('cards?: readonly FormCard[]'); expect(fs).toContain('g.cards ?? [{ title: g.title, body: g.body }]');
    expect(fs).toMatch(/<div className="sbstack">\{shown\.map\(\(g\) => <section key=\{g\.title\} id=\{vert \? 'fs-sec-'/); expect(fs).toContain('cardsOf(g).map((c) => <Card key={c.title}');
  });
  it('[DK-29] the card of actions stacks Back, the primary action and Cancel LAST: FormShell draws Cancel itself after the footer of the page, and no page puts its own Cancel in that footer', () => {
    const fs = src('src/features/shared/FormShell.tsx');
    const nav = fs.slice(fs.indexOf('const nav = ('), fs.indexOf('// DK-26'));
    expect(nav.indexOf("t('sn.back')")).toBeLessThan(nav.indexOf("t('sn.next')")); expect(nav.indexOf("t('sn.next')")).toBeLessThan(nav.indexOf('footer(leave)')); expect(nav.indexOf('footer(leave)')).toBeLessThan(nav.indexOf("t('fnd.cancel')"));
    for (const f of files.filter((x) => /\.tsx$/.test(x) && /<FormShell\b/.test(readFileSync(x, 'utf8')) && !x.endsWith('FormShell.tsx'))) expect(readFileSync(f, 'utf8'), f).not.toMatch(/footer=\{[^}]*label=\{t\('fnd\.cancel'\)\}/);
  });
  it('[DK-18] the problem report, the engagement request and the read-only brief are detail pages (two columns, the report three panels), not drawers', () => {
    for (const k of ['issuesd'] as const) expect(PAGE_LAYOUT[k], k).toBe('detail');
    const i = src('src/features/issues/IssuesPage.tsx'); expect(i).toMatch(/<DetailLayout panel=\{info\} third=\{hold\}>/); expect(i).not.toMatch(/function ReportDrawer/);   // 2.68: three panels as Customer 360 (the rule was amended, DK-18)
  });
  it('[DK-19] the toast is fixed at the bottom right', () => { expect(allCss()).toMatch(/\.toast\{position:fixed;right:24px;bottom:24px;/); });
  it('[DK-20] a field popover is fitted to the viewport when it opens', () => { const t = src('src/design-system/components/popoverHost.ts'); expect(t).toMatch(/useLayoutEffect/); expect(t).toMatch(/Math\.max\(M, Math\.min\(/); expect(t).toMatch(/top = f\.top - gap - h/); });   // owner approved 2026-11-13 (DS 2.81, FP-01): the fit is the placement of the fixed popover: inside the left and right edges, above the field when there is no room below
  it('[DK-16] tokens and existing components only: the guards for literals, grid and new components exist', () => {
    for (const f of ['tests/unit/grid4.test.ts', 'tests/unit/noShadowComponents.test.ts']) expect(() => readFileSync(f, 'utf8'), f).not.toThrow();
  });
});
