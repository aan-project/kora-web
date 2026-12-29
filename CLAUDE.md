# Kora React: working rules for Claude

## Design system (mandatory for any UI work)
1. Before changing or adding any screen, component or style, read `docs/DESIGN_SYSTEM.md`. It is generated from the code and is the only design reference (the old Figma-based `praisindo-ds-1-52.md` is retired).
2. Build only from its tokens, components and patterns. Never hardcode a colour, font size, radius, spacing or shadow; use `var(--...)` tokens and the classes in `src/design-system/styles/`. Reuse `src/design-system/components/` before writing a new component.
3. If the design needs something that is not in the system (section 8 lists known gaps, for example a Kanban board), do not improvise inside the page. First propose the component (name, props, states, tokens used), get the owner's approval, add it under `src/design-system/` and to the Design page (`src/features/design/`), then use it.
4. Every design-system change must also: add a line to `docs/design-system/changelog.md`, run `npm run docs:ds`, and keep `tests/unit/designSystemDoc.test.ts` green. Do not edit `docs/DESIGN_SYSTEM.md` by hand.
5. Alerts are for real conditions only (error, stale / partial data, denied permission, a blocking status, validation after the user acted). Never show a warning, danger or success `Alert` just because a page or drawer opened. The information note of a page or drawer that is a box of its own is an info `Alert` (owner decision 2026-11-11, CD-08); other permanent notes are helper text (`<p class="mut">`) or an info tooltip. `tests/e2e/noInitialAlerts.spec.ts` enforces it.
6. Grid 4px (rule LY-01 to LY-04): all sizes, spacing, gap, padding, margin, offsets and line-heights are multiples of 4px. Do not write a non-4 value; use a `--lh-*` token instead of a unitless line-height. An exception goes only into the allowlist `tools/grid4_allowlist.json` with a reason (`tests/unit/grid4.test.ts`). Border, radius, font-size, icon sizes and hairlines are exempt (see register LY-02).
7. CSS safety (rules PR-01, PR-02): change `src/design-system/styles/*.css` only with a targeted edit (exact string) or with postcss; never with regex / sed / search-and-replace scripts on raw CSS text. After every CSS change run `npm run check:css` before saying it is done.
8. Light and dark mode, English and Indonesian, and keyboard focus must work for everything you add.
9. A design-system change must be reflected on the Design page at once (a live example with the real component) and verified visually before it is reported done: take screenshots (1440 and 390, light and dark) of every area you changed with `SHOTS=1 npx playwright test tests/e2e/visualSweep.spec.ts`, open them, and give the paths; a visual snapshot you create or update must be opened too (a passing test is not a review), and a snapshot you did not open is reported as "not inspected". `tests/unit/dsCoverage.test.ts` enforces that every component has an example.
10. A change of how the app looks that the owner asks for is shown to the owner as a JPG mockup first; build it after the owner has chosen (rule MK-01).

## No new components without the owner's permission (rule PR-04, PR-05)
Never create a new component (TSX component, new variant, or a class that does the job of a design-system component) without the owner's explicit permission. A pill, tag or chip is the `Badge` (`.bdg` soft); a status is the `DotBadge`; a button is `Button`; and so on for every component in `docs/DESIGN_SYSTEM.md`. If the need cannot be met by what exists, stop at that item, describe the need and the options, and wait for the owner. `tests/unit/noShadowComponents.test.ts` guards it.

## Owner rules register (do not break)
- `docs/design-system/rules-register.md` holds every rule the owner has set (behaviour and look), with ids (SB-01, TB-03, ...), their source and the test that guards each. Rules in it are never changed, replaced or loosened without the owner's explicit approval; change one only through a changelog entry that names the rule id and the owner's decision.
- Before changing an area that has rules (sidebar, tables, forms, Kanban, ...) read that area's section of the register and run its rule tests before and after (`npm run test:rules`, or `npx vitest run tests/unit/rules` and `npx playwright test tests/e2e/rules`).
- Never edit a rule test to make it pass. If the owner asks for new behaviour, change the rule in the register first (id, date), then its test. A rule the owner states in a prompt or chat is added to the register, with a test, in the same piece of work.
- A rule test that fails because the app already broke the rule is marked `test.fixme` / `it.todo` with the reason, listed under "Regresi" in the register and reported to the owner; it is not "fixed" by relaxing the test or the rule.
- Visual baselines (`tests/e2e/__screenshots__`) change only with `npm run test:visual:update -- "reason"`; never freeze a broken screen as a baseline. Owner decision 2026-11-20: for a deliberate visual change re-record without asking (only the snapshots that failed), open two or three, note it in `docs/visual-baseline-review.md` and `docs/migration-log.md` and say so in the reply; skip the visual run for a small change that touches no screen of the suite.

## Recording rules and conflicts (rules RG-01 to RG-04)
- RG-01: every rule the owner gives (prompt, chat, image) and every rule you create on your own (a default, a generated feature, an audit or tooling decision) is recorded in `docs/design-system/rules-register.md` AND, when it is general, in the Praisindo skill, in the same piece of work: id, source, test, date. A rule that exists only in a conversation or a code comment does not exist.
- RG-02: before adding a rule run `node tools/rules_conflicts.mjs --new <ids>`. If it contradicts an existing rule, STOP, tell the owner in the same reply (both ids and the clash), record the new one as `perlu keputusan owner` in the Konflik section and leave the existing rule active. Never settle it by relaxing a test or choosing a side.
- RG-04: a rule or decision you made yourself is never `aktif` by itself: it waits in Konflik as `perlu keputusan owner` until the owner confirms.
- RG-03: keep the skill in step with the register: `docs/design-system/skill-sync.md`.

## Tests and parity
- The React app was migrated from `the first prototype` with golden tests. A deliberate visual or behaviour change may need golden / baseline updates: say which ones and why in your reply, and update the docs (`docs/migration-log.md`).
- Before finishing: `npm run typecheck`, `npm run check:css`, `npm test`, and for visible changes `npm run test:e2e` and `npm run test:visual`.

## Language
Answer the owner in Indonesian, concisely. UI text exists in English and Indonesian.
