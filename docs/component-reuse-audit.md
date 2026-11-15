# Component reuse audit (DS 1.88, 2026-10-26)

Owner rule of 2026-10-25 (PR-04, PR-05): no new component, variant or look-alike class without the owner's permission; a pill, tag or chip is the `Badge`. This audit looks for things in `src/` that copy a component the design system already has.

**Method.** (a) A postcss scan of every rule of `src/design-system/styles/*.css` outside the component classes for pills (radius 999px / 50%), button-like (pointer + border or fill + padding), card-like (border + radius + neutral fill + padding), alert-like (soft intent fill + radius or border + padding) and tag-like rules (soft fill + padding + font size), each followed to its use in the TSX; (b) a grep of the TSX for hand-written markup of a component (`className="btn`, `bdg`, `cnt`, `al`, `card`, `li`, `av`, `pop`, `crumb`, `state`, `wo-card`, `note`, raw `<button`, `<input`, `<table`, `<aside`). The scan tooling was temporary (not kept in the repo); the guard that stays is `tests/unit/noShadowComponents.test.ts`.

**Result.** 5 items replaced ("persis", about 14 locations, under the limit of 25), 15 "hampir" (nearly), 11 with no equivalent. Items not replaced are **not changed** and wait for the owner. No new component was made.

## Replaced (match "persis": the existing component renders the same markup, no change in behaviour, data, permission or test id)

| id | location | what it was | component now | note |
|---|---|---|---|---|
| R-01 | `src/features/auth/LoginView.tsx` (local function `Btn`, 9 call sites) | a private copy of `Button` (same classes, same aria rule) | `Button` (`btnType="submit"` for the submit) | markup identical; test ids kept |
| R-02 | `src/app/shell/AppShell.tsx` theme button of the util row | raw `<button className="btn b-transparent i-neutral s-md io">` | `Button` (icon only, aria, title, testid `theme`) | identical |
| R-03 | `src/app/shell/AppShell.tsx` restricted page | raw `section.wo-card > div.cb` and a raw `a.btn` "Back to Home" | `WoCard` and `LinkBtn` | identical; `data-testid="restricted"` stays on the state block |
| R-04 | `src/features/profile/ProfileDrawers.tsx` `Seg` (preferences drawer) | raw `<button className="btn ...">` per option | `Button` (`pressed`, `testid` `seg-*`) | identical, `aria-pressed` kept |
| R-05 | `src/features/rx/RxPanel.tsx` plan card, "High / Medium / Low confidence" | `span.rxp-cf` with three colour classes | `Badge` soft, sm: High = success, Medium = warning, Low = danger | rule BG-08; old CSS removed |

## Nearly (match "hampir"): not changed, owner decides

| id | location | element | closest component | what changes if replaced | options |
|---|---|---|---|---|---|
| B-01 | `10-customer-360-three-panels.css:36`, `Cust360Parts.tsx:24` | `.c3sc` score pill with a title "Score" | `Badge` brand soft sm | height 24 to 20px, weight 600 to 400, the title tooltip is lost (Badge has no `title`) | (a) Badge and drop the title; (b) give `Badge` an optional `title` prop (extends a component); (c) keep as an exception |
| B-03 | `28-scenario-button-...css:6`, `QaPanel.tsx` | `.qa-n` count on the scenario button, white on danger-default | `Count` | `Count` has no danger variant (it has `hot`) | add an intent to `Count`, or keep |
| B-05 | `52-login.css:254`, `RuleEditorView.tsx:174` | `.jcnt` count dot positioned on a tool button | `Count` | `Count` is inline, not positioned | wrap `Count` in a positioned span in the page, or keep |
| B-06 | `49-recommendations.css:4`, `RxPanel.tsx:150` | `.rk` rank tag "#1" | `Badge` neutral sm | 6px radius to pill, the lead variant (white on blue) has no Badge equivalent | Badge neutral; the lead one needs a decision |
| B-08 | `08-drawer.css:35`, 6 drawers (`BulkDrawers` 2, `BrandingView`, `UsersView`, `ProfileDrawers`, `ToaDrawer`) | `div.note` info note with icon | `Alert` info compact | The Alert is for real conditions only (CD-08, CLAUDE.md); a permanent note is helper text | helper text `<p class="mut">` (as the rule says), or keep `.note` as an exception |
| B-09 | `40-activity-log.css:17`, `LogViews.tsx:26` `LgNote` | neutral note with a lock icon | `Alert` has no neutral intent | a neutral intent would be a new variant | helper text, or keep |
| B-12 | `AppShell.tsx` lang-flip button (`span.lgt1t` inside a `.btn`) | `Button` can only show an icon or a label, not the two-letter text in its own span | `Button` with a label | the `lgt1t` span is lost | accept a label (class on the button), or keep |
| B-13 | `AppShell.tsx:38` | `span.cnt.hot` count on a menu item | `Count` | `Count` has no `hot` option | add `hot` to `Count` (extends), or keep |
| B-14 | `AppShell.tsx` restricted state | state block with `data-testid="restricted"` | `RestrictedBox` (feature, `OppDetailPage.tsx`) | the box has no test id | give `RestrictedBox` a `testid` prop, or keep |
| B-15 | `AppShell.tsx` restricted page head | raw `nav.crumb` | `Breadcrumb` | none visually, but the rule test `[NV-02]` asserts that `AppShell.tsx` has no `<Breadcrumb` (it reads the source) | rewrite the NV-02 check to the rendered page (a rule change: owner), or keep |
| B-16 | `ProfileDrawers.tsx` reset and Apply buttons | raw `<button className="btn b-transparent ...">` | `Button` | none visually, but `[BT-01]` reads the literal class text of the source | same as B-15 |
| B-23 | `LoginView.tsx` (2), `RulesCfgView.tsx` (2), `RuleEditorView.tsx:79` | hand-written `div.inp > input` | `Input` | `Input` has no leading icon plus trailing button for the password; small number inputs with `data-*` | extend `Input` (icon, number), or keep |
| B-25 | `UserMenu.tsx:45,54` | `span.av` initials (sidebar avatar, 32px) | `Av` (`.hav`) | different class and sizes | keep: it is the sidebar avatar of `07-layout.css` (two avatar styles exist) |
| B-26 | `HomeParts.tsx:27` `MiniC` | `div.mini` mini card with a header | `Card` | `Card` needs a title and a divider (CD-09) | Card with title, or keep |
| B-27 | `AnParts.tsx:74` | `div.pmbar` period bar (icon and two lines) | `Card` / info `Alert` | not a real condition (so no Alert); a card adds a header | keep, or a Card without header (`WoCard`) |

## No equivalent (match "tidak ada padanan"): not changed, owner decides

| id | location | element | why no component | options |
|---|---|---|---|---|
| B-02 | `21-sign-in-...css:19`, `LoginView.tsx:109` | `.lga-pill` glass pill on the sign-in gradient | the Badge has no glass style | keep (sign-in only), or a Badge variant |
| B-04 | `45-form-kit.css:40` | `.chip` removable tag (TagInput, MultiSelect, Pickers) | the Badge has no close button; it is the tag of the Field components | keep as part of the Field components (they are DS components), or add `onClose` to `Badge` |
| B-07 | `52-login.css:87`, `RuleEditorView.tsx:97` | `.sbc` toggle chips (pressed state) | no multi-select chip component | keep, or SegToggle multi mode (new variant) |
| B-10 | `BriefDrawer`, `AudDrawer`, `ActFlowDrawers`, `ExportDrawer`, `TakeDrawer`, `RuleEditorView` | `div.state.ok` success state | `EmptyState` has no success variant | keep, or add a success state (new variant) |
| B-11 | `CustDrawers.tsx` (3), `Cust360Tx.tsx` (4) and the table checkboxes | `label.chk > input[type=checkbox]` | there is no Checkbox component (the Design page shows Switch, RadioGroup) | keep, or a Checkbox component (new) |
| B-17 | `HomeParts.tsx:112`, `MktHome.tsx:58`, Design `ListSections` | `button.si2` schedule row | no list-row component, the `.li` rows are a CSS pattern with `LiIc` / `Av` | keep, or a ListRow component (new) |
| B-18 | `RmHome`, `SupHome`, `Cust360Tabs` and others | hand-written `div.li` rows | the same | keep |
| B-19 | `RuleEditorView.tsx:113`, `ListSections` | `.sbfb` / `.sbfp` field picker (a button that opens a listbox) | `Select` is native | keep |
| B-20 | `UserMenu`, `OppDrawers`, `RuleEditorView` | hand-written `div.pop` menus | `popoverHost` is a hook, there is no Menu component | keep, or a Menu component (new) |
| B-21 | `RuleEditorDrawers.tsx`, Design `ListSections` | `li.sbtip` rule tip | it is a documented pattern ("Rule tip", Design page) | keep |
| B-24 | `AppShell.tsx`, `LoginView.tsx` | `.lgt` language toggle (two buttons in a pill) | no component (SegToggle has another look) | keep, or a LangToggle component (new) |

## Guards added

- `tests/unit/noShadowComponents.test.ts` [PR-04]: the component files of `src/design-system/components` and their exports are the known list; a new file or export fails.
- Same file [PR-05]: no selector outside the two badge files makes a text pill with a soft background, except five known ones with a reason (B-01, B-02, B-03, B-04, B-05); a new one fails. It was tried with a fake pill and a fake component file: both fail. It is not added to `check:css` (the heuristic finds only these five, so it is not noisy, but a failing unit test is the stronger guard).

## Queue (not done because of the limit or because it needs the owner)

Every row above without "R". The replacement list is far below the limit of 25, so nothing was skipped for volume.
