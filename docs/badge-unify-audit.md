# Badge unification: audit and design (2026-10-26)

**Status: audit and design only. Nothing in the app, CSS, tests, snapshots, i18n or register was changed.** Companion data: [badge-icon-map.json](badge-icon-map.json). Decision of the owner (2026-10-26): one badge style (soft), 4px radius, an icon that fits the value on the left, text in the colour of the intent; the dot (animated), fill and outline variants leave the API; one extra: an explicit "no icon" variant. Colours and intents stay as they are today.

## 0. Summary (10 lines)

1. **Users today:** 83 soft badge sites (`Badge` and the priority / outcome / segment / score wrappers), 88 dot badge sites (`DotBadge` and the four status wrappers), 0 fill, 0 outline; plus 5 counters (`Count`, `.cnt`), which are not badges. Sites that go through a wrapper stand for many values.
2. **By area:** Customer 360: 14; Design page: 21; Home card: 19; Kanban: 2; analytics / reports: 6; detail / editor: 20; drawer: 28; page: 23; recommendation: 15; scenario panel: 4; table: 19 (table in section 2).
3. **Values needing an icon:** 148 values in 25 groups; 85 distinct icons. 11 values come with 2-3 options, 6 kinds of labels are proposed as explicit "no icon" (data text).
4. **Owner decisions:** 17 (section 7), of which 3 are about contrast.
5. **Contrast finding (corrects 1.88):** the soft Badge ALREADY uses the `*-strong` foreground (`--x-fg:var(--color-foreground-<intent>-strong)`), the same tokens the old `.rxp-cf` pill used. The low values (light: success 3.66, warning 1.92, danger 4.36, info 4.03) are the `*-strong` tokens themselves, not a regression of the new badge. My 1.88 report said the opposite; that was wrong.
6. **Size risk:** a badge grows about 18px (icon 14 + gap 4); a former dot badge grows 18px as well. Measured on the running app (6 roles, 1440 and 390): 46 containers get taller or overflow, in 12 groups (section 5.5); the Signal rules table at 1440 stops fitting (1158 to 1197px, rule TB-13).
7. **Tests and goldens:** 32 golden files hold badge markup: 5,461 of 9,112 cases (+3 section goldens); about 12 unit and e2e test files assert dot, pulse or `.dbg`; about 100 of 214 visual snapshots change (range 90-120, the exact number comes from the dry run of batch 1).
8. **Rules to change:** BG-01, BG-02, BG-03, BG-04, BG-08, BT-06, PR-02, PR-05, LY-04, VR-02, DS-16 (section 6.1).
9. **Counters:** `Count` / `.cnt` is a separate class (not `.bdg`); it stays as it is. Labels that merely contain a number ("3 improved") are badges and are migrated.
10. **Recommended order:** B0 register, tokens, component, central map, Design page; B1 domain wrappers; B2 tables (Signal rules first); B3 cards, Home, analytics, recommendations; B4 Kanban; B5 drawers and detail headers; B6 singles and the scenario panel; B7 clean-up of the old CSS and tests (section 5).

## 1. What the badge is today (so the design starts from facts)

- `Badge` renders `span.bdg.t-soft.i-<intent>.s-<size>`: pill (radius 999px), height 20 (sm, md) or 24 (lg), padding 0 8px (lg 0 12px), font 12 / 14 / 16px, background `--x-sub`, text `--x-fg` (`src/design-system/styles/04-tabs-badge.css`, `tokens/buildTokens.ts:40`).
- `DotBadge` renders `span.dbg.i-<intent>.s-<size>[.live]`: an 8px dot (12px for lg) plus text in the default foreground, **no background**; the dot pulses when `.live` (`43-status-dot-badge.css`, keyframes `dbgPulse`, `dbgPulseL`, reduced-motion variant). `DOT_LIVE` in `domain/badgeMaps.ts` lists the ongoing statuses.
- There is no fill and no outline badge anywhere (rule BG-01; grep for `t-fill` finds nothing). So "fill and outline are removed" costs nothing in the app; only the dot goes.
- `Count` renders `span.cnt` (own base rule, grey pill with the number; `.cnt.hot` brand fill for the menu). It does not use `.bdg`.
- Intent tokens per intent (`buildTokens.ts:40-42`): `--x-sub` = `surface-<intent>-subtle-1` (neutral: `surface-neutral-secondary`), `--x-fg` = `foreground-<intent>-strong` (neutral: `foreground-neutral-subtle-4`). Intents in use: brand, success, warning, danger, info, neutral, purple, cyan (secondary exists but no badge uses it).
- Icon scale (`01-base.css:13-16`): `.ic` 16px, in `.s-sm` 14px, in `.s-md` and buttons 18px, in `.s-lg` 20px; table cells 14px.
- Icons are Material Icons Outlined ligatures loaded from Google Fonts (`index.html:8`): any icon name works, with no build step; offline the ligature text would show (the same risk as every icon today).

## 2. Inventory

### 2.1 Count by variant and area (JSX sites in `src/`, excluding the component definitions)

| area | soft (Badge + wrappers) | dot (DotBadge + wrappers) | counters |
|---|---:|---:|---:|
| Customer 360 | 9 | 5 | 1 |
| Design page | 10 | 11 | 2 |
| Home card | 4 | 15 | 0 |
| Kanban | 2 | 0 | 0 |
| analytics / reports | 4 | 2 | 0 |
| detail / editor | 7 | 13 | 0 |
| drawer | 7 | 21 | 0 |
| page | 13 | 10 | 0 |
| recommendation | 13 | 2 | 0 |
| scenario panel | 4 | 0 | 1 |
| table | 10 | 9 | 0 |
| **total** | **83** | **88** | **5** |

Wrappers (each stands for several values): `PriBadge` 7 sites (soft, priority), `OutBadge` 7 (soft, outcome), `SegBadge` 4 (soft, segment), `SrBadge` 2 (soft, score changed), `StBadge` 11 (dot, opportunity status), `AStBadge` 7 (dot, activity status), `BStBadge` 9 (dot, brief status), `CStBadge` 4 (dot, customer status). Kanban column headers use `DotBadge` with the opportunity status map. Sizes in use: sm 75, md 21, lg 2, table size variable 26, default 19.

### 2.2 Other places that print badges

- **CSS:** `.bdg` and `.dbg` base rules (04, 43), `.i-warning.t-soft` (04:13), `.bp .bdg` (08:17, preview boxes ignore pointer events), `.dslog .bdg` (18:7), `.sec>.bdg` (52:126), `.odbdg` (header badge row). Counter rules: `.cnt*` in 04, 09, 11, 17.
- **HTML strings / DataTables renderers:** none. The kit tables render React elements, and the export writers print plain labels, so there is no string-HTML badge to migrate. The only HTML strings are the frozen goldens (below).
- **Goldens (`baseline/golden/*.json`, captured from the frozen prototype):** 32 files contain `bdg` or `dbg` markup. Cases with a badge / all cases: rules-detail 742/891, rules-list 434/850, marketing-req 864/864, marketing-brief 362/488, analytics 223/268, cust360tabs 213/271, brand 208/547, rx-panel 225/255, rules-editor-drawers 180/180, rules-editor-view 244/666, marketing-aud 296/968, marketing-view 308/612, reports-view 368/584, rules-drawers 216/345, opp-detail 107/116, users 72/160, and 16 smaller ones; in total **5,461 of 9,112 cases**, plus the section goldens `ds-page` (18 sections), `home-parts` (152), `qa-panel` (40).
- **Tests that assert the old badge:** `tests/unit/rules/ui.rules.test.tsx` (BG-01 to BG-04), `tests/unit/rules/radius.rules.test.ts` (BT-06, CD-12), `tests/unit/cssSafety.test.ts` (PR-02 base selectors incl. `.dbg`), `tests/unit/noShadowComponents.test.ts` (PR-05 and the export list `Count,Badge,DotBadge`), `tests/unit/kanbanBoard.test.tsx` (`.dbg.live` on the columns), `tests/unit/rules/ruledetail.rules.test.tsx` (`.odbdg .dbg`), `tests/unit/rules/signaltab.rules.test.tsx` (`.sgo .bdg, .sgo .dbg` = 2), `tests/unit/uiKitPrimitives.test.tsx` and `tests/unit/dsBehaviour.test.tsx` (golden of DotBadge), `tests/e2e/rules/grid4.spec.ts` (LY-04 `.bdg.s-sm`), `tests/e2e/visual/elements.spec.ts` (VR-02 `.bdg, .dbg, .cnt`), `tests/e2e/rules/rxbadge.spec.ts` (BG-08), `tests/e2e/designSearch.spec.ts` (searches the component name "DotBadge"), `tests/e2e/customers.spec.ts` (`[data-elig] .bdg`), `tests/e2e/designHero.spec.ts` (DS-16). 214 visual snapshots exist; the ones that show a badge change (about 100).
- **Docs:** `docs/DESIGN_SYSTEM.md` (generated), `principles.md` section "Status and categories", register rows BG-01..BG-08, the Design page badge section (`ComponentSections.tsx:64-100`: sizes x intents, status dots live and still, domain wrappers, confidence, role).
- **Badge-like things that are not `Badge`** (noted, handled by the component-reuse audit, not by this migration): `.hp-st` (icon + status text in Home, `HomeParts.tsx:83`), `.c3sc`, `.rk`, `.chip`, `.lga-pill`, `.qa-n`, `.jcnt`. `.hp-st` is the closest to the new look: it is an icon plus a status label; the owner may fold it into the Badge (decision 14).

### 2.3 Counters

`Count` (7 JSX sites, 5 outside the component files) and `span.cnt.hot` in the menu (`AppShell.tsx:40`) use the class `.cnt`, whose base rule is separate from `.bdg` (04-tabs-badge.css:4). **The audit did not find a counter that uses the badge classes**, so counters stay as they are. Two things to know: (a) several `Badge`s carry a number inside a label (`pm.cnt.*` "3 improved", `sr.fd.cnt.*` "2 blocking", `rq.pending`, `qa.activeN`, `hr.wl.over`): they are labels with a count, not counters, and are migrated as badges; (b) `.btn .cnt` and the tab counter recolour `.cnt`, untouched.

### 2.4 Every site (file:line)

Columns: file:line, component, variant today, intent or value expression, label expression (`{...}` = dynamic, from data or i18n), size, context, label source.

| file:line | component | variant | intent / value | label | size | context | label |
|---|---|---|---|---|---|---|---|
| app/shell/AppShell.tsx:40 | raw:span | counter (raw .cnt) |  |  | default | page | fixed |
| design-system/components/Badge.tsx:5 | raw:span | counter (raw .cnt) |  |  | default | DS component | fixed |
| design-system/components/Badge.tsx:8 | raw:span | definition |  |  | default | DS component | fixed |
| design-system/components/Badge.tsx:11 | raw:span | definition |  |  | default | DS component | fixed |
| design-system/components/Button.tsx:20 | Count | counter |  |  | sm | DS component | fixed |
| design-system/components/Card.tsx:23 | Count | counter |  |  | sm | DS component | fixed |
| design-system/components/DomainBadges.tsx:7 | Badge | soft | {PRI[pri]} | {t('pri.' + pri)} | size | DS component | data |
| design-system/components/DomainBadges.tsx:8 | DotBadge | dot | {STS[st]![0]} | {t('os.' + st)} | size | DS component | data |
| design-system/components/DomainBadges.tsx:9 | DotBadge | dot | {ASTS[st]![0]} | {t('as.' + st)} | size | DS component | data |
| design-system/components/DomainBadges.tsx:10 | DotBadge | dot | {BSI[st] // 'neutral'} | {t('bs.' + st)} | size | DS component | data |
| design-system/components/DomainBadges.tsx:11 | Badge | soft | {OUT_I[k] // 'info'} | {t('out.' + k)} | size | DS component | data |
| design-system/components/DomainBadges.tsx:12 | Badge | soft | {SEGI[seg] // 'neutral'} | {seg} | size | DS component | data |
| design-system/components/DomainBadges.tsx:13 | DotBadge | dot | {CST[st]} | {t('cst.' + st)} | size | DS component | data |
| design-system/components/KanbanBoard.tsx:19 | DotBadge | dot | {c.intent} | {c.label} | size | DS component | data |
| design-system/components/OptionCard.tsx:12 | Badge | soft | neutral | {x} | sm | DS component | data |
| design-system/components/Tabs.tsx:23 | Count | counter |  |  | size | DS component | fixed |
| features/activities/ActFlowDrawers.tsx:67 | OutBadge | soft | {A.outcome} |  | md | drawer | data |
| features/activities/ActFlowDrawers.tsx:67 | StBadge | dot | {o.status} |  | md | drawer | data |
| features/activities/ActListView.tsx:111 | AStBadge | dot | {x} |  | tsz | table | data |
| features/activities/ActListView.tsx:116 | Badge | soft | warning | {t('act.conflictB')} | sm | table | data |
| features/admin/BrandingView.tsx:45 | Badge | soft | danger | {t('adm.pv.hi')} | md | page | data |
| features/admin/BrandingView.tsx:45 | Badge | soft | warning | {t('adm.pv.md')} | md | page | data |
| features/admin/BrandingView.tsx:45 | CStBadge | dot | active |  | md | page | data |
| features/admin/BrandingView.tsx:45 | StBadge | dot | new |  | md | page | data |
| features/admin/BrandingView.tsx:47 | Badge | soft | danger | {t('adm.pv.hi')} | sm | page | data |
| features/admin/BrandingView.tsx:47 | CStBadge | dot | active |  | sm | page | data |
| features/admin/BrandingView.tsx:48 | Badge | soft | warning | {t('adm.pv.md')} | sm | page | data |
| features/admin/BrandingView.tsx:48 | StBadge | dot | new |  | sm | page | data |
| features/admin/RulesCfgView.tsx:90 | DotBadge | dot | {p.avail ? 'success' : 'neutral'} | {t(p.avail ? 'rl.c.on' : 'rl.c.off')} | sm | page | data |
| features/admin/RulesCfgView.tsx:93 | Badge | soft | purple | {t('rx.pv.demo')} | md | page | data |
| features/admin/RulesCfgView.tsx:103 | Badge | soft | info | {t('sig.' + k)} | size | page | data |
| features/admin/RulesCfgView.tsx:125 | Badge | soft | {b[1]} | {t(b[0])} | sm | page | data |
| features/admin/RulesCfgView.tsx:145 | DotBadge | dot | warning | {t('ph.badge')} | md | page | data |
| features/admin/RulesCfgView.tsx:146 | DotBadge | dot | neutral | {t('int.nc')} | sm | page | data |
| features/admin/UsersView.tsx:42 | Badge | soft | {act ? 'info' : 'neutral'} | {t(act ? 'um.kAct' : 'um.kView')} | sm | page | data |
| features/admin/UsersView.tsx:69 | Badge | soft | brand | {t('users.current')} | sm | page | data |
| features/admin/UsersView.tsx:73 | Badge | soft | {ACTION_PERMS.includes(x) ? 'info' : 'neutral' | {t('pl.' + x)} | sm | page | data |
| features/admin/UsersView.tsx:84 | Badge | soft | {ROLE_I[u[1]] // 'brand'} | {t('role.' + u[1] + '.name')} | ts | page | data |
| features/admin/UsersView.tsx:85 | Badge | soft | warning | {t('team.none')} | ts | page | data |
| features/admin/UsersView.tsx:86 | DotBadge | dot | {statusOf(u) === 'inactive' ? 'neutral' : 'suc | {t(statusOf(u) === 'inactive' ? 'users.inactiv | ts | page | data |
| features/analytics/AnParts.tsx:82 | DotBadge | dot | {ST_I[s.st]!} | {t('pm.st.' + s.st)} | md | analytics / reports | data |
| features/analytics/AnParts.tsx:83 | Badge | soft | neutral | {fill(t('pm.cnt.nc'), { n: M.rows.filter((r) = | sm | analytics / reports | data |
| features/analytics/AnParts.tsx:83 | Badge | soft | {k === 'better' ? 'success' : k === 'worse' ?  | {fill(t('pm.cnt.' + k), { n: cnt(k) })} | sm | analytics / reports | data |
| features/analytics/AnParts.tsx:113 | Badge | soft | {CONF_I[f.conf]!} | {t('pm.cf.' + f.conf)} | sm | analytics / reports | data |
| features/analytics/AnParts.tsx:125 | Badge | soft | {PRI[a.pri]!} | {t('pri.' + a.pri)} | sm | analytics / reports | data |
| features/customers/Cust360Parts.tsx:24 | StBadge | dot | {o.status} |  | sm | Customer 360 | data |
| features/customers/Cust360Parts.tsx:33 | Count | counter |  |  | sm | Customer 360 | fixed |
| features/customers/Cust360Tabs.tsx:73 | Badge | soft | {PRI[LVL[x[0]]!]} | {t('lvl.' + LVL[x[0]])} | ts | Customer 360 | data |
| features/customers/Cust360Tabs.tsx:96 | OutBadge | soft | {e.out} |  | sm | Customer 360 | data |
| features/customers/Cust360Tabs.tsx:111 | Badge | soft | {ch <= -5 ? 'danger' : ch >= 5 ? 'success' : ' | {(ch > 0 ? '+' : '') + ch + '%'} | md | Customer 360 | data |
| features/customers/Cust360Tabs.tsx:136 | Badge | soft |  | {t('risk.' + c.risk)} | md | Customer 360 | data |
| features/customers/Cust360Tabs.tsx:140 | Badge | soft | success | {t(k)} | md | Customer 360 | data |
| features/customers/Cust360Tabs.tsx:141 | Badge | soft | neutral | {t(k)} | md | Customer 360 | data |
| features/customers/Cust360Tabs.tsx:155 | AStBadge | dot | {e.ast!} |  | sm | Customer 360 | data |
| features/customers/Cust360Tabs.tsx:158 | Badge | soft |  | {t('ch.' + e.ch)} | sm | Customer 360 | data |
| features/customers/Cust360Tabs.tsx:158 | OutBadge | soft | {e.out} |  | sm | Customer 360 | data |
| features/customers/Cust360Tabs.tsx:195 | PriBadge | soft | {o.pri} |  | sm | Customer 360 | data |
| features/customers/Cust360Tabs.tsx:195 | StBadge | dot | {o.status} |  | sm | Customer 360 | data |
| features/customers/Cust360Tx.tsx:86 | DotBadge | dot | {TXS[r.st]} | {t('txs.' + r.st)} | tsz | table | data |
| features/customers/CustListView.tsx:45 | SegBadge | soft | {c.seg} |  | size | table | data |
| features/customers/CustListView.tsx:49 | Badge | soft | warning | {t('own.missing')} | size | table | data |
| features/customers/CustListView.tsx:50 | CStBadge | dot | {c.status} |  | size | table | data |
| features/customers/CustPanel.tsx:56 | DotBadge | dot | warning | {t('c3.chk')} | sm | Customer 360 | data |
| features/customers/CustPanel.tsx:64 | DotBadge | dot | danger | {t('c3.exp')} | sm | Customer 360 | data |
| features/design/ComponentSections.tsx:74 | Badge | soft | {i} | {t('intent.' + i)} | s | Design page | data |
| features/design/ComponentSections.tsx:76 | Count | counter |  |  | md | Design page | fixed |
| features/design/ComponentSections.tsx:76 | Count | counter |  |  | md | Design page | fixed |
| features/design/ComponentSections.tsx:79 | PriBadge | soft | {p} |  | md | Design page | data |
| features/design/ComponentSections.tsx:80 | StBadge | dot | {x} |  | md | Design page | data |
| features/design/ComponentSections.tsx:82 | AStBadge | dot | {x} |  | md | Design page | data |
| features/design/ComponentSections.tsx:84 | BStBadge | dot | {x} |  | md | Design page | data |
| features/design/ComponentSections.tsx:85 | CStBadge | dot | {x} |  | md | Design page | data |
| features/design/ComponentSections.tsx:89 | DotBadge | dot | success | {B('Status', 'Status')} | lg | Design page | data |
| features/design/ComponentSections.tsx:89 | DotBadge | dot | success | {B('Status', 'Status')} | lg | Design page | data |
| features/design/ComponentSections.tsx:91 | DotBadge | dot | purple | {t('size.' + z)} | z | Design page | data |
| features/design/ComponentSections.tsx:94 | OutBadge | soft | {x} |  | md | Design page | data |
| features/design/ComponentSections.tsx:95 | SegBadge | soft | {x} |  | md | Design page | data |
| features/design/ComponentSections.tsx:96 | Badge | soft | {CONF_I[x]} | {t('rx.cf.' + x)} | md | Design page | data |
| features/design/ComponentSections.tsx:97 | Badge | soft | {ROLE_I[k]} | {t('role.' + k + '.name')} | md | Design page | data |
| features/design/DesignPage.tsx:226 | Badge | soft | neutral | {'v' + (latestEntry(DS_LIVE.log)?.[0] ?? DS_LI | md | Design page | data |
| features/design/FormSections.tsx:191 | DotBadge | dot | danger | {t('sr.cs.attn')} | sm | Design page | data |
| features/design/ListSections.tsx:143 | StBadge | dot | {o.status} |  | sm | Design page | data |
| features/design/PatternSections.tsx:108 | DotBadge | dot | success | {B('Ready', 'Siap')} | sm | Design page | data |
| features/design/PatternSections.tsx:282 | Badge | soft | warning | {t('own.missing')} | default | Design page | data |
| features/design/PatternSections.tsx:282 | PriBadge | soft | {x.pri} |  | default | Design page | data |
| features/design/TimelineExamples.tsx:12 | DotBadge | dot | success | Active | md | Design page | fixed |
| features/design/ds.tsx:72 | Badge | soft | {v === DS_LIVE.version ? 'brand' : 'neutral'} | {'v' + v} | sm | Design page | data |
| features/home/AdmHome.tsx:72 | DotBadge | dot | {p.avail ? 'success' : 'danger'} | {t(p.avail ? 'hr.adm.av' : 'hr.adm.na')} | ts | Home card | data |
| features/home/AdmHome.tsx:84 | DotBadge | dot | neutral | {t('int.nc')} | sm | Home card | data |
| features/home/AdmHome.tsx:84 | DotBadge | dot | warning | {t('ph.badge')} | md | Home card | data |
| features/home/HomeCards.tsx:31 | BStBadge | dot | {r.status} |  | sm | Home card | data |
| features/home/HomeCards.tsx:38 | Badge | soft | info | {fill(t('rq.pending'), { n: p })} | md | Home card | data |
| features/home/HomeCards.tsx:61 | DotBadge | dot | danger | {t('rx.st.unavail')} | sm | Home card | data |
| features/home/HomeCards.tsx:61 | DotBadge | dot | neutral | {t('rx.st.none')} | sm | Home card | data |
| features/home/HomeCards.tsx:61 | DotBadge | dot | success | {t('rx.st.confirmed')} | sm | Home card | data |
| features/home/HomeCards.tsx:61 | DotBadge | dot | warning | {t('rx.st.pending')} | sm | Home card | data |
| features/home/HomeCards.tsx:65 | OutBadge | soft | {out.key} |  | sm | Home card | data |
| features/home/HomeParts.tsx:80 | Badge | soft | {PRI[o.pri]} | {t('pri.' + o.pri)} | sm | Home card | data |
| features/home/HomeParts.tsx:112 | DotBadge | dot | brand | {t('cal.now')} | sm | Home card | data |
| features/home/HomeParts.tsx:112 | DotBadge | dot | success | {t('cal.done')} | sm | Home card | data |
| features/home/MktHome.tsx:46 | BStBadge | dot | {b.status} |  | sm | Home card | data |
| features/home/MktHome.tsx:59 | BStBadge | dot | {b.status} |  | sm | Home card | data |
| features/home/MktHome.tsx:104 | Badge | soft | info | {t('sig.' + k)} | ts | Home card | data |
| features/home/SupHome.tsx:68 | DotBadge | dot | danger | {fill(t('hr.wl.over'), { n: ov })} | sm | Home card | data |
| features/home/SupHome.tsx:68 | DotBadge | dot | success | {t('hr.wl.ok')} | sm | Home card | data |
| features/home/SupHome.tsx:77 | AStBadge | dot | overdue |  | sm | Home card | data |
| features/marketing/AudDrawer.tsx:95 | SegBadge | soft | {cu.seg} |  | sm | drawer | data |
| features/marketing/AudDrawer.tsx:97 | Badge | soft | purple | {t('aud.manual')} | sm | drawer | data |
| features/marketing/BriefDrawer.tsx:38 | BStBadge | dot | {ex!.status} |  | md | drawer | data |
| features/marketing/BriefDrawer.tsx:49 | BStBadge | dot | {st} |  | md | drawer | data |
| features/marketing/KitTable.tsx:80 | DotBadge | dot | {s.status === 'active' ? 'success' : 'neutral' | {t('sgs.' + s.status)} | tsz | table | data |
| features/marketing/KitTable.tsx:90 | BStBadge | dot | {b.status} |  | tsz | table | data |
| features/marketing/KitTable.tsx:98 | Badge | soft | {PRI[q.pri]} | {t('pri.' + q.pri)} | tsz | table | data |
| features/marketing/KitTable.tsx:100 | BStBadge | dot | {q.status} |  | tsz | table | data |
| features/marketing/ReqDrawer.tsx:40 | BStBadge | dot | {r.status} |  | md | drawer | data |
| features/marketing/ReqDrawer.tsx:43 | Badge | soft | {PRI[r.pri]} | {t('pri.' + r.pri)} | md | drawer | data |
| features/marketing/ReqDrawer.tsx:46 | SegBadge | soft | {m.c.seg} |  | sm | drawer | data |
| features/marketing/ReqDrawer.tsx:51 | AStBadge | dot | {aStatus(a)} |  | sm | drawer | data |
| features/opportunities/BulkDrawers.tsx:40 | StBadge | dot | {o.status} |  | sm | drawer | data |
| features/opportunities/OppDetailParts.tsx:57 | PriBadge | soft | {o.pri} |  | sm | detail / editor | data |
| features/opportunities/OppDetailParts.tsx:57 | StBadge | dot | {st} |  | sm | detail / editor | data |
| features/opportunities/OppDetailParts.tsx:75 | DotBadge | dot | danger | {t('rx.st.unavail')} | sm | detail / editor | data |
| features/opportunities/OppDetailParts.tsx:75 | DotBadge | dot | success | {t('rx.st.confirmed')} | sm | detail / editor | data |
| features/opportunities/OppDetailParts.tsx:75 | DotBadge | dot | warning | {t('rx.st.pending')} | sm | detail / editor | data |
| features/opportunities/OppDetailParts.tsx:86 | AStBadge | dot | {aStatus(a)} |  | sm | detail / editor | data |
| features/opportunities/OppDetailParts.tsx:88 | OutBadge | soft | {out.key} |  | sm | detail / editor | data |
| features/opportunities/OppDetailParts.tsx:138 | Badge | soft | info | {t('sig.' + o.type)} | sm | detail / editor | data |
| features/opportunities/OppDetailView.tsx:61 | AStBadge | dot | {e.ast as string} |  | sm | detail / editor | data |
| features/opportunities/OppDetailView.tsx:61 | OutBadge | soft | {e.out} |  | sm | detail / editor | data |
| features/opportunities/OppKanbanView.tsx:28 | PriBadge | soft | {o.pri} |  | default | Kanban | data |
| features/opportunities/OppKanbanView.tsx:29 | Badge | soft | warning | {t('own.missing')} | default | Kanban | data |
| features/opportunities/OppListView.tsx:52 | PriBadge | soft | {o.pri} |  | size | table | data |
| features/opportunities/OppListView.tsx:53 | Badge | soft | warning | {t('own.missing')} | size | table | data |
| features/opportunities/OppListView.tsx:55 | StBadge | dot | {o.status} |  | size | table | data |
| features/opportunities/OppListView.tsx:60 | Badge | soft | warning | {t('rx.scoreNa')} | size | table | data |
| features/opportunities/TakeDrawer.tsx:48 | StBadge | dot | {o.status} |  | md | drawer | data |
| features/reports/RepDrawers.tsx:75 | DotBadge | dot | danger | {t('rp.cfgScope')} | sm | drawer | data |
| features/reports/RepDrawers.tsx:75 | DotBadge | dot | success | {t('rp.cfgOk')} | sm | drawer | data |
| features/reports/RepDrawers.tsx:75 | DotBadge | dot | warning | {t('rp.cfgBad')} | sm | drawer | data |
| features/reports/RepDrawers.tsx:87 | DotBadge | dot | success | {t('rp.st.' + r.status)} | sm | drawer | data |
| features/reports/ReportsView.tsx:39 | DotBadge | dot | {ST_I[M.st.st]!} | {t('pm.st.' + M.st.st)} | md | analytics / reports | data |
| features/rules/RuleDetailView.tsx:88 | PriBadge | soft | {cur.sev} |  | sm | detail / editor | data |
| features/rules/RuleDetailView.tsx:91 | Badge | soft | neutral | {g} | sm | detail / editor | data |
| features/rules/RuleDetailView.tsx:104 | DotBadge | dot | danger | {t('sr.ex.fail')} | sm | detail / editor | data |
| features/rules/RuleDetailView.tsx:104 | DotBadge | dot | neutral | {t('sr.ex.none')} | sm | detail / editor | data |
| features/rules/RuleDetailView.tsx:104 | DotBadge | dot | neutral | {t('sr.st.' + x.status)} | sm | detail / editor | data |
| features/rules/RuleDetailView.tsx:104 | DotBadge | dot | success | {t('sr.ex.ok')} | sm | detail / editor | data |
| features/rules/RuleDetailView.tsx:110 | DotBadge | dot | {apr[0]} | {t(apr[1])} | sm | detail / editor | data |
| features/rules/RuleDetailView.tsx:279 | DotBadge | dot | success | {t('sr.vr.cur')} | sm | detail / editor | data |
| features/rules/RuleEditorDrawers.tsx:20 | DotBadge | dot | danger | {t('sr.rd.unmapped')} | sm | drawer | data |
| features/rules/RuleEditorDrawers.tsx:21 | Badge | soft | info | {t('sr.rd.evs')} | sm | drawer | data |
| features/rules/RuleEditorDrawers.tsx:29 | DotBadge | dot | {bi[0]} | {t(bi[1])} | sm | drawer | data |
| features/rules/RuleEditorDrawers.tsx:55 | DotBadge | dot | {bi[0]} | {t(bi[1])} | sm | drawer | data |
| features/rules/RuleEditorDrawers.tsx:56 | DotBadge | dot | info | {fill(t('sr.ds.used'), { n: u.fl.length })} | sm | drawer | data |
| features/rules/RuleEditorDrawers.tsx:67 | Badge | soft | neutral | {x.m} | sm | drawer | data |
| features/rules/RuleEditorView.tsx:214 | Badge | soft | brand | {t('sr.family')} | default | detail / editor | data |
| features/rules/RuleEditorView.tsx:236 | DotBadge | dot | neutral | {t('sr.w.same')} | sm | detail / editor | data |
| features/rules/RulesDrawers.tsx:123 | DotBadge | dot | info | {t('sr.r.ex') + ' · ' + x.ex.id} | sm | drawer | data |
| features/rules/RulesDrawers.tsx:123 | DotBadge | dot | neutral | {t('sr.r.cool')} | sm | drawer | data |
| features/rules/RulesDrawers.tsx:123 | DotBadge | dot | success | {t('sr.r.new')} | sm | drawer | data |
| features/rules/RulesDrawers.tsx:123 | DotBadge | dot | warning | {t('sr.r.def')} | sm | drawer | data |
| features/rules/RulesDrawers.tsx:124 | DotBadge | dot | neutral | {t('sr.res.tN')} | sm | drawer | data |
| features/rules/RulesDrawers.tsx:124 | DotBadge | dot | warning | {t(x.why === 'stale' ? 'sr.rn.stale' : 'sr.rn. | sm | drawer | data |
| features/rules/RulesKitTable.tsx:32 | DotBadge | dot | {SR_SI[s] // 'neutral'} | {t('sr.st.' + s)} | size | table | data |
| features/rules/RulesKitTable.tsx:33 | DotBadge | dot | {SR_RI[s]} | {t('sr.rd.' + s)} | size | table | data |
| features/rules/RulesKitTable.tsx:34 | Badge | soft | purple | {t('sr.scoreChanged')} | size | table | data |
| features/rules/RulesKitTable.tsx:65 | Badge | soft | info | {t('sig.' + r.type)} | tsz | table | data |
| features/rules/RulesListView.tsx:81 | Badge | soft | danger | {String(x.last.err)} | sm | table | data |
| features/rules/RulesLogic.tsx:41 | Badge | soft | {l === 'err' ? 'danger' : l === 'warn' ? 'warn | {fill(t('sr.fd.cnt.' + l), { n: vis.filter((x) | sm | page | data |
| features/rx/RxPanel.tsx:45 | Badge | soft | purple | {t('sr.scoreChanged')} | size | recommendation | data |
| features/rx/RxPanel.tsx:56 | Badge | soft | warning | {t('rx.scoreNa')} | sm | recommendation | data |
| features/rx/RxPanel.tsx:56 | Badge | soft | {CONF_I[r.conf]} | {fill(t('rxp.cf'), { c: t('rx.cf.' + r.conf) } | sm | recommendation | data |
| features/rx/RxPanel.tsx:111 | SrBadge | soft |  |  | md | recommendation | data |
| features/rx/RxPanel.tsx:122 | Badge | soft | brand | {t('rx.a.' + r.act)} | sm | recommendation | data |
| features/rx/RxPanel.tsx:122 | Badge | soft | success | {t('rx.top')} | sm | recommendation | data |
| features/rx/RxPanel.tsx:126 | Badge | soft | warning | {t('rx.needsVer')} | sm | recommendation | data |
| features/rx/RxPanel.tsx:126 | Badge | soft | warning | {t('rx.scoreNa')} | sm | recommendation | data |
| features/rx/RxPanel.tsx:126 | Badge | soft | {CONF_I[r.conf]} | {fill(t('rx.conf'), { c: t('rx.cf.' + r.conf)  | sm | recommendation | data |
| features/rx/RxPanel.tsx:126 | SrBadge | soft |  |  | default | recommendation | data |
| features/rx/RxPanel.tsx:164 | DotBadge | dot | success | {t('rx.cmp.allPass')} | sm | recommendation | data |
| features/rx/RxPanel.tsx:164 | DotBadge | dot | warning | {fill(t('rx.cmp.warnN'), { n: w })} | sm | recommendation | data |
| features/rx/RxPanel.tsx:166 | Badge | soft | warning | {t('rx.scoreNa')} | sm | recommendation | data |
| features/rx/RxPanel.tsx:176 | Badge | soft | {CONF_I[r.conf]} | {t('rx.cf.' + r.conf)} | sm | recommendation | data |
| features/rx/RxParts.tsx:15 | Badge | soft | {PROV[k]} | {t('rx.pv.' + k)} | sm | recommendation | data |
| features/shared/UserName.tsx:39 | DotBadge | dot | {f.status === 'active' ? 'success' : 'neutral' | {t('users.' + f.status)} | md | page | data |
| features/shared/UserName.tsx:57 | DotBadge | dot | {f.status === 'active' ? 'success' : 'neutral' | {t('users.' + f.status)} | md | page | data |
| scenarios/QaPanel.tsx:49 | Badge | soft | purple | {t('qa.active')} | sm | scenario panel | data |
| scenarios/QaPanel.tsx:49 | Badge | soft | {SEV_INTENT[m.sv]} | {t('sev.' + m.sv)} | sm | scenario panel | data |
| scenarios/QaPanel.tsx:60 | Badge | soft | purple | {fill(t('qa.activeN'), { n: nAct })} | md | scenario panel | data |
| scenarios/QaPanel.tsx:60 | Badge | soft | warning | {t('qa.label')} | md | scenario panel | data |
| scenarios/QaPanel.tsx:66 | Count | counter |  |  | sm | scenario panel | fixed |

## 3. Icon map

Rules used: one icon per value across the app; different icons for values that show together in one list; icon size follows the scale (14px in sm and md badges, 16px in lg, see section 4); no ambiguous icon (the ones that are not obvious carry options and are listed as decisions). Icons that already exist in the app are reused (`STI_IC`, `CHI`, `BCHI`, `TYI`, the Alert icons). The same data is in `docs/badge-icon-map.json`. 148 values, 85 distinct icons.

### 3.1 Opportunity status (os.*)

Today: StBadge -> DotBadge; `STS` in src/domain/badgeMaps.ts; Kanban column headers use the same map.

All six already have an icon in `STI_IC` (Home); the badge reuses it, so the app has one icon per status.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `new` | New | info | `fiber_new` | the icon the Home panel already uses (STI_IC) | tidak |  |
| `assigned` | Assigned | cyan | `assignment_ind` | STI_IC (Home) | tidak |  |
| `in_progress` | In Progress | purple | `autorenew` | STI_IC (Home): work going on | tidak |  |
| `completed` | Completed | success | `task_alt` | STI_IC (Home): done = checked circle | tidak |  |
| `dismissed` | Dismissed | neutral | `block` | STI_IC (Home) | tidak |  |
| `expired` | Expired | danger | `event_busy` | STI_IC (Home): the date passed | tidak |  |

### 3.2 Activity status (as.*)

Today: AStBadge -> DotBadge; `ASTS`.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `open` | Open | info | `radio_button_unchecked` | empty circle = still to do; pairs with the checked circle of Completed | tidak | radio_button_unchecked (proposed); pending_actions; play_circle_outline |
| `followup` | Follow-up | warning | `update` | clock with arrow = come back to it; same icon for the outcome "Follow-up Required" | tidak |  |
| `done` | Completed | success | `task_alt` | same value as Opportunity "Completed": same icon | tidak |  |
| `overdue` | Overdue | danger | `alarm` | time has run out; differs from Expired (event_busy) because the two can sit in one row | tidak | alarm (proposed); running_with_errors; history_toggle_off |

### 3.3 Marketing brief / request status (bs.*)

Today: BStBadge -> DotBadge; `BSI`.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `draft` | Draft | neutral | `edit_note` | same icon for Draft of a Signal rule | tidak |  |
| `submitted` | Submitted | info | `send` | sent to review | tidak |  |
| `accepted` | Accepted | success | `thumb_up_off_alt` | not the checked circle, so that Accepted and Completed differ when they sit in one list | tidak |  |
| `rejected` | Rejected | danger | `highlight_off` | same icon for Rejected of a Signal rule (already used in the excluded list of the recommendations) | tidak |  |
| `completed` | Completed | success | `task_alt` | same value, same icon | tidak |  |
| `cancelled` | Cancelled | neutral | `block` | same icon as Dismissed (both: stopped, neutral) | tidak |  |

### 3.4 Customer and user status (cst.*, users.*, sgs.*, rl.c.*)

Today: CStBadge, DotBadge in UsersView, UserName, KitTable (segments), catalog.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `active` | Active | success | `check_circle_outline` | "active / on / available": the success icon of the Alert; one icon for every "Active" | tidak |  |
| `inactive` | Inactive | neutral | `remove_circle_outline` | minus in a circle = off | tidak |  |
| `archived` | Archived | neutral | `inventory_2` | same icon as Archived of a Signal rule | tidak |  |
| `on` | Available (catalog) | success | `check_circle_outline` | same as Active | tidak |  |
| `off` | Unavailable (catalog) | neutral | `block` | not offered | tidak |  |

### 3.5 Transaction status (txs.*)

Today: DotBadge in Cust360Tx; `TXS`.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `settled` | Settled | success | `task_alt` | completed money movement | tidak |  |
| `pending` | Pending | warning | `schedule` | waiting | tidak |  |
| `failed` | Failed | danger | `error_outline` | the danger icon of the Alert | tidak |  |

### 3.6 Signal rule status (sr.st.*)

Today: DotBadge in RulesKitTable, rule detail, drawers; `SR_SI`.

Nine values, nine icons: none repeats, so the whole legend can sit in one filter list.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `draft` | Draft | neutral | `edit_note` | same as Draft of a brief | tidak |  |
| `proposed` | In review | info | `rate_review` | review | tidak |  |
| `changes` | Changes requested | warning | `change_circle` | changes asked; differs from "Score changed" (tune) that sits in the same cell | tidak |  |
| `rejected` | Rejected | danger | `highlight_off` | same as a rejected brief | tidak |  |
| `approved` | Approved | brand | `verified` | approved seal | tidak |  |
| `scheduled` | Scheduled | purple | `event` | starts on a date | tidak |  |
| `active` | Active | success | `check_circle_outline` | one icon for every Active | tidak |  |
| `paused` | Paused | warning | `pause_circle_outline` | paused | tidak |  |
| `archived` | Archived | neutral | `inventory_2` | stored away | tidak |  |

### 3.7 Rule approval line (sr.ap.*)

Today: DotBadge via `APM` in RuleDetailView.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `proposed` | Waiting for review | info | `rate_review` | same as In review | tidak |  |
| `approved` | Approved | brand | `verified` | same as Approved | tidak |  |
| `changes` | Changes requested | warning | `change_circle` | same value, same icon | tidak |  |
| `rejected` | Rejected | danger | `highlight_off` | same value, same icon | tidak |  |
| `draft` | Draft | neutral | `edit_note` | same value, same icon | tidak |  |

### 3.8 Rule readiness (sr.rd.*)

Today: DotBadge via `SR_RI`.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `ready` | Ready | success | `check_circle_outline` | ok | tidak |  |
| `warn` | Warning | warning | `warning_amber` | the warning icon of the Alert | tidak |  |
| `blocked` | Blocked | danger | `block` | cannot run; same glyph as Dismissed, a different list | tidak | block (proposed); lock; report |

### 3.9 Rule last run (sr.ex.*)

Today: DotBadge in RuleDetailView.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `ok` | Last run succeeded | success | `check_circle_outline` | ok | tidak |  |
| `fail` | Last run failed | danger | `error_outline` | failed | tidak |  |
| `none` | Not running | neutral | `remove_circle_outline` | off | tidak |  |

### 3.10 Data source status (sr.rd.s.*, int.*)

Today: DotBadge in rule editor drawers, AdmHome, RulesCfgView.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `ok` | Connected | success | `link` | linked | tidak |  |
| `warn` | Delayed | warning | `sync_problem` | sync problem | tidak |  |
| `err` | Not connected | danger | `link_off` | unlinked | tidak |  |
| `nc` | Not connected (neutral, integration list) | neutral | `link_off` | same value, same icon; the neutral intent stays (it is not an error there) | tidak |  |

### 3.11 Recommendation selection (rx.st.*)

Today: DotBadge in OppDetailParts, HomeCards.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `confirmed` | Activity created | success | `task_alt` | done | tidak |  |
| `pending` | Pending confirmation | warning | `schedule` | waiting | tidak |  |
| `unavail` | No longer available | danger | `block` | not available | tidak |  |
| `none` | No recommendation | neutral | `remove_circle_outline` | nothing | tidak |  |

### 3.12 Priority, risk level and severity (pri.*, lvl.*, sev.*)

Today: PriBadge; Badge with `PRI`; SEV_INTENT.

Priority is the one place where the label is very short and sits in dense rows (Kanban, tables): "noIcon" is allowed there if the owner prefers.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `high` | High | danger | `keyboard_double_arrow_up` | double arrow up; the same icon for every "High" (sev High keeps its warning intent) | ya |  |
| `medium` | Medium | warning | `drag_handle` | level bar | ya |  |
| `low` | Low | neutral | `keyboard_arrow_down` | arrow down | ya |  |
| `crit` | Critical (scenario severity) | danger | `error` | only in the scenario panel | ya |  |

### 3.13 Activity outcome (out.*)

Today: OutBadge; `OUT_I`.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `converted` | Converted | success | `paid` | money | tidak |  |
| `interested` | Interested | info | `favorite_border` | interest | tidak |  |
| `need_info` | Need More Information | info | `help_outline` | question | tidak |  |
| `follow_up` | Follow-up Required | warning | `update` | same as the activity status Follow-up | tidak |  |
| `no_response` | No Response | neutral | `phone_missed` | nobody answered | tidak |  |
| `not_interested` | Not Interested | neutral | `thumb_down_off_alt` | declined | tidak |  |

### 3.14 Customer segment

Today: SegBadge; `SEGI`; the label is the segment name.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `Priority` | Priority | brand | `workspace_premium` | premium tier | tidak |  |
| `Affluent` | Affluent | cyan | `diamond` | upper tier | tidak |  |
| `Mass` | Mass | neutral | `people_outline` | many customers (not `groups`, which is the Meeting channel) | tidak |  |

### 3.15 User role (role.*.name)

Today: Badge with `ROLE_I`.

`ROLE_I` has no entry for apr and aud: the badge silently falls back to brand. The two share one colour and the icon is what tells them apart; the owner decides whether they get their own intent.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `rm` | Relationship Manager | brand | `person_outline` | one person | tidak |  |
| `sup` | RM Supervisor | info | `supervisor_account` | supervises | tidak |  |
| `mkt` | Marketing | cyan | `campaign` | campaign (also the campaign signal type) | tidak |  |
| `adm` | Admin | purple | `admin_panel_settings` | admin | tidak |  |
| `apr` | Approver | (none: falls back to brand) | `how_to_reg` | approves | tidak | give Approver a mapped intent (info? brand?) and keep the icon; keep brand (today) |
| `aud` | Auditor | (none: falls back to brand) | `fact_check` | checks | tidak | give Auditor a mapped intent; keep brand (today) |
| `mgt` | Management | neutral | `account_balance` | institution | tidak |  |

### 3.16 Data confidence (rx.cf.*, pm.cf.*)

Today: Badge with `CONF_I` (RxPanel plan card, compare, detail row; Analytics findings).

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `high` | High | success | `signal_cellular_alt` | three bars | tidak |  |
| `medium` | Medium | warning | `signal_cellular_alt_2_bar` | two bars | tidak |  |
| `low` | Low | danger | `signal_cellular_alt_1_bar` | one bar | tidak |  |
| `hyp` | Possible contributor (hypothesis) | purple | `psychology` | a hypothesis | tidak |  |
| `data` | Data limitation | neutral | `info` | information | tidak |  |

### 3.17 Performance status (pm.st.*) and change (pm.cnt.*, Cust360 change %)

Today: DotBadge with `ST_I`; Badge for the counts and the percentage.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `improving` | Improving | success | `trending_up` | up | tidak |  |
| `stable` | Stable | info | `trending_flat` | flat | tidak |  |
| `declining` | Declining | danger | `trending_down` | down | tidak |  |
| `inconclusive` | Inconclusive | warning | `help_outline` | unknown | tidak |  |
| `insufficient` | Insufficient data | neutral | `hourglass_empty` | not enough yet; same glyph as the signal type "No transaction detected" (another list) | tidak | hourglass_empty (proposed); data_usage; remove_circle_outline |

### 3.18 Signal type (sig.*)

Today: Badge intent info in KitTable, RulesCfgView, MktHome, OppDetailParts.

The Home screen already pairs each type with an icon and an intent (`TYI`). The badge keeps its current intent (info) and takes only the icon, so no meaning changes.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `investment` | Idle cash > 30 days | info | `savings` | TYI (Home) | tidak |  |
| `inactivity` | No transaction detected | info | `hourglass_empty` | TYI (Home) | tidak |  |
| `maturity` | Product near maturity | info | `event_repeat` | TYI (Home) | tidak |  |
| `retention` | AUM decrease | info | `trending_down` | TYI (Home) | tidak |  |
| `campaign` | Campaign eligibility | info | `campaign` | TYI (Home) | tidak |  |
| `digital` | Digital activity increase | info | `devices` | no icon exists yet (not in TYI) | tidak | devices (proposed); touch_app; smartphone |

### 3.19 Activity channel (ch.*)

Today: Badge in Cust360Tabs (intent missing: brand); CHI icons exist.

Home colours the channel (CHINT); the Customer 360 badge shows it in brand. The audit keeps today's colour and asks the owner.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `phone` | Call | brand (today, no intent given) | `call` | CHI (Home) | tidak |  |
| `whatsapp` | WhatsApp | brand | `chat` | CHI | tidak |  |
| `email` | Email | brand | `mail_outline` | CHI | tidak |  |
| `meeting` | Meeting | brand | `groups` | CHI | tidak | keep brand (today); use the Home colours CHINT (info / success / warning / purple) |

### 3.20 Brief channel

Today: BCHI icons exist (Home); badges: none today (listed for the day it becomes one).

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `email` | Email | neutral | `mail_outline` | BCHI | tidak |  |
| `whatsapp` | WhatsApp | neutral | `chat` | BCHI | tidak |  |
| `callcenter` | Call center | neutral | `support_agent` | BCHI | tidak |  |
| `branch` | Branch | neutral | `storefront` | BCHI | tidak |  |
| `other` | Other | neutral | `hub` | BCHI | tidak |  |

### 3.21 Recommendation action (rx.a.*)

Today: Badge intent brand in RxPanel (detail header tags).

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `buy` | Buy | brand | `shopping_cart` | buy | tidak |  |
| `offer` | Offer | brand | `local_offer` | offer | tidak |  |
| `renew` | Renew | brand | `event_repeat` | same as Product near maturity | tidak |  |
| `subscribe` | Subscribe | brand | `add_circle_outline` | add | tidak |  |
| `switch` | Switch (redeem and subscribe) | brand | `swap_horiz` | swap | tidak |  |
| `reengage` | Follow-up | brand | `update` | same as Follow-up | tidak |  |
| `verify` | Verify customer needs | brand | `fact_check` | check | tidak |  |

### 3.22 Data provenance (rx.pv.*)

Today: Badge with `PROV`.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `ver` | Verified | success | `verified` | seal | tidak |  |
| `der` | Derived | info | `calculate` | calculated | tidak |  |
| `demo` | Demo data | purple | `science` | demonstration | tidak |  |
| `miss` | Needs check | warning | `fact_check` | same as Verify | tidak |  |
| `est` | Estimate | cyan | `query_stats` | estimate | tidak |  |

### 3.23 Validation level (sr.fd.cnt.*) and the Alert icons

Today: Badge in RulesLogic.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `err` | blocking | danger | `error_outline` | Alert icon | tidak |  |
| `warn` | warning | warning | `warning_amber` | Alert icon | tidak |  |
| `info` | info | info | `info` | Alert icon | tidak |  |

### 3.24 Risk profile (risk.*)

Today: Badge without intent in Cust360Tabs:136 (brand).

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `Conservative` | Conservative | brand (no intent given) | `shield` | protected | tidak | icons (shield / balance / rocket_launch); noIcon (the label is a profile name) |
| `Moderate` | Moderate | brand | `balance` | balanced | tidak | icons; noIcon |
| `Aggressive` | Aggressive | brand | `rocket_launch` | bold | tidak | icons; noIcon |

### 3.25 Fixed single-value labels (one badge, one meaning)

Today: Badge / DotBadge with a literal i18n key.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `own.missing` | Owner missing | warning | `person_off` | no owner | tidak |  |
| `rx.scoreNa` | Score N/A | warning | `help_outline` | unknown score | tidak |  |
| `rx.needsVer` | Needs verification | warning | `fact_check` | same as Verify | tidak |  |
| `sr.scoreChanged` | Score changed | purple | `tune` | weights; not `change_circle`, which is "Changes requested" in the same cell | tidak |  |
| `act.conflictB` | Conflict | warning | `warning_amber` | conflict | tidak |  |
| `users.current` | Current | brand | `radio_button_checked` | the current one | tidak |  |
| `sr.vr.cur` | Current (version) | success | `radio_button_checked` | same value, same icon | tidak |  |
| `cal.now` | Now | brand | `radio_button_checked` | the current one | tidak |  |
| `cal.done` | Completed | success | `task_alt` | same value | tidak |  |
| `team.none` | No team | warning | `group_off` | no team | tidak |  |
| `aud.manual` | Manual | purple | `edit` | typed by hand | tidak |  |
| `ph.badge` | Placeholder | warning | `construction` | not built | tidak |  |
| `rq.pending` | n waiting | info | `hourglass_top` | waiting | tidak |  |
| `hr.wl.over` | n overdue | danger | `alarm` | same as Overdue | tidak |  |
| `hr.wl.ok` | On track | success | `check_circle_outline` | ok | tidak |  |
| `c3.chk` | To check | warning | `fact_check` | check | tidak |  |
| `c3.exp` | Expired | danger | `event_busy` | same as Expired | tidak |  |
| `sr.family` | Family | brand | `account_tree` | a family of rules | tidak |  |
| `sr.rd.evs` | Event | info | `bolt` | event | tidak |  |
| `sr.rd.unmapped` | Not mapped | danger | `link_off` | unlinked | tidak |  |
| `sr.cs.attn` | Needs attention | danger | `error_outline` | attention | tidak |  |
| `sr.w.same` | Same as master | neutral | `link` | follows the master | tidak |  |
| `sr.r.new` | New (rule run) | success | `fiber_new` | same value as New | tidak |  |
| `sr.r.def` | Deferred | warning | `schedule` | postponed | tidak |  |
| `sr.r.cool` | In pause | neutral | `pause_circle_outline` | pause | tidak |  |
| `sr.r.ex` | Already open | info | `link` | linked to an open one | tidak |  |
| `sr.rn.stale` | Stale data | warning | `update` | old | tidak |  |
| `sr.rn.miss` | Missing data | warning | `help_outline` | unknown | tidak |  |
| `rx.cmp.allPass` | All checks pass | success | `check_circle_outline` | ok | tidak |  |
| `rx.cmp.warnN` | n warnings | warning | `warning_amber` | warning | tidak |  |
| `rp.st.generated` | File generated | success | `task_alt` | done | tidak |  |
| `um.kAct` | Action (permission kind) | info | `edit` | acts | tidak |  |
| `um.kView` | View (permission kind) | neutral | `visibility` | looks | tidak |  |

### 3.26 Labels that come from data or are not a category: noIcon (explicit flag)

Today: Badge with a dynamic text.

| value | label (EN) | intent (today) | icon | why | no icon ok? | decision |
|---|---|---|---|---|---|---|
| `ds.version` | v1.88 (Design page hero, changelog) | neutral | (none) | a version number, no meaningful icon | ya |  |
| `rk.elig` | Eligible product names (Customer 360) | success | (none) | product names from the catalog; an icon per product would be arbitrary | ya |  |
| `rk.not` | Not eligible product names | neutral | (none) | same | ya |  |
| `pl.*` | Permission names (Users and roles) | info / neutral | (none) | a long list of free names; noIcon | ya |  |
| `tags` | Rule tags (RuleDetailView:91) and signal mappings (RuleEditorDrawers:67) | neutral | (none) | free text typed by users | ya |  |
| `qa.*` | Scenario panel labels (active, severity, label) | purple / SEV | (none) | tool UI; severity may use the Priority icons | ya |  |


## 4. Specification of the new Badge (design only, not applied)

### 4.1 API

```ts
type Intent = 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'purple' | 'cyan';
type BadgeProps = {
  label: string;               // visible text, never empty
  intent?: Intent;             // default 'neutral'
  size?: 'sm' | 'md' | 'lg';   // default 'md' (SZ)
  title?: string;              // optional tooltip; the full label when the text is cut
  aria?: string;               // optional accessible name when it must differ from the label
} & ({ icon: string; noIcon?: never } | { noIcon: true; icon?: never });
```

- The union makes the icon-less badge possible only through the explicit `noIcon` flag: a call with neither `icon` nor `noIcon` does not compile, so an icon is never left out by oversight. No `variant`, `live`, `fill`, `outline` or `dot` prop exists.
- `DotBadge` and the `live` prop are removed. The domain wrappers keep their names and props (`StBadge st`, `AStBadge`, `BStBadge`, `CStBadge`, `PriBadge`, `OutBadge`, `SegBadge`, `SrBadge`) and take intent and icon from one central function in `src/domain/badgeMaps.ts`, e.g. `badgeFor(domain, value) -> { intent, icon }` (data only, no new component). The existing per-concept maps (`STS`, `ASTS`, `BSI`, `CST`, `OUT_I`, `SEGI`, `PRI`, `CONF_I`, `ROLE_I`, `TXS`, `SR_SI`, `SR_RI`, `ST_I`, `PROV`) become the intent half of that function, so there is still one colour map per concept (the header comment of `badgeMaps.ts`).
- Free-standing badges with a fixed meaning ("Owner missing", "Score N/A", ...) pass `icon` from the table in section 3.
- This is a change of the existing `Badge` component, which the owner allowed. No other component is added; `noShadowComponents.test.ts` (PR-04) lists `Count,Badge,DotBadge` and must be updated with the owner's approval.

### 4.2 Markup and look

```html
<span class="bdg t-soft i-success s-md" title="…">
  <span class="ic" aria-hidden="true">check_circle_outline</span><span class="bdg-t">Active</span>
</span>
```

| property | value | token or rule |
|---|---|---|
| radius | 4px | there is no 4px token today (only `--r-card` 8px). Proposal: one new token `--r-badge:4px` in `01-base.css`; a literal is not allowed by CLAUDE.md (decision 1) |
| height | sm 20, md 20, lg 24 (as today) | multiples of 4 (LY-04) |
| padding | 0 8px (lg 0 12px) | as today |
| gap icon-label | 4px | multiple of 4 |
| icon size | 14px in sm and md, 16px in lg | inside the icon scale of `01-base.css` (14 / 16 / 18 / 20); 18px in a 20px high box is too big, hence 14 |
| font | sm 12px, md 14px, lg 16px, weight 400 (as today); line height from `--lh-xs` / `--lh-sm` | `--fs-*`, `--lh-*` |
| background | `--x-sub` = `--color-surface-<intent>-subtle-1`; neutral `--color-surface-neutral-secondary` | as today |
| text and icon | `--x-fg` = `--color-foreground-<intent>-strong`; neutral `--color-foreground-neutral-subtle-4` | as today (see 4.3) |
| border | none | as today |
| motion | none (no pulse, no animation) | the `prefers-reduced-motion` rule of `.dbg` goes with it |
| `noIcon` | same box and colours, label only, padding 0 8px | |

### 4.3 Contrast of text on the soft background (computed from `buildTokens()`, WCAG 2 ratio)

| intent | light: strong on subtle-1 (today = the new badge) | dark: strong on subtle-1 | light: neutral-default text (17:1 class) | light: `surface-<i>-strong-2` as text |
|---|---:|---:|---:|---:|
| brand | 6.59 | 8.16 | 17.53 | 9.82 |
| success | **3.66** | 8.73 | 16.65 | 7.00 |
| warning | **1.92** | 9.25 | 17.63 | 2.63 (best existing token) |
| danger | **4.36** | 8.22 | 16.39 | 5.75 |
| info | **4.03** | 8.54 | 16.40 | 7.56 |
| purple | 6.77 | 7.60 | 15.47 | 9.80 |
| cyan | 6.60 | 8.79 | 16.82 | 6.60 |
| neutral | 6.24 | 7.23 | 17.49 | - |

- **The premise in the request does not hold, and I corrected my own earlier statement.** The soft Badge already uses the `*-strong` foreground. The old `.rxp-cf` pill used the same two tokens (`foreground-<i>-strong` on `surface-<i>-subtle-1`), so the confidence badge of 1.88 has exactly the contrast of the old pill; there was no loss. My 1.88 report said the old pill was "more contrast"; it was not.
- In light, `-strong` is a mid-tone, not a dark tone: success, warning, danger and info are below 4.5:1 (warning at 1.92:1 is the worst). All intents are 7.2:1 or more in dark. Brand, purple, cyan and neutral pass in both modes.
- **No existing token gives warning 4.5:1 on its own soft background in light** (the best, `surface-warning-strong-2`, is 2.63:1; it is not even 3:1). So the owner's goal "4.5:1 in light without a new token" cannot be met for warning with intent-coloured text. For success, danger and info a darker token exists in the *surface* family (`surface-<i>-strong-2`: 7.00, 5.75, 7.56), but using a surface token as a text colour breaks the naming of the system.
- Options (decision 2, not applied): **A** text in `foreground-neutral-default` (15-17:1 for every intent) and only the icon in the intent colour (icon is non-text, needs 3:1: success 3.66, danger 4.36, info 4.03, brand, purple, cyan, neutral pass; warning 1.92 fails); **B** keep intent-coloured text and use `surface-<i>-strong-2` for success, danger and info, with warning still failing; **C** keep today's tokens and accept the light values (the soft badge is in use everywhere today at these values; axe strict passes with the current budgets). Whatever the choice, the label is never the only carrier of meaning: the icon and the text say the same thing.

### 4.4 Narrow space, long text, 390px, accessibility

- The badge is one line. `max-width:100%`; the label is `overflow:hidden; text-overflow:ellipsis; white-space:nowrap` in the inner `.bdg-t`; the icon is `flex:none`; `min-width` = padding + icon (the icon stays visible when the text is cut).
- When the text is cut the full text is in `title` (native tooltip; the Badge sets `title=label` by itself when the caller gives none and the label is cut, checked with a `ResizeObserver` only when the badge is `max-width` limited). A caller that wants the DS `Tooltip` wraps the Badge in it (existing component).
- Rows that hold several badges wrap (`flex-wrap`) as they do today; inside table cells `min-width:0` lets the cell, not the page, take the cut. At 390 the layout rules are unchanged: the tables already scroll sideways (`.tw`), cards wrap.
- The icon is `aria-hidden`; the visible text stays the accessible name; `aria` overrides it only when needed. Colour is never the only signal (icon + text). Focus: a badge is not interactive. `prefers-reduced-motion`: there is no motion left.
- Print / forced colours: the icon and text keep `currentColor`.

## 5. Migration plan

### 5.1 Method (no regex, no sed)
- **TSX:** `ts-morph` codemods. (1) Collect every `Badge` / `DotBadge` / wrapper call (the inventory of section 2.4 is the check list); (2) for a call whose label is `t('<literal key>')`, look the key up in `badge-icon-map.json` (keys are listed per value in section 3) and add `icon="..."`; for `t('prefix.' + value)` rewrite the call to take intent and icon from `badgeFor(domain, value)`; (3) `DotBadge` becomes `Badge` (`live` removed); (4) calls the map marks as `noIcon` get the flag; (5) anything that cannot be resolved is printed as a TODO list and fixed by hand (expected: the 6 `noIcon` kinds, the dynamic expressions in `KitTable`, `RulesDrawers`, `RuleEditorDrawers`).
- **CSS:** `postcss` script: remove the `.dbg*` rules and the `dbgPulse` keyframes, rewrite `.bdg`, keep `.cnt`; then `npm run check:css`.
- **Central map:** `src/domain/badgeMaps.ts` gains `badgeFor` and keeps the current exports until the last batch (so each batch can compile).
- **Design page:** the badge section is rewritten with the real component: intents x icon, `noIcon`, truncation with `title`, the wrappers, sizes, light and dark; `dsCoverage` and the search index (`DotBadge` disappears from the component list; `designSearch.spec.ts` searches that name, so the test needs the owner's approval).

### 5.2 Goldens (the biggest cost)
The goldens come from the frozen prototype and compare markup. The new markup (`.bdg` + icon span for every status) differs from the prototype's `.dbg` in 5,461 of 9,112 cases. Options (decision 12): **A (recommended)** extend `tests/unit/helpers/canon.ts` so that both the prototype's dot / soft markup and the new badge reduce to one canonical form (strip the icon span and the pulse class, map `dbg` to `bdg`); the goldens stay untouched and keep proving that label, intent and order equal the prototype. It is a loosening of the check, like the `data-user` rule of 1.84, so it needs the owner's approval and a test for the canonicalisation itself. **B** regenerate the 32 files from the React app (loses the oracle for badges, one big diff). **C** per-batch regeneration (more diffs, same loss as B).

### 5.3 Safe order of batches
| batch | content | what is checked |
|---|---|---|
| B0 | register changes first (section 6.1), token `--r-badge`, new `Badge`, `badgeFor`, CSS, Design page, `dsCoverage`, canon decision | typecheck, check:css, unit of the component and the rules, Design page snapshots (`design-badges`) |
| B1 | domain wrappers (`StBadge`, `AStBadge`, `BStBadge`, `CStBadge`, `PriBadge`, `OutBadge`, `SegBadge`, `SrBadge`) | goldens of the screens that use them, wrappers unit tests |
| B2 | tables: Signal rules (first: TB-13), Opportunities, Customers, Activities, Users, Marketing, Cust360 transactions | table rules (`TB-*`), the fit script of 5.5, snapshots of the tables |
| B3 | cards, Home, analytics, recommendations (plan cards, compare, detail row) | home / analytics / rx goldens, BG-08, snapshots |
| B4 | Kanban column headers and cards | `kanbanBoard.test`, Kanban rules, `opp-kanban` snapshots |
| B5 | drawers, detail headers (`odbdg`), rule editor, Customer 360, profile card | drawer goldens, DT rules, PC rules |
| B6 | single labels, scenario panel, remaining Design page demos | full unit run |
| B7 | remove `DotBadge`, `.dbg`, `DOT_LIVE`, old tests; docs, changelog, generated docs | full chain: `npm test`, `test:rules`, `test:visual` twice, `test:e2e`, strict axe, `build` |

Each batch ends with the quick chain (typecheck, `check:css`, unit tests of the touched files, the e2e spec of the area) and the fit script (5.5); the full chain runs once after B7, as the owner's standing rule says.

### 5.4 Impact (estimates)
- **Goldens:** 32 files, 5,461 cases (60%) with badge markup, plus `ds-page` (18 sections), `home-parts` (152), `qa-panel` (40). With option A of 5.2 none of them is regenerated; with B or C all are.
- **Unit / e2e tests that change by hand:** about 12 files (list in 2.2): the BG rules, BT-06, PR-02, PR-05, Kanban, rule-detail, signal-tab, ui-kit primitives, grid4 (LY-04), elements (VR-02), designSearch, rxbadge.
- **Visual snapshots:** about 100 of 214 change (the 40-odd Design page families with a badge x 4, the Home, Opportunity, Customer, Activity, Rule screens). The exact list comes from the first dry run (B0 + B1).
- **i18n:** 0 keys are added or removed. Optional: none. The icon names are not translated; labels are untouched.

### 5.5 Places where the size changes (measured, not guessed)
Method: on the running app (`vite preview`), 6 roles, 25 routes, 1440 and 390, light mode, a temporary stylesheet gave every `.bdg` the new width (+18px: icon 14 + gap 4) and every `.dbg` a background box of the same width, then each container was compared before and after (taller by 4px or more, or newly overflowing). 770 containers measured; 46 at risk, in 12 groups:

| # | where | viewport | effect | routes seen |
|---|---|---|---|---|
| 1 | **Signal rules library table** (`#ktbl-sr`) | 1440 | table 1158px to 1197px: it no longer fits next to the frozen action column (rule TB-13); the headers added in 1.87 (TB-15) are tight too | adm `#/rules` |
| 2 | list rows `.li` that carry a badge (analytics findings with confidence and priority, Home overdue rows) | 390 (11) and 1440 (2) | row 28px taller (the badge wraps under the text) | rm / sup / mkt Home, Analytics |
| 3 | table cells with a signal-type badge ("Idle cash > 30 days") | 390 (9), 1440 (5) | row 4px taller | adm detection, branding preview |
| 4 | `.rw` badge rows (analytics counts "3 improved", users role badges) | 390 (7), 1440 (4) | wraps to a second line (24-28px) | Analytics, Users, Branding |
| 5 | recommendation plan cards, score line `.rxp-s` (stars + score + confidence) | 390 | 3 cards, 28px taller | opportunity detail |
| 6 | rule detail header badges `.odbdg` (Active, Ready, Last run succeeded) | 390 | wraps (28px) | rule detail |
| 7 | rule detail first column text `fw6` with a badge | 390 | 27px taller | rule detail |
| 8 | Campaigns running today `.st` (Rejected) | 1440 | 20px taller | Marketing Home |
| 9 | Users page tables (already scroll sideways at 1440, 1073 > 1042) | 1440 and 390 | wider by 18px | adm users |
| 10 | Marketing and Activities tables (already scroll sideways at 1440 and 390) and the Customers table (scrolls at 390; fits at 1440 and stays at 1158) | 1440 / 390 | wider by 4-18px | rm activities, customers; mkt marketing |
| 11 | profile card (260px, one status badge md) | any | not measured (it opens on hover); one badge in 228px of content, expected to fit; check in B5 | - |
| 12 | Kanban column headers and cards (`opp-kanban`) | 390 | not flagged by the measurement; to be checked in B4 | - |

Fixes the plan allows without new components: let the cell text truncate (`min-width:0`, ellipsis, `title`), allow the badge row to wrap (`.rw` already does), and for the Signal rules table choose one of: the "noIcon" variant for the status column at 1440 only (not allowed by the rule "no icon by oversight", so an explicit prop per column), narrower neighbouring columns, or an owner decision on TB-13 (decision 8).

## 6. Conflicts and risks

### 6.1 Register rules that change (old text -> new text; the register is edited first, with the note "keputusan owner 2026-10-26")
| id | today | becomes |
|---|---|---|
| BG-01 | A badge is soft only (category); there is no fill badge type | There is one badge style, soft, with an icon or the explicit `noIcon` flag; no fill, no outline, no dot (digantikan keputusan owner 2026-10-26 for the "category only" clause) |
| BG-02 | Every status badge is the animated status dot; the wrappers render `.dbg` | digantikan keputusan owner 2026-10-26: status badges are the same soft badge with an icon from `badgeFor`; no `.dbg` |
| BG-03 | Ongoing statuses pulse, finished ones stay still, reduced motion stops it | digantikan keputusan owner 2026-10-26: no animation; `DOT_LIVE` is removed |
| BG-04 | Purple and cyan are category-only accents; warning text uses warning-strong | the warning-strong clause stays; the "category-only" clause is already broken by the status maps (`STS`: cyan Assigned, purple In Progress; `SR_SI`: purple Scheduled): the owner confirms that purple and cyan may be status colours (decision 5) |
| BG-08 | Confidence label is the Badge, soft, never fill, never dot | text kept; add: with the confidence icon of section 3.16 |
| BT-06 | Only badges, dots and category chips are pills | badges are 4px, no longer pills; the sentence becomes "only dots (removed), the count `.cnt` and category chips are pills" |
| PR-02 | base selectors `.bdg`, `.dbg`, `.cnt`... | `.dbg` leaves the list |
| PR-05 | a pill, tag or chip is the Badge; a status is the DotBadge; the guard looks for 999px / 50% soft text pills | a pill, tag, chip or status is the Badge; the guard also looks for 4px soft rectangles with icon-and-text outside the badge files; the five allowed pills stay listed |
| LY-04 | badge sm / md / lg on the 4px grid | same sizes; the test measures the new box (icon included) |
| VR-02 | badge height 12-32 (`.bdg, .dbg, .cnt`) | `.bdg, .cnt` |
| DS-16 | version badge: soft neutral, medium, never fill | add "with the explicit `noIcon` flag" |
| SB-22, SB-23 | count badge 20px high | unchanged (it is `.cnt`) |
| RB-01 | Top pick ribbon is a fill ribbon, not a badge | unchanged (not a badge) |

`principles.md` section "Status and categories" and the Design page text change with them.

### 6.2 Tests that demand dot, animation or fill
`[BG-01]` (no `t-fill`: stays true), `[BG-02]` (3 `.dbg`, 0 `.bdg`), `[BG-03]` (`DOT_LIVE`, `animation:dbgPulse`, reduced motion), `kanbanBoard.test` (`.dbg.live` on two columns), `ruledetail.rules` (`.odbdg .dbg` texts), `signaltab.rules` (`.sgo .bdg, .sgo .dbg` = 2), `uiKitPrimitives` and `dsBehaviour` (golden of `DotBadge`), `designSearch.spec` (name `DotBadge`), `cssSafety` (PR-02 `.dbg`). All are rewritten after the register changes; none is edited before.

### 6.3 Other points
- **i18n:** no key is deleted or added; the labels stay; the optional tooltip uses existing text.
- **Counters:** untouched (`.cnt`); the audit found none that uses `.bdg`.
- **Special sizes and looks:** `lg` badges (2 sites) and the table size variable (`ts`, `tsz`, 10 sites) follow the table density (sm / md / lg); the `.bp` preview boxes disable pointer events on `.bdg` (kept); `.sec>.bdg{align-self:flex-start}` and `.dslog .bdg{flex:none}` stay.
- **Two badges without an intent today** (`Cust360Tabs.tsx:136` risk profile, `:158` channel) render in brand by default; the migration keeps brand (meaning unchanged) and asks (decisions 6 and 9).
- **Roles apr and aud** have no entry in `ROLE_I`; they fall back to brand (decision 4).
- **Font dependency:** icons need the Google font; if it fails to load, an icon ligature prints its name inside the badge (the same for every icon in the app today; the badge would grow by the name length): the `.bdg .ic` rule should keep `overflow:hidden; width` fixed at the icon size so a failed font cannot widen the badge.
- **Hand-written look-alikes** (`.hp-st`, `.rk`, `.c3sc`, `.chip`, `.lga-pill`, `.qa-n`, `.jcnt`) are not touched by this migration; the component-reuse audit (`docs/component-reuse-audit.md`) keeps them as items for the owner.

## 7. Decisions for the owner

| # | decision | options | recommendation |
|---|---|---|---|
| 1 | radius token | add `--r-badge:4px` (CLAUDE.md forbids a literal) / reuse a 4px literal like older rules / other | add the token |
| 2 | contrast in light (section 4.3) | A neutral text + intent icon; B `surface-*-strong-2` text for success/danger/info; C keep today's | A for text, and accept the warning icon at 1.92:1 or add a darker warning icon token later; the owner decides |
| 3 | warning in light: no token reaches 3:1 | accept / ask for a new token / text neutral and icon outline | accept and report |
| 4 | roles Approver and Auditor have no intent | give each its own (e.g. apr brand, aud neutral) / keep brand for both | own intents |
| 5 | purple and cyan used as status colours (BG-04) | confirm they may be status colours / change the maps | confirm |
| 6 | risk profile badge (Conservative / Moderate / Aggressive), no intent today | icons shield / balance / rocket_launch / noIcon | noIcon (a profile name) or the three icons: owner's taste |
| 7 | channel badge intent (brand today; Home uses CHINT) | keep brand / use CHINT | keep brand |
| 8 | Signal rules table at 1440 stops fitting (TB-13) | narrower columns / abbreviate a header / explicit `noIcon` on that status column / change TB-13 | narrower columns first, then decide |
| 9 | icons with options (11 values, the `decision` column of section 3) | the 2-3 options listed per value | the first option (marked "proposed") |
| 10 | priority High / Medium / Low in dense rows | icon / `noIcon` | icon; `noIcon` only where a table column is too narrow |
| 11 | `DotBadge` export | remove / keep as a deprecated alias for one batch | remove in B7 |
| 12 | goldens (5.2) | A canon / B regenerate / C per batch | A |
| 13 | Kanban column header badges (they were live dots) | same badge with the status icon | same badge |
| 14 | `.hp-st` and the other look-alikes | fold into the Badge in this migration / leave to the component-reuse audit | leave |
| 15 | `title` default | Badge sets `title=label` when the text is cut / the caller always passes it | automatic when cut |
| 16 | `noIcon` kinds (6): version numbers, product names, permission names, tags, scenario labels | confirm the list | confirm |
| 17 | `lg` size (2 sites, 24px, icon 16) | keep / drop | keep |

## 8. What was not done
Nothing was applied. The fit measurement used a temporary stylesheet in a throw-away browser session; no repo file was touched except this document and `docs/badge-icon-map.json`. The icon proposals are not checked visually (a sheet of the 85 icons at 14px is the first task of B0). Counts of snapshots are estimates until the first dry run.

## 9. Progress (updated 2026-10-26, DS 1.89)
- **B0 foundation: done.** Rules BD-01 to BD-07 and CL-04, token `--r-badge`, `Badge` (one look, `icon` / `noIcon`, auto `title` when cut), `badgeFor` map, icon sheet, Design page section, tests, canon.
- **B1 domain wrappers: done** (seven wrappers read the map).
- **B2 tables: done** (all `td`/`th` badges; the legacy sweep over 6 roles x 22 routes found no old badge left in a table). Signal rules table: 1158 of 1158px at 1440 (no overflow, TB-13 green), header cells fit.
- **Left for step 2 (B3-B5):** cards, Home cards, analytics, recommendations, Kanban column headers, drawers, detail headers, rule editor. **Step 3 (B6-B7):** singles, scenario panel, removal of `DotBadge`, `.dbg`, `DOT_LIVE`, BD-07.
- **Step 2 (B3-B5) done, DS 1.90.** Confidence icons check_circle / error_outline / help_outline (BD-08), Kanban lane headers (BD-09), cards, Home, analytics, recommendations, Customer 360, drawers, detail headers. **Left for step 3 (20 sites):** `rules/RuleEditorDrawers.tsx` 6, `scenarios/QaPanel.tsx` 4, `features/design` demos 5 (`ComponentSections`, `FormSections`, `PatternSections` ×2, `TimelineExamples`), `rules/RuleEditorView.tsx` 2, `rules/RuleDetailView.tsx` 1 (tags), `rules/RulesLogic.tsx` 1, `design-system/components/OptionCard.tsx` 1; then remove `DotBadge`, `.dbg`, `DOT_LIVE` and BD-07.
- **Step 3 done, DS 1.91.** Radius 8px, B6 (0 old sites left, AST grep), Chip, B7 (DotBadge, `.dbg`, DOT_LIVE, BD-07 removed). The audit is closed.
- **DS 1.92:** the Chip takes counts, tags, names and versions; Badge stays status or category (see `badge-chip-split.md` and `badge-vs-chip-audit.md`).
