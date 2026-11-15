# Recommendation candidates of a Signal rule

Owner decision 2026-10-27 (P3). Register: `docs/design-system/rules-register.md`, section "Rekomendasi pada rule (Rules ke rx)", rules RC-01 to RC-11.

## What it is
A Signal rule decides WHEN a customer gets an opportunity. The optional block "Recommendation candidates" decides WHAT is offered. The two other layers stay separate and unchanged:

1. Candidates: the product or category, the channels (in priority order), the amount preset and the talking points (this block).
2. Eligibility (`rxEval`): KYC, risk profile, product limits, availability. A failing candidate is not hidden: it goes to Excluded with the reason, as before.
3. Score (`rxScore`): ranks the eligible ones. The score reason names the rule that offered the candidate.

A rule without the block behaves exactly as before (RC-03).

## The block
`rc: { items: RcItem[] }`, 1 to 5 items (`RC_MAX`). An item has:

| Field | Meaning |
|---|---|
| `ref` | `{ kind: 'product', code }` (a catalogue code) or `{ kind: 'cat', cat }` (a category; it expands to every available product of it) |
| `ch` | the channels in priority order, from `phone`, `whatsapp`, `email`, `meeting`; the first one is the channel of the candidate |
| `amt` | `null` (no amount) or `{ basis, pct?, fixed?, min?, max? }` with basis `idle` (percent of idle cash), `inflow` (percent of the last cash inflow), `maturity` (percent of the maturing amount) or `fixed`; no free formula |
| `tp` | optional talking points, up to 200 characters, `{field}` variables as in "Why?" |

Amount = base x percent (or the fixed amount), then clamped by min and max, then capped by the product limit, then rounded down to Rp0.1B. Zero means no amount. An insurance or credit product never has an amount.

## Validation (RC-05)
Blocking on Submit and Publish, shown like the other editor errors and in the findings panel; saving a draft is allowed. Errors: empty block, more than 5, duplicate product or category, product or category missing, product unavailable, no channel, channel not allowed, duplicate channel, invalid percent or amount, minimum above maximum, talking points too long, catalogue could not be loaded (`nocat`, the check is never skipped silently).

## At the run (RC-06, RC-09)
`runDaily` keeps, on the signal of each run opportunity, a snapshot of the candidates whose product is available at that moment (`OppSignalRef.rc`). A candidate whose product is missing or unavailable is skipped and listed in `RunRecord.rcSkipped`; it never fails the run. If every candidate of a rule is skipped, the signal carries no block and the opportunity uses the built-in candidates. The Opportunity detail reads the snapshot, so a later edit of the rule does not change an opportunity that already exists. Monitoring shows a warning for a live rule whose product is gone.

## Several rules on one opportunity (RC-04)
Union of the candidates, one per product. When two rules offer the same product, the rule with the higher severity decides the amount (a tie goes to the lower rule id). Order follows the score. The engagement candidate (verify, re-engage) is kept.

## Part of the version (RC-07)
The block is in `srContent`: it is copied to the working copy, published, restored, duplicated and shown in the Versions diff (row "Recommendation candidates"). Saving a block that changed writes the event "changed the recommendation candidates". Stored rules carry a schema version in `srschema` (2); a rule stored without a block stays valid and a stored block that is not valid is dropped on load.

## Result drawer (RC-08)
For a rule with the block, "View result" shows, for each matching customer, the top 1 to 3 recommendations and the Excluded ones with their reasons, from the same function as the run (`rcBuild` + `rxRun`).

## Scenarios (RC-10)
On the rule editor: `rc-noprod` (product unavailable), `rc-nochan` (channel not allowed), `rc-dup` (duplicate candidate), `rc-amt` (invalid amount), `rc-allex` (all candidates excluded), `rc-nocat` (catalogue cannot load).

## Take Action (RC-12, P3b)
When the RM selects a recommendation that comes from a rule candidate with talking points, the notes of Take Action open as the standard note followed by the talking points (the `{field}` variables are filled from the facts of the opportunity; at most 300 characters). The RM can edit or delete them; text the RM has typed is never replaced. A candidate without talking points, and every old recommendation, leave the note as it was (`takeTalk`, `takeFromSel`).

## Warning for an amount preset without a fund (RC-13, P3b)
If the preset of a candidate gives "No amount" for more than 50% of the matching customers (idle cash, last cash inflow or maturing amount missing), the findings of the editor and the "Worth knowing" notes of the result drawer warn and suggest the preset with the fewest customers without an amount, or a fixed amount. Exactly 50% does not warn; no matching customer, no warning; a fixed amount never warns. It is a warning, not an error: saving and publishing still work (`rcAmountWarn`).

## Not done
- Item 8 of the prompt (a "most chosen product by RMs" column in the rule Performance card) was not built: it needs the selection history of the recommendations per rule, which the outcome overlay does not hold; it is better to decide it with the owner than to add a second source.
