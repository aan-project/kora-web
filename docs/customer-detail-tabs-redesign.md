# Customer 360: Signals & Opportunities tab, audit and redesign (DS 1.80, 2026-10-24)

The tab list has one tab for both subjects ("Signals & Opportunities"; the other tabs are Overview, Portfolio, Products, Transactions, Risk, Engagement, History). Presentation only: data, roles, routes, the Take Action flow and test ids are unchanged.

## 1. Audit before (1440 and 390, light and dark; `scratchpad/ct/before/ct-CUS-000{1,2}-{rm,sup}-{1440,390}-{light,dark}.png`)
| # | Finding |
|---|---|
| 1 | No summary: the first thing is a card titled "Signal -> Opportunity -> Recommended action"; a user cannot see how many signals, how many are active or how many need action. |
| 2 | Three coloured boxes in a row (blue signal, blue opportunity, green action) inside a card: boxes inside a card (rule "no card inside a card"), and three different tints for one story. |
| 3 | Column heads "Signal / Opportunity / Recommended action" repeat the card title, and on a phone the three boxes stack with small arrows between them: the row is 5 screens of boxes for two signals. |
| 4 | The opportunity box is crammed: title, reason, stars with a sentence ("3 options · top: ..."), badges, score and View in a narrow column; the stars text wraps to one word per line at 1440. |
| 5 | A signal without an opportunity shows two empty dashed boxes ("No opportunity generated", then "—"): the row spends two thirds of its width on nothing. |
| 6 | Order is the order of the data, not relevance: a closed or empty row can come before an active one. |
| 7 | Actions are hidden: "Take Action" and "View" are small transparent buttons deep inside the boxes, far from each other. |
| 8 | No filter, no empty-state action (the empty state only says "No signals detected"). |

## 2. New structure
1. Summary strip of three KPI cards: Signals, Active opportunities, Need action (active and not started yet).
2. One card "Signals and what came of them", flush, one `.li.sgr` row per signal: leading signal icon tile; signal name and "Detected <date>"; below, in the same column, the opportunity as a link with its reason, the recommended-option stars, priority and status badges, score, and the next step ("Next step <action> · channel · due"); at the end of the row Take Action (outlined) and View. A signal without an opportunity is one muted line.
3. Order: active opportunity, then closed, then none; inside a group by priority, then by newest signal.
4. A SegToggle filter (All, Needs action, No opportunity) above the rows only when there are four rows or more (the seed has two at most).
5. Empty state (no signals): explains and offers "See the Signal rules" to a role that may open Rules (uses the `cta` of the empty state, rule ES-01).
6. One column on a phone: the KPI cards stack, each row wraps its actions below the text. Tokens only, sizes on the 4px grid (`57-customer-signals.css`), rows are the existing `.li` list row (CD-15 inset from the card, IC-01 colours).

## 3. After (`scratchpad/ct/after/...`) and limits
Seed data has at most two signals per customer and every customer has an opportunity, so "many items" and "empty" cannot be reached in the app; they are covered by unit tests (`tests/unit/rules/signaltab.rules.test.tsx`: empty state with and without the Rules action; the filter threshold). The filter has no screenshot for that reason.
