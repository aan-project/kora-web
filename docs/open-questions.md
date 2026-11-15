# Open questions (ambiguities found in the oracle — documented, not changed)

Status legend: **open** = needs an owner decision; **noted** = behaviour recorded as-is, no decision needed unless the owner objects.

| # | Area | Observation (confirmed unless marked) | Status |
|---|---|---|---|
| Q1 | Rules | `apr` and `aud` pass `pageAllowed` for `#/rules/new` and `#/rules/:id/edit`; the page renders, but the form is replaced by "This rule is not available — Your role cannot edit this rule". Page-level and action-level denial are two different mechanisms. React must reproduce both. | noted |
| Q2 | Routing | Unknown ids (`opportunities/OPP-9999`, `customers/CUS-9999`, `rules/SRL-999`) are **allowed** at page level and render an in-page state for the role, not a redirect. Exact in-page copy per role not yet captured. | noted / needs capture in M7–M8 |
| Q3 | Routing | `#/administration` redirects to `#/branding` for all roles (even those that cannot open branding, who then see the restricted view for branding). | noted |
| Q4 | Permissions | The permission map is assembled with `push` calls after the `ROLES` literal. Result captured in `golden/permissions.json`; React should keep one literal but the same final content. | noted |
| Q5 | Navigation | `mylog` is reachable by all roles but is in no role's `nav` array (special case in `navOk`). | noted |
| Q6 | Visual | No CDN dependency (jQuery, DataTables, ApexCharts, Figtree, Material Icons) loads in this sandbox. Charts show their "unavailable" state, tables are not DataTables-enhanced, icons appear as ligature text. All screenshots are therefore **unvalidated**. | open — who captures validated baselines on a networked machine (D8)? |
| Q7 | Tooling | The sandbox cannot reach the npm registry, so `npm install` (Vite, React, TypeScript) is **not possible here**. M1 cannot be built and verified in this environment. | open — where will M1 run? |
| Q8 | Legacy tests | `test_sr42` is a stale phase-42 suite (see `baseline/logs/legacy-failures.md`). | open — retire it or rewrite it? |
| Q9 | Legacy tests | `test_consist26` is slow (~13 min), not hanging; 16/16 pass on the oracle. Decide which job runs it. | open |
| Q10 | Data | Mock "today" is fixed (`TODAY='2026-10-03'`) while the real clock differs; some labels use `new Date()` (e.g. hero greeting by hour). Time-dependent text must be masked in visual diffs. | noted |
| Q11 | Interaction coverage | 98 of 266 `data-act` cases are not mentioned by any legacy suite (list in `baseline/selectors/interaction-inventory.json`). A "mention" does not prove an assertion. | open — new parity tests needed per increment |


---

## M0 review decisions (2026-10-19)

The table above is the M0 original and is kept as written (snapshot: `open-questions.v1-m0-original.md`). The "Status" column there is superseded by this section. Source of the decisions: the migration owner's "M0 Review, Open Decisions & M1 Readiness" message, 2026-10-19 12:59. Detail and evidence: `M1_Readiness.md`.

| # | Decision | New status |
|---|---|---|
| Q1 | Preserve oracle behaviour: page-level access and action-level permissions stay distinct. Do not simplify or reinterpret. | decided |
| Q2 | Preserve in-page states for unknown IDs. Capture exact copy/behaviour per role when each detail page is implemented. | decided; copy capture pending per page |
| Q3 | Preserve the `#/administration` → `#/branding` redirect. | decided |
| Q4 | Use the final effective permission map from `golden/permissions.json`. | decided |
| Q5 | Preserve the special `mylog` route behaviour. | decided |
| Q6 | Screenshots stay UNVALIDATED. Validated-baseline requirements: `visual-baseline-requirements.md`. Do not fix the prototype to improve screenshots. | decided; validated baselines pending a networked capture |
| Q7 | Investigated; **no demonstrated M1 environment**. Sandbox: no registry/DNS, no offline cache, vite/vitest/router missing. Owner's computer: linked but no connected folder, untested. Recommendation: `M1_Readiness.md` §5. M1 does not start until resolved or the owner approves an alternative workflow. | **open — blocking** |
| Q8 | `test_sr42` retired as a parity target (logs kept; stale reasons in `baseline/logs/legacy-failures.md`). `test_sr43` (55/0) and `test_sr43b` (89/0) are the Rules Engine references, run 2026-10-19; coverage gaps listed in `M1_Readiness.md` §2. | decided |
| Q9 | `test_consist26` kept as a valid slow regression (16/16, ~13 min). Schedule: nightly and at the end of each increment that touches shared UI (badges, labels, KPIs, nav). Not in the fast loop. | decided |
| Q10 | Fixed `TODAY='2026-10-03'` and deterministic data stay. Wall-clock reads catalogued; handled by pinning the clock, masking only specific time substrings if pinning fails. `visual-baseline-requirements.md` §4. | decided |
| Q11 | The 266 `data-act` inventory is not coverage. Incremental plan in `interaction-test-plan.md`; no mass test-writing before M1; coverage added per feature increment. | decided |
| P-iso | Persistence isolation: React uses `kora.react.*` only; never read/write/migrate prototype `kora.*`; migration only if explicit, validated, documented, approved. Check: `tools/check_storage_isolation_v2.py` (selftest passed; static N/A until `src/` exists; runtime check pending a built app). | decided; React-side proof pending |
| G-repro | Golden reproducibility record: `golden-reproducibility.md`. A matching hash proves reproducibility, not business correctness. | documented |
| OQ-M12-1 | Oracle bug: the prototype declares `srDiff` twice (content diff at ~4831, word diff at ~5557); the later declaration wins, so the Review and Versions tabs and the publish/restore change lists call the word diff with rule objects and show "[object Object]". React keeps both functions under distinct names (`srContentDiff`, `srWordDiff`). Decision needed at slice 12.4: reproduce the garbage (strict parity) or show the intended field-by-field changes. Default until answered: intended behaviour, flagged in the Completion report. Implemented in 12.4: the detail view takes an optional `diff` function (default `srContentDiff`); `rulesDetailView.test.tsx` injects the oracle's "[object Object]" list to prove every other byte equal. | open |
| OQ-M12-2 | Oracle bug: the editor's Publish (srSaveForm 'publish') shows the toast `"{n}" published` with the placeholder unfilled (the detail-page Publish fills it). React fills in the rule name. Decision needed at slice 12.5 only if strict parity is wanted. Default: intended behaviour, flagged in the Completion report. | open |
| OQ-M12-3 | Oracle a11y defects in the rule editor: (a) the field button prints `aria-expanded="null"` until a field panel was opened; (b) the condition value inputs get two `aria-label` attributes and the browser keeps the auto-built " (days)" / " (Rp)" (the intended Value / From / To is dropped). React prints `false` and the intended labels; `rulesEditorView.test.tsx` normalises both. Say if strict parity is wanted. | open, default = intended |
| OQ-M12-4 | Oracle defect: `#/rules/SRL-999/edit` for a rule that does not exist opens an empty new-rule form titled "Edit SRL-999" (srInit finds no rule and builds a blank one). React shows the "not available" state. Say if strict parity is wanted. | open, default = gone state |


## OQ-M13-1 — accessibility debt inherited from the prototype (M13.3)
Axe (WCAG 2.0/2.1 A+AA) finds the same classes of violation in the frozen prototype and in React: `color-contrast` (serious, ~20–24 routes per role), `label-content-name-mismatch` (serious, every route: shell controls whose accessible name does not contain their visible text), `aria-progressbar-name`, and on the admin role `aria-allowed-attr` (critical), `aria-prohibited-attr`, `dlitem`. React has fewer nodes than the prototype everywhere; its budget is the prototype's counts (`baseline/a11y/axe-budget.json`). Fixing them changes markup and colours, so goldens and the design tokens would change. Default: not changed (parity). Decision needed from the owner: fix now in M13 (which rules, golden update) or leave as a post-migration backlog.

## OQ-M13-2 — ApexCharts NaN SVG attributes on very fast navigation (M13.2)
When the fuzz leaves a page with charts within milliseconds of entering it, ApexCharts (3.54.1) is still in its asynchronous `render()` while React has removed the container; it writes `NaN` widths / transforms on its SVG and Chrome logs `Error: <svg> attribute width: Expected length, "NaN"`. Nothing is shown to the user (the chart is gone). The prototype creates charts synchronously after inserting the HTML, so it cannot hit this. The fuzz counts these messages and ignores them; the console crawl (normal navigation) has none. Decision needed only if the owner wants them gone: the options are to delay `destroy()` until `render()` settles, or to create charts only once the container is measured.

_Update to OQ-M13-2 (2026-10-21):_ the NaN messages come from charts created inside the hidden previous page while a lazy page loads, not from a destroy race. `ApexChart` now waits for visibility; the fuzz still counts the pattern so a recurrence is visible, and the console crawl fails on it.
