# Kora

Kora turns customer data into customer action ("Dari Data Customer menjadi Tindakan Customer"). React 18 + TypeScript + Vite.

- Design system: `docs/DESIGN_SYSTEM.md` (generated; do not edit by hand), tokens and components in `src/design-system/`, rules in `docs/design-system/rules-register.md`.
- Working rules for the assistant: `CLAUDE.md`.
- Tests: `npm test` (unit), `npm run test:e2e`, `npm run test:visual`, `npm run test:rules`; run `npm run typecheck` and `npm run check:css` before finishing.
- `baseline/golden/` holds the golden data the unit tests compare against; `baseline/visual` and `tests/e2e/__screenshots__` hold the visual baselines (change them only with `npm run test:visual:update -- "reason"`).
- Changes of the design system are logged in `docs/design-system/changelog.md`; migration notes in `docs/migration-log.md`.
