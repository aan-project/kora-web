// Rule guards: the one badge (BD-01 to BD-07, CL-04; owner decision 2026-10-26, docs/badge-unify-audit.md). Browser checks are in tests/e2e/rules/badge.spec.ts.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { Badge } from '../../../src/design-system/components/Badge';
import { AStBadge, BStBadge, CStBadge, OutBadge, PriBadge, SegBadge, StBadge } from '../../../src/design-system/components/DomainBadges';
import { BADGE_MAP, badgeFor } from '../../../src/domain/badgeIcons';
import { ASTS, BSI, CST, OUT_I, PRI, ROLE_I, SEGI, STS, CONF_I } from '../../../src/domain/badgeMaps';
import { SR_SI } from '../../../src/domain/rules/list';
import { SR_RI } from '../../../src/domain/rules/validate';
import { buildTokens } from '../../../src/design-system/tokens/buildTokens';
import { allCss, src } from './helpers';

afterEach(cleanup);
const css = allCss();
const wrap = (n: React.ReactNode) => render(<PrefsProvider>{n}</PrefsProvider>);
type MapJson = { domains: { id: string; values: { value: string; intent: string; alias?: string }[] }[] };
const json = JSON.parse(readFileSync('docs/badge-icon-map.json', 'utf8')) as MapJson;
const camel = (s: string) => s.split('-').map((x, i) => (i ? x[0]!.toUpperCase() + x.slice(1) : x)).join('');

// WCAG 2 contrast from the real tokens (light = the :root block, dark = the dark block over it)
const tk = buildTokens(), di = tk.indexOf('[data-theme="dark"]'), LIGHT = tk.slice(0, di), DARK = tk.slice(di);
const tok = (mode: 'light' | 'dark', k: string) => (new RegExp(`--${k}:(#[0-9a-fA-F]{6});`).exec(mode === 'dark' ? DARK : '') ?? new RegExp(`--${k}:(#[0-9a-fA-F]{6});`).exec(LIGHT))![1]!;
const lum = (h: string) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!; };
const ratio = (a: string, b: string) => { const x = lum(a), y = lum(b); return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100; };
const INTENTS = ['brand', 'success', 'warning', 'danger', 'info', 'neutral', 'purple', 'cyan'] as const;
/** The text and icon token of the unified badge in a mode: the CSS rules of 04-tabs-badge.css decide (BD-04). */
const fgToken = (mode: 'light' | 'dark', i: string) => (i === 'neutral' ? 'color-text-secondary' : mode === 'light' && ['success', 'danger', 'info'].includes(i) ? `color-surface-${i}-strong-2` : `color-foreground-${i}-strong`);
const bgToken = (i: string) => (i === 'neutral' ? 'color-surface-neutral-secondary' : `color-surface-${i}-subtle-1`);

describe('the one badge', () => {
  it('[BD-01] a soft rectangle with the radius token, one size, no pill, no dot, no fill, no outline, no animation', () => {
    expect(css).toMatch(/--r-badge:8px/);
    const rule = /\.bdg\.bdg-u\{[^}]*\}/.exec(css)![0];
    expect(rule).toContain('border-radius:var(--r-badge)'); expect(rule).toContain('height:20px'); expect(rule).not.toMatch(/animation|999px|box-shadow|border:/);
    expect(src('src/design-system/components/Badge.tsx')).not.toMatch(/t-fill|b-outlined|t-outline/); expect(css).not.toMatch(/\.bdg\.t-fill|\.bdg\.t-outline/);
    wrap(<Badge label="VIP" intent="brand" />);
    const b = document.querySelector('.bdg')!; expect(b.className).toContain('t-soft'); expect(b.className).toContain('bdg-u'); expect(b.className).not.toMatch(/\bs-(sm|md|lg)\b/); expect(b.className).not.toMatch(/dbg|live/);
  });
  it('[BD-02] a badge never has an icon: there is no icon or noIcon prop (it does not compile) and no wrapper draws one (owner decision 2026-11-18)', () => {
    wrap(<Badge label="A" />);
    const a = document.querySelector('.bdg') as HTMLElement; expect(a.querySelector('.ic')).toBeNull(); expect(a.querySelector('[data-ic]')).toBeNull(); expect(a.className).not.toContain('bdg-ni'); expect(a.textContent).toBe('A'); expect(a.firstElementChild!.className).toBe('bdg-t');
    // @ts-expect-error the icon variant is gone
    wrap(<Badge label="C" icon="x" />);
    // @ts-expect-error noIcon is gone too: every badge is without an icon
    wrap(<Badge label="D" noIcon />);
    cleanup(); wrap(<><PriBadge pri="high" /><StBadge st="new" /><AStBadge st="open" /><BStBadge st="draft" /><OutBadge k="converted" /><SegBadge seg="Mass" /><CStBadge st="active" /></>);
    const all = Array.from(document.querySelectorAll('.bdg')); expect(all.length).toBe(7); for (const x of all) { expect(x.className).toContain('bdg-u'); expect(x.querySelector('.ic')).toBeNull(); expect(x.querySelector('[data-ic]')).toBeNull(); }
    expect(document.querySelectorAll('.dbg').length).toBe(0);
    expect(css).not.toMatch(/\.bdg-u \.ic|\.bdg-ni|data-ic(?!ons)/); expect(src('src/design-system/components/Badge.tsx')).not.toMatch(/iconClass|data-ic|noIcon/);
  });
  it('[BD-03] the central map has every value of docs/badge-icon-map.json with its intent and no icon, and the wrappers read it', () => {
    for (const d of json.domains) {
      const m = BADGE_MAP[camel(d.id) as keyof typeof BADGE_MAP]; expect(m, d.id).toBeTruthy();
      expect(Object.keys(m).sort(), d.id).toEqual(d.values.map((v) => v.value).sort());
      for (const v of d.values) { expect(m[v.value]!.intent, `${d.id}.${v.value}`).toBe(v.intent); expect(m[v.value], `${d.id}.${v.value}`).not.toHaveProperty('icon'); expect(v, `${d.id}.${v.value}`).not.toHaveProperty('icon'); }
    }
    expect(json.domains.some((d) => d.id === 'no-icon')).toBe(false);
    const n = json.domains.reduce((s, d) => s + d.values.length, 0); expect(n).toBeGreaterThan(140);
    expect(badgeFor('priority', 'high')).toEqual({ intent: 'danger' });
    // the intents equal the colour maps that were there before
    const eq = (dom: keyof typeof BADGE_MAP, m: Record<string, string>) => { for (const [k, v] of Object.entries(m)) expect(BADGE_MAP[dom][k]?.intent, `${dom}.${k}`).toBe(v); };
    eq('oppStatus', Object.fromEntries(Object.entries(STS).map(([k, v]) => [k, v[0]]))); eq('actStatus', Object.fromEntries(Object.entries(ASTS).map(([k, v]) => [k, v[0]]))); eq('briefStatus', BSI); eq('personStatus', CST); eq('outcome', OUT_I); eq('segment', SEGI); eq('priority', PRI);
    eq('confidence', CONF_I); eq('role', ROLE_I); eq('ruleStatus', SR_SI); eq('ruleReady', SR_RI);
    expect(src('src/design-system/components/DomainBadges.tsx')).toMatch(/badgeFor/); expect(src('src/design-system/components/DomainBadges.tsx')).not.toMatch(/intent="(brand|success|warning|danger|info|neutral|purple|cyan)"/);
  });
  it('[BD-04] text: surface-strong-2 for success, danger and info in light, strong for the others; 4.5:1 or more everywhere except the written exception CL-04', () => {
    for (const i of ['success', 'danger', 'info']) { expect(css).toContain(`.bdg.bdg-u.i-${i}{--int-fg:var(--color-surface-${i}-strong-2)}`); expect(css).toContain(`[data-theme="dark"] .bdg.bdg-u.i-${i}{--int-fg:var(--color-foreground-${i}-strong)}`); }
    const table: string[] = [];
    for (const mode of ['light', 'dark'] as const) for (const i of INTENTS) {
      const r = ratio(tok(mode, bgToken(i)), tok(mode, fgToken(mode, i))); table.push(`${mode} ${i} ${r}`);
      if (mode === 'light' && i === 'warning') continue;   // CL-04
      expect(r, `${mode} ${i}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(table.length).toBe(16);
  });
  it('[CL-04] the warning badge in light is 1.92:1 (known and accepted by the owner), and no token reaches 3:1 on that background', () => {
    const bg = tok('light', 'color-surface-warning-subtle-1');
    expect(ratio(bg, tok('light', 'color-foreground-warning-strong'))).toBe(1.92);
    const all = [...LIGHT.matchAll(/--([\w-]*warning[\w-]*):(#[0-9a-fA-F]{6});/g)].filter(([, k]) => !/subtle|^color-icon-/.test(k!)).map(([, k, v]) => [k, ratio(bg, v!)] as const);
    expect(Math.max(...all.map((x) => x[1])), 'a warning token that reaches 3:1 now exists: ask the owner about CL-04').toBeLessThan(3);
    expect(css).not.toMatch(/\.bdg\.bdg-u\.i-warning\{--int-fg:var\(--color-surface/);   // the badge keeps `.i-warning.t-soft`, never a lowered threshold
  });
  it('[BD-08] the data confidence badge is success (High), warning (Medium) and danger (Low), without an icon', () => {
    expect(['high', 'medium', 'low'].map((k) => badgeFor('confidence', k))).toEqual([{ intent: 'success' }, { intent: 'warning' }, { intent: 'danger' }]);
  });
  it('[BD-06] the risk profile has one colour per level of the scale (info, success, warning, danger), the channel is brand', () => {
    expect(ROLE_I.apr).toBeUndefined(); expect(ROLE_I.aud).toBeUndefined();   // the Approver and Auditor badges were removed with the roles (2026-10-30, RL-01)
    expect(['Conservative', 'Moderate', 'Growth', 'Aggressive'].map((k) => badgeFor('risk', k))).toEqual([{ intent: 'info' }, { intent: 'success' }, { intent: 'warning' }, { intent: 'danger' }]);
    expect(Object.values(BADGE_MAP.channel).map((x) => x.intent)).toEqual(['brand', 'brand', 'brand', 'brand']);
  });
  it('[BD-10] a badge is not interactive: no click handler, no button or link role, no tabindex, no button inside; the transition layer, DotBadge and DOT_LIVE are gone', () => {
    wrap(<><Badge label="A" intent="info" /><Badge label="B" /></>);
    for (const b of Array.from(document.querySelectorAll('.bdg'))) { expect(b.tagName).toBe('SPAN'); expect(b.getAttribute('role')).toBeNull(); expect(b.hasAttribute('tabindex')).toBe(false); expect(b.querySelector('button,a,input,[role=button]')).toBeNull(); }
    const badge = src('src/design-system/components/Badge.tsx'); expect(badge).not.toMatch(/onClick|onKeyDown|role=|tabIndex|DotBadge/);
    expect(src('src/domain/badgeMaps.ts')).not.toContain('DOT_LIVE'); expect(css).not.toMatch(/\.dbg|dbgPulse|\.bdg\.s-(sm|md|lg)/);
  });
});

describe('type data is a badge [BD-16]', () => {
  it('[BD-16] the channel (4 options) and the type of an opportunity are Badges, not plain text, where they are the value of a row, a cell or a detail field', () => {
    const o = src('src/features/opportunities/OppDetailParts.tsx'); expect(o).toContain("<DetailItem label={t('od.chan')}><Badge label={t('ch.' + o.ch)} {...badgeProps('channel', o.ch)} /></DetailItem>"); expect(o).toContain("<DetailItem label={t('od.signal')}><Badge label={t('sig.' + o.type)} {...badgeProps('signalType', o.type)} /></DetailItem>");
    const d = src('src/features/opportunities/TakeDrawer.tsx'); expect(d).toContain("<DetailRow label={t('take.chan')}><Badge label={t('ch.' + a.ch)} {...badgeProps('channel', a.ch)} /></DetailRow>"); expect(d).toContain("<DetailRow label={t('det.channel')}><Badge label={t('ch.' + o.ch)} {...badgeProps('channel', o.ch)} /></DetailRow>");
    expect(src('src/features/activities/ActFlowDrawers.tsx')).toContain("badge={<Badge label={t('ch.' + A.ch)} {...badgeProps('channel', A.ch)} />}");   // the DrawerSummary of Activity Outcome (DR-14, 2.192.0)
    expect(src('src/features/activities/ActListView.tsx')).toContain("ch: <td data-order={a.ch}><Badge label={t('ch.' + a.ch)} {...badgeProps('channel', a.ch)} /></td>,");
    expect(src('src/features/customers/Cust360Tabs.tsx')).toContain("<Badge label={t('ch.' + e.ch)} {...badgeProps('channel', e.ch)} />");   // the Engagement list of Customer 360, which the Opportunity detail uses as it is since DT-25 (2.191.0)
    expect(Object.keys(BADGE_MAP.channel).length).toBeLessThanOrEqual(5); expect(Object.keys(BADGE_MAP.channel).length).toBe(4);
  });
});
