# Rules performance from outcomes (DS 1.97, 2026-10-27)

Owner decisions of 2026-10-27 (given to Claude's recommendation). Rules PM-01 to PM-14 in `docs/design-system/rules-register.md` (the id `PF-` was already taken by the profile drawer). Code: `src/domain/rules/performance.ts` (pure), `src/domain/rules/runStore.ts` (state, overlay, demo outcomes, flag step, Ignore), `src/features/rules/PerfCard.tsx` (UI), `src/domain/rx/engine.ts` (Outcome factor). It closes the loop of `docs/rules-daily-run.md`: what happens to the opportunities a run made flows back to the rule.

## Metrics (PM-01)
Per rule and per rule version, from the opportunities that carry the source marker (`src.signals`); an opportunity of two rules counts for both, once each.

| Metric | Definition |
|---|---|
| Hit | the opportunity |
| Engaged | it has an activity, OR an outcome Interested, Need more information, Follow-up required or Converted |
| Converted | outcome Converted |
| Dismissed | status dismissed |
| Expired | status expired |
| No response | outcome No response |

Every ratio is a share of Hit (of the SAMPLE, below).

## Window and sample (PM-02)
Window: opportunities created in the last 30 days of the demo clock (`TODAY`, live). SAMPLE: the ones of the window that are at least 14 days old. A rule version is judged only with at least 5 in the sample (`PERF_CFG.minSample`; 5 because the seed makes about 9 opportunities from one rule; 10 or more is suggested for production). Below it: "Not enough data", nothing is flagged.

## Thresholds an Administrator can change (PM-15 to PM-22, P2b, 1.98)
The six values of PM-02 and PM-03 are settings now; the defaults are `PERF_CFG` and `PERF_DEFAULTS` (`domain/rules/performance.ts`): minimum sample 5, minimum age 14 days, window 30 days, engaged minimum 20%, converted minimum 5%, dismissed maximum 50%. The score formula (PM-07) is not settable.

- **Who and where.** Only `sig.publish` (Administrator). The Performance card of the Monitoring tab has the button "Performance thresholds" that opens a drawer; the other roles see the values in force as a small note on the card, without a button. Admin sees no note: the drawer shows the values.
- **Drawer.** Six fields, an error under each field that is wrong (shown once the field was edited), the effect on the flags before Apply, Cancel, "Reset to defaults" (it fills the defaults; nothing changes until Apply) and "Apply" (off until the values are valid and different from the ones in force).
- **Validation (PM-17).** Whole numbers; shares 0 to 100; minimum sample 1 to 100; minimum age 0 to 90; window 7 to 180; window not below the minimum age. A value with an error cannot be applied. The messages are `pt.err.*` (EN and ID).
- **Effect (PM-18).** The flags are recomputed with the new thresholds. An Ignore stays only while the failing criteria did not grow (a criterion that now passes leaves the decision; a new failing criterion makes it a flag again). Before Apply, `perfImpact(rows, today, dismissals, from, to)` says "N newly flagged, M flag(s) would clear" and names the rule versions; it writes nothing.
- **Store (PM-19).** Schema version 3 of `kora.react.rundaily` adds `th` (`null` while they are the defaults; a value equal to the defaults is stored as `null`). Version 2 and older are read with `th: null`; stored values that are not valid (out of range, not whole, a key missing, window below the age) are ignored with `recovered`. Reset demo data restores the defaults.
- **Audit (PM-20).** Every change and every return to the defaults is written to the audit log (`lg.a.srperf`: who, when, the old and the new value of each field that changed). Each rule version whose flag state changes gets one event in the Activity log of its rule: "was flagged after the performance thresholds changed" or "flag cleared after the performance thresholds changed" (`seen` is updated in the same step, so the generic "flagged" is not written twice); a rule whose state does not change gets none.
- **Conflict and failure (PM-21).** Apply is refused when the values or the Ignore decisions changed since the drawer opened (`runThSig`); an Ignore is refused when the thresholds changed since its drawer opened (the signature of the metrics, `sig`, ends with the six values); the browser is written first, so a save that fails changes nothing, in memory or in the browser.
- **Scenarios (PM-22).** `pt-save`, `pt-invalid`, `pt-conflict` on the Monitoring tab (13 scenarios in all there).
- **Simulate outcomes** keeps its fixed 14 days (PM-11); it does not follow the minimum age setting.

Example: with the demo state of 1.97 (SRL-002 flagged: engaged 11%, converted 0%), engaged minimum 5% and converted minimum 0% show "0 newly flagged, 1 flag(s) would clear."; Apply clears the flag, writes the audit entry and the event "flag cleared after the performance thresholds changed" in SRL-002; Reset to defaults then Apply flags it again ("was flagged after the performance thresholds changed").

## Needs review (PM-03)
On an enough sample, one of: engaged below 20%, converted below 5%, dismissed above 50% (strict). The thresholds are constants in `PERF_CFG` (one place). The existing rule settings (the old Governance settings no longer exist since 2.09) have no fitting place for them, so an Administrator cannot change them in the app; this is reported to the owner.

## Flag, actions, Ignore (PM-04, PM-05, PM-06)
- A flag never pauses a rule. It shows as a status Badge in the Library (under the status) and in the header of the rule detail, as a row of the Performance card of the Monitoring tab, and as a Performance card in the Overview of the rule detail.
- The Administrator can open the rule (Review), create a revision (the existing edit flow), pause (the existing flow) or Ignore. Other roles see the flag and a Review link only.
- Ignore: a note is required (the error shows only after the user pressed Ignore) and `sig.publish`. The flag is hidden for that version until a criterion that failed recovers and fails again (`perfReconcile` removes a recovered criterion from the decision), or another criterion fails. If the metrics changed while the drawer was open (`sig`, the counts of the sample), the Ignore is refused with a conflict message and nothing is stored.
- Activity log of the rule: "flagged" (when a version goes into review, once; the actor is System), "ignored the flag" (the Administrator, with the note).

## Recommendation score (PM-07, PM-08)
For an opportunity made by a run whose rule(s) have an enough sample, the Outcome factor of every candidate becomes the average of the old factor and the history of the rule:

- p0 = the global conversion rate = converted share of every sample opportunity of every rule (each opportunity once); 0.15 when there is none.
- p = (c + k * p0) / (n + k), with k = 10, c = converted and n = sample of the rule(s) (pooled over the rules of the opportunity that have an enough sample). Near the global rate for a small sample, near the rate of the rule for a large one; monotone in c and in p0.
- history = round(100 * min(1, p / 0.30)): a conversion of 30% earns the full 100. Always 0 to 100.
- factor = round((old + history) / 2), 0 to 100.

Example: a rule with 0 converted of 9 and p0 = 0.15: p = 1.5 / 19 = 0.079, history = 26; with an old factor of 30 the factor is 28. With 2 converted of 9: p = 3.5 / 19 = 0.184, history = 61, factor = 46 from an old 30. A seed opportunity, an older opportunity and a rule without an enough sample keep the old factor exactly (tested). The reason shows "Based on the history of the rule: X of Y converted." (EN, and "Berdasar riwayat rule: X dari Y converted." in ID) in the Score tab of the recommendation detail.

## Overlay and store (PM-10)
Schema version 2 of `kora.react.rundaily` (version 1 is read and upgraded: `ov: {}`, `flags: []`, `seen: {}`, `sim: []`; a damaged piece is dropped and the rest is kept, `recovered` is true; a newer version or a damaged value is ignored):
```json
{ "v": 2, "today": "2026-10-17", "runs": [], "signals": [], "opps": [], "exp": [],
  "ov":   { "OPP-0022": { "status": "in_progress", "rm": "Andi Wijaya",
                          "acts": [ { "id": "ACT-0012", "ch": "phone", "due": "2026-10-06", "at": "10:00", "state": "done", "rm": "Andi Wijaya", "created": "2026-10-06", "outcome": "interested", "title": "", "notes": "Demo outcome (simulated)", "done": "2026-10-06" } ],
                          "outs": [ { "id": "OUT-0004", "aid": "ACT-0012", "key": "interested", "remarks": "Demo outcome (simulated)", "nextFu": "", "cs": "pending", "product": "", "amt": 0, "date": "2026-10-06" } ] } },
  "flags": [ { "rule": "SRL-002", "ver": 1, "by": "Fikri Ramadhan", "at": "2026-10-17", "note": "...", "crit": ["engaged", "converted"] } ],
  "seen": { "SRL-002|1": "ignored" }, "sim": ["OPP-0020", "OPP-0021"] }
```
`ov` holds, for an opportunity of a run, its status, owner, dismiss reason, activities and outcomes when they differ from its record (activities and outcomes point to the opportunity by id here, by index in the live records). It is read from the live records after every change (`AppDataProvider.mutate` calls `runSync`) and written back when a session loads (`runHydrate`: the ids of activities and outcomes are made unique). Nothing is written when there is no opportunity of a run, so the first state of every page is identical to before. "Reset demo data" clears the state, removes the run opportunities and their activities and outcomes, puts back what expired and the demo date.

## Demo outcomes (PM-11)
"Simulate outcomes" (Administrator, Monitoring tab): for the run opportunities that are active, at least 14 days old and not simulated yet, it makes deterministic outcomes: three profiles picked by the rule id (character sum of the id mod 3): 0 poor (1 engaged of 9, nothing converted), 1 healthy (8 engaged, 2 converted), 2 mixed (6 engaged, nothing converted). The n-th opportunity of a rule gets the (n mod 10)-th token of its profile. Every activity and outcome carries the note "Demo outcome (simulated)"; the ids are kept in `sim`, so a second press does nothing. SRL-002 is profile 0 (432 mod 3), SRL-001 and SRL-004 profile 2, SRL-003 profile 1.

## Example on the seed data
Run today and confirm SRL-002 on 03 Oct 2026 (9 opportunities), press Advance 1 day 14 times (17 Oct 2026), then Simulate outcomes: SRL-002 v1 has 9 hits and 9 in the sample; engaged 1 (11%), converted 0 (0%), dismissed 3 (33%), expired 1 (11%), no response 0. Engaged is below 20% and converted below 5%: **Needs review**. No other rule has an opportunity yet. The score of OPP-0020 says "Based on the history of the rule: 0 of 9 converted."

## Scenarios (PM-13)
Monitoring tab: `pf-nodata` (the metrics cannot be read: error with Retry, nothing written), `pf-sample` (the minimum sample is out of reach: Not enough data everywhere), `pf-corrupt` (the stored overlay is damaged, read back and rebuilt; a message says so), `pf-noperm` (Ignore refused for lack of permission), `pf-conflict` (Ignore refused because the metrics changed during the review; Refresh).

## Known limits
- The thresholds are constants, not settings.
- A flag is checked on every change of the records by the Rules host; it needs the host mounted (a signed-in session).
- Actions on opportunities (take, assign, dismiss) are kept through the overlay only for the opportunities of runs; seed opportunities stay in memory as in the rest of the app.
