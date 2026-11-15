# Badge or Chip: inventory and decisions (DS 1.91, 2026-10-26)

Definition (owner, 2026-10-26): a **Badge** only shows information (no click, remove or select, no button inside, not a button or link, no hover or pointer). A **Chip** is interactive: selectable (toggle, `aria-pressed`), removable (close button with an `aria-label`) or clickable. Method: grep of the CSS for pills and of the TSX for `aria-pressed`, `onClick` and raw `<button>`; an AST scan of every `Badge` call for a handler or role (none exists).

| # | where | was | interactive today | decision | result |
|---|---|---|---|---|---|
| 1 | `Controls.tsx` TagInput: `span.chip` with a close button | removable tag | yes (remove) | **Chip** (removable) | migrated |
| 2 | `Pickers.tsx` MultiSelect: `span.chip` with a close button | removable tag | yes (remove, inside the combobox) | **Chip** (removable); the existing nesting inside the `role=combobox` box is unchanged | migrated |
| 3 | `Field.tsx` `Sugg`: `button.fsg` suggestion buttons (Tenor, amounts) | quick value | yes (click, `aria-pressed` after a pick) | **Chip** (click, optional toggle) | migrated |
| 4 | `Pickers.tsx` DateField: `button.fsg` date presets | preset | yes (click) | **Chip** | migrated |
| 5 | `RuleEditorView.tsx`: `button.sbc` value toggles of a condition | toggle | yes (`aria-pressed`) | **Chip** (toggle) | migrated |
| 6 | `OptionCard.tsx` tags | neutral soft tags inside a selectable card | no (the card is the button) | **Badge** `noIcon`; the one written exception of BD-10 | kept as Badge |
| 7 | `.c3sc` score pill (Customer 360) | number with a title "Score" | no | neither: a number with a tooltip, like a counter; stays in the PR-05 allowlist | owner decision |
| 8 | `.lga-pill` (sign-in story) | decorative glass label on a gradient | no | neither: a decorative label on the aura; stays in the allowlist | owner decision |
| 9 | `.qa-n` (scenario button) and `.jcnt` (rule editor tool) | counters on a button | no | neither: counters (`Count`), not touched | kept |
| 10 | `SegToggle`, `.lgt` language toggle, `.edge` | segmented controls and an edge button | yes | not chips: they are controls of their own components | kept |
| 11 | active filter tags in toolbars | (looked for) | - | none exist in the app | - |
| 12 | a Badge with `onClick` or `role` | (looked for) | - | none exist; the guard [BD-10] keeps it that way | - |

Result: 5 chips (3 groups of sites), 1 badge kept with an exception, 4 items (7, 8, 9, and 10) that are neither. **Needs the owner:** #7 (`.c3sc` could become a Badge with a `title`) and #8 (`.lga-pill`); both are unchanged.

Chip choices: height 28px (the height of the old `.chip` and of the date presets, on the 4px grid; `.fsg` was 24px and `.sbc` 36px); full pill with `border-radius:999px`: there is no pill radius token (only `--r-card` and `--r-badge`, both 8px) and a token of 8px would make the Chip look like the Badge, so the literal of the removed `.chip`, `.fsg` and `.sbc` was kept (radius is exempt from the grid rule, LY-02; needs the owner's decision if a token is wanted); a removable chip is drawn selected because it holds a chosen value.

Badge inside a large button (written exceptions of BD-10, found by the e2e scan): `.sbtc` (OptionCard tags), `.ccb` (the "Needs attention" badge in a CollapseCard header) and `.hp-m` (priority and status in a Home list row): the badge is a plain label, the button is the one action.

---

# Addition of DS 1.92 (2026-10-26): the Chip has two modes, every count and tag is a Chip

Corrected definition (owner, 2026-10-26, replaces "interactive only"): **Badge** = status or category, never interactive, `noIcon` stays a Badge variant. **Chip** = compact non-status label: count, tag, product name, version, permission, scenario label, applied filter value, quick segment; STATIC (only shows, 24px) or INTERACTIVE (selected, removed or clicked, 28px). The Chip is the only thing with `--r-pill` (999px, the one new token).

| # | where | was | decision | result |
|---|---|---|---|---|
| 13 | `Tabs`: the count of a tab (`Count`, brand fill on the active tab) | `.cnt` | static Chip, `selected` (soft brand) on the active tab | converted |
| 14 | `Card` / `Section` header count | `Count` sm | static Chip | converted |
| 15 | `Button` `count` prop | `.btn .cnt` brand fill | static Chip, soft brand | converted |
| 16 | menu counts in the sidebar (expanded 232px, hover-expanded rail, mobile menu), the 68px rail and the bottom bar | `.cnt.hot` brand fill, 20px | static Chip, soft brand, 24px; 16px dot on the icon in the rail and the bottom bar (context CSS) | converted (SB-22, SB-23 revised) |
| 17 | Customer 360 section counts (`c3sh`) | `Count` sm | static Chip | converted |
| 18 | Customer 360 score of an opportunity (`.c3sc`, number with a tooltip "Score") | brand pill | static Chip with `title` | converted (was open in 1.91) |
| 19 | scenario button count (`.qa-n`, white on danger) and the group counts of the panel | `.qa-n`, `Count` | static Chip (soft brand, 16px dot on the button); the 3.68:1 white-on-danger exception disappears | converted |
| 20 | rule editor tool counts (`.jcnt`) | brand dot | static Chip, 16px on the tool button | converted |
| 21 | permission names, rule tags, tip meta, tags of an `OptionCard`, versions (hero, changelog list), "3 improved" counts, the error count of the last run, "n active" in the scenario panel | Badge (neutral or intent, `noIcon`) | static Chip | converted (14 call sites) |
| 22 | `.lga-pill` | glass tagline on the sign-in aura | decorative label, not decided | stays, for the owner (also listed in PR-05) |
| 23 | Customer 360 eligibility names, the trend percentage, counts with a status word | Badge | name or number that carries a status | stays, for the owner (`docs/badge-vs-chip-audit.md`, two options each) |

Size effect of the counters (measured on the running app, 1440 and 390): see the report; the sidebar row is 32px (44px in the mobile menu) so a 24px chip fits; in the rail and the bottom bar the chip is the 16px dot it was.
