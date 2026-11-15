import { describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/form-behaviour.json';
import en from '../../src/i18n/en.json';
import { normGolden, replay, type GoldenCase } from './helpers/formReplay';

const cases = golden.cases as unknown as GoldenCase[];
const EN = en as Record<string, string>;

describe('form behaviour golden (captured from the first prototype)', () => {
  it('provenance: no page errors, 130 cases', () => {
    expect(golden.meta.sha256).toBe('9f7510b624e29b653548026064d327f489c4edeaf57f73ac602402c4eb5d4474');
    expect(golden.meta.pageErrors).toEqual([]);
    expect(cases.length).toBe(130);
  });
  for (const c of cases) it(c.id, () => { expect(replay(c, EN)).toEqual(normGolden(c.result)); });
});
