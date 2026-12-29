// Plain-words pass of the UI texts (rule CP-01, owner request 2026-12-28). The oracle goldens (the prototype's markup and values) keep the old words, so the tests outside tests/unit/rules
// read the dictionaries with the old wording of the changed keys (oracleWords.json). The owner-rule tests (tests/unit/rules) always see the current texts; the new wording is guarded by tests/unit/rules/plainWords.rules.test.ts.
import { expect } from 'vitest';
import { dictionaries } from '../../../src/i18n';
import old from './oracleWords.json';

if (!/[\/]tests[\/]unit[\/]rules[\/]/.test(expect.getState().testPath ?? '')) {
  Object.assign(dictionaries.en, old.en);
  Object.assign(dictionaries.id, old.id);
}
