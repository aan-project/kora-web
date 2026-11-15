// The result on the Overview tab of the rule detail (rule DT-10) for the unit tests that render RuleDetailView without the RulesProvider: a fresh state per call, the environment of the seed, actions that do nothing.
import { createHomeData } from '../../../src/domain/home/data.ts';
import { createSeed } from '../../../src/domain/data/seed.ts';
import type { RxEnv } from '../../../src/domain/rx/engine.ts';
import type { SrRule } from '../../../src/domain/rules';
import { srResNew, type SrResActions } from '../../../src/features/rules/RulesDrawers';

const noop = () => undefined;
const A: SrResActions = { onClose: noop, onRetry: noop, onPreset: noop, onRefresh: noop, onTab: noop, onQ: noop, onFilt: noop, onPage: noop };
export function inlineFor(rules: SrRule[], lang: 'en' | 'id', info = '') {
  const S0 = createSeed(), HD = createHomeData();
  return (id: string, rev: boolean) => ({ X: { ...srResNew(id, rev), info }, env: { lang, flags: {}, weights: HD.weights, rules, catalog: HD.catalog, customers: S0.CUS, opps: S0.OPPS, capped: new Set<string>() } as unknown as RxEnv, actions: A });
}
