# Data & Integration: the state of the source systems (DS 2.01, 2026-10-28)

Owner decisions of 2026-10-27 (delegated to the recommendation of Claude), P4. Rules DI-01 to DI-09 in `docs/design-system/rules-register.md`. The age and the availability of the data of the Signal rules come from the state of the five source systems, no longer from constants: changing a source changes what the rules can evaluate.

Code: `src/domain/integration/status.ts` (pure model, derived status, commands, migration), `store.ts` (the browser copy), `mapping.ts` (field mapping), `src/features/integration/` (page, hook), `src/features/rules/DataImpactCard.tsx` (Monitoring card). The rules read it through `SrData.INT` (`srEval`, `srReady`, `srCatalog`, `runDaily`, `runImpact`).

## Model
Five sources, in this order: Core Banking, Transaction System, CRM, WMS, Customer Master. For each:

| field | meaning |
|---|---|
| `conn` | `connected`, `error` (the last load failed midway; the old data is kept) or `disconnected` |
| `last` | date of the last successful load, or `null` |
| `thr` | freshness threshold in days, an integer 1 to 30, default 2, set per source by an Administrator |

Data age = days from `last` to the demo date (calendar days, like the rule limit "skip if data older than N days") plus the lag of the source (WMS publishes the position of the day before: lag 1; the others 0).

## Derived status (`intData`)
| condition | status |
|---|---|
| `disconnected`, or `last` is null | **missing** |
| age > `thr` (exactly at the threshold is fresh) | **stale** |
| otherwise (including `error` with young data) | **fresh** |

## Effect on the rules
- **Disconnected source**: its fields are not offered in the field catalogue of the editor (`srCatalog`; a condition that already uses one keeps showing it). A rule that reads a field of it cannot be evaluated: every customer is "cannot be evaluated", cause "source not available" (existing path of `srEval` for missing data; `ev.srcs.down` names the source). `srReady` marks the source down, so the readiness findings of the editor say it.
- **Stale for the rule**: a source older than the limit of the rule (`g.stale`, "skip if data older than N days", default 2) makes every customer "cannot be evaluated", cause "stale data" (existing path; `ev.srcs.stale`). The threshold of the source (what the page calls stale) and the limit of the rule are separate: the rule decides for itself.
- **Fresh**: nothing changes. While every source is healthy `ev.srcs` does not exist, so the result is identical to before the store.
- The previews live / stale / missing of the result drawer remain overrides of the preview. They never write the store.

## Initial state
All five connected, last load = the day before the first demo date (2026-10-02), threshold 2: the data ages are 1, 1, 1, 2, 1 days, exactly the constants `SR_SRC` had. `srEval` of the 10 seed rules x 3 previews, `srReady` (both languages) and `runDaily` are identical with and without the state (`[DI-02]`). One consequence is worth knowing: a rule whose own limit is 1 day and that reads WMS fields is now stale from the start (WMS is 2 days old). It was only a warning in the readiness drawer before.

## Controls (Administrator, permission `sig.publish`)
Load now (last load = the demo date; refused while disconnected, Restore first), Simulate failure (disconnect), Restore (reconnect; the date does not change, so the source can be stale until Load now), Change threshold (drawer; an integer 1 to 30, otherwise a message and nothing is saved). Every change is stored first (if the browser refuses, nothing changes and a message says so) and then written to the audit log (`lg.a.srintload`, `srintfail`, `srintrestore`, `srintthr`). A partial load (scenario `di-partial`) puts the source in `error` and keeps its date. Other roles see the page without the controls (the route itself is the Administrator's in the route matrix).

## Daily run
`runDaily` is never blocked by a source. For each live rule it takes `ev.srcs` and records `RunRecord.int = { at, sources: IntRow[], impact: IntImpact[] }` (the snapshot of the five sources and, per rule and source, the cause and the number of customers). The record exists only when the data carries the state, so a run made without it is as before. A run that fails midway stores nothing and leaves the sources alone. The Monitoring tab shows the notes of the last run (`rn.int.t`) and, while a source is not healthy, the card "Data sources impact" (computed live by `runImpact`).

## Store `kora.react.integration`
```json
{ "v": 1, "src": { "Core Banking": { "conn": "connected", "last": "2026-10-02", "thr": 2 }, "...": {} } }
```
`intMigrate` accepts only a complete valid state of schema 1; anything else (damaged JSON, a newer version, a threshold out of range, an unknown connection) is thrown away, the defaults apply and a message says so. Reset demo data removes the key; the data age follows the live demo date, so Advance 1 day ages the sources by itself.

## Example on the seed
Core Banking simulated down: the editor no longer offers Cash balance, Days cash has been idle and Last cash inflow; SRL-001 (Idle cash > 30 days) cannot be evaluated for 19 of 19 customers (cause: source not available); SRL-002, SRL-003 and SRL-004 are unchanged; the Monitoring card lists SRL-001. Advance 1 day: WMS is 3 days old, so SRL-003 and SRL-004 (limit 2) cannot be evaluated (cause: stale data); Load now on WMS brings them back.

## Scenarios (screen Data & Integration)
`di-down`, `di-nomap`, `di-partial`, `di-thr` (stored threshold out of range), `di-noperm`, `di-corrupt`. A source that fails in the middle of a run is `rn-fail` (RN-14): nothing is stored.

## Consequence worth knowing: counts follow the sources
Every count that comes from `srEval` follows the state of the sources, for example the Hits column of the Library. With the demo date moved forward and the sources never loaded again (Advance 1 day), the live rules are stale and the column shows 0 until Load now. This is the specified effect (rule DI-04), not a defect. The visual snapshots of the performance of the rules use a stored run dated 2026-10-20; they now also store sources loaded on 2026-10-19 (`freshSources` in `tests/e2e/visual/visual.spec.ts`) so that they stay about performance. Without it the Hits column changed width and the flag cell moved by a sub-pixel (34 pixels of `perf-library-flag-*`; proven: the same test passes on the commit before P4 and passes with fresh sources).

## See also
The events that come from the source systems, their mapping, the merge with the rules, the outbound log and the store `kora.react.external` are in `docs/external-signals.md` (P5, rules XS-01 to XS-15). A source that is disconnected or in error is not processed for events either (XS-07).
