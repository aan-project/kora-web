## 1. How to use this document

This is the single source of truth for the Kora look and feel. Every new or changed screen must be built from the tokens, components and patterns below. If something you need is not here, add it to the system first (section 8), then use it.

Rules that apply everywhere:
- Never write a colour, font size, radius or spacing value into a component. Use a token (`var(--color-...)`, `var(--fs-...)`, `var(--r-card)`) or an existing class from `src/design-system/styles/`.
- Use an existing component before building a new one. List: section 4.
- Colour carries meaning through **intent** (section 3.2), never decoration.
- Everything must work in light and dark mode (`[data-theme="dark"]`) and in English and Indonesian.
- Controls are always size **M**. Only table rows have S / M / L (user preference).
- After any change to a token, component or rule: add a line at the top of `docs/design-system/changelog.md` (new version number, one or two sentences), update the live Design page if the change is visible there, run `npm run docs:ds`, and commit the regenerated `docs/DESIGN_SYSTEM.md`.

## 2. Foundations

- **Font:** Figtree (set in Admin > Branding), fallback `system-ui`. Letter-spacing `.02em`.
- **Brand colour:** primary `#007bff` by default; Admin > Branding can change primary and secondary. Brand never changes status, focus or chart colours. The brand ramp (50-950) is derived from the primary colour.
- **Icons:** Material Icons, Outlined by default, Filled on request (`<Icon name solid />`, used for rating stars). Icon names are Material keys, for example `chevron_right`, `inbox`, `error_outline`.
- **Radius:** cards and card-like containers `var(--r-card)` = 8px; buttons are 8px too (rule BT-06, owner decision 2026-10-23); badges are 8px rectangles (`var(--r-badge)`, rule BD-01); only chips and segmented toggles are pills (`var(--r-pill)`).
- **Focus:** `:focus-visible` = 2px outline in `--color-border-brand-strong`. Never remove it.
- **Dark mode:** same token names, different values. Dark intent colours are computed to keep text contrast at least 4.5:1 on the card surface.

## 3. Colour, type and intent

### 3.1 Token naming
`--color-{role}-{intent}-{level}` where role is `background`, `surface`, `foreground` or `border`.
Neutral levels: surface `primary / secondary / tertiary`, foreground `default / subtle-1 ... subtle-4 / inverse-white / inverse-black`, border `subtle / default / strong`.
Intent levels: surface `subtle-1 / default / strong-1 / strong-2`, foreground `default / strong`, border `subtle / default / strong`.
Use `surface-*-subtle-1` for soft backgrounds, `foreground-*-strong` for text on them, `surface-*-default` for solid fills.

### 3.2 Intents
`brand` (primary action, selection, focus), `secondary`, `success` (done, healthy), `warning` (needs attention), `danger` (error, destructive, high risk), `info` (neutral information), `purple` and `cyan` (categories only), `neutral` (inactive, unknown).
Text on soft warning surfaces (badge, soft or transparent button, alert) uses `--color-foreground-warning-strong` (owner decision 2026-10-21; light-mode contrast is below AA, tracked in the a11y budget).
Components take `intent="..."`; helper classes `.i-{intent}` expose `--int-def, --int-hov, --int-prs, --int-sub, --int-fg, --int-bd` for custom parts.

### 3.3 Type scale
Tokens `--fs-xs, --fs-sm, --fs-md, --fs-lg, --fs-h-sm, --fs-h-md, --fs-h-lg, --fs-h-xl`. Body is `--fs-md`. Helper text uses `.mut` (subtle-4, `--fs-sm`). Detail rows: title `xs` in subtle-3, value `sm` in subtle-4 (component `DR`). Page title `h1`, card title `h2`.
The user can switch the base scale small / regular / large; see the table in section 3.4.

## 5. Patterns and rules

### Status and categories
- A **status or category** (customer, rule, opportunity, activity, approval, risk, connection, readiness, priority, segment, role) is the one soft `Badge`: an icon that fits the value and the label in the colour of the intent. There is no dot, fill, outline or animated badge. Intent and icon come from the central map (`domain/badgeIcons.ts`). Domain wrappers (`StBadge`, `AStBadge`, `BStBadge`, `CStBadge`, `OutBadge`, `PriBadge`, `SegBadge`) are the same Badge reading the map.
- A **count, tag, name, version, permission or a choice the user makes** is a `Chip`, never a Badge. Details: "The one badge and the chip" below.

### Buttons
- `Button` types: `fill` (one primary action per area), `soft`, `outlined`, `transparent`, `link`; intent `brand`, `danger`, `neutral` and the other intents (section 3.2); sizes `sm / md / lg` (use `md`). Icon-only needs an `aria` label. Use `iconRight` for Next / Submit / toggles.
- A disabled action must say why (tooltip or helper text).

### Forms
- Use `Input`, `Textarea`, `Select`, `MultiSelect`, `DateField`, `PhoneInput`, `Input format="money"` (Rp prefix, thousand separators; `MoneyInput` is a deprecated alias), `GroupInput`, `PasswordInput`, `OtpInput`, `TagInput`, `FileDrop`, `Switch`, `RadioGroup`.
- Label above the field; `req` shows the required mark, `opt` shows Optional; errors go in `err`, hints in `hint`. Validate on blur and on submit.
- Choose between 2 and 4 exclusive options with `SegToggle`; more than that use `Select` or `RadioGroup`.
- Long forms: `StepNav` (numbered) with Back / Next, and `CollapseCard` for optional sections. A step with errors turns red.

### Help and hints
- All custom tooltips are the `Tooltip` component (dark bubble with a tail, variants text / title / action, placement with automatic flip, hover, keyboard focus and touch). `TipIcon(text, icon)` is the shortcut for a text tooltip next to a label or in a card header; use `Tooltip` directly for a title, a link to the documentation or a custom trigger (for example the jump-rail buttons). Do not add CSS-only tips (`data-tip`) and do not use the browser `title` for help text that matters. Text is left-aligned, two or three lines at most; the link is for documentation only. Do not put essential information, errors or warnings only in a tooltip: use helper text or an Alert.

### Surfaces
- **Card** for grouped content; no card inside a card (use a group title `GroupT` or a divider instead).
- **Drawer** (`sm / md / lg`) for viewing or editing without leaving the page; optional Back to return to the previous drawer. **Dialog** (`DialogTpl`, kinds success / info / progress / warning / danger / confirm) for a decision or a result. Never stack more than one dialog.
- **Alerts are for real conditions only.** An `Alert` appears as the result of something that happened or is true now: an error or failed action (save, load, sort, page, retry), stale or partial data, a denied permission, a status that blocks the action (for example an expired opportunity), or validation after the user acted. It must not be on screen the first time a page or drawer opens just to explain how it works. A permanent explanatory note is helper text (`<p class="mut">`, `--fs-sm`) under the page head or section title (or at the top of a drawer), or an info `TipIcon` tooltip next to the title. Information, success and "recorded" notes are helper text; warning and danger conditions stay Alerts. Checked by `tests/e2e/noInitialAlerts.spec.ts`.
- **Alert** for a page-level message (`info / success / warning / danger`). **ChangeNotice** when the user must review a change (before / after rows). **Toast** (variants per intent) for short confirmations.
- Floating menus use the shared popover (`.pop`, flips above near the bottom of the screen).

### Data
- Lists use the standard table (DataTables adapter `useDataTable`): stat cards on top (`StatCards`), search combo (`SearchCombo`), filters, row actions as View + more menu. Row size follows the user's table size.
- Empty, loading and error always use `EmptyState`, `LoadingState`, `ErrState` / `ErrorState` with a Retry action.
- KPIs and charts: `KPI`, `Spark`, `Ring`, `DonutSegs`, and the `W*` widgets; full charts use the ApexCharts adapter (`ApexChart`). Deltas use `Delta` with `good` = 1 when up is good, -1 when down is good.

### Navigation and layout
- **Shell: there is no topbar; global actions live in the sidebar footer.** The sidebar is exactly one screen high (`height:100vh`, sticky; only the menu list scrolls by itself), 232px wide (68px collapsed, with the existing collapse-by-default and expand-on-hover behaviour). Compact sizes: level-1 item 32px (padding 0 8px, icon-text gap 10px), level-2 item 30px (padding-left 40px, sub-menu line at left 17px), group title `.ngt` padding 4px 8px, count badge `.cnt.hot` 18px high. No divider between groups when expanded (12px gap); the divider shows when collapsed. Footer, top to bottom: the util row (quick access, language, theme), a divider, then the user button. The user button opens the user menu (`.pop.upop`, to the right of the sidebar, bottom 16px): header, Profile, My preferences, Activity history, the demo role switcher, Sign out. The round `EdgeToggle` on the sidebar edge collapses and expands it. Approved mockup: `docs/design-system/sidebar-mockup.html`.
- Sidebar groups with level 2 and 3 items; breadcrumb on detail pages; `Tabs` for sibling views; `JumpLayout` (numbered rail + tools group) for long pages.
- Mobile: bottom navigation and an off-canvas menu.
- Page change uses a short slide / fade; do not add other page transitions.

### Writing
- Every user-facing text exists in English and Indonesian (`B('English', 'Indonesia')` on DS pages, i18n keys elsewhere).
- Sentence case. Buttons start with a verb. Error text says what happened and what to do.

## 8. Not in the system yet

Add these to the system (design, then component, then this document) before using them in a screen:
- **Kanban board** (Opportunity list, approved 2026-10-21): design approved, first implementation exists with known gaps. Full spec in `docs/design-system/kanban-spec.md`. Not draggable: stages are automatic.
- Calendar / timeline views.
- Inline chart legends beyond the ApexCharts defaults.

When one of these is added, move it into sections 4-5 and delete it here.

## Sidebar rules (restored in 1.66, tested by `sidebarRules.test.tsx` and `sidebarRules.spec.ts`)
Sources: prototype changelog 1.1 and 1.29, DS 1.58, the CSS `11-sidebar-collapsed-by-default-expands-on.css`.
1. Size: 232px expanded, 68px collapsed; one screen high.
2. List, overview and admin list pages: expanded by default (mode Auto), or as the user's explicit preference (`prefs.sidebar`: Auto, Expanded, Collapsed, set in My Preferences or with the edge button; rule SB-28).
3. Detail-layout pages collapse it on entry, whatever the preference, also Expanded (rule SB-30, owner decision 2026-10-24). A page is a detail page when `PAGE_LAYOUT[key] === 'detail'` in `src/app/routeKey.ts` (declared per page key; the table is exhaustive, so a new page must declare its layout and AppShell needs no change): opportunity detail, Customer 360, Signal rule detail, Signal rule editor (new and edit).
4. A window narrower than 1100px collapses it automatically in mode Auto.
5. The round edge button (`EdgeToggle`, aria-label "Toggle sidebar", aria-expanded) toggles it, with mouse and keyboard, on every role and route (including the Design page). On a list page it stores the preference; on a detail page it only overrides that page (the stored preference does not change), and the override is keyed by the route, so it ends the moment the route changes. Going back to a list restores the preference; moving between detail pages stays collapsed with no expand-then-collapse flicker.
6. A collapsed sidebar expands on hover and keyboard focus as an overlay (content does not shift). Right after the edge button collapsed it, hover and focus expansion stay off until the pointer (mouse) or the focus (keyboard) leaves it.
7. The sidebar has no tip card and no lightbulb link (removed 2026-10-25, rule SB-31: it was too full). The footer holds language, theme and quick access (last, at the far right), then the user button. Below 1100px a topbar (`header.topbar`, rule SB-33) carries the menu button, the page title and the user avatar.
8. Class names inside the shell must not reuse component class names (`tt` is the Tooltip bubble, `tb` is the table toolbar: the topbar is `topbar`).

## Design system changes are visible at once (rule from 1.66)
A change to a component, token or rule is finished only when (a) the Design page shows it with a live example that uses the real component (no hand-written copy of its markup), (b) the docs are regenerated (`npm run docs:ds`) and the changelog line exists (the page's "What's new" reads it), and (c) the changed areas were checked in screenshots at 1440 and 390, light and dark (`SHOTS=1 npx playwright test tests/e2e/visualSweep.spec.ts`, output in `test-results/shots/`). `tests/unit/dsCoverage.test.ts` fails when a component in `design-system/components` has no example or when an example writes the markup of a component by hand.

## Owner rules register (rule from 1.67)
`docs/design-system/rules-register.md` is the source of truth for the rules the owner set since the HTML prototype. Each rule has an id, a source, a status (aktif, digantikan oleh <id>, perlu keputusan owner) and a guard test (`tests/unit/rules`, `tests/e2e/rules`, tag `[ID]` in the test name). `tests/unit/rulesRegister.test.ts` fails when the register and the tests disagree. Rules are changed only with the owner's explicit approval, through a changelog entry that names the rule id; tests are never edited to pass. Rules that clash with each other are not resolved by us: both versions are written in the "Konflik" section for the owner. Visual regression (`npm run test:visual`) guards the key screens at 1440 and 390, light and dark; baselines change only with `npm run test:visual:update -- "reason"`.

## Manual colours win (rule from 1.71, revised in 1.72, CL-01 / CL-02 / CL-03)
Values written explicitly in `src/design-system/tokens/palette.ts` are used verbatim: the neutral ramp `N`, the dark neutrals `DK`, the light intent ramps, and any dark intent value written in `DK_INTENT` (empty today; the comment there explains how to fill it per intent and token). A light ramp slot is not a manual dark value: every dark intent token that is not in `DK_INTENT` is derived by the contrast engine (`colorEngine.ts` `darkIntent`, text >= 4.5:1 on the dark card), also for the secondary colour and a brand chosen in Branding. The engine never touches a value written manually.

## Grid 4px (rule from 1.74, LY-01 to LY-04, owner decision 2026-10-23)
- Every px width, height, min- / max-size, padding, margin, gap, offset (top / right / bottom / left / inset), line-height, flex-basis, grid track size, and every px inside `calc()`, `clamp()`, `min()`, `max()` or a size token is a multiple of 4. The spacing scale is 4, 8, 12, 16, 20, 24, 32, 40, 48.
- A value off the grid rounds to the nearest multiple of 4; a tie rounds UP (10 -> 12, 14 -> 16, 6 -> 8, 2 -> 4). Controls of the same size stay equally high after rounding (button, input, select, tab).
- Line-height is a px multiple of 4 or a `--lh-*` token (`--lh-xs` 16, `--lh-sm` 20, `--lh-md` 20, `--lh-lg` 24, `--lh-h-sm` 24, `--lh-h-md` 24, `--lh-h-lg` 28, `--lh-h-xl` 32). Never write a unitless line-height.
- Exempt (rule LY-02): border / outline / shadow / ring widths, radius, font size, letter-spacing, icon sizes 14 / 18 / 20px (separate decision), hairlines under 2px and 2px lines on width / height, `%` `vh` `vw` `em` `rem` `fr` `auto` 0, transform and animation, background size / position, images / illustrations / mascot, ApexCharts and DataTables intrinsic sizes, heights that come from content.
- Never write an off-grid value. An exception goes only into the allowlist `tools/grid4_allowlist.json` (file, selector, property, reason). Tools: `node tools/audit_grid4.mjs` (audit; `--write` writes `docs/grid4-audit.md`). Tests: `tests/unit/grid4.test.ts`, `tests/e2e/rules/grid4.spec.ts`. Live: the Grid 4px section of the Design page.

## List rows, row icons and the switch (rule from 1.76, CD-15, IC-01, FM-10, owner decision 2026-10-24)
- A list row (`.li`) has no side padding of its own; the container gives the inset (a flush card body that holds rows has 16px, a drawer body its own padding).
- The trailing chevron of a row (chevron_right, expand_more) is `var(--color-text-tertiary)`, from the one shared rule `.li>.ic, .rem>.ic, .alog-chev>.ic`. Never colour a row chevron per component. A leading tile icon keeps its intent colour; an icon inside a button keeps the button colour.
- The switch (`Switch`, `.swi` / `.swt`): 40x24 track, 16px knob inset 4px, the knob moves 16px; native checkbox with role=switch (click, label, Space, Enter); off = neutral strong, on = brand, disabled = half opacity, 2px brand focus ring.
- Tags on a card (for example the option cards of the rule templates) are static `Chip`s in a `.rw` row (a tag is a label, not a status); never a custom pill.

## Signal rule detail (rule from 1.76, DT-01 to DT-04, owner decision 2026-10-24)
The layout of the Opportunity detail (`DetailLayout`, `DetailPanel`, `DetailSummary`): rule panel on the left, special-state Alerts, the summary card (status headline, approval / readiness / execution badges, Pause / Resume and the workflow action, facts, next step) and the tabs Overview, Logic, Review (work version only), Versions, Activity on the right; the page head only has View result. Alerts only for paused, changes requested, rejected, last run failed. A detail page uses the shared components and the CSS of the Opportunity detail, never its own two-column CSS. Details in `docs/signal-rule-detail-redesign.md`.

## No decoration behind work pages (rule from 1.77, BG-07)
No large decorative shape (radius 50% or more above 600px, large radial gradient or blur) sits behind the content of a work page; the aura belongs to the sign-in screen, the profile drawer header, the modal glow and the page veil. Before editing a CSS rule by script, check the selector of the next rule: a half-removed rule once left a stray prefix in front of `.sgt` (1.76) and every SegToggle lost its base style.

## CSS safety and visual review (rule from 1.78, PR-01, PR-02, VR-01, VR-02, owner decision 2026-10-24)
- Edit CSS with a targeted edit (the exact string) or with postcss (parse, change nodes, serialize). Never use regex, sed or a search-and-replace script on raw CSS text: in 1.76 one did that and left `.sbtc.on ` in front of `.sgt{...}`, so every SegToggle lost its base style.
- After every CSS change run `npm run check:css` (`tools/check_css.mjs`). It fails on a comment inside a selector, an empty rule, unbalanced braces or comment markers, and warns about contradicting duplicates and unused classes. `tests/unit/cssSafety.test.ts` runs the same checks and also requires the single, unprefixed base rule of the key components (`.sgt`, `.btn`, `.inp`, `.swi`, `.swt`, `.bdg`, `.card`, `.pop`, `.li`, `.tip`, `.tt`, `.drawer` and more).
- Visual snapshots use `maxDiffPixelRatio` 0.001 (`tests/e2e/visual/tolerance.ts`); a snapshot you create or update is opened and looked at (a passing test is not a review) and the report names the images; the review of the whole baseline is `docs/visual-baseline-review.md`. `tests/e2e/visual/elements.spec.ts` checks the sizes of the key components on the Design page and that nothing is larger than its section.

## No new components without the owner's permission (rule from 1.88, PR-04, PR-05, BG-08, owner decision 2026-10-25)
- Build only from the components and variants that exist. A new TSX component, a new variant, or a class that replaces the job of a component (a custom pill, button, card, alert, list row) needs the owner's explicit permission first; when the need is not met, stop, describe the need and the options and wait.
- A status or category is the Badge (`.bdg`, soft, with an icon); a count, tag, name, version or a choice the user makes is the Chip (`.chp`). The data confidence of a recommendation is a Badge: High success, Medium warning, Low danger. There is no DotBadge.
- The "Top pick" label is a fill ribbon with white text on success (RB-01): its low contrast (2.78:1) is a known owner decision.
- `tests/unit/noShadowComponents.test.ts` lists the known component files and the known pill selectors; a new one fails until the owner approves it.

## The one badge and the chip (rule from 1.89 to 1.92, BD-01 to BD-10, CH-01 to CH-05, CL-04, owner decision 2026-10-26)
- **Badge = status or category, never interactive.** One look, soft: an 8px rectangle (`--r-badge`), 20px high, an icon (14px) that fits the value on the left, the text in the colour of the intent. The icon and the intent of every value come from the central map (`domain/badgeIcons.ts`, built from `docs/badge-icon-map.json`); a page never picks its own. `noIcon` is a Badge variant for a status or category with no meaningful icon. A text that does not fit is cut with an ellipsis and the label becomes the `title`. A badge never has a handler and never sits in a button or a link, except as a plain label inside the one action of a row (`.hp-m`, `.si2`, `.c3c`, `.ccb`).
- **Chip = compact non-status label, static or interactive.** A number, a tag, a product name, a version, a permission, a scenario label, an applied filter value, a quick choice. STATIC (no handler): a span, 20px, neutral soft (soft brand when `selected`: the count of the active tab, a count that asks for attention), no hover, no focus, no status colour, no status icon. INTERACTIVE: select it (`aria-pressed`), click it or remove it (its own close button, never nested), 28px, neutral outline at rest, soft brand when selected, focus ring, disabled, a touch target of 40px or more on a phone. Both are full pills (`--r-pill`). Quick test: if the label itself answers "what is its status?" it is a Badge; if it is only a number, a name, a value or a choice it is a Chip. Every count of the app is a static Chip. The Chip is the only component added for the badge migration.
- **Colour.** Text and icon use `surface-<intent>-strong-2` for success, danger and info in light and `*-strong` elsewhere (4.5:1 or more); warning in light is 1.92:1, a known exception of the owner (CL-04).

