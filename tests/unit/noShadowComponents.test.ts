// Guard against shadow components (rules PR-04 and PR-05, owner decision 2026-10-25): no new component and no home-made pill without the owner's permission.
// 1) The files of src/design-system/components and what each one exports are listed below. A new file or a new export fails until the owner approves it and the list (and the Design page, see dsCoverage.test.ts) is extended.
// 2) A selector outside the badge files that makes a text element a pill (radius 999px / 9999px / 50%, a soft semantic background, horizontal padding, a font size or weight) is a shadow badge. The known ones are listed
//    with a reason; each is also in docs/component-reuse-audit.md as an item that waits for the owner's decision. A new one fails.
import { readdirSync, readFileSync } from 'node:fs';
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

const COMP = 'src/design-system/components/', CSS = 'src/design-system/styles/';
const KNOWN: Record<string, string> = {
  'escapeStack.ts': 'useEscapeClose',
  'flags.ts': 'CTRY,FLAG_INNER,FLAG_DEFAULT',
  'iconClass.ts': 'iconClass',
  'popoverHost.ts': 'useFieldPopover,useActionMenu',
  'uiSize.ts': 'SZ',
  'useCaretInput.ts': 'useCaretInput',
  'overlayHost.tsx': 'toOverlay',
  'Alert.tsx': 'Alert',
  'Badge.tsx': 'Badge',
  'Breadcrumb.tsx': 'Breadcrumb',
  'Button.tsx': 'Button,LinkButton',
  'WeekTimeline.tsx': 'WeekTimeline',   // added with the owner's permission of 2026-11-24 (PR-04, SM-06)
  'DayTimeline.tsx': 'DayTimeline',   // added with the owner's permission of 2026-11-24 (PR-04, SM-03)
  'CopyButton.tsx': 'CopyButton',   // added with the owner's permission of 2026-11-23 (PR-04, CB-01)
  'Chip.tsx': 'Chip',   // the one component added for the badge migration, with the owner's permission of 2026-10-26 (PR-04, CH-01)
  'Card.tsx': 'Card,Disclaimers,GroupTitle,PlainSection,DetailRow',   // Disclaimers: added with the owner's permission (2026-11-02, DC-01)
  'ChangeNotice.tsx': 'ChangeNotice',
  'Accordion.tsx': 'Accordion',
  'Controls.tsx': 'Switch,RadioGroup,Select,SearchBar,NumberInput,OtpInput,PasswordInput,FileUpload,TagInput',
  'DetailLayout.tsx': 'DetailLayout,DetailPanel,DetailSummary',
  'Avatar.tsx': 'Avatar',   // added with the owner's permission of 2026-12-14 (PR-04, PIC-01)
  'avatarOf.ts': 'avatarOf,avatarSrc',   // which picture a person has (PIC-02); no component
  'PrefRow.tsx': 'PrefRow',   // added with the owner's permission of 2026-12-29 (PR-04, PP-10)
  'ThemeCards.tsx': 'ThemeCards',   // added with the owner's permission of 2026-12-29 (PR-04, PP-11)
  'WorkspaceTabs.tsx': 'WorkspaceTabs',   // added with the owner's permission of 2026-12-28 (PR-04, PT-02)
  'RowSummary.tsx': 'RowSummaryLayout,RowSummaryPanel',   // added with the owner's permission of 2026-12-16 (PR-04, RSM-02)
  'DotText.tsx': 'dots,DotText',   // added with the owner's permission of 2026-12-14 (PR-04, DOT-01)
  'DetailList.tsx': 'DetailList,DetailItem',   // DS 2.88 (owner decision 2026-11-14): the label / value list, grid and rows
  'DomainBadges.tsx': 'PriBadge,StBadge,AStBadge,BStBadge,OutBadge,SegBadge,CStBadge',
  'Drawer.tsx': 'Drawer',
  'SidebarToggle.tsx': 'SidebarToggle',
  'Field.tsx': 'DashBox,FieldLabel,ShortcutChips,Input,MoneyInput,GroupedNumberInput,Textarea',
  'Hints.tsx': 'InfoTooltip,IconTile',
  'Icon.tsx': 'Icon',
  'AnchorNav.tsx': 'AnchorNav,JumpHead',
  'KanbanBoard.tsx': 'KanbanBoard',
  'KanbanCard.tsx': 'KanbanCard',
  'Logo.tsx': 'logoUrl,onBrandUrl,useLogo,Logo,LogoMark,LogoOnBrand',
  'Modal.tsx': 'DialogCard,Modal,Dialog',
  'Notification.tsx': 'NotificationBell,NotificationItem,NotificationPopover,NotificationPanel',   // added with the owner's permission of 2026-11-02 (Phase C, rules NT-01 to NT-10)
  'RadioCard.tsx': 'RadioCard',
  'Pagination.tsx': 'Pagination',
  'ProductLogo.tsx': 'ProductLogo',   // approved by the owner 2026-11-09 (rule PD-07)
  'ArticleBody.tsx': 'ArticleBody',   // approved by the owner 2026-11-11 (Help Center, stage 1; rule HC-07)
  'Phone.tsx': 'ctyCode,Flag,CcPop,PhoneInput',
  'Pickers.tsx': 'DateField,MultiSelect,RichSelect',
  'ProfileCard.tsx': 'ProfileCardBody,ProfileCard',
  'RecommendationPickDrawer.tsx': 'RecommendationPickDrawer',
  'DrawerSummary.tsx': 'DrawerSummary',   // owner decision 2026-11-26 (DR-14)
  'PlanCard.tsx': 'PlanCard',   // owner decision 2026-11-26 (DR-15)
  'SegmentedControl.tsx': 'SegmentedControl',
  'GlobalSearch.tsx': 'marked,GlobalSearch',   // approved by the owner 2026-11-12 (search of the sidebar; rules SQ-01..SQ-04); `marked` is a helper that wraps the matches in <mark>
  'States.tsx': 'EmptyState,RetryButton,AlertAction,LoadingState,ErrorState,Meter',
  'Wizard.tsx': 'Wizard',
  'Tabs.tsx': 'Tabs,DrawerTabs',
  'Tooltip.tsx': 'ttPlace,Tooltip,useHoverTip',   // useHoverTip: the Tooltip bubble for a trigger that cannot take focus, used by the Badge (BD-13, owner decision 2026-10-30); a hook, not a component
  'Widgets.tsx': 'Delta,Spark,Ring,DonutSegs,KPI,statIntents,StatCards,KpiTrend,StatIcon,StatTile,StatRing,WArea,WDonut,WBars,WLine,WProgressList,WGauge,WRingList,StatSolid,StatSoft,WSegments,KpiCompact',
  'HighlightText.tsx': 'HighlightText',   // owner request 2026-11-14 (WG-03), named and made a category of its own 2026-11-15 (HT-01)
};
const exportsOf = (f: string) => [...readFileSync(COMP + f, 'utf8').matchAll(/^export (?:function|const|class) ([A-Za-z0-9_]+)/gm)].map((m) => m[1]!).join(',');

/** Known pills of the stylesheets outside the badge files, each with the reason it is still there. Never add one without the owner's approval (PR-05). */
const KNOWN_PILLS: Record<string, string> = {
  '.fdl li>.ic': 'File upload (UP-01, owner choice 2026-11-15, confirmed by the owner 2026-11-15): the round tile with the icon of the file inside the progress ring; an icon, not a text pill',
  '.lga-pill': 'Sign-in story: a glass pill on the gradient; the Badge has no glass style; audit item B-02, waits for the owner',
};

describe('no shadow components [PR-04] [PR-05]', () => {
  it('[PR-04] the component files of the design system, and what each exports, are the known ones (a new component needs the owner)', () => {
    const files = readdirSync(COMP).filter((f) => /\.tsx?$/.test(f)).sort();
    expect(files, 'a component file that is not in KNOWN: ask the owner first (PR-04)').toEqual(Object.keys(KNOWN).sort());
    for (const f of files) expect(exportsOf(f), f).toBe(KNOWN[f]);
  });

  it('[PR-05] no selector outside the badge files makes a text pill with a soft background, except the known and written ones', () => {
    const BADGE = new Set(['04-tabs-badge.css', '62-chip.css']), found: string[] = [];   // the badge and the chip (the Chip is a pill by design: CH-01)
    const horizontal = (v: string) => { const p = v.trim().split(/\s+/), h = p.length === 1 ? p[0]! : p[1]!; return !/^0(px)?$/.test(h); };
    for (const f of readdirSync(CSS).filter((x) => x.endsWith('.css') && x !== 'index.css' && !BADGE.has(x))) postcss.parse(readFileSync(CSS + f, 'utf8')).walkRules((r) => {
      if (r.parent?.type === 'atrule' && /keyframes/.test((r.parent as postcss.AtRule).name)) return;
      const d: Record<string, string> = {}; r.each((x) => { if (x.type === 'decl') d[x.prop] = x.value; });
      const rad = d['border-radius'] ?? '', bg = d.background ?? d['background-color'] ?? '';
      if (/(999|9999)px|50%/.test(rad) && /(surface-(brand|success|warning|danger|info|purple|cyan|neutral-secondary)|color-mix|rgba)/.test(bg) && d.padding && horizontal(d.padding) && (d['font-size'] || d['font-weight'])) found.push(r.selector);
    });
    expect([...new Set(found)].filter((s) => !(s in KNOWN_PILLS)), 'a new pill: use the Badge (soft) or ask the owner (PR-05)').toEqual([]);
    // since DS 1.89 the badge radius is a token: a selector outside the badge files that uses it is a badge of its own (PR-05)
    const own: string[] = [];
    for (const f of readdirSync(CSS).filter((x) => x.endsWith('.css') && x !== 'index.css' && !BADGE.has(x))) postcss.parse(readFileSync(CSS + f, 'utf8')).walkDecls((d) => { if (d.value.includes('--r-badge') && d.prop !== '--r-badge') own.push(`${f} ${(d.parent as postcss.Rule).selector}`); });
    expect(own.filter((x) => !x.startsWith('01-base.css')), 'a badge look of its own: use the Badge (PR-05)').toEqual([]);
    // since DS 1.92 the full pill is a token (CH-04): a stylesheet outside the chip file that uses it, or writes a 999px radius together with a font size on a text element, is a chip of its own (PR-05)
    const pill: string[] = [];
    for (const f of readdirSync(CSS).filter((x) => x.endsWith('.css') && x !== 'index.css' && !BADGE.has(x))) postcss.parse(readFileSync(CSS + f, 'utf8')).walkDecls((d) => { if (d.value.includes('--r-pill') && d.prop !== '--r-pill') pill.push(`${f} ${(d.parent as postcss.Rule).selector}`); });
    expect(pill.filter((x) => !x.startsWith('01-base.css')), 'a pill of its own: use the Chip (PR-05, CH-04)').toEqual([]);

    for (const k of Object.keys(KNOWN_PILLS)) expect(found, `${k} is listed as known but no longer found: remove it from KNOWN_PILLS`).toContain(k);
  });
});
