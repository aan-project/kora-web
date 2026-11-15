# Spec: Opportunity Kanban view

Status: design approved by the owner 2026-10-21. A first implementation already exists in the repo (`OppListView.tsx` `Kanban`, `53-opportunity-kanban.css`, `tests/unit/oppKanban.test.tsx`); it differs from the approved design. Section 11 lists the gaps: close them, do not start over.
Approved mockup (interactive, private): https://claude.ai/artifact/WS3BV1p9BCzNX1D5UBiQPF
Read first: `docs/DESIGN_SYSTEM.md`, `CLAUDE.md`. Do not hardcode colours, sizes or radii: tokens and existing classes only.

## 1. Goal and decisions
- The Opportunity list page gets two views: **Kanban (default)** and **Table** (the existing view, unchanged).
- Opportunities are produced and advanced automatically by the system. The user cannot move a card between columns: **no drag and drop, no "move to stage" action**.
- A card's menu (More, three dots) has exactly two actions: **Export** and **Dismiss**.
- No score on the card (the table keeps its current columns).
- Status dots keep the existing rule (design system 1.50): New, Assigned and In progress pulse; Completed, Dismissed and Expired do not. Do not change `DOT_LIVE`.

## 2. Layout (page `#/opportunities`)
1. Page head and **view toggle** `SegToggle` (Kanban | Table) on the right of the title. Icons `view_kanban` and `table_rows`. Kanban is first and default.
2. **No stat cards** on this page in either view (owner decision 2026-10-21; the approved mockup has none). Do not render `StatCards`; remove the now-unused imports and props, and keep a domain function only if a test still needs it. The search combo and filters stay above the board and apply to both views (same state, same filtering).
3. Kanban view: horizontal board of six columns in this order: **New, Assigned, In progress, Completed, Dismissed, Expired** (status keys `new, assigned, in_progress, completed, dismissed, expired`, labels from `os.*`). Columns are equal width, min 288px, the board scrolls horizontally when needed. Gap 16px.
4. No selection checkboxes, no bulk bar, no pagination in Kanban view. Every filtered opportunity is shown. Table view keeps selection, bulk actions and pagination exactly as today.

## 3. Components (new, in `src/design-system/components/`, listed in the DS page under Components and Patterns)

### KanbanBoard
Presentational and generic. Props: `columns: { key: string; label: string; intent: string; live?: boolean }[]`, `items: T[]`, `columnOf: (item: T) => string`, `keyOf: (item: T) => string`, `renderCard: (item: T) => ReactNode`, `emptyText: string`, `size?`.
- Column = a lane: `section` with `aria-label` = column label, background `--color-surface-neutral-secondary`, border `1px --color-border-neutral-subtle`, radius `--r-card`, min-height 420px. A lane is not a Card (no card inside a card rule).
- Lane header: the one `Badge` (intent and icon of the status from `badgeFor('oppStatus', key)`, rule BD-01) with the label, and a count pill (`--fs-xs`, surface-neutral-primary, border neutral-default, radius 999px).
- Cards stack with gap 8px. An empty column shows a dashed box (`--color-border-neutral-strong`) with `emptyText` (`kb.empty`).

### KanbanCard
Presentational. Props: `title`, `desc`, `priority` (node), `due` (string), `owner` (string), `actions` (node, left), `menu` (node, right), `id`.
- Surface `--color-surface-neutral-primary`, border `1px --color-border-neutral-default`, radius `--r-card` (8px), padding 16px, gap 12px, **no shadow, no drag cursor**.
- Content, top to bottom:
  1. Title (customer name): `--fs-lg`, weight 700.
  2. Description: `--fs-sm`, `--color-text-secondary`.
  3. Row: priority `PriBadge` (size md), then due text pushed to the right (`.mut` tone).
  4. Owner (RM) name: `--fs-sm`, subtle-4. If the opportunity has no owner show the existing `own.missing` warning `Badge`.
  5. Footer row: `Take Action` as `Button type="link"`, More icon button (`more_vert`, transparent, neutral, size sm) pushed to the right.
- Keyboard: every control is a real button or link; the card itself is not focusable. Focus ring is the global one.

## 4. Data mapping (in `OppListView` / a new `OppKanbanView`, not inside the design-system components)
- Title: customer name (`cus(o.cid).name`). Description: `oTitle(o, lang)` (for example "Review use of Rp0.9B idle funds"). Priority: `PriBadge pri={o.pri}`. Due: `dueLabel(o.due, lang)`. Owner: `o.rm`.
- Column of a card: `o.status`. Order inside a column: priority rank (`RANK`), then score descending, then due ascending (same as the table's default order). Score is used for ordering only and is not shown.
- `View`: there is no View button (v1.65). The whole card is the View action (`KanbanCard onOpen`: the title is a real `<button class="kbt-b">` whose `::after` covers the card, so Enter/Space and a click anywhere work; hover/active/focus-visible states; the card is NOT `role="button"` because Take Action and More inside it would be nested interactive controls, axe rule `nested-interactive`) and goes to `#/opportunities/{id}` like the table link. Take Action and the More menu keep their own behaviour and do not open the detail.
- `Take Action`: same handler, permission and disabled rules as the table (`perms.take`, `perms.canTake`, disabled for completed / dismissed / expired and for no owner). Hidden for columns Completed, Dismissed, Expired.
- More menu uses the shared popover (`.pop`, flips above near the screen bottom) and contains only:
  - **Export** (`tbl.export`, icon `file_download`): shown when `perms.export`, disabled when `!perms.canExport`. Calls the existing single-row export (`onExport([id])`).
  - **Dismiss** (`tbl.dismiss`, icon `block`, danger text): shown when `perms.dismiss`, disabled when `!perms.canDismiss`, and **not shown** for Completed, Dismissed and Expired cards. Opens the existing `DismissDrawer` for that single opportunity.
  - If no item applies the More button is not rendered. Replace the table's `MENU_ITEMS` only for Kanban; the table menu is unchanged.
- After a dismiss is saved the card appears in the Dismissed column (the list reloads from the same store as today).
- States: loading, error, no result, partial data, `dup` and `conflict` scenario flags behave as in the table (reuse `LoadingState`, `ErrState` with Retry, the no-result `EmptyState`, the alerts). Scenarios must work in both views.

## 5. View state
- Current code keeps the view in component state, default `'kanban'`, persisted in `localStorage` key `kora.react.oppView` (a per-viewer convenience). Keep that, but make sure `npm run check:storage` passes (key naming and isolation rules in `tools/check_storage_isolation_v2.py`).
- Tests choose the view by setting that key (as the updated list tests already do); no `initialView` prop is needed.
- The view is not part of the URL.

## 6. Language and theme
- New i18n keys in EN and ID: `view.kanban` (Kanban), `view.table` (Table / Tabel), `kb.empty` (No opportunity in this stage / Tidak ada opportunity di tahap ini), `kb.board` (aria-label of the board, Opportunities by stage / Opportunity per tahap). Reuse `os.*`, `pri.*`, `tbl.*`, `own.missing`.
- Light and dark mode through tokens only. Nothing animates (the status dot was replaced by the one badge, 2026-10-26).

## 7. Files
- New: `src/design-system/components/KanbanBoard.tsx`, `KanbanCard.tsx` (move the markup out of `OppListView.tsx`); styles in `src/design-system/styles/53-opportunity-kanban.css` (exists: rewrite it with tokens only, see section 11).
- New: `src/features/opportunities/OppKanbanView.tsx` (mapping in section 4; the inline `Kanban` function in `OppListView.tsx` moves here).
- Changed: `OppListView.tsx` (toggle, switch between views), `OppListPage.tsx` (view state, single-row export and dismiss handlers), i18n files, Design page (`src/features/design/*`): add a "Kanban board" section with live examples and the rules of this spec.
- Docs: add the line to `docs/design-system/changelog.md` (version 1.54), move "Kanban board" from section 8 of `docs/design-system/principles.md` into the Patterns section, run `npm run docs:ds`, update `docs/migration-log.md`.

## 8. Tests (update the existing ones deliberately, say which and why)
- Existing parity tests that assume the table as first view (`oppListView`, `oppListPage`, `oppListRoute` unit tests, `tests/e2e/opportunities.spec.ts`, `consoleCrawl`, `fuzz`, `a11y`, `perf`) must open the Table view explicitly (`initialView="table"` in unit tests, or set the stored preference before navigation in e2e). Golden replay against the oracle stays on the Table view.
- New unit tests: `KanbanBoard` (column order, counts, empty column text, `renderCard` per item); `OppKanbanView` (status to column mapping, ordering, hidden Take Action on closed columns, menu items per role and per status, Dismiss opens the drawer, no drag attributes: no `draggable`); view toggle (default Kanban, switch, persistence per user); all list states and scenario flags in Kanban view.
- New e2e: `tests/e2e/opportunitiesKanban.spec.ts`: six columns in order, counts equal the table's counts for the same filters, a filter changes the cards, Dismiss moves a card to Dismissed, switch to Table and back, reload keeps the choice, all six roles open the page without console errors.
- a11y (`a11y.spec.ts`): the Opportunities route in both views must not exceed the axe budget in `baseline/a11y/axe-budget.json` for any rule; do not raise the budget. Contrast must pass in light and dark.
- Performance: `PERF_STRICT=1` budget must still pass. Optional improvement: load the DataTables chunk only when Table view opens.
- `designSystemDoc.test.ts` must be green after `npm run docs:ds`.

## 9. Out of scope
Drag and drop, moving a card by hand, bulk actions in Kanban view, WIP limits, swimlanes, card colour by priority, showing the score.

## 10. Done when
Typecheck clean, `npm test` green, `npm run test:e2e` green, a11y and perf budgets met, the Design page shows the Kanban section, the docs and changelog are updated, and the owner has opened `#/opportunities` in light and dark mode for all roles that see the page.

## 11. Gaps between the current code and the approved design (found 2026-10-21 by reading the repo)

Fix all of these; each one is a deviation from `DESIGN_SYSTEM.md` or from the approved mockup.

1. **Score is shown** on the card (`Score {n}`, key `ov.scoreL`). Remove it from the card. Keep score only as a sort key.
2. **Card text sizes and weights**: name is `--fs-sm` 600, description and meta are `--fs-xs`. Approved: name `--fs-lg` 700, description `--fs-sm`, owner `--fs-sm`, priority `PriBadge` size md (now sm). Layout: name, description, then one row with the priority badge on the left and the due text on the right, then owner, then footer.
3. **Radii and borders are hardcoded**: lane 12px, card 10px, switch 8px and 6px. Use `var(--r-card)` for lanes and cards. Card border `--color-border-neutral-default` (now subtle). Padding 16px, gap 12px. Remove the fixed `flex: 0 0 280px`: use equal-width columns, min 288px.
4. **Lane header** is plain text plus a neutral count badge. Approved (owner 2026-10-26, replacing the pulsing `DotBadge`): the one `Badge` with the stage intent and icon (New info `local_fire_department`, Assigned cyan `assignment_ind`, In progress purple `autorenew`, Completed success `task_alt`, Dismissed neutral `block`, Expired danger `event_busy`), no animation, plus the count pill.
5. **View switch** is a custom icon-only control (`.vsw`) with fixed sizes and a hardcoded shadow (`rgba(0,0,0,.12)`). Approved: the `SegToggle` component with text labels "Kanban" and "Table" (new short keys, EN and ID, or reuse; `ov.kanban` / `ov.table` today read "Kanban view" / "Table view"), Kanban first. Delete `.vsw` from the CSS.
6. **More menu** reuses the full table row menu. Approved: only Export and Dismiss, with the permission and status rules of section 4. The table menu stays as it is.
7. **Take Action** is rendered disabled in the Completed, Dismissed and Expired columns. Approved: not rendered there.
8. **Sorting** inside a column is priority rank then score. Add due date ascending as the last key.
9. **No hardcoded colours or sizes anywhere in `53-opportunity-kanban.css`**: only tokens and the existing classes. Remove the `box-shadow` on the switch; cards have no shadow.
10. **Tests**: `oppKanban.test.tsx` has two tests. Add those listed in section 8 (column order and counts, Take Action hidden on closed columns, menu content per role and status, Dismiss opens the drawer, no `draggable`, toggle persistence, list states and scenario flags in Kanban view) and the e2e and a11y checks.
11. **Docs**: nothing about the view switch, the removed stat cards or the Kanban is in `docs/design-system/changelog.md` yet. Add the entry (1.55) and run `npm run docs:ds`.

## 12. Other changes found in the repo that are outside this spec (confirm with the owner)

- Stat cards on the opportunity list: **removed, owner decision 2026-10-21** (reconfirmed). If code or tests bring them back, that is a regression against this spec.
- `04-tabs-badge.css` and `08-drawer.css`: text colour of warning soft badges, buttons and alerts changed from `--color-text-primary` to `--color-foreground-warning-strong`. **Decided by the owner 2026-10-21: keep.** Recorded in the changelog (1.54) and in `DESIGN_SYSTEM.md` section 3.2. Known effect: in light mode this is #ffa000 text on #fff8e1 (contrast about 1.9:1, below WCAG AA 4.5:1), so `a11y.spec.ts` strict mode may report more `color-contrast` nodes than `baseline/a11y/axe-budget.json`. After the run, the owner decides whether to raise the budget for those pages; Claude must not raise it by itself.
- `27-recommendation-plan-cards.css`: text colours replaced with tokens (fine).
- Menu count badges (`navCount` in `nav.ts`, `NavCnt` in `AppShell.tsx`, keys `nav.cntOpp`, `nav.cntAct`): new feature, not in the migration oracle. Needs a changelog line and a golden update note.
- `baseline/golden/css-source.json` was regenerated: the oracle CSS hash no longer matches the prototype. This is expected once CSS is added, but must be recorded in `docs/migration-log.md` as the start of the redesign phase (M14).
