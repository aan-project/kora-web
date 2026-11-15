# External signals: events from the source systems next to the Kora rules (DS 2.02, 2026-10-28)

Owner decisions of 2026-10-28 (delegated to the recommendation of Claude), P5. Rules XS-01 to XS-15 in `docs/design-system/rules-register.md`. Kora can take in the signals of the systems the client already runs (WMS, CRM, ...) next to its own rules: they are mapped, labelled with their source, merged into the same Opportunity without a duplicate, judged for performance, and the result of the actions is sent back. **The rule or alert in the source system is never edited or overridden by Kora.**

Code: `src/domain/integration/external.ts` (pure model, commands, migration), `externalStore.ts` (the browser copy), `src/domain/rules/run.ts` (`extPass`, `extImpact`) and `runStore.ts` (`runExternal`, `runPerf`), `src/features/integration/` (`ExternalBody`, `ExternalView`, `XsBadges`), `src/features/rules/PerfCard.tsx` (`ExtPerfCard`), `src/features/opportunities/OppDetailParts.tsx` (`RunSource`). Scenarios: `src/scenarios/registryRun.ts` (`xs-*`).

## Model
| thing | fields |
|---|---|
| event (`ExtEvent`) | `id`, `source` (one of the five sources of P4), `ref` (external reference), `cid` (canonical customer id), `code` (event code, capitals), `at` (the day it happened), `recv` (the demo day Kora received it), `summary`, and optionally `n` (the number the source reports: days to maturity, percent of the drop, days without a transaction, idle days; a whole number 0 to 3650) |
| mapping (`ExtMapping`) | `key` = `EXT:<source>:<code>`, `source`, `code`, `sigType` and `oppType` (each one of the 5 types: investment, maturity, inactivity, retention, campaign), `sev` (high / medium / low), `active`, `ver` (rises with every change) |
| outbound message (`OutMsg`) | `id` (MSG-001 ...), `source`, `ref`, `opp`, `kind` (action / outcome), `rec` (id of the Action or Outcome), `at`, `status` (sent / failed / retried), `tries` |
| source priority | ordered list of `rule` and `external` (default: rule, then external) |
| freshness | `stale` = whole number of days, 1 to 30, default 3 |

A signal that comes from a source system is stored in the opportunity like a rule signal (`Opportunity.src.signals[]`), with `origin: 'external'`, `source`, `ref`, `code` and `sigType`; its `rule` is the mapping key and its `ver` the version of the mapping. A rule signal has no new key (so every stored run and every golden is unchanged): no `origin` means a rule.

## Demo events (XS-01)
Only an Administrator (permission `sig.publish`) loads them with the button **Receive demo events** on Data & Integration. Twelve events on three codes, relative to the demo day they are received on (ids XEV-001 to XEV-012, deterministic, idempotent by id):

| code | events | what they show |
|---|---|---|
| `CRM_CAMPAIGN_RESP` (CRM, mapped: inactivity, medium) | XEV-001 CUS-0001, 002 CUS-0005, 003 CUS-0013, 004 CUS-0014, 005 CUS-0016, 012 CUS-0013 | five customers that SRL-002 also matches (a merge); XEV-012 repeats the reference of XEV-003 (deduplicated) |
| `WMS_MATURITY` (WMS, mapped: maturity, high) | XEV-006 CUS-0008, 007 CUS-0010, 008 CUS-0002, 009 CUS-0019 | CUS-0008 already has an active maturity opportunity (skipped); CUS-0010 and CUS-0002 get their own opportunity; XEV-009 is 5 days old (stale) |
| `WMS_AUM_DROP` (WMS, **no mapping**) | XEV-010 CUS-0004, 011 CUS-0099 | waits in the queue Unmapped; after mapping, CUS-0004 gets a retention opportunity and CUS-0099 (not a Kora customer) is rejected |

Without this action there is no external signal anywhere: no event, no extra block on any page, the stored run has no external summary.

## Mapping and the queue Unmapped (XS-02)
Administrator only. Data & Integration, "Signal mapping": Add mapping, Edit, Pause / Resume. A code is capital letters, digits and underscores, 2 to 40 characters; the types and the severity must come from the lists; anything else is refused with a message under the field and nothing is saved. The drawer remembers the version it saw (`expect`): if the mapping changed meanwhile the save is refused as a conflict. Every change is written to the audit log (`lg.a.xsmap`, `lg.a.xspause`).

An event with no active mapping is **not processed**. It waits in "Unmapped queue" with the reason: no mapping, mapping paused, or source not connected. After the code is mapped the first run takes it, or an Administrator presses **Process now** (it processes the waiting events inside the run of the same demo date, without evaluating any rule; it needs a run on that date). The "Map" button of a queue row opens the mapping drawer with a suggestion from the words of the code.

## What a run does with the events (XS-04, XS-06, XS-07)
`runDaily` takes `ext` (events, mappings, priority, freshness, and what earlier runs consumed) as an extra input and stays pure and deterministic. In `extPass`, per event in the order (day received, id):
1. already consumed: skipped without a trace.
2. same source and reference as an event that is claimed or already seen in this run: **deduplicated** (counted, consumed).
3. its source is disconnected or in error (P4 status): **waits**, counted `down`, listed in the card "Data sources impact".
4. no mapping or the mapping is off: **waits**, counted `unmapped`.
5. older than N days (exactly N days is fresh): **stale**, counted, consumed.
6. customer not in Kora: **unknown**, counted, consumed.
7. the customer has an active opportunity of the mapped type, or a signal of the same mapping within the cooldown (30 days): **skipped**, consumed.
8. otherwise it joins the candidate of (customer, opportunity type) next to the rule signals.
An opportunity that only an event makes shows the number the source reports (`n`) as the fact of its type (`maturity_days`, `aum_drop_pct`, `days_since_txn`, `idle_days`), so the text says "matures in 9 days" and not "in 0 days"; when a rule also signals, the number of the rule wins. An opportunity made by an event **without** `n` (rule XS-16) has no number to show: its title, reason, evidence and explanation use neutral texts (i18n keys `<key>.nn` for `ttl.*`, `rsn.*`, `ev.maturity.1`, `ev.retention.1`, `ev.inactivity.1`, `ev.investment.2`, `rx.x.*`, `rx.d.*`, `rx.w.*`; chosen by `nk()` in `domain/data/format.ts`, so the title, the detail, the explanation, the export and the recommendation evidence all agree): "approaching maturity", never "in 0 days" or "0%". The demo events carry `n` (maturities 9, 12, 15, 21 days; AUM drops 11% and 9%; CRM 31 to 44 days without a reply).
Then the existing steps (scoring by the recommendation engine, order, cap per RM per day, 10 by default) apply to the merged candidates. A candidate that the cap defers keeps its events unconsumed: they come again in the next run. The result: one opportunity per (customer, type), evidence = the list of all signals, severity = the highest, score from the engine (so `rxEval` and `rxScore` are untouched). A confirmed held rule (**Confirm and run**) processes the waiting events too, so they merge with the rule that was waiting for the confirmation.

The run record keeps `ext = { processed, merged, dedupe, stale, unmapped, down, unknown, skipped, deferred, consumed[] }` (only when there were events); the Monitoring tab shows it as one line under the numbers of the run.

## Source priority (XS-05)
Data & Integration, "Merging and freshness": the order of the evidence, set with the arrows (Administrator). Default: Kora rules, then external systems. It orders the evidence of an opportunity (a stable sort by source; inside a source the old order stays) and the first item gives the main "Why?". Severity is the highest of all. It is not a change of any earlier opportunity: it applies from the next run. The change is in the audit log (`lg.a.xsprio`); a list that does not hold both sources exactly once is refused. The freshness (default 3 days, 1 to 30) sits on the same card (`lg.a.xsstale`).

## Source label on the opportunity (XS-03)
The Opportunity detail, tab Reason & evidence, card "Created by rule": a rule signal shows exactly what it showed before; an external signal shows a category Badge **"WMS alert · <reference>"** (cyan, icon `hub`, never a status, no handler), the event code and the version of the mapping, the severity, the summary of the event as "Why", and the note that Kora does not change the alert in the source system. The "View rule" link goes to the first rule signal. A seed opportunity is untouched.

## Suitability (XS-08)
Nothing is skipped: the opportunity goes through the same `score` of the recommendation engine, and the recommendations are judged by `rxEval` / `rxScore`. An external signal carries no rule candidates (`rc`), so the candidates come from the old behaviour (`rxCands` per opportunity type, `rcFromSource` returns null).

## Performance per mapping (XS-09)
`runPerf` groups the opportunities by every signal key, so an external mapping gets the same funnel (hit, sample, engaged, converted, dismissed, expired, no response), minimum sample, thresholds (the six of P2b) and flag as a rule version. The metrics of the rules (`views`, `metrics`) never include them; they are in `RunPerf.ext`. The Monitoring card **"Performance by external mapping"** appears only when an opportunity with an external signal is in the window; it shows the mapping with its source, the status (Not enough data, Healthy, Needs review), and **Pause** (Administrator): it switches the mapping off in Kora (the card and the page say that the rule or alert in the source system is not changed). There is no Ignore for a mapping.

## Outbound log (XS-10)
Every Action created and every Outcome saved for an opportunity that has an external signal produces one message to the source of each external signal (per source and reference). A host effect (`RulesProvider`) derives them from the shared records (`xsOutbound`), so Take Action, Activity and Outcome are not changed. There is no network: the message is `sent`; with the scenario `xs-outfail` it is `failed`. An Administrator can **Retry** a failed message: it becomes `retried`, or fails again and the attempt count rises. A failed message never changes the Action or the Outcome in Kora (the records are not even passed to the function that writes the log).

## Store `kora.react.external` (XS-13)
```json
{ "v": 1, "events": [ { "id": "XEV-001", "source": "CRM", "ref": "CRM-CMP-2101", "cid": "CUS-0001", "code": "CRM_CAMPAIGN_RESP", "at": "2026-10-02", "recv": "2026-10-03", "summary": "..." } ],
  "maps": [ { "key": "EXT:CRM:CRM_CAMPAIGN_RESP", "source": "CRM", "code": "CRM_CAMPAIGN_RESP", "sigType": "inactivity", "oppType": "inactivity", "sev": "medium", "active": true, "ver": 1 } ],
  "prio": ["rule", "external"], "stale": 3,
  "out": [ { "id": "MSG-001", "source": "CRM", "ref": "CRM-CMP-2102", "opp": "OPP-0020", "kind": "action", "rec": "ACT-0030", "at": "2026-10-03", "status": "sent", "tries": 1 } ] }
```
- **Migration** (`xsMigrate`): schema 1 is read as it is; a value that is not valid as a whole (damaged JSON, a newer version, one bad event, mapping or message, duplicate ids, a priority that is not a permutation, a freshness out of range) is thrown away, the defaults apply (the two mappings, rule then external, 3 days, no event) and `recovered` is true: the page tells the user once and writes the defaults back. A new schema version adds a step to `xsMigrate`; nothing else reads the raw json.
- A missing key is the default state: nothing is written until an Administrator changes something. **Reset demo data** removes the key (and the run state, the sources, the demo date).
- What earlier runs consumed is not stored here: it lives in the run records (`RunRecord.ext.consumed`), so Reset of the runs also lets the events be processed again.

## Permissions (XS-14)
Every command checks `sig.publish` in the domain (`xsReceiveDemo`, `xsMap`, `xsPause`, `xsSetPrio`, `xsSetStale`, `xsRetry`, `runExternal`) and a role without it changes nothing (the state comes back as the same object). The route Data & Integration is the Administrator's; the other roles read the effect on Monitoring (the run summary, the card "Performance by external mapping" without Pause) and on the Opportunity detail.

## Scenarios (XS-15, screen Data & Integration)
`xs-nomap` (a code nobody mapped), `xs-dup` (the same reference delivered again), `xs-stale` (an old event), `xs-unknown` (an unknown customer), `xs-down` (CRM disconnected), `xs-outfail` (outbound fails, and so does Retry while it is on), `xs-invalid` (the mapping is saved with a type that does not exist), `xs-conflict` (the mapping changed meanwhile), `xs-corrupt` (damaged store, recovered), `xs-noperm` (permission withdrawn).

## Example on the seed (03 Oct 2026)
1. Admin: Monitoring, **Run today**: SRL-002 is held (12 of 19 customers). 2. Data & Integration, **Receive demo events**: 12 events, two in the queue Unmapped (XEV-010 and XEV-011, `WMS_AUM_DROP`). 3. **Map** XEV-010: WMS_AUM_DROP -> retention, medium: the queue is empty. 4. Monitoring, **Confirm and run** SRL-002: 12 opportunities (the 9 of the rule plus CUS-0010 maturity, CUS-0002 maturity and CUS-0004 retention from the events). The run line says: 8 processed (5 merged with a rule signal), 1 repeated, 1 too old, 1 unknown customer, 1 skipped, 0 waiting.
5. The opportunity of CUS-0005 (Dewi Anggraini, Andi Wijaya) is one opportunity with the evidence of the rule SRL-002 ("No transaction for 63 days; last contact 31 days ago.") and of CRM (badge "CRM alert · CRM-CMP-2102": "Campaign Q4 Savings Boost: opened the message, no reply"). With the priority set to external first, the order is the other way round for the opportunities the next run makes.
6. Andi Wijaya takes an Action on it: the Outbound log has a message to CRM for CRM-CMP-2102; with `xs-outfail` it is Failed, the Action stays, Retry delivers it once the cause is gone.

## Known limits
- One run per demo date: events mapped after the run of the day wait for the next date (Advance 1 day, Run today) or for **Process now**. Process now does not evaluate rules, so an event it processes cannot merge with a rule signal of that date; Confirm and run can.
- The events of a run that happens before Receive demo events are not merged with a held rule: the run consumes them as their own opportunities (the rule then skips the customer as active). The example above receives them after the run of the day on purpose.
- The events have English summaries (they are data from the outside system and are not translated). All text of Kora is in English and Indonesian.
- There is no real connection to any system: the events are the demo set, the outbound status is deterministic.
