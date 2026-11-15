# Signal rule detail: audit and redesign (DS 1.76, 2026-10-24)

Presentation only. Roles, workflow (maker-checker), the Require approval option, routes, data, evaluation logic, ids and test ids are unchanged.

## 1. Audit of the page before (1440 and 390, light and dark; screenshots in the report)
| # | Finding |
|---|---|
| 1 | The page title is the generic "Signal rule detail"; the rule name is a small grey line under it, so the first thing a user reads says nothing about the rule. |
| 2 | Status is hidden: Lifecycle, Approval, Readiness and Execution sit in the "At a glance" card on the right, below the fold on a phone. Nothing at the top says whether the rule is live. |
| 3 | The identity facts are split over two cards: Summary (name, type, version, owner, severity, updated) and At a glance (status). The rule name is printed twice (subtitle and first row). |
| 4 | Density: the Summary card is a 10 to 11 row key / value list; on 390 it is a full screen of rows before any status or result. |
| 5 | "View result" appears twice (head and card), and the card title is also "View result" although it shows a result, not an action. |
| 6 | No next step: a draft, a rule waiting for review and an approved rule look the same; the user has to open another tab to learn what to do. |
| 7 | Special states are a dot only: a paused rule (skipped by the daily run), a rule with changes requested and a failed last run give no explanation. |
| 8 | Version shows "—" for a rule that was never published; the "Showing: Published v1 / Draft v2" switch floats between the tabs and the cards. |
| 9 | The static note "Published versions are never overwritten..." is body text in the middle of the status card. |
| 10 | Card inside card: the tabs live in a wrapper card and every tab body is again a stack of cards, so there are two border levels and wasted padding. |
| 11 | Logic: the AND / OR sentence is grey helper text, so the most important sentence of the rule is the least visible text of the tab; the technical expression sits at the same weight as the conditions. |

## 2. New structure
1. Page head (unchanged): breadcrumb, back, title, id and name, and the actions of the role (View result, Pause / Resume, Edit or the workflow action).
2. **Summary card** (`data-testid="sr-summary"`): rule name as h2; status dot badge, signal type badge, priority badge (and the approval badge when a work version exists); meta line `id · version · owner · updated`; "Latest result: N matched of M evaluated (P%)"; one next-step line for draft, waiting for review, approved, live and archived (helper text); Alerts for paused, changes requested and last run failed.
3. One card with the tabs: Overview, Logic, Review (only with a work version), Versions, Activity.
   - Overview: Details (objective, tags, validity, review date, rationale) next to Status and readiness (lifecycle, approval, data readiness, execution) and Latest result (four KPI cards and the simulation note). One column under 900px.
   - Logic: the AND / OR sentence in bold, the condition list with nested groups, the effective expression and the data sources, then Message to the RM, Recommendations and scoring, Safeguards.
   - Review, Versions, Activity: as before (secondary content in tabs with clear names).
4. All sizes multiples of 4, tokens only (`56-rule-detail.css`), Alerts only for real conditions (rule CLAUDE.md 5); no action button is repeated in the summary.

## 3. Findings handled elsewhere / not changed
- The Review tab and the Versions table keep their current layout (they are the maker-checker surface and were not criticised); only labels around them are shared.
- No new component was needed: PageHead, Card, Badge, DotBadge, Alert, Tabs, KPI and DR are reused.

## 4. Rules and tests
Register DT-01 to DT-04 (`tests/unit/rules/ruledetail.rules.test.tsx`, `tests/e2e/rules/ruleDetail.spec.ts`: per role at 1440 and 390). Golden `baseline/golden/rules-detail.json` (891 cases) was regenerated from the new markup, number of checks unchanged.

## Revisi 2: adaptasi layout Opportunity detail (2026-10-24, keputusan owner)
The one-column summary of revision 1 is replaced by the layout of the Opportunity detail. Study of `OppDetailView` / `OppDetailParts` / `CustPanel` / `19-opportunity-detail-customer-panel-left-o.css`: page head (back, breadcrumb, Export) -> `div.c3.od` grid (288px | 1fr): left `aside.c3l.card.cpanel` (identity block `.c3id`, quick actions, small tabs, field list `.c3fl`, footnote `.c3src`), right `section.c3m`: alerts, summary card `.odp` (icon tile `.odav`, kicker, h2, badges `.odbdg`, CTA block `.odcta`, facts grid `.odf`, next-step band `.odnx`), tabs `.c3tabs`, body `.odbody`, sticky decision bar. Under 1100px: one column, order alerts, summary, panel, tabs.

| Opportunity detail | Signal rule detail |
|---|---|
| Page head: back, breadcrumb, Export | Page head: back, breadcrumb, View result |
| Customer panel (avatar, name, id · segment, last contact, quick actions, Profile / KYC fields, as-of note) | Rule panel (icon tile, rule name, id · signal type, priority badge, business objective, tags, validity, review date, rationale, note that published versions are never overwritten) |
| Summary card: type icon, kicker id · type, title, priority and status badges, Take Action block, facts (score, signal, product, channel, created, expiry, RM), next activity band | Summary card: status icon, kicker Lifecycle, status as the title, badges approval / readiness / execution, Pause / Resume and the workflow action of the role, facts (version, owner, updated, latest result), next-step band |
| Alerts (stale, expired, assigned) above the summary | Alerts (rejected, paused, changes requested, last run failed) above the summary |
| Tabs: Recommendations, Why, Transactions, Portfolio, Engagement, History | Tabs: Overview (Latest result), Logic, Review (work version), Versions, Activity |
| Decision bar (sticky) | not applicable: the maker-checker decision stays in the Review tab |

Extracted and shared: `DetailLayout` (the `.c3 .od` frame), `DetailPanel` (the `.cpanel` aside) and `DetailSummary` (the `.odp` card); Opportunity detail, the Customer panel and the rule detail use them with identical markup for the existing pages (the Opportunity and Customer 360 goldens did not change). Rule specific CSS: only `.srlead` (the AND / OR sentence). Kept from revision 1: Alerts only for real conditions, the AND / OR sentence, the i18n texts.

## Revisi: Activity log (DS 1.84, 2026-10-25)

Owner decision after docs/history-vs-activity-audit.md (option B: two concepts, one list component).
- The tab "Activity" is "Activity log" (ID: "Log aktivitas"); id `ac`, route and test ids stay. Versions is unchanged (table, Compare, Restore).
- The tab body is `ActivityLog`: a vertical timeline grouped by the real date, newest first; each event has a round type icon on a thin rail, the actor (avatar and name open a profile card), one sentence, an optional note, a small line with the time (only events written by the workflow have a time) and the role / kind, and, for events that belong to a version (published, scheduled, paused, resumed, restored) with a row in Versions, a link "View version" that opens Versions and marks that row.
- Profile card: avatar, name, role; team and status only for viewers who may see them (PC-01). Desktop: hover or focus; phone: tap.
- Rules: AL-01 to AL-05, PC-01 to PC-03, DT-02 (tab name). Tests: tests/unit/rules/activitylog.rules.test.tsx, tests/e2e/rules/activitylog.spec.ts.
- Not changed: the editor drawer, the approver / auditor Home (`SrEvList`), My log, Audit log, History tabs (`LogList`), the seed.

### Revisi 2 (DS 1.85)
The rail between events is 1px, `--color-border-neutral-subtle`. The profile card follows the owner's reference (banner, avatar, name, role, Team and Status columns). Every user name on the page (owner, maker, reviewer, decision, approver, Versions) is a `UserName` trigger (UN-01).

### Revisi 3 (DS 1.86)
The Activity log tab is the History list item (`LogList` with static rows): time · avatar · actor and action · category and note, grouped by day like My log and the History tabs; the "View version" link sits in the row. The timeline of 1.84 is removed. The actor opens the profile card (internal user: position, NIK, role, branch, team, status by permission).

