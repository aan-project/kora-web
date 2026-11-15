// Rule guards: the mapping of the risk profile in Data & Integration (RK-02; owner decision 2026-11-10). Ids: docs/design-system/rules-register.md. Do not weaken a test to make it pass.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { RISK_MAP_DEFAULT, clearRiskMap, levelOfSource, levelsWithoutCode, loadRiskMap, riskOfSource, saveRiskMap, setLevel } from '../../../src/domain/risk/mapping';
import { IntegrationView } from '../../../src/features/integration/IntegrationView';

beforeEach(() => { localStorage.clear(); cleanup(); });
describe('the mapping of the risk profile [RK-02]', () => {
  it('[RK-02] a code of the source gives a level of the scale; an unknown code gives none; a level outside the scale or an unknown code changes nothing', () => {
    const m = RISK_MAP_DEFAULT.map((r) => ({ ...r }));
    expect(levelOfSource('KYC-R3', m)).toBe(3); expect(riskOfSource('KYC-R3', m)).toBe('Growth'); expect(levelOfSource('X', m)).toBe(0); expect(riskOfSource('X', m)).toBe('');
    expect(setLevel(m, 'KYC-R3', 4).find((r) => r.code === 'KYC-R3')!.level).toBe(4);
    expect(setLevel(m, 'KYC-R3', 9)).toEqual(m); expect(setLevel(m, 'KYC-R3', 0)).toEqual(m); expect(setLevel(m, 'NOPE', 2)).toEqual(m);
  });
  it('[RK-02] the levels that no code reaches are listed; the mapping is kept in the browser and a damaged value gives the first mapping back', () => {
    const m = setLevel(RISK_MAP_DEFAULT, 'KYC-R3', 4); expect(levelsWithoutCode(m)).toEqual([3]); expect(levelsWithoutCode(RISK_MAP_DEFAULT)).toEqual([]);
    expect(saveRiskMap(m)).toBe(true); expect(loadRiskMap().find((r) => r.code === 'KYC-R3')!.level).toBe(4);
    localStorage.setItem('kora.react.riskmap', '{"v":1,"rows":[{"code":"KYC-R1","level":99}]}'); expect(loadRiskMap()).toEqual(RISK_MAP_DEFAULT);
    localStorage.setItem('kora.react.riskmap', 'garbage'); expect(loadRiskMap()).toEqual(RISK_MAP_DEFAULT);
    saveRiskMap(m); clearRiskMap(); expect(loadRiskMap()).toEqual(RISK_MAP_DEFAULT);
  });
  const view = (canAct: boolean, rows = RISK_MAP_DEFAULT.map((r) => ({ ...r })), calls: unknown[] = []) => render(<PrefsProvider><IntegrationView rows={[]} map={[]} canAct={false} A={{ onLoad: () => undefined, onFail: () => undefined, onRestore: () => undefined, onThr: () => undefined }} risk={{ rows, canAct, onChange: (c, l) => calls.push([c, l]), onReset: () => calls.push('reset') }} /></PrefsProvider>);
  it('[RK-02] the Administrator chooses the level of each code with a Select and can reset; the others read the level as a badge', () => {
    const calls: unknown[] = []; const a = view(true, undefined, calls);
    const sel = a.container.querySelector('tr[data-int-risk="KYC-R2"] select') as HTMLSelectElement; expect(sel.options).toHaveLength(4); expect(sel.value).toBe('2');
    fireEvent.change(sel, { target: { value: '4' } }); expect(calls).toEqual([['KYC-R2', 4]]);
    fireEvent.click([...a.container.querySelectorAll('button')].find((b) => /Reset the mapping/.test(b.textContent ?? ''))!); expect(calls[1]).toBe('reset'); cleanup();
    const r = view(false); expect(r.container.querySelector('tr[data-int-risk="KYC-R2"] select')).toBeNull(); expect(r.container.querySelector('tr[data-int-risk="KYC-R2"] .bdg')!.textContent).toContain('Moderate'); expect([...r.container.querySelectorAll('button')].some((b) => /Reset the mapping/.test(b.textContent ?? ''))).toBe(false);
  });
  it('[RK-02] a level without a code shows a helper line (not an alert); the page writes the change to the activity log and the demo reset clears it', () => {
    const m = setLevel(RISK_MAP_DEFAULT, 'KYC-R3', 4); const v = view(true, m); expect(v.container.textContent).toContain('No code is mapped to Growth'); expect(v.container.querySelector('.alert')).toBeNull();
    const page = readFileSync('src/features/integration/IntegrationPage.tsx', 'utf8'); expect(page).toContain("audit('srriskmap'"); expect(readFileSync('src/features/rules/RulesProvider.tsx', 'utf8')).toContain('clearRiskMap()');
  });
});
