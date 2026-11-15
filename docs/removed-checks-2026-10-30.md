# Checks removed or regenerated with the roles Approver and Auditor (2026-10-30)

Owner decision 2026-10-30 (hapus peran Auditor/Approver dan maker-checker), stage 1 of 3: the roles. Rule RL-01 in `docs/design-system/rules-register.md`; design-system changelog 2.08. Every golden case, test or file listed here was removed because the feature it checked no longer exists, or regenerated because the screen it checks changed on purpose; nothing was relaxed to make a test pass. Case indexes are the positions in the golden file before the removal.

## Golden data (baseline/golden)

The goldens are the captures of the frozen prototype; the cases of the two removed roles cannot be produced any more. The other cases of each file are untouched unless it says REGENERATED.

### permissions.json

- ROLES keys removed: apr, aud

### route-role-matrix.json

- matrix.apr (page cells): home, opportunities, opportunities/OPP-0001, opportunities/OPP-9999, customers, customers/CUS-0001, customers/CUS-9999, activities, analytics, users, branding, administration, integration, rules, rules/new, rules/SRL-001, rules/SRL-001/edit, rules/SRL-999, marketing, reports, design, audit, mylog, scoring, catalog, detection, logpolicy, login, no-such-route

- matrix.aud (page cells): home, opportunities, opportunities/OPP-0001, opportunities/OPP-9999, customers, customers/CUS-0001, customers/CUS-9999, activities, analytics, users, branding, administration, integration, rules, rules/new, rules/SRL-001, rules/SRL-001/edit, rules/SRL-999, marketing, reports, design, audit, mylog, scoring, catalog, detection, logpolicy, login, no-such-route

### route-role-raw.json

- role keys removed (used by tools/m0_matrix*.py only): apr, aud

### rules-list.json

- cases[] role=apr: 125 entries, original indexes 588-712

- cases[] role=aud: 137 entries, original indexes 713-849

### rules-detail.json

- cases[] role=apr: 208 entries, original indexes 424-565,648-653,672-677,696-701,720-725,744-749,768-773,792-797,816-821,846-863

- cases[] role=aud: 114 entries, original indexes 566-631,654-659,678-683,702-707,726-731,750-755,774-779,798-803,822-827

- REGENERATED cases (indexes of the changed cases): 41 entries (21 … 535)

### rules-drawers.json

- cases[] role=aud: 54 entries, original indexes 3,10,17,24,31,38,45,52,59,66,88-96,124-132,160-168,196-204,337-344

- cases[] role=apr: 29 entries, original indexes 4,11,18,25,32,39,46,53,60,67,284-294,329-336

### rules-editor-view.json

- cases[] role=apr: 12 entries, original indexes 74-85

- cases[] role=aud: 12 entries, original indexes 86-97

### rules-cfg.json

- cases[] role=aud: 38 entries, original indexes 38-56,102-120

### brand.json

- cases[] role=aud: 146 entries, original indexes 50-99,154-203,499-543,545

### opp-detail.json

- cases[] role=apr: 1 entries, original indexes 4

- cases[] role=aud: 1 entries, original indexes 5

- heads[] (page head per role) of roles apr and aud, original indexes: 16, 17, 18, 19, 20, 21, 22, 23

### cust-list.json

- cases[] role=apr: 2 entries, original indexes 4,39

- cases[] role=aud: 1 entries, original indexes 5

- heads[] (page head per role) of roles apr and aud, original indexes: 8, 9, 10, 11

### opp-list.json

- cases[] role=apr: 2 entries, original indexes 4,44

- cases[] role=aud: 1 entries, original indexes 5

### act-list.json

- cases[] role=apr: 1 entries, original indexes 4

- cases[] role=aud: 1 entries, original indexes 5

### log-view.json

- cases[] role=aud: 90 entries, original indexes 17-33,96-105,211-226,247-263,326-335,441-456,468-469,480-481

- cases[] role=apr: 56 entries, original indexes 86-95,195-210,316-325,425-440,470-471,482-483

- REGENERATED (user filter no longer lists the deleted directory users): case indexes: 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 161, 162, 163, 164, 165, 166, 167, 168, 169, 170, 171, 172, 173, 174, 175, 176

### log-domain.json

- cases[] role=apr: 2 entries, original indexes 8-9

- cases[] role=aud: 2 entries, original indexes 10-11

### users.json

- cases[] role=aud: 46 entries, original indexes 1,13-22,34,37,49-58,70,83-93,127-137

- saves[] role=aud: 1 entries, original indexes 108

- drawer cases of the deleted directory users 7 (Siti Nurhaliza) and 8 (Bambang Hartono), post-role-removal indexes: 55, 56, 58, 66, 67, 69, 74, 88, 89, 91, 99, 100, 102, 107

- save cases editing the deleted users 7 and 8, post-role-removal indexes: 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107

- save cases that give a user the removed role apr or aud (target role), post-role-removal indexes: 8, 9, 10, 11, 20, 21, 22, 23, 32, 33, 34, 35, 44, 45, 46, 47, 56, 57, 58, 59, 68, 69, 70, 71, 80, 81, 82, 83

- drawer cases whose draft role is apr or aud, post-role-removal indexes

### rules-workflow.json

- cmd[] role=apr: 173 entries, original indexes 20-29,50-59,80-89,110-119,140-149,170-179,200-213,226-229,242-245,258-261,274-277,290-293,306-309,322-325,338-341,354-357,370-373,386-389,402-405,418-421,434-437,450-453,466-469,482-485,542-543,548-549,554-555,654-678

- cmd[] role=aud: 5 entries, original indexes 584,588,592,596,600

- vis[] role=apr: 2 entries, original indexes 8-9

- vis[] role=aud: 2 entries, original indexes 10-11

### home-adm.json

- REGENERATED cases (indexes of the changed cases): 0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23

### role-switcher.json

- cases of role aud (switcher opened as the Auditor), original indexes: 14, 15, 16, 17, 18, 19, 20, 35, 36, 37, 38, 39, 40, 41

- REGENERATED cases (indexes of the changed cases): 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20, 23, 24, 25, 26, 27


### Regenerated without an index list

- users.json: the `html` (and `head`) of the 48 view cases and 52 drawer cases (Users table and drawer lose two users and two roles); the `saves` keep their oracle values with the two entries of the deleted users cut out of `res.users` and `res.stored`; `meta.base`, `meta.mut` and `meta.counts` follow.
- ds-page.json: sections `badges`, `alog` and `overlays` (en and id) for the examples that named the removed roles.
- rules-detail.json: 41 admin cases (Review tab with the reviewer picker, which lists the users who can approve: nobody now).

## Unit and e2e tests removed (one by one)

| File | Test | Reason |
|---|---|---|
| tests/unit/homeScreen.test.tsx | another role renders what renderRole returns; no RM view | `renderRole` was only used by the Approver and Auditor Homes; the prop is deleted (RL-01) |
| tests/unit/rulesProvider.test.tsx | an Auditor sees the rules but cannot propose | the Auditor role does not exist |
| tests/unit/usersPage.test.tsx | an auditor (log.view.all, no adm.users) has no Edit button, so the drawer cannot be opened | the Auditor role does not exist |
| tests/unit/rulesDetailPage.test.tsx | a rule waiting for the approver opens on the Review tab | the Approver does not exist; the review flow goes in stage 2 |
| tests/unit/rulesDetailPage.test.tsx | the approver approves; the rule becomes approved and the decision is logged | same |
| tests/unit/rulesDetailPage.test.tsx | requesting changes needs a reason: the reason error shows and nothing changes | same |
| tests/unit/rulesDetailPage.test.tsx | with a reason the rule goes back for changes | same |
| tests/unit/rulesDetailPage.test.tsx | rejecting with a reason rejects the rule | same (the Admin rejection is rebuilt in stage 2) |
| tests/unit/rulesDetailPage.test.tsx | the self-approval scenario refuses the decision, shows the error and logs the denial | same |
| tests/unit/rulesDetailPage.test.tsx | the administrator assigns a reviewer | no reviewer exists to assign |
| tests/unit/rulesDetailPage.test.tsx | a permitted role can open the result of a rule it can see; an Auditor too | the Auditor role does not exist |
| tests/unit/rulesEditorPage.test.tsx | the role that may not propose sees the gone state for a new rule | it used the Auditor; every role left may propose |
| tests/unit/rules/signal.rules.test.ts | [SG-07] with approval ON the maker-checker flow is unchanged: the Approver reviews a rule that is waiting, and publishing needs an approved rule | SG-07 is superseded by RL-01 (no Approver) |
| tests/e2e/rules/home.spec.ts | [HM-02] the Approver Home: four KPI cards and the queue card, Review opens the rule on its Review tab | HM-02 superseded by RL-01 |
| tests/e2e/rules/home.spec.ts | [HM-02] the Auditor Home: four KPI cards and the latest audit events | HM-02 superseded by RL-01 |

## Tests changed (the removed roles taken out of their lists, counts adjusted)

tests/unit/roles.test.ts (40 to 38 distinct permissions, 156 to 104 page cells), authModel.test.ts (accounts 6 to 4), appShell.test.tsx (restricted view as admin, role switcher 6 to 4 options), sidebarShell.test.tsx (4 roles), profStats.test.ts, drawersVeil.test.tsx, dtColumnTargets.test.tsx (queue table as admin), rulesEditorPage.test.tsx (locked state as admin), usersPage.test.tsx (nine to seven users), scenarioHooks.test.tsx (switcher golden 42 to 28 cases), the provenance counts of actList, custListView, oppListView, logView, logDomain, rulesDetailView, rulesDrawers, rulesEditorView, rulesListView and rulesWorkflow, and the rule tests [SG-04], [SG-06], [SB-14], [SB-15], [BD-06], [AX-03], [AL-05], [PC-01], [PC-05], [RN-11], [DI-06], [PK-02], [PM-05], [PM-11], [PM-15]. In the e2e specs the role maps and role loops lost `apr` and `aud` (a third denied role, `mkt`, replaces `apr` where a list had three roles).

## Files deleted

- src/features/rules/SrRoleHome.tsx (the Approver and Auditor Homes)
- baseline/a11y/axe-oracle-apr.json, axe-oracle-aud.json, axe-report-apr.json, axe-report-aud.json (axe budgets of `apr` and `aud` removed from axe-budget.json: apr color-contrast 84 and label-content-name-mismatch 134; aud 127 and 134)

## i18n keys

None removed in stage 1. `role.apr.*` and `role.aud.*` stay because old entries of the event log and of the rule history still show their role label (`LEGACY_ROLE_KEYS`); the decision on the keys that nothing reads any more is stage 3.


---

# Stage 2 (2026-10-30): the maker-checker removed, an Administrator publishes or rejects with a reason
Register RL-02, RL-03, RL-04; design-system changelog 2.09. Nothing was relaxed to make a test pass; each removed test or golden case belongs to a feature that no longer exists, each regenerated case to a screen that changed on purpose (seed rules SRL-008 and SRL-009 in the new vocabulary, the tab Proposal, no approval badge, no Governance drawer, no Review queue, the Versions table without the approver column, the texts of the proposal flow).
## Golden data
### permissions.json
- ROLES.adm.perms: sig.review removed; ACTION_PERMS: sig.approve and sig.review removed; SR_PERM: srReview removed, srReject added (sig.publish): sig.review, sig.approve, srReview

### route-role-raw.json
- array index 4 (apr) and 5 (aud) removed: 4, 5

### rules-list.json
- cases removed (the review queue and its drawers): original indexes: 152 entries, indexes 8-15,26,43-53,57-58,95-102,113,130-140,144-145,183-190,201,218-228,232-233,270-277,288,305-315,319-320,352-353,358,375-385,389-390,411-412,417,434-444,448-449,471-472,477,494-504,508-509,530-531,536,553-563,567-568
- cases removed (the same screen as an earlier case once approval on or off no longer exists): original indexes: 48 entries, indexes 1,17,60,62,64,66,68,70,72,74,76,78,88,104,147,149,151,153,155,157,159,161,163,165,176,192,235,237,239,241,243,245,247,249,251,253,263,279,322,324,326,328,330,332,334,336,338,340
- REGENERATED cases (new indexes of the cases whose html changed: the Proposal tab, the seed rules SRL-008 and SRL-009, no approval badge, the status Rejected card)

### rules-detail.json
- cases removed (scenarios of self approval, publish before approval and unauthorised approval): original indexes: 36 entries, indexes 464-499
- cases removed (the same screen as an earlier case once approval on or off no longer exists): original indexes: 42 entries, indexes 60-67,128-135,202-209,270-277,344-351,563,567
- REGENERATED cases (new indexes of the cases whose html changed: the Proposal tab, the seed rules SRL-008 and SRL-009, no approval badge, the status Rejected card): 200 entries, indexes 4,10,16,18-23,28,30-35,39,42-53,58,64,70,76,78-83,88,90-95,99,102-113,118,120-122,130,136,142,144-149,154,162,165,190,196,202,204-209,214,222,225,246-248,256,262,268,270-275,280,282-287,300-305,312-314,322,328,334,336-341,346,360-365,378-380,384-387,400-403,405-407,411-415,417-419,423-427,429-431,435-439,441-443,447-471,484-489

### rules-drawers.json
- cases removed (the governance drawer): original indexes: 32 entries, indexes 230-261
- cases removed (the same screen as an earlier case once approval on or off no longer exists): original indexes
- REGENERATED cases (new indexes of the cases whose html changed: the Proposal tab, the seed rules SRL-008 and SRL-009, no approval badge, the status Rejected card)

### rules-editor-view.json
- cases removed (scenarios): original indexes: 15 entries, indexes 627-641
- cases removed (the same screen as an earlier case once approval on or off no longer exists): original indexes: 6 entries, indexes 177,183,244,250,252,258
- REGENERATED cases (new indexes of the cases whose html changed: the Proposal tab, the seed rules SRL-008 and SRL-009, no approval badge, the status Rejected card): 621 entries, indexes 0-620

### users.json
- REGENERATED cases (new indexes of the cases whose html changed: the Proposal tab, the seed rules SRL-008 and SRL-009, no approval badge, the status Rejected card): 24 entries, indexes 0-3,6-7,12-13,16-17,22-27,30-31,36-37,40-41,46-47

### rules-workflow.json
- cmd kind decide (approve / request changes / reject by an approver): original indexes: 216 entries, indexes 140-355
- cmd kind assign (assign a reviewer): original indexes: 12 entries, indexes 398-409
- cmd kind publish with approval required (appr=true): original indexes: 70 entries, indexes 0-4,10-14,20-24,30-34,40-44,50-54,60-64,70-74,80-84,90-94,100-104,110-114,120-124,130-134
- REGENERATED cmd entries (state after the command; seed rules SRL-008 and SRL-009 in the new vocabulary, the dropped fields appr and reviewer, a rejected rule that is not published, a rejected rule stays rejected on Save): new indexes: 316 entries, indexes 0-315
- val entries that lost the finding sr.fd.appr (This rule will go to a reviewer before it can be published): count: 258
- vis entries with approval required (appr=true): original indexes: 4 entries, indexes 0,2,4,6
- REGENERATED cmd entries, second pass (the toast texts of the proposal flow: Proposal sent, rejected proposal not publishable): new indexes: 16 entries, indexes 30-34,253-255,257,272-273,279-280,292-294

### home-adm.json
- REGENERATED cases (new indexes of the cases whose html changed: the Proposal tab, the seed rules SRL-008 and SRL-009, no approval badge, the status Rejected card): 23 entries, indexes 0-4,6-23

### scenarios.json
- scenario ids rd-self, rd-pre, rd-unauth removed from scen, scm, sct (en, id), heal and on; api entries that used their flags (srself, srpreapp, srunauth) removed: count: 0
- on.on and on.any entries of the flags srself, srpreapp, srunauth removed: counts: 3, 3

### rules-editor-drawers.json
- REGENERATED cases (new indexes of the cases whose html changed: the Proposal tab, the seed rules SRL-008 and SRL-009, no approval badge, the status Rejected card): 86 entries, indexes 2,4,8,10,51-89,92,94,98,100,141-179

### rules-domain.json
- seed[] regenerated (SRL-008 changes -> rejected with rej, SRL-009 approved -> proposed without appr): SRL-008: status changes -> rejected, SRL-009: status approved -> proposed

### rx-engine.json
- sr[].status (rule statuses of the recommendation stub SR_STUB): SRL-008: changes -> rejected, SRL-009: approved -> proposed

### Regenerated without an index list

- rules-list.json, rules-detail.json, rules-drawers.json, rules-editor-view.json, rules-editor-drawers.json: the `html` of the cases that changed (the cases are the same screens as before; the cases of approval on and off were merged, the field `appr` and `mc` are gone from the cases).
- users.json: the 24 view cases (the permission matrix has no `sig.review` row). home-adm.json: 23 cases ("15 permissions" is "14 permissions"). ds-page.json: sections badges, sigrules, scenarios (en, id). ds-scenarios.json: the scenarios section of the eight variants.
- rules-domain.json `seed[]`: SRL-008 and SRL-009. rx-engine.json `misc.sr`: the two statuses. permissions.json: `ROLES.adm.perms` without `sig.review`, `ACTION_PERMS` without `sig.approve` and `sig.review`, `SR_PERM` with `srReject`. scenarios.json: the three scenarios and their flags.

## Tests removed in stage 2 (one by one)

| File | Test | Reason |
|---|---|---|
| tests/unit/rules/signal.rules.test.ts (the file) | [SG-06] "Require approval" is OFF by default and stays OFF after a reset | the option is gone (RL-02) |
| tests/unit/rules/signal.rules.test.ts (the file) | [SG-06] with approval OFF a publisher can publish a rule directly, whatever its status | replaced by [RL-02] in workflow.rules.test.ts |
| tests/unit/rulesStore.test.ts | defaults: approval OFF (owner decision 2026-10-23, SG-06) and maker-checker on | `loadCfg` is gone; replaced by "an old stored option is dropped" |
| tests/unit/rulesStore.test.ts | round trip and tolerant reading (the option "Require approval") | `saveCfg` is gone |
| tests/unit/rulesDetailPage.test.tsx | the governance drawer on the list switches approval off and resets the demo rules | the Governance drawer is gone; the reset stays in the Monitoring tab (e2e RN-09) |
| tests/unit/rulesProvider.test.tsx | the queue filter "needs my action" keeps only the rules waiting for this user | the Review queue is gone |
| tests/e2e/rules/pages.spec.ts | [SG-06] approval is off by default (no Review queue tab); turning "Require approval" on in Governance shows the queue and keeps it after a reload | replaced by the [RL-02] test of the same file |

## Tests changed in stage 2

rulesWorkflow (cmd 614 to 316, vis 8 to 4), rulesListView (588 to 388 cases), rulesDetailView (569 to 491), rulesDrawers (262 to 230), rulesEditorView (642 to 621), scenarioRegistry (200 to 197 scenarios, `perm` 32 to 29), dsScenarios (Scenarios defined 197), roles.test (distinct permissions 38 to 37), i18n count (4643 to 4644), dtColumnTargets (only the library table), rulesEditorPage (Propose as RM, locked state), rulesProvider (Library and Monitoring tabs, publish of a proposal), the schema 5 to 6 in [FT-06], [PE-01], [PE-17], [PK-04], and the e2e specs ruleDetail (Proposed, Rejected, Publish), usernames (tab Proposal), scenariosM12 (three scenarios fewer), background and ruleDetail (no stored approval option).

## i18n

Keys deleted: `bdg.d.ruleApproval` (the domain `ruleApproval` of the badge map is gone). Keys added: `sr.sm.rejected`, `sr.sm.n.rejected`. Keys whose text changed (the text said review, approver or reviewer; the key stays): see the table below. The keys that nothing reads any more (`sr.gov.*`, `sr.tab.queue`, `sr.rv.approve`, `sr.rv.reviewer`, `sr.review`, `sr.ap.*`, `sh.*`, the approval texts) are kept in this stage; stage 3 decides on them.

| Key | Before | After |
|---|---|---|
| sr.dt.rv | Review | Proposal |
| sr.e.preapp | This rule is not approved yet. Publishing is blocked until it is approved. | This proposal was rejected. Its owner has to revise and resubmit it before it can be published. |
| sr.e.resub | Change the rule or the rationale before you resubmit. The reviewer's request has not been addressed. | Change the rule or the rationale before you resubmit. The reason for the rejection has not been addressed. |
| sr.hintA | Build rules, send them for review and publish approved versions. A published version is never overwritten; editing it creates a new draft version. | Build rules and publish them. Proposals from the other roles wait for you: publish them or reject them with a reason. A published version is never overwritten; editing it creates a new draft version. |
| sr.hintP | Create a rule when you see a pattern in the field. An approver reviews it and Admin publishes it. You can test the result before you send it. | Create a rule when you see a pattern in the field. An Administrator publishes it or rejects it with a reason. You can test the result before you send it. |
| sr.noEditRev | This proposal is in review. Only the reviewer can act on it until a decision is made. | This proposal is waiting for an Administrator. Editing is locked until it is decided. |
| sr.resubmit | Resubmit for review | Resubmit |
| sr.submit | Submit for review | Propose |
| sr.rv.chkD | The reviewer sees the same validation and readiness as the author. | An Administrator sees the same validation and readiness as the author. |
| sr.rv.flow | Approval flow | Proposal flow |
| sr.rv.noneT | Nothing to review | No open proposal |
| sr.rv.respond | Respond to the review | Respond to the rejection |
| sr.rv.respondD | Edit the rule to address the request, then resubmit. | Edit the rule to address the reason, then resubmit. |
| sr.rv.wait | Waiting for review | Awaiting decision |
| sr.rv.waitD | A reviewer will approve, reject or request changes. | An Administrator publishes it or rejects it with a reason. |
| sr.rv.pubD2 | Approval is switched off, so a publisher can publish directly. | An Administrator publishes a rule directly. |
| sr.rv.reason | Reason | Reason for rejecting |
| sr.rv.reasonH | Required when you request changes or reject. The author will see it. | Required to reject. The author will see it. |
| sr.sm.n.draft0 | Draft, not live yet. Finish the rule, then send it for review. | Draft, not live yet. Finish the rule, then propose it to an Administrator. |
| sr.sm.n.proposed | Waiting for review. A reviewer approves it or asks for changes before it can be published. | Awaiting decision, who publishes it or rejects it with a reason. |
| sr.stp.proposed | In review | Proposed |
| sr.st.proposed | In review | Proposed |
| sr.toast.submit | Sent for review | Proposal sent |
| sr.th.maker | Maker | Owner |
| sr.done.submit | Sent for review | Proposal sent |
| sr.doneD.save | Your draft is saved. It has not been sent for review. | Your draft is saved. It has not been proposed. |
| sr.doneD.submit | An approver will review it. You can follow the status on the rule page. | An Administrator will publish it or reject it with a reason. You can follow the status on the rule page. |
| sr.noteA | Build the rule, check View result, then save a draft or send it for review. Publishing takes effect at the next daily run. | Build the rule, check View result, then save a draft or publish it. Publishing takes effect at the next daily run. |
| sr.noteP | Save a draft and check its result. An approver decides; nothing changes for other users until the rule is published. | Save a draft and check its result. An Administrator decides; nothing changes for other users until the rule is published. |
| sr.noteRev | You are editing a new draft version (v{n}). The published v{v} stays unchanged until this draft is approved and published. | You are editing a new draft version (v{n}). The published v{v} stays unchanged until this draft is published. |
| sr.f.rat | Rationale for the reviewer | Rationale |
| sr.ev.submitted | submitted for review | proposed it |
| sr.ev.resubmitted | resubmitted for review | proposed it again |

## Files deleted

- tests/unit/rules/signal.rules.test.ts

## Stage 3 of 3 (closing), 2.10

Owner decision 2026-10-30. Search of `src/`, `tests/` and `tools/` confirmed that no code reads any key below.

### i18n keys deleted (66; en 4644 -> 4578, id the same)

| key | en | id |
|---|---|---|
| hh.apr | Review rule proposals and decide: approve, request changes or reject. | Tinjau usulan rule dan putuskan: setujui, minta revisi, atau tolak. |
| hh.aud | Read-only view of rules, versions and the audit trail. | Tampilan baca saja untuk rule, versi, dan jejak audit. |
| prof.s.deny | Denied attempts | Percobaan ditolak |
| prof.s.log | Log entries | Entri log |
| prof.s.rall | Rules in total | Total rule |
| prof.s.rev | Waiting for review | Menunggu review |
| sh.a2 | Published in 14 days | Terbit dalam 14 hari |
| sh.a2n | Versions published or restored | Versi yang terbit atau dipulihkan |
| sh.a3 | Pending review | Menunggu review |
| sh.a3n | Not yet decided | Belum diputuskan |
| sh.a4 | Archived rules | Rule diarsipkan |
| sh.a4n | Read only | Hanya baca |
| sh.audit | Latest audit events | Peristiwa audit terbaru |
| sh.by | {n} · submitted {d} | {n} · diajukan {d} |
| sh.k2n | Waiting for a publisher | Menunggu publisher |
| sh.noneD | New proposals appear here when someone submits a rule. | Usulan baru muncul di sini saat ada yang mengajukan rule. |
| sh.noneT | Nothing to review | Tidak ada yang perlu direview |
| sh.queue | Proposals waiting for review | Usulan menunggu review |
| sr.ap.approved | Approved | Disetujui |
| sr.ap.changes | Changes requested | Perlu revisi |
| sr.ap.draft | Not submitted | Belum diajukan |
| sr.ap.none | No open proposal | Tidak ada usulan terbuka |
| sr.ap.pending | Waiting for review | Menunggu review |
| sr.ap.rejected | Rejected | Ditolak |
| sr.chgNote | {u} requested changes: {n} | {u} meminta revisi: {n} |
| sr.d.appr | Approval | Persetujuan |
| sr.d.propA | {n} proposed this rule. Review it, check the result, then approve, request changes or reject with a reason. | {n} mengusulkan rule ini. Tinjau, cek hasilnya, lalu setujui, minta revisi, atau tolak dengan alasan. |
| sr.fd.appr | This rule will go to a reviewer before it can be published. | Rule ini akan diperiksa reviewer sebelum dapat diterbitkan. |
| sr.gov | Governance | Tata kelola |
| sr.gov.appr | Require approval before publishing | Wajib persetujuan sebelum terbit |
| sr.gov.apprD | When on, a rule must be approved before a publisher can publish it. | Jika aktif, rule harus disetujui sebelum publisher dapat menerbitkannya. |
| sr.gov.apprOff | Approval is off: a publisher can publish a rule directly. | Persetujuan nonaktif: publisher dapat langsung menerbitkan rule. |
| sr.gov.d | Controls for the demo: approval flow, maker-checker and demo data. | Kontrol untuk demo: alur persetujuan, maker-checker, dan data demo. |
| sr.gov.mc | Maker-checker (no self-approval) | Maker-checker (tanpa persetujuan sendiri) |
| sr.gov.mcD | When on, the person who wrote a rule cannot approve it. | Jika aktif, penulis rule tidak dapat menyetujuinya. |
| sr.gov.mcOff | Maker-checker is off: an author can approve their own proposal. | Maker-checker nonaktif: penulis dapat menyetujui usulannya sendiri. |
| sr.gov.proto | Prototype settings. A production system would manage this in a governance policy. | Pengaturan prototipe. Sistem produksi akan mengelolanya lewat kebijakan tata kelola. |
| sr.gov.reset | Reset demo data | Reset data demo |
| sr.gov.resetB | Reset demo data | Reset data demo |
| sr.gov.resetD | Restores the demo rules, versions and tips. Your changes to rules are removed. | Memulihkan rule, versi, dan tips demo. Perubahan Anda pada rule dihapus. |
| sr.hintR | Review proposals and decide: approve, request changes or reject. | Tinjau usulan dan putuskan: setujui, minta revisi, atau tolak. |
| sr.k.review | Waiting for review | Menunggu tinjauan |
| sr.k.reviewN | Proposals from the field | Usulan dari lapangan |
| sr.noApprBy | No approval required | Tanpa persetujuan |
| sr.noEditApp | This proposal is approved and waiting for a publisher. Editing is locked. | Usulan ini disetujui dan menunggu publisher. Pengeditan dikunci. |
| sr.queueD | Proposals that still need an action: review, changes, approval or publishing. | Usulan yang masih menunggu tindakan: review, revisi, persetujuan, atau penerbitan. |
| sr.review | Review | Tinjau |
| sr.rv.apprBy | Approved by {u} | Disetujui oleh {u} |
| sr.rv.approve | Approve | Setujui |
| sr.rv.changes | Request changes | Minta revisi |
| sr.rv.pubD | Approved. A publisher can now publish this version. | Disetujui. Publisher kini dapat menerbitkan versi ini. |
| sr.rv.reviewer | Reviewer | Reviewer |
| sr.rv.s.approved | Approved and waiting to be published. | Disetujui dan menunggu diterbitkan. |
| sr.rv.s.changes | Changes were requested. The author must update and resubmit. | Revisi diminta. Penulis harus memperbarui dan mengajukan ulang. |
| sr.rv.self | You wrote this rule. Maker-checker does not allow you to approve or reject it. | Anda penulis rule ini. Maker-checker tidak mengizinkan Anda menyetujui atau menolaknya. |
| sr.rv.unassigned | Unassigned | Belum ditunjuk |
| sr.sm.changes | Changes requested. Edit the rule and send it again. | Perubahan diminta. Ubah rule lalu kirim lagi. |
| sr.sm.n.approved | Approved. Publish it to make it live at the next daily run. | Disetujui. Terbitkan agar aktif pada daily run berikutnya. |
| sr.st.approved | Approved | Disetujui |
| sr.st.changes | Changes requested | Perlu revisi |
| sr.stp.approved | Approved | Disetujui |
| sr.tab.queue | Review queue | Antrean review |
| sr.th.approver | Approver | Approver |
| sr.toast.approve | Approved | Disetujui |
| sr.toast.assign | Reviewer assigned | Reviewer ditunjuk |
| sr.toast.changes | Changes requested | Revisi diminta |

### Kept on purpose

- `role.apr.*` and `role.aud.*`: labels of old event-log entries (`LEGACY_ROLE_KEYS`).
- `sr.ev.approved`, `sr.ev.changes`: labels of old event-log entries.
- `sr.e.self`: first deleted by mistake (read through the dynamic key `'sr.e.' + err` in `RuleDetailView.tsx`; the golden `rules-detail` case `srv {err:self}` caught it in `rulesDetailView.test.tsx`); restored with its original en/id text. Every other deleted key was re-checked against dynamic prefixes (`hh.`, `prof.s.`, `sr.st.`, `sr.stp.`, `sr.toast.`, `sr.e.`): none is reachable.
- `sh.k1` to `sh.k4n`: read by the Supervisor Home (golden-locked prototype text, not changed).

### Files deleted

- tests/e2e/__screenshots__/visual.spec.ts/home-apr-{desktop,phone}-{light,dark}.png (4): the role Approver no longer exists (RL-01), nothing reads them.
- tests/e2e/__screenshots__/visual.spec.ts/home-aud-{desktop,phone}-{light,dark}.png (4): same, role Auditor.
- `docs/visual-baseline-review.md`: the 8 matching rows, one by one (home-apr-*, home-aud-* x desktop/phone x light/dark).

### Other edits

- `52-login.css` line 44: comment only (Approver/Auditor wording removed); `baseline/golden/css-source.json` updated.
- `src/domain/roles/nav.ts` ROLEGO: entries `apr` and `aud` removed.
- `tests/unit/i18n.test.ts`: count 4644 -> 4578 on purpose. `tests/unit/helpers/canon.ts`: `sr.rv.s.approved` removed from NOTE_KEYS (key deleted). `rulesProvider.test.tsx` / `rulesDetailPage.test.tsx`: the negative assertions now name `Governance` / `Approve`.
- Docs: `rules-performance.md`, `rules-pack-r01-r20.md`, `visual-baseline-review.md`, `CLAUDE.md` checked for roles/maker-checker wording.

## 2.11 cleanup after stage 3 (owner decision 2026-11-01)

Register RL-05 (Supervisor Home KPIs of the own proposals) and RL-06 (no self-approval error) added; no existing rule changed. Changelog 2.11.

### i18n keys changed or deleted (one by one)

| key | en before | en after | id before | id after |
|---|---|---|---|---|
| sh.k1 | Waiting for my review | Awaiting decision | Menunggu review saya | Menunggu keputusan |
| sh.k1n | Proposed by other people | Your proposals, with an Administrator | Diusulkan orang lain | Usulan Anda, di tangan Administrator |
| sh.k2 | Approved, not published | Rejected | Disetujui, belum terbit | Ditolak |
| sh.k2n | — | Your proposals with a reason to read | — | Usulan Anda dengan alasan untuk dibaca |
| sh.k3 | Sent back for changes | Published | Dikembalikan untuk revisi | Diterbitkan |
| sh.k3n | Waiting for the author | Your rules that are active, scheduled or paused | Menunggu penulis | Rule Anda yang aktif, terjadwal, atau dijeda |
| sh.k4 | Active rules | Drafts | Rule aktif | Draft |
| sh.k4n | Published and running | Saved, not proposed yet | Terbit dan berjalan | Tersimpan, belum diusulkan |
| sr.e.self | You wrote this rule, so you cannot approve or reject it. Another approver must decide. | — | Anda penulis rule ini, jadi tidak dapat menyetujui atau menolaknya. Approver lain harus memutuskan. | — |

`sh.k2n` is new (it was deleted in stage 3 and is needed again); `sr.e.self` is deleted: no code path returns it since 2.09 (`srRejectCheck`, `srPublishCheck` and `srPublishApply` never produce `self`), so the dynamic key `'sr.e.' + err` cannot reach it. i18n count 4578 (4578 - 1 + 1).

### Golden cases removed: `baseline/golden/rules-detail.json` (491 to 485; `rulesDetailView.test.tsx` count changed on purpose)

Each case is a Rule detail with `srv {"err":"self"}` on the tab `rv`; each had two tests (head and body), 12 tests in all.

| index | role | lang | rule |
|---|---|---|---|
| 448 | adm | en | SRL-004 |
| 454 | adm | en | SRL-006 |
| 460 | adm | en | SRL-009 |
| 466 | rm | en | SRL-004 |
| 472 | rm | en | SRL-006 |
| 478 | rm | en | SRL-009 |

### Golden cases regenerated: `baseline/golden/home-sup.json` (24 cases, KPI block only; the rest of each case is unchanged)

Case indexes: 0, 1, 3, 4, 5, 6, 7, 8, 10, 12, 13, 14, 15, 16, 17, 19, 20, 21, 22, 23 (base, opp, partial, stale, noopp, noact, rail, chart, noteam, partial+stale, noopp+noact, noteam+noact in en; base, opp, partial, rail, noteam, stale in id; rxdec en and id). Unchanged: 2 (kpi, error card), 9 (roledata en), 11 (opp+kpi), 18 (roledata id).

### Tests

- New: `tests/unit/rules/suphome.rules.test.tsx` ([RL-05] x3, [RL-06] x1).
- `tests/unit/i18n.test.ts`: count 4578 (comment updated). `tests/unit/rulesDetailView.test.tsx`: 491 to 485.

## 2.12 template feature removed (RL-07) and the new rule actions (owner decision 2026-11-01)

### Deleted i18n keys (31, EN and ID, one by one)
`sr.cf.tpl.alt`, `sr.cf.tpl.b`, `sr.cf.tpl.d`, `sr.cf.tpl.t`, `sr.tpl.blank`, `sr.tpl.blankD`, `sr.tpl.blankN`, `sr.tpl.dorm.d`, `sr.tpl.dorm.n`, `sr.tpl.dorm.o`, `sr.tpl.dorm.w`, `sr.tpl.elig.d`, `sr.tpl.elig.n`, `sr.tpl.elig.o`, `sr.tpl.elig.w`, `sr.tpl.follow.d`, `sr.tpl.follow.n`, `sr.tpl.follow.o`, `sr.tpl.follow.w`, `sr.tpl.idle.d`, `sr.tpl.idle.n`, `sr.tpl.idle.o`, `sr.tpl.idle.w`, `sr.tpl.mat.d`, `sr.tpl.mat.n`, `sr.tpl.mat.o`, `sr.tpl.mat.w`, `sr.tpl.note`, `sr.tpl.sel`, `sr.tpl.t`, `sr.tpl.use` (`sr.tpl.use` was already unread). Checked by code search first: the only readers were `srUseTemplate` (`'sr.tpl.' + k + '.n/.o/.d/.w'`), the template card and `RulesConfirm` (`'sr.cf.' + k` with k = `tpl`), all deleted. Not used by the demo pack R01-R20 or the seed (they have their own texts).
### Added i18n keys (8)
`tbl.srReject` (the row menu item had no text since 2.09), `tbl.srDelete`, `sr.cf.delrule.b/.d/.t`, `sr.toast.delete`, `sr.e.nodelete`, `lg.a.srdelete`. Count 4555.
### Golden cases removed
- `rules-editor.json`: 50 of 114 cases (every case with a `tpl` op): indexes 30-53, 55, 87-110, 112. Now 64.
- `rules-editor-view.json`: 6 cases that set `S.tplFrom` (174-176, 239-241) removed; in 20 more cases (0, 45, 50, 62, 74, 86, 101, 116, 117, 137-139, 157-164) only the card "Start from a template" was cut out of the HTML. 621 to 615.
- `rules-list.json`: 8 cases of the confirmation `tpl` (45, 98, 152, 205, 249, 292, 336, 379). 388 to 380.
- Tests changed: `rulesEditor.test.ts` (no `tpl` op or fields), `rulesEditorPage.test.tsx` (the two template tests replaced by one on the empty editor; the drag tests build their three conditions with "Add condition"), `scenariosM12.spec.ts` (same), `i18n.test.ts`, `rulesListView.test.tsx`, `rulesEditorView.test.tsx`. New: `tests/unit/rules/ruledelete.rules.test.tsx`, `tests/e2e/rules/menus.spec.ts`, `nav.spec.ts`, `delete.spec.ts`. The Python capture tools of the prototype (`tools/m12_capture_*.py`) still mention the template: they are history of the oracle and are not run.
