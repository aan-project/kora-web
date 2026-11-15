# Rules daily run: Rules to Opportunity (DS 1.95, 2026-10-27)

Owner decisions of 2026-10-27 (given to Claude's recommendation). Rules RN-01 to RN-14 in `docs/design-system/rules-register.md`. Code: `src/domain/rules/run.ts` (pure), `src/domain/rules/runStore.ts` (state and commands), `src/features/rules/RunCard.tsx` (Monitoring tab), `RulesProvider.tsx` (host). Scenarios: `src/scenarios/registryRun.ts`.

## Flow
1. An administrator opens Rules, Monitoring and presses **Run today**. The run uses the **demo date** (03 Oct 2026 until Advance is used).
2. `runDaily` evaluates every LIVE rule (status active, inside its from / to dates) at its published version (never the working copy `rev`) with the same evaluation as the result drawer (`srEval`).
3. Per rule: customers that cannot be evaluated (stale or missing data) are only counted with their cause (RN-05); a rule that matches more than 10% of the customers evaluated (and at least 5) is **held** (RN-06); for every other match: a customer with an active opportunity of the same type is skipped, a customer in cooldown (per customer and rule, 30 days or the rule's value) is skipped (RN-03).
4. The matches of a customer are merged by type into ONE opportunity (RN-02): owner = the customer's RM, priority = highest severity, evidence = the list of signals (rule, version, severity, "Why?" template with the real values), score from the recommendation engine. The score orders the candidates per RM; at most 10 per RM per day (or the rule value) are created, the rest are **deferred** and recorded (RN-04).
5. The result is written once, atomically (RN-08): the run log, the signals, the opportunities (they are added to the shared records) and one `run` event in the activity log of each rule. A held rule shows a warning with **Confirm and run** for the administrator; confirming runs only that rule inside the run of the same date (RN-07).
6. Running the same date again creates nothing. **Advance 1 day** moves the demo date (RN-12): the whole app sees it, opportunities whose expiry passed become expired, and the cooldown counts days. **Reset demo data** (the existing confirmation) puts the seed, the runs, the expired opportunities and the date back (RN-09).

## Store
One json under `kora.react.rundaily` (`src/domain/rules/runStore.ts`), schema version `1`:

```json
{ "v": 1, "today": "2026-10-03",
  "runs":    [ { "id": "RUN-2026-10-03", "date": "2026-10-03", "by": "Fikri Ramadhan", "held": ["SRL-002"],
                 "rules": [ { "rule": "SRL-001", "ver": 2, "name": "...", "type": "investment", "evaluated": 19, "hits": 2, "created": 0, "skippedActive": 2, "skippedCooldown": 0, "deferred": 0, "stale": 0, "missing": 0, "held": false } ],
                 "deferred": [], "notEvaluable": [], "totals": { "rules": 4, "evaluated": 76, "hits": 20, "created": 9, "opportunities": 9, "skippedActive": 11, "skippedCooldown": 0, "deferred": 0, "notEvaluable": 0, "held": 0 } } ],
  "signals": [ { "id": "SIG-2026-10-03-SRL-002-CUS-0005", "rule": "SRL-002", "ver": 1, "run": "RUN-2026-10-03", "cid": "CUS-0005", "type": "inactivity", "sev": "medium", "date": "2026-10-03", "opp": "OPP-0020" } ],
  "opps":    [ { "id": "OPP-0020", "cid": "CUS-0005", "type": "inactivity", "pri": "medium", "score": 78, "status": "new", "created": "2026-10-03", "expiry": "2026-11-02", "due": "2026-10-03",
                 "product": "Mutual Fund", "a": 0, "b": 63, "ch": "phone", "rm": "Andi Wijaya",
                 "src": { "run": "RUN-2026-10-03", "date": "2026-10-03", "signals": [ { "id": "SIG-...", "rule": "SRL-002", "ver": 1, "sev": "medium", "name": "...", "why": "No transaction for {days_since_txn}; ..." } ], "F": { "days_since_txn": 63 } } } ],
  "exp":     [ { "id": "OPP-0016", "was": "assigned" } ] }
```
- **Migration** (`migrateRunState`): version 1 is read as it is; an older shape without `v` that still has `runs`, `signals` and `opps` is upgraded (`exp` becomes `[]`, `today` the base date); a newer version, a damaged value or an invalid date is ignored (the app starts with the seed) and `recovered` is true. A new schema version adds a step to `migrateRunState`; nothing else reads the raw json.
- **Hydration** (`loadHomeData`): the seed is built on the base date, then `runHydrate` sets the demo date, appends the stored opportunities and marks the expired ones. An empty store changes nothing: the first state of every page is identical to the one before the run existed (checked by the 222 visual snapshots that did not change).
- Actions on opportunities (take, assign, dismiss) stay in memory as in the rest of the app: after a reload an opportunity a run made is `new` again.

## Example (seed data, 03 Oct 2026)
Run today: SRL-001, SRL-003 and SRL-004 match customers that already have an active opportunity of that type (8 skipped); SRL-002 matches 12 of 19 customers (63%), so it is held and nothing is created. Confirm: 9 opportunities (OPP-0020 to OPP-0028, three for Andi Wijaya), 3 customers skipped (active). The next day, SRL-002 is held again (the flood limit is checked on every run); the customers made on day 1 are in cooldown for 30 days.

## Negative scenarios (QA panel, Monitoring tab)
`rn-fail` (the run fails midway: nothing stored), `rn-stale` (half of the customers have old data: not evaluable), `rn-flood` (every rule matches too much: held), `rn-dup` (the run is triggered twice: the second creates nothing), `rn-deny` (the permission is withdrawn: refused, nothing changes).

## Known limits
- The note at the top of the Signal rules page was replaced in 1.96 (rule RN-15, key `sr.protoT2`): Run today makes real Signals and Opportunities, View result is only a simulated preview. The old key `sr.protoT` stays in the dictionaries.
- The flood limit holds a rule on every run until an administrator confirms it; there is no "always allow".
- The first run on the seed is held: SRL-002 matches 12 of 19 customers (63%), over the flood limit, so a demo shows the hold first. Making it match 2 to 4 customers (and adding a demo rule that floods on purpose) was decided by the owner on 2026-10-27 but NOT done in 1.96: changing the seed rule breaks 8 golden-backed test files (`rulesWorkflow` 806, `rulesListView` 220, `rulesEditor` 112, `rulesDetailView` 86, `rulesDomain` 14, `rulesDrawers` 10, `rulesEditorView` 2, `rulesStore` 1 checks, measured with `days_since_contact >= 40` added to SRL-002), and those goldens are captures of the frozen prototype. The owner chose to be asked first; see the report of 1.96 for the options.

## External signals (P5, DS 2.02)
`runDaily` also takes the events of the source systems (`RunInput.ext`). A customer that a rule and an event both signal for the same opportunity type gets ONE opportunity with all the signals as evidence; the cooldown, the skip-if-active and the cap per RM apply to the events as to a rule; each reference is processed once. Without received events the run is exactly as described above and the record has no `ext`. Details: `docs/external-signals.md` (rules XS-01 to XS-15).
