# Badge or Chip: audit of every Badge (DS 1.92, 2026-10-26)

Definition (owner, 2026-10-26): a **Badge** is a status or a category and is never interactive; a **Chip** is a compact non-status label (a number, a tag, a name, a version, a user's choice), static or interactive. Quick test: if the label itself answers "what is its status?" it is a Badge; if it is only a number, a name, a value or a choice it is a Chip. `noIcon` stays a Badge variant.

Method: an AST scan (TypeScript compiler API) of every `Badge` and domain wrapper call in `src/` (JSX, table renderers and Design page; the goldens are canonicalised and hold no component), with the file, the label expression, the intent or map, noIcon or icon, and whether the call sits inside a `button` or `a`.

## Result

- Sites scanned after the conversions: **179** (wrappers count once per call site; each stands for several values).

- Badge benar: **171**
- meragukan: **8**
- Converted to a static Chip in this step: **9 places, 14 call sites** (table below).
- Converted to an interactive Chip: 0 more (the 5 of DS 1.91).
- Chip that is really a status: 0 found.

## Converted to Chip (static)

| file | what | now |
|---|---|---|
| features/admin/UsersView.tsx | permission names (noIcon info/neutral) | Chip statis (selected = action permission) |
| features/design/DesignPage.tsx | version "v1.xx" in the hero | Chip statis |
| features/design/ds.tsx | version in the changelog list | Chip statis (selected = current) |
| features/rules/RuleDetailView.tsx | rule tags | Chip statis |
| features/rules/RuleEditorDrawers.tsx | tip meta text | Chip statis |
| design-system/components/OptionCard.tsx | tags of the option card | Chip statis |
| features/analytics/AnParts.tsx | "3 improved" / "n not scored" counts (4 + 1 sites) | Chip statis |
| features/rules/RulesListView.tsx | error count of the last run (a pure number) | Chip statis |
| scenarios/QaPanel.tsx | "n active" count in the panel header | Chip statis (selected) |

## The eight doubtful sites: decided (owner, 2026-10-26)

| site | decision |
|---|---|
| Customer 360 eligibility names (2 sites, green eligible / neutral not eligible) | stays a Badge (`noIcon`): the colour carries the state |
| trend percentage (1) | stays a Badge, with the arrow icon of the direction (`trending_up` success, `trending_down` danger, `trending_flat` neutral) from the central map |
| "n awaiting review", "n overdue", "n warnings", "n blocking / warning / info" (5) | stay Badges: the word and the colour state a status; icons from the map (`hourglass_top`, `alarm`, `warning_amber`, `error_outline` / `warning_amber` / `info`) |
| "Fields used: n" (1) | static Chip (a count of fields, not a status): converted in 1.93 |
| `.lga-pill` | written exception of PR-05: a decorative glass label on the sign-in aura |

All eight are closed; none is open any more.

## Classes checked

- Badge with `noIcon`: scenario panel (severity, Active, mode) = Badge; Customer 360 eligibility names = meragukan; permission names, tags, versions = Chip (converted).
- Badges with a number or a unit: "3 improved" = Chip (owner's example); counts with a status word (overdue, awaiting review, warnings, blocking) = meragukan; the trend percentage = meragukan; the error count = Chip.
- Badges with an entity name: product names (OptionCard tags, eligibility), permissions, tags = Chip or meragukan as above; segment (Priority, Affluent, Mass) and role are categories = Badge.
- Version or date badges: all versions are Chips now.
- Badge with a handler or in a button or link: none has a handler; the ones in a button or link are plain labels inside the one action of a row (`.hp-m`, `.si2`, `.c3c`, `.ccb`), the written exceptions of BD-10.
- Badge used as a filter value or a choice: none (the choices are Chips since 1.91).
- Neutral badges that only name something: none left (they were the tags and versions above).
- Design page examples: converted with the same rules (hero version, changelog versions, TimelineExamples status = Badge).

## Every site

| file:line | component | label | intent | icon | in button or link | class | why |
|---|---|---|---|---|---|---|---|
| design-system/components/KanbanBoard.tsx:19 | Badge | `{c.label}` | {c.intent} | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/activities/ActFlowDrawers.tsx:67 | OutBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/activities/ActFlowDrawers.tsx:67 | StBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/activities/ActListView.tsx:112 | AStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/activities/ActListView.tsx:117 | Badge | `{t('act.conflictB')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/BrandingView.tsx:46 | Badge | `{t('adm.pv.hi')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/BrandingView.tsx:46 | Badge | `{t('adm.pv.md')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/BrandingView.tsx:46 | CStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/BrandingView.tsx:46 | StBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/BrandingView.tsx:48 | Badge | `{t('adm.pv.hi')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/BrandingView.tsx:48 | CStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/BrandingView.tsx:49 | Badge | `{t('adm.pv.md')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/BrandingView.tsx:49 | StBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/RulesCfgView.tsx:91 | Badge | `{t(p.avail ? 'rl.c.on' : 'rl.c.off')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/RulesCfgView.tsx:94 | Badge | `{t('rx.pv.demo')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/RulesCfgView.tsx:104 | Badge | `{t('sig.' + k)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/RulesCfgView.tsx:126 | Badge | `{t(b[0])}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/RulesCfgView.tsx:146 | Badge | `{t('ph.badge')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/RulesCfgView.tsx:147 | Badge | `{t('int.nc')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/UsersView.tsx:43 | Badge | `{t(act ? 'um.kAct' : 'um.kView')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/UsersView.tsx:70 | Badge | `{t('users.current')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/UsersView.tsx:85 | Badge | `{t('role.' + u[1] + '.name')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/UsersView.tsx:86 | Badge | `{t('team.none')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/admin/UsersView.tsx:87 | Badge | `{t(statusOf(u) === 'inactive' ? 'users.inactive' :` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/analytics/AnParts.tsx:83 | Badge | `{t('pm.st.' + s.st)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/analytics/AnParts.tsx:114 | Badge | `{t('pm.cf.' + f.conf)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/analytics/AnParts.tsx:126 | Badge | `{t('pri.' + a.pri)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/customers/Cust360Parts.tsx:25 | StBadge | `` |  | wrapper | yes | Badge benar (label inside a large button, BD-10 exception) | a plain status label inside the one action of a row |
| features/customers/Cust360Tabs.tsx:74 | Badge | `{t('lvl.' + LVL[x[0]])}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/customers/Cust360Tabs.tsx:97 | OutBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/customers/Cust360Tabs.tsx:112 | Badge | `{(ch > 0 ? '+' : '') + ch + '%'}` | map | icon | no | meragukan (decided, see above) | a pure number with a trend colour (improving or declining): a number (Chip) with a status (Badge) |
| features/customers/Cust360Tabs.tsx:137 | Badge | `{t('risk.' + c.risk)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/customers/Cust360Tabs.tsx:141 | Badge | `{t(k)}` | "success" | noIcon | no | meragukan (decided, see above) | eligibility names whose state is the colour (green eligible, neutral not eligible, rule on the Customer 360 risk card): a name (Chip) that carries a status (Badge) |
| features/customers/Cust360Tabs.tsx:142 | Badge | `{t(k)}` | "neutral" | noIcon | no | meragukan (decided, see above) | eligibility names whose state is the colour (green eligible, neutral not eligible, rule on the Customer 360 risk card): a name (Chip) that carries a status (Badge) |
| features/customers/Cust360Tabs.tsx:156 | AStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/customers/Cust360Tabs.tsx:159 | Badge | `{t('ch.' + e.ch)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/customers/Cust360Tabs.tsx:159 | OutBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/customers/Cust360Tabs.tsx:196 | PriBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/customers/Cust360Tabs.tsx:196 | StBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/customers/Cust360Tx.tsx:86 | Badge | `{t('txs.' + r.st)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/customers/CustListView.tsx:46 | SegBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/customers/CustListView.tsx:50 | Badge | `{t('own.missing')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/customers/CustListView.tsx:51 | CStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/customers/CustPanel.tsx:57 | Badge | `{t('c3.chk')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/customers/CustPanel.tsx:65 | Badge | `{t('c3.exp')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/ComponentSections.tsx:65 | Badge | `{label}` | {b.intent} | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/ComponentSections.tsx:80 | Badge | `{t('intent.' + i)}` | {i} | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/ComponentSections.tsx:81 | Badge | `{t('intent.' + i)}` | {i} | noIcon | no | Badge benar (noIcon) | a status or category without a meaningful icon (scenario panel: severity, active, mode) |
| features/design/ComponentSections.tsx:83 | Badge | `{B('Waiting for the supervisor to review this requ` | "info" | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/ComponentSections.tsx:89 | PriBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/ComponentSections.tsx:90 | StBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/ComponentSections.tsx:92 | AStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/ComponentSections.tsx:94 | BStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/ComponentSections.tsx:95 | CStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/ComponentSections.tsx:97 | OutBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/ComponentSections.tsx:98 | SegBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/ComponentSections.tsx:104 | StBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/ComponentSections.tsx:105 | PriBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/ComponentSections.tsx:109 | AStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/ComponentSections.tsx:110 | SegBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/FormSections.tsx:192 | Badge | `{t('sr.cs.attn')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/ListSections.tsx:91 | SrStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/ListSections.tsx:92 | SrScoreBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/ListSections.tsx:124 | SrRdBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/ListSections.tsx:143 | StBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/PatternSections.tsx:109 | Badge | `{B('Ready', 'Siap')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/PatternSections.tsx:283 | Badge | `{t('own.missing')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/PatternSections.tsx:283 | PriBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/design/TimelineExamples.tsx:13 | Badge | `"Active"` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/home/AdmHome.tsx:73 | Badge | `{t(p.avail ? 'hr.adm.av' : 'hr.adm.na')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/home/AdmHome.tsx:85 | Badge | `{t('int.nc')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/home/AdmHome.tsx:85 | Badge | `{t('ph.badge')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/home/HomeCards.tsx:32 | BStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/home/HomeCards.tsx:39 | Badge | `{fill(t('rq.pending'), { n: p })}` | map | icon | no | meragukan (decided, see above) | a count with a status word ("n awaiting review") |
| features/home/HomeCards.tsx:62 | Badge | `{t('rx.st.confirmed')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/home/HomeCards.tsx:62 | Badge | `{t('rx.st.none')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/home/HomeCards.tsx:62 | Badge | `{t('rx.st.pending')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/home/HomeCards.tsx:62 | Badge | `{t('rx.st.unavail')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/home/HomeCards.tsx:66 | OutBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/home/HomeParts.tsx:81 | Badge | `{t('pri.' + o.pri)}` | map | icon | yes | Badge benar (label inside a large button, BD-10 exception) | a plain status label inside the one action of a row |
| features/home/HomeParts.tsx:113 | Badge | `{t('cal.done')}` | map | icon | yes | Badge benar (label inside a large button, BD-10 exception) | a plain status label inside the one action of a row |
| features/home/HomeParts.tsx:113 | Badge | `{t('cal.now')}` | map | icon | yes | Badge benar (label inside a large button, BD-10 exception) | a plain status label inside the one action of a row |
| features/home/MktHome.tsx:47 | BStBadge | `` |  | wrapper | yes | Badge benar (label inside a large button, BD-10 exception) | a plain status label inside the one action of a row |
| features/home/MktHome.tsx:60 | BStBadge | `` |  | wrapper | yes | Badge benar (label inside a large button, BD-10 exception) | a plain status label inside the one action of a row |
| features/home/MktHome.tsx:105 | Badge | `{t('sig.' + k)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/home/SupHome.tsx:69 | Badge | `{fill(t('hr.wl.over'), { n: ov })}` | map | icon | no | meragukan (decided, see above) | a count with a status word ("n overdue") |
| features/home/SupHome.tsx:69 | Badge | `{t('hr.wl.ok')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/home/SupHome.tsx:78 | AStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/marketing/AudDrawer.tsx:96 | SegBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/marketing/AudDrawer.tsx:98 | Badge | `{t('aud.manual')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/marketing/BriefDrawer.tsx:38 | BStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/marketing/BriefDrawer.tsx:49 | BStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/marketing/KitTable.tsx:80 | Badge | `{t('sgs.' + s.status)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/marketing/KitTable.tsx:90 | BStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/marketing/KitTable.tsx:98 | Badge | `{t('pri.' + q.pri)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/marketing/KitTable.tsx:100 | BStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/marketing/ReqDrawer.tsx:41 | BStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/marketing/ReqDrawer.tsx:44 | Badge | `{t('pri.' + r.pri)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/marketing/ReqDrawer.tsx:47 | SegBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/marketing/ReqDrawer.tsx:52 | AStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/opportunities/BulkDrawers.tsx:40 | StBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/opportunities/OppDetailParts.tsx:58 | PriBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/opportunities/OppDetailParts.tsx:58 | StBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/opportunities/OppDetailParts.tsx:76 | Badge | `{t('rx.st.confirmed')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/opportunities/OppDetailParts.tsx:76 | Badge | `{t('rx.st.pending')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/opportunities/OppDetailParts.tsx:76 | Badge | `{t('rx.st.unavail')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/opportunities/OppDetailParts.tsx:87 | AStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/opportunities/OppDetailParts.tsx:89 | OutBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/opportunities/OppDetailParts.tsx:139 | Badge | `{t('sig.' + o.type)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/opportunities/OppDetailView.tsx:61 | AStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/opportunities/OppDetailView.tsx:61 | OutBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/opportunities/OppKanbanView.tsx:28 | PriBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/opportunities/OppKanbanView.tsx:29 | Badge | `{t('own.missing')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/opportunities/OppListView.tsx:53 | PriBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/opportunities/OppListView.tsx:54 | Badge | `{t('own.missing')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/opportunities/OppListView.tsx:56 | StBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/opportunities/OppListView.tsx:61 | Badge | `{t('rx.scoreNa')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/opportunities/TakeDrawer.tsx:48 | StBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/reports/RepDrawers.tsx:76 | Badge | `{t('rp.cfgBad')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/reports/RepDrawers.tsx:76 | Badge | `{t('rp.cfgOk')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/reports/RepDrawers.tsx:76 | Badge | `{t('rp.cfgScope')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/reports/RepDrawers.tsx:88 | Badge | `{t('rp.st.' + r.status)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/reports/ReportsView.tsx:40 | Badge | `{t('pm.st.' + M.st.st)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RuleDetailView.tsx:90 | PriBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RuleDetailView.tsx:106 | Badge | `{t('sr.ex.fail')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RuleDetailView.tsx:106 | Badge | `{t('sr.ex.none')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RuleDetailView.tsx:106 | Badge | `{t('sr.ex.ok')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RuleDetailView.tsx:106 | Badge | `{t('sr.st.' + x.status)}` | "neutral" | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RuleDetailView.tsx:112 | Badge | `{t(apr[1])}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RuleDetailView.tsx:112 | SrRdBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RuleDetailView.tsx:112 | SrStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RuleDetailView.tsx:204 | SrScoreBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RuleDetailView.tsx:244 | SrRdBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RuleDetailView.tsx:281 | Badge | `{t('sr.vr.cur')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RuleEditorDrawers.tsx:22 | Badge | `{t('sr.rd.unmapped')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RuleEditorDrawers.tsx:23 | Badge | `{t('sr.rd.evs')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RuleEditorDrawers.tsx:31 | Badge | `{t(bi[1])}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RuleEditorDrawers.tsx:57 | Badge | `{t(bi[1])}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RuleEditorDrawers.tsx:58 | Badge | `{fill(t('sr.ds.used'), { n: u.fl.length })}` | map | icon | no | meragukan (decided, see above) | a count with a descriptive word ("Fields used: n") |
| features/rules/RuleEditorView.tsx:216 | Badge | `{t('sr.family')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RuleEditorView.tsx:238 | Badge | `{t('sr.w.same')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RuleEditorView.tsx:238 | SrScoreBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RulesDrawers.tsx:124 | Badge | `{t('sr.r.cool')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RulesDrawers.tsx:124 | Badge | `{t('sr.r.def')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RulesDrawers.tsx:124 | Badge | `{t('sr.r.ex') + ' · ' + x.ex.id}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RulesDrawers.tsx:124 | Badge | `{t('sr.r.new')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RulesDrawers.tsx:125 | Badge | `{t('sr.res.tN')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RulesDrawers.tsx:125 | Badge | `{t(x.why === 'stale' ? 'sr.rn.stale' : 'sr.rn.miss` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RulesKitTable.tsx:33 | Badge | `{t('sr.st.' + s)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RulesKitTable.tsx:34 | Badge | `{t('sr.rd.' + s)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RulesKitTable.tsx:35 | Badge | `{t('sr.scoreChanged')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RulesKitTable.tsx:61 | SrScoreBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RulesKitTable.tsx:66 | Badge | `{t('sig.' + r.type)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RulesKitTable.tsx:67 | SrStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RulesKitTable.tsx:69 | SrRdBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RulesKitTable.tsx:78 | SrStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RulesKitTable.tsx:79 | SrRdBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RulesListView.tsx:78 | SrStBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rules/RulesLogic.tsx:42 | Badge | `{fill(t('sr.fd.cnt.' + l), { n: vis.filter((x) => ` | map | icon | no | meragukan (decided, see above) | a count with a validation level ("n blocking / warning / info") |
| features/rx/RxPanel.tsx:45 | Badge | `{t('sr.scoreChanged')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rx/RxPanel.tsx:56 | Badge | `{fill(t('rxp.cf'), { c: t('rx.cf.' + r.conf) })}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rx/RxPanel.tsx:56 | Badge | `{t('rx.scoreNa')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rx/RxPanel.tsx:111 | SrBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rx/RxPanel.tsx:122 | Badge | `{t('rx.a.' + r.act)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rx/RxPanel.tsx:122 | Badge | `{t('rx.top')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rx/RxPanel.tsx:126 | Badge | `{fill(t('rx.conf'), { c: t('rx.cf.' + r.conf) })}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rx/RxPanel.tsx:126 | Badge | `{t('rx.needsVer')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rx/RxPanel.tsx:126 | Badge | `{t('rx.scoreNa')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rx/RxPanel.tsx:126 | SrBadge | `` |  | wrapper | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rx/RxPanel.tsx:164 | Badge | `{fill(t('rx.cmp.warnN'), { n: w })}` | map | icon | no | meragukan (decided, see above) | a count with a status word ("n warnings") |
| features/rx/RxPanel.tsx:164 | Badge | `{t('rx.cmp.allPass')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rx/RxPanel.tsx:166 | Badge | `{t('rx.scoreNa')}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rx/RxPanel.tsx:176 | Badge | `{t('rx.cf.' + r.conf)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/rx/RxParts.tsx:16 | Badge | `{t('rx.pv.' + k)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/shared/UserName.tsx:40 | Badge | `{t('users.' + f.status)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| features/shared/UserName.tsx:58 | Badge | `{t('users.' + f.status)}` | map | icon | no | Badge benar | a status or a category (the label answers "what is its status?") |
| scenarios/QaPanel.tsx:50 | Badge | `{t('qa.active')}` | "purple" | noIcon | no | Badge benar (noIcon) | a status or category without a meaningful icon (scenario panel: severity, active, mode) |
| scenarios/QaPanel.tsx:50 | Badge | `{t('sev.' + m.sv)}` | {SEV_INTENT[m.sv]} | noIcon | no | Badge benar (noIcon) | a status or category without a meaningful icon (scenario panel: severity, active, mode) |
| scenarios/QaPanel.tsx:61 | Badge | `{t('qa.label')}` | "warning" | noIcon | no | Badge benar (noIcon) | a status or category without a meaningful icon (scenario panel: severity, active, mode) |
