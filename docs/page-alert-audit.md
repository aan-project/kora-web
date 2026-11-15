# Page alert audit (item 8 of the prompt after 1.92, 2026-10-27)

Question from the owner: which Alerts sit at the top of a page, and which of them are permanent information that belongs in the description of a section at the bottom instead?

Method: every route (home, opportunities, opportunity detail, customers, customer 360, activities, analytics, reports, marketing, users, audit, my log, rules, rule detail SRL-001 to SRL-008, scoring, catalog, detection, log policy, integration, branding) opened as each of the six roles at 1440 wide; every visible `.al` in `main` outside a drawer, modal or the Design page was listed with its place on the page (script kept in the session scratchpad: `alerts.cjs`), and the first elements under the page header were listed to find notes that are not Alerts (`notes.cjs`).

## Alerts found (app pages, not the Design page)

| Route | Roles | Alert | Real condition? | Decision |
|---|---|---|---|---|
| rules/SRL-008 | mkt | warning "Changes were requested. The author must update and resubmit." | Yes: the blocking status of the rule version (changes requested) | stays |
| rules/SRL-008 | adm, apr, aud | warning "Changes requested. Edit the rule and send it again." | Yes: same status, for the roles that may act | stays |

No other route shows an Alert when it opens. No Alert at the top of a page is permanent information; `tests/e2e/noInitialAlerts.spec.ts` (CD-08) keeps it that way. The Design page shows Alerts only as documented examples of the component. Nothing was converted, so no new e2e test was needed (the existing one stays green).

## Notes at the top of a page that are not Alerts (helper text, `p.mut`)

| Route | Text (start) | Kind |
|---|---|---|
| users | "Prototype: roles come from the demo role configuration. Creating, inviting or deactivating users is not part o…" | permanent prototype note |
| rules | "Prototype: rules are evaluated on mock demo data and do not create opportunities. A published rule sets the sc…" | permanent prototype note |
| integration | "Placeholder: Data & Integration (connectors, mapping, sync status) is planned for a later phase (P2). Nothing …" | permanent placeholder note |

They follow rule 5 of CLAUDE.md (a permanent note is helper text, not an Alert), so they are correct as they are. The page has no "section description at the bottom" pattern: the only descriptions that exist are the `p.mut` line inside a Card body (for example `rp.cfgsD` on Reports) and the page subtitle under the title. Moving these three notes to the end of a page would be a new pattern, so it is not done.

## Owner decision needed (only for the three notes above)

1. Keep them as they are: helper text under the page title (recommended: they explain the whole page, and a reader of a long table never reaches the bottom).
2. Move each into the description line of the first Card of its page (`p.mut` in the card body). Existing pattern, but it ties a page-wide note to one card.

Updated: CD-08 of the register records this audit.
