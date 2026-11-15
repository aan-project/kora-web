# Cleanup of unused code (DS 1.83, owner decision 2026-10-25)

Evidence method: import graph from the entry points (`index.html`, `adapters-demo.html`, tests, tools) with dynamic and lazy imports followed; export-usage scan (every named export searched in `src`, `tests`, `tools`); `npm run check:css -- --warnings` (classes no source file uses); dependency scan (`package.json` against imports and configs); i18n key scan (key strings searched in `src`). Kept on purpose: `baseline/oracle`, goldens, used fixtures, login / branding / favicon assets, anything `docs:ds` or a test reads, the `dt-*` classes of the DataTables library.

## Deleted

| Item | Size | Evidence | Decision |
|---|---|---|---|
| `ProfileDrawer` in `src/features/profile/ProfileDrawers.tsx` (and its `onBack` path in `PrefsDrawer`) | ~1.3 KB of the file | No UI path opens it since v1.66 (header is static, AV-02); only the demo page and tests mounted it | delete (owner) |
| `profile-demo.html`, `src/demo/profile/main.tsx`, `profileDemo` entry of `vite.config.ts` | 565 B + 965 B | Second Vite entry that only mounted the profile drawer for PF-01 | delete (owner) |
| `tests/e2e/rules/profile.spec.ts` (PF-01) | 3812 B | Tests only the deleted drawer | delete; rule PF-01 becomes "dihapus" |
| Barrels `src/features/{activities,customers,home,opportunities}/index.ts` | 124 + 110 + 223 + 190 B | Unreachable: nothing imports them (pages are imported by file) | delete |
| 93 CSS selectors (`.pfb*`, profile drawer, flow, 31 other classes `check:css` reported as unused) in 07, 08, 09, 10, 16, 19, 49, 52, 55; `51-qa-button.css` is comments only | css raw -7.6 KB | `check:css` unused-class warnings 38 -> 7 (the 7 `dt-*` are in the allowlist: classes of the DataTables library) | delete with `tools/prune_css.mjs` (postcss) |
| Exports: `srMatch` (rules/eval.ts), `NO_DETAIL_FLAGS`, `DETAIL_TABS` (opportunities/detail.ts), `Preset` type (analytics/period.ts), `CUST_MENU` (custList.ts), `OPP_VIEWS` (opportunities/kanban.ts) | small | Zero references in `src`, `tests`, `tools` | delete |
| devDependency `@testing-library/jest-dom` | package only | Not imported anywhere, not in the vitest setup | delete (`package.json`, `package-lock.json`) |
| Test pieces for the drawer: profile case in `drawersVeil.test.tsx`, DrawerOnly comparison in `sidebarShell.test.tsx` | 2 cases | Test only the deleted component | delete, listed in `docs/migration-log.md` |

## Kept (candidates that did not pass the evidence)

| Item | Why kept |
|---|---|
| `ProfStatsView.tsx`, `profStats.ts` | Used by the user menu (`ProfStatsBlock`) |
| `PrefsDrawer` | Opened from the user menu |
| `dt-*` classes (7) | DataTables library markup, allowlist with reason |
| 222 orphan i18n keys (`/tmp/orphans.txt`, e.g. `prof.close`) | Rule: never delete i18n keys; reported to the owner (see the report of DS 1.83) |
| `baseline/oracle`, goldens, fixtures, login / branding / favicon assets | Owner exclusions |

## Measured

| | before | after |
|---|---|---|
| `dist` | 2568 KB | 2548 KB |
| JS raw / gzip | 2,336,297 / 740,098 B | 2,329,405 / 736,196 B |
| CSS raw / gzip | 164,498 / 26,447 B | 156,908 / 25,262 B |
| files in `src` | 350 | 345 |
