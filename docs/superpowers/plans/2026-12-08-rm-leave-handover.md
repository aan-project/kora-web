# RM Leave Handover Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Branch Manager stops working tasks; high priority tasks of an absent RM are handed to present RMs, who can refuse, and the Branch Manager decides.

**Architecture:** One pure module `src/domain/handover/` owns absences, planning, access and rejection. Its state lives in `HomeData.leave` (stored under `kora.react.leave`) and is overlaid on activities (`rm`, `due`, `at`); customer and opportunity ownership never changes. Screens only call that module.

**Tech Stack:** React 18, TypeScript, Vite, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-08-rm-leave-handover-design.md` (approved 2026-12-08).

## Global Constraints
- Work in a git worktree on a new branch `ds/handover` from `main`; do not switch the branch of the shared folder. Copy the spec and this plan into it and commit them with Task 1.
- Read `CLAUDE.md` and `docs/DESIGN_SYSTEM.md` first. Only existing design-system components and classes; new feature files only compose them. No new CSS.
- Every UI string in `src/i18n/en.json` and `id.json`; light and dark; 1440 and 390; keyboard focus.
- Absence types `leave` (Cuti), `sick` (Sakit), `permit` (Izin). Working days Monday to Friday. Hours 09:00 to 17:00. Reasons required, max 300 characters.
- Demo data has no absence, so all existing behaviour and goldens stay as they are (except the Branch Manager buttons of Task 1).
- Notifications carry no customer name or id (NT-07).
- Each rule goes into `docs/design-system/rules-register.md` (id, 2026-12-08, test) after `node tools/rules_conflicts.mjs --new <ids>`; add the prefix `HO` to `tools/rules_prefix_names.json`. A clash stops the work and goes to the owner (RG-02).
- **Release step** (end of Tasks 1, 4, 5): changelog line, `src/domain/help/version.ts`, `checked:` in `src/content/help/{en,id}/*.md`, help article text where behaviour changed, `docs/migration-log.md`, `npm run docs:ds`, `npm run typecheck`, `npm run check:css`, `npm test`, `npm run test:e2e`, `npm run test:visual` (re-record only deliberate failures, note in `docs/visual-baseline-review.md`), then `git checkout baseline/a11y baseline/perf`.
- No push, PR or merge without the owner's request.

## Decisions made while planning (the owner confirms them with this plan)
1. The Branch Manager also loses the buttons of execution requests (resend, cancel, pick), because they use the Take Action permission. The requests stay visible.
2. A task dated Saturday or Sunday inside an absence moves to the next working day of that absence. A task dated before today is not handed over.
3. Equal load on the day: the person who has received fewer handovers goes first, then the name.
4. The substitute sees the customer and the opportunity but has no Take Action, Dismiss or export there; the work is done from My Tasks. Lists of opportunities and customers do not add them.
5. A follow-up made from a handed task goes back to the owner, then is planned again.
6. Correcting or deleting an absence gives back handed tasks that are no longer covered, are dated today or later and have no rejection. A planned return of the RM does not give anything back.
7. The Branch Manager's own Assign of the opportunity closes the handover.
8. After the Branch Manager answers a reason-only refusal, the same person cannot refuse that task again.

## Review Focus
- The owner (back at work) saves Take Action on an opportunity whose open task is handed: the opportunity keeps its owner (test in Task 3).
- A follow-up from a handed task: goes to the owner and is planned again if the date is still inside the absence (Task 3).
- The Branch Manager reassigns while a handover or rejection is open: no leftover marker, button or list row (Task 3).
- An absence typed wrongly and then fixed: untouched tasks come back (Task 2).
- A damaged or newer `kora.react.leave`: the app opens with no absence (Task 2).

---

### Task 1: Branch Manager no longer takes action or reschedules (release 2.205.0)

**Files:**
- Modify: `src/domain/roles/roles.ts` (remove `'opp.take'`, `'act.manage'` from `sup.perms`)
- Modify: `tests/unit/roles.test.ts` (list the two as removed from the golden, as the earlier removals are)
- Create: `tests/unit/helpers/protoPerms.ts`; use it in the golden fixtures under `tests/unit/helpers/`
- Create: `tests/unit/rules/bm.rules.test.tsx`
- Modify: `tests/e2e/dialogs.spec.ts` and any spec that used the Branch Manager to reschedule or take action (use `rm`)

**Interfaces:**
- Produces: `protoHas(role: RoleKey, p: string): boolean` = `roleHas` plus `true` for `sup` with `opp.take` / `act.manage`. For golden comparisons only, so the oracles stay unchanged.

- [ ] **Step 1: Failing test** `[RL-10]`
```ts
expect(roleHas('sup', 'opp.take')).toBe(false);
expect(roleHas('sup', 'act.manage')).toBe(false);
expect(roleHas('sup', 'opp.assign') && roleHas('sup', 'opp.dismiss') && roleHas('sup', 'sig.approve')).toBe(true);
expect(roleHas('rm', 'opp.take') && roleHas('rm', 'act.manage')).toBe(true);
```
plus rendered checks as `sup`: Opportunities list has no button `tbl.take` and still has Assign; My/Team Tasks has no `tbl.reschedule` in bulk bar or row menu and no `act.complete`; Home priority rows have no `nba.cta`; Customer 360 has no quick Call / WhatsApp / Email.
- [ ] **Step 2:** `npx vitest run tests/unit/rules/bm.rules.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Edit the permissions; point golden fixtures at `protoHas`. If a screen still shows one of those controls, gate it on `roleHas`.
- [ ] **Step 4:** `npm test`. Expected: PASS. Then register RL-10 and do the release step.
- [ ] **Step 5:** Commit `2.205.0 Branch Manager tidak lagi Take Action dan Reschedule (RL-10)`.

### Task 2: Absence and planning logic

**Files:**
- Create: `src/domain/handover/leave.ts` (state, validation, storage), `src/domain/handover/plan.ts` (planning, overlay, sync, access)
- Test: `tests/unit/rules/handover.rules.test.ts`

**Interfaces (produced):**
```ts
export type AwayType = 'leave' | 'sick' | 'permit';
export interface Absence { id: string; rm: string; type: AwayType; from: string; to: string }
export type RejectKind = 'move' | 'explain';
export interface Handover { act: string; from: string; to: string; due: string; at: string; wasDue: string; wasAt: string; made: string;
  status: 'active' | 'rejected' | 'none' | 'closed'; no: string[];
  rej?: { by: string; kind: RejectKind; why: string; at: string }; dec?: { by: string; at: string; why?: string; to?: string } }
export interface LeaveState { v: 1; absences: Absence[]; items: Handover[] }   // one item per activity

export const emptyLeave: () => LeaveState; export const cleanLeave: (raw: unknown) => LeaveState;
export const loadLeave: () => LeaveState; export const saveLeave: (s: LeaveState) => void; export const clearLeave: () => void;   // key 'leave'
export const isWorkingDay: (iso: string) => boolean; export const isAway: (s: LeaveState, rm: string, iso: string) => boolean;
export function absenceErr(a: Omit<Absence, 'id'>, s: LeaveState, ignoreId?: string): '' | 'ab.err.req' | 'ab.err.order' | 'ab.err.overlap';
export function saveAbsence(s: LeaveState, a: Omit<Absence, 'id'> & { id?: string }, today: string): LeaveState;   // decision 6
export function removeAbsence(s: LeaveState, id: string, today: string): LeaveState;

export interface HoCtx { acts: readonly Activity[]; opps: readonly Opportunity[]; org: readonly OrgUser[]; today: string }
export function hoPlan(s: LeaveState, c: HoCtx): { state: LeaveState; made: Handover[] };   // idempotent
export function hoApply(s: LeaveState, acts: readonly Activity[]): Activity[];
export function hoSync(s: LeaveState, acts: readonly Activity[]): LeaveState;
export function hoGuest(s: LeaveState, acts: readonly Activity[], opps: readonly Opportunity[], name: string): { opps: Set<string>; cids: Set<string> };
```
Planning, per task in order (date, time, id): open task, opportunity `pri === 'high'`, owner away on its date, no item yet. For each working day from the task date to the end of the absence: candidates are active RMs with the same `managerId`, present that day, not in `no`, ordered by (live tasks that day, handovers received, name). A candidate keeps the time if `scheduleConflicts` is empty, else takes `nextFree` after it (from 09:00) ending by 17:00. Nobody on any day: item with `status: 'none'`, `to: ''`.

- [ ] **Step 1: Failing tests** `[HO-01]` to `[HO-04]`, with absence 2026-10-05 to 2026-10-09:
```ts
// owner's example: 4 high tasks on 10-05 (09:00, 10:00, 11:00, 13:00), team of three present and free
expect(counts(made)).toEqual({ 'Dewi Lestari': 2, 'Maya Putri': 1, 'Rizky Pratama': 1 });
```
and: medium priority task stays; task outside the dates stays; clash moves 10:00 to the next free time; candidate full until 17:00 is skipped; a Saturday task lands on Monday; all away gives one item `status: 'none'`; second `hoPlan` makes nothing; `absenceErr` for end before start and overlap; `removeAbsence` gives back an untouched future task; `cleanLeave('x')` and `cleanLeave({ v: 9 })` equal `emptyLeave()`; `hoSync` closes an item whose task is done or whose `rm` was changed by Assign, copies a rescheduled `due`/`at`, drops a `none` item once reassigned.
- [ ] **Step 2:** `npx vitest run tests/unit/rules/handover.rules.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement both files (pure, no React).
- [ ] **Step 4:** Same command. Expected: PASS.
- [ ] **Step 5:** Commit `Logika data tidak masuk dan pembagian task (HO-01..04)`.

### Task 3: Wire handover into the app

**Files:**
- Modify: `src/domain/home/data.ts` (`HomeData.leave`; load, `hoApply` after `runHydrate`)
- Modify: `src/app/providers/AppDataProvider.tsx` (`hoSync` and save in `mutate`)
- Modify: `src/features/rules/RulesProvider.tsx` (`runApply`: `hoPlan` + `hoApply`; `reset`: `clearLeave`)
- Modify: `src/domain/activities/outcome.ts` + `src/features/activities/ActListPage.tsx` (follow-up owner, then plan)
- Modify: `src/domain/opportunities/take.ts` (`takeEffect` keeps `o.rm` when the edited task is handed)
- Modify: `src/features/opportunities/OppDetailPage.tsx`, `src/features/customers/Cust360Page.tsx` (guest view)
- Test: `tests/unit/rules/handover.rules.test.ts`, `tests/unit/rules/handover.page.rules.test.tsx`

**Interfaces:**
- Consumes: Task 2.
- Produces: `hoRun(d: HomeData, org: readonly OrgUser[], today: string): Handover[]` in `plan.ts` (plan, store in `d.leave`, overlay `d.seed.ACTS`, return new items). `Activity` gets no new field; screens look the item up by activity id.

- [ ] **Step 1: Failing tests** `[HO-05]` the substitute opens the opportunity and customer detail, sees no Take Action or Dismiss, and loses access once the task is done; the owner's Take Action on a handed opportunity leaves `opp.rm` unchanged; a follow-up from a handed task has the owner as `rm` before planning and is handed again when dated inside the absence; a daily run hands over a new high task; Assign closes the item.
- [ ] **Step 2:** `npx vitest run tests/unit/rules/handover`. Expected: FAIL.
- [ ] **Step 3:** Wire as listed. Guest access is `inScope(...) || hoGuest(...)` for `shown` only; every action keeps `inScope`.
- [ ] **Step 4:** `npm run typecheck && npm test`. Expected: PASS, goldens untouched.
- [ ] **Step 5:** Commit `Pengalihan berjalan di data, daily run, follow-up dan akses sementara (HO-05)`.

### Task 4: Absence screen, marker, notifications, log (release 2.206.0)

**Files:**
- Create: `src/features/admin/AbsenceTab.tsx`
- Modify: `src/features/admin/UsersView.tsx`, `UsersPage.tsx` (drawer tab `away` for users with role `rm`)
- Modify: `src/features/activities/ActListView.tsx` (under the title: `Badge` "Handed over from {name}" / "Dialihkan dari {name}")
- Modify: `src/domain/notifications/notify.ts`, `src/features/notifications/useNotifications.ts` (kinds `handover` to the substitute, `handoverNone` to the Branch Manager; category `work`)
- Modify: `src/domain/log/` and i18n (actions `absence` category `cfg`, `handover` category `biz`)
- Test: `tests/unit/rules/handover.page.rules.test.tsx`, `tests/e2e/rules/handover.spec.ts`

**Interfaces:**
- Consumes: `saveAbsence`, `removeAbsence`, `absenceErr`, `hoRun`.
- Produces: `AbsenceTab({ rm, leave, onSave, onRemove })`; `NtCtx.leave?: LeaveState`.

The tab holds a `ListTable` (type, start, end, edit, delete) and a form (`Select` type, `DateField` start and end, `Button` Save). Saving runs `hoRun`, writes the log and shows a toast with the number handed over and the number nobody could take.

- [ ] **Step 1: Failing tests** `[HO-06]` only the Administrator sees the tab and only on an RM; errors show after Save; saving hands the task over and the substitute's list shows the marker and a notification; nobody available notifies the Branch Manager; no customer name in either notification. E2e at 1440 light and 390 dark: save absence as Administrator, switch to the substitute, see the task, no horizontal overflow, no console error.
- [ ] **Step 2:** `npx vitest run tests/unit/rules/handover`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Tests PASS; open screenshots of the tab and the task list; release step.
- [ ] **Step 5:** Commit `2.206.0 Data tidak masuk dan pengalihan otomatis task high (HO-01..06)`.

### Task 5: Refusal and the Branch Manager's decision (release 2.207.0)

**Files:**
- Create: `src/domain/handover/reject.ts`, `src/features/activities/HandoverDrawers.tsx`
- Modify: `ActListView.tsx`, `ActListPage.tsx` (RM button; BM card), `notify.ts`, `useNotifications.ts`, log, i18n
- Test: `tests/unit/rules/handover.reject.rules.test.tsx`, `tests/e2e/rules/handover.spec.ts`

**Interfaces (produced):**
```ts
export type HoErr = 'ho.err.why' | 'ho.err.kind' | 'ho.err.rm' | 'ho.err.state';
export type HoCmd = { ok: true; state: LeaveState } | { ok: false; err: HoErr };
export function hoCandidates(s: LeaveState, actId: string, c: HoCtx): string[];   // best suggestion first
export function hoReject(s: LeaveState, actId: string, by: string, kind: RejectKind | '', why: string, today: string): HoCmd;
export function hoDecide(s: LeaveState, actId: string, by: string, d: { to?: string; why?: string }, c: HoCtx): HoCmd;
```
- RM: button **Reject handover** / **Tolak pengalihan** on an `active` handed task; `Drawer` with two `RadioCard` (`move`: "Ask to reassign" / "Minta dialihkan ke orang lain"; `explain`: "Only state a reason" / "Hanya menyampaikan alasan") and a required `Textarea`. While `rejected`: `DotBadge` "Waiting for Branch Manager" / "Menunggu keputusan BM"; the task can still be completed.
- Branch Manager: on Team Tasks a `Card` "Handover refusals" / "Penolakan pengalihan" with a `ListTable`, only while one waits. Its drawer shows `Select` **Change assigned** (prefilled with the first candidate) for `move`, or required `Textarea` **Branch Manager reason** / **Alasan BM** for `explain`.
- `move`: the refuser joins `no`, date and time are checked again, status `active`, the new person is notified and may refuse. `explain`: task stays, status `active`, `dec.why` set, and the button is not offered again.
- Notifications: `handoverReject` (Branch Manager), `handoverDecided` (the RM who refused, with the Branch Manager's reason for `explain`).

- [ ] **Step 1: Failing tests** `[HO-07]` empty kind or reason refused, 301 characters refused; only the current substitute may refuse. `[HO-08]` candidates exclude the owner, the refuser and anyone away; `move` changes `to` and notifies; `explain` keeps `to` and requires a reason. `[HO-09]` completing a rejected task closes it and removes the Branch Manager row; every step writes a log entry. E2e: refuse as RM, decide as Branch Manager, for both kinds.
- [ ] **Step 2:** `npx vitest run tests/unit/rules/handover`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Tests PASS; open screenshots of both drawers and the card; release step.
- [ ] **Step 5:** Commit `2.207.0 Penolakan pengalihan dan keputusan Branch Manager (HO-07..09)`.
