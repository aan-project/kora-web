# Signal rules, View result drawer: audit and redesign (1.94, 2026-10-27)

Owner request (item 7): redesign the presentation of "View result" with design-system components only, no change of behaviour, new i18n keys only.

## Audit (before)
Drawer `SrResDrawer` (`src/features/rules/RulesDrawers.tsx`), opened from the rule editor and the rule detail page. Seen as Admin on SRL-001 at 1440 and 390, light and dark, filled, empty (scenario ed-none) and error (scenario ed-resfail). Before-screenshots (session scratchpad, not committed): `/private/tmp/claude-501/-Users-aanmacpro-Downloads-kora/f77725ae-5b57-4cbe-9402-9f6d3217bdbb/scratchpad/vr/filled-1440-light.png`, `filled-1440-dark.png`, `filled-390-light.png`, `empty-1440-light.png`, `error-1440-light.png`.

Findings:
1. The notes ("Worth knowing") sit between the scenario toolbar and the numbers, so the five KPI cards start at y=335 of 900 at 1440 and below the fold on a phone.
2. At 390 the five KPI cards were a 3 + 2 grid of narrow cards (the `.kpis.k5` rule gives 3 columns up to 1100px, also inside a 390px drawer): the labels wrap ("Not matched", "Not evaluated"), the last row is half empty.
3. Content, NOT changed here (the owner asked for presentation only): the sub-note of "Match rate" reads "10% of evaluated" but 10% is the review limit (`SR_FLOOD.pct`), not the rate, next to a rate of 11%; it reads as a contradiction. Proposal for the owner: new text "Review above {x}%" / "Tinjau di atas {x}%".
4. The empty state shows the card "Impact compared with the published version" with a title and no body. Not changed here; for the owner.
5. The retry button of the error state has an icon larger than its label (the `RetryBtn` icon). Not changed here.

## Redesign (done)
Only CSS, in `09-profile-drawer.css`, no new component, no new token, no new text:
- Order: source line, scenario toolbar, KPI cards, then the notes, the impact card, the tabs, the search row and the list. Done with `order` on the children of the drawer body; the DOM order is still the prototype's (the golden tests of the drawer stay as they are, and the reading order of assistive technology is unchanged).
- Phone: `.kpis.k5` is two columns at 700px and below and the fifth card spans the row.

After-screenshots (opened one by one): `/private/tmp/claude-501/-Users-aanmacpro-Downloads-kora/f77725ae-5b57-4cbe-9402-9f6d3217bdbb/scratchpad/vr-after/filled-1440-light.png`, `filled-1440-dark.png`, `filled-390-light.png`, `filled-390-dark.png`, `empty-1440-light.png`.

Rule SG-08 in the register; tests `tests/e2e/rules/signalresult.spec.ts` (roles Admin, Approver, Auditor and Marketing, at 1440 and 390: order, 5 / 2 columns, the fifth card spans the row on a phone, nothing clipped, DOM order unchanged). The browser run opens the drawer from the rule detail page.
