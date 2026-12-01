// OS-01 (2026-12-01): the product has no Assigned status, so the opportunities the first prototype had as Assigned are New in the app. The unit tests that compare the app with the prototype's recorded pages (golden) need the
// counts the prototype had, so they run with those opportunities as In Progress (not New, still active); the words Assigned / Started and the cards of the status are folded in tests/unit/helpers/canon.ts. A test of the product's own data sets it back (see tests/unit/rules/oppstatus.rules.test.tsx).
import { seedCfg } from '../../../src/domain/data/seed';

seedCfg.assigned = 'in_progress';
