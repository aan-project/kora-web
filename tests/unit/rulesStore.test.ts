// M12 slice 12.2: Signal-rules persistence (prototype SR / SRCFG / SRTIPS loading): round trip, recovery of unreadable state, id counter, defaults.
import { beforeEach, describe, expect, it } from 'vitest';
import { reactKey } from '../../src/lib/reactStorage.ts';
import { SR_KEY, srUidGet, srUidSet } from '../../src/domain/rules/model.ts';
import { srSeed } from '../../src/domain/rules/seed.ts';
import { clearRules, dropOldCfg, loadRules, loadTips, saveRules, saveTips } from '../../src/domain/rules/store.ts';

const put = (k: string, v: string): void => { window.localStorage.setItem(reactKey(k), v); };
beforeEach(() => { window.localStorage.clear(); srUidSet(0); });

describe('rules store', () => {
  it('nothing stored: the demo rules, not flagged', () => { const r = loadRules(); expect(r.recovered).toBe(''); expect(r.rules.length).toBe(10); expect(r.rules[0]!.id).toBe('SRL-001'); });
  it('round trip keeps the rules and moves the id counter past every stored node id', () => {
    const rules = srSeed(); saveRules(rules); srUidSet(0);
    const r = loadRules(); expect(r.recovered).toBe(''); expect(JSON.parse(JSON.stringify(r.rules))).toEqual(JSON.parse(JSON.stringify(rules))); expect(srUidGet()).toBe(33);
  });
  it('unreadable JSON or a wrong shape falls back to the demo rules and says so', () => {
    put(SR_KEY, '{nope'); expect(loadRules().recovered).toBe('bad');
    put(SR_KEY, '{"a":1}'); expect(loadRules().recovered).toBe('bad');
    put(SR_KEY, '[]'); const e = loadRules(); expect(e.recovered).toBe(''); expect(e.rules.length).toBe(10);
  });
  it('clear removes the stored rules', () => { saveRules(srSeed()); clearRules(); expect(window.localStorage.getItem(reactKey(SR_KEY))).toBeNull(); });
});
describe('config and tips', () => {
  // removed 2026-10-30 (RL-02): 'defaults: approval OFF and maker-checker on' and 'round trip and tolerant reading' of the option "Require approval" (loadCfg, saveCfg are gone)
  it('an old stored option "Require approval" is dropped (rule RL-02)', () => { put('srcfg', '{"appr":true}'); dropOldCfg(); expect(window.localStorage.getItem(reactKey('srcfg'))).toBeNull(); });
  it('tips are a set of dismissed ids', () => { expect(loadTips().size).toBe(0); saveTips(new Set(['a', 'b'])); expect([...loadTips()].sort()).toEqual(['a', 'b']); put('srtips', '5'); expect(loadTips().size).toBe(0); });
});
