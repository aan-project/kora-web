// Rule guards: the RichSelect (FM-13), "Customer agreed" filled from the selected recommendation (XR-13) and the risk scale (RK-01; owner decisions 2026-11-10). Ids: docs/design-system/rules-register.md. Do not weaken a test to make it pass.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { RichSelect, type RichOpt } from '../../../src/design-system/components/Pickers';
import { createSeed } from '../../../src/domain/data/seed';
import { OUT_FACE, OUT_PICK, outPick, initOut } from '../../../src/domain/activities';
import { recSnapsOf, riskCheck, xrFromRec, xInit } from '../../../src/domain/execution';
import { BADGE_MAP } from '../../../src/domain/badgeIcons';
import { RMAX } from '../../../src/domain/rx';
import { DIRECTORY } from '../../../src/domain/products/directory';
import { RISK_KEYS, RISK_SCALE, riskFits, riskKeyOf, riskLevel, riskRamp } from '../../../src/domain/risk/scale';
import { SR_ENUM } from '../../../src/domain/rules/model';

beforeEach(() => { localStorage.clear(); });
const OPTS: RichOpt[] = [{ v: 'a', label: 'Alpha', desc: 'First', icon: 'sentiment_very_satisfied', intent: 'success' }, { v: 'b', label: 'Beta', desc: 'Second', icon: 'sentiment_dissatisfied', intent: 'danger' }, { v: 'c', label: 'Gamma', desc: 'Third', disabled: true }];
function Host({ onV }: { onV?: (v: string) => void }) { const [v, setV] = useState(''); return <RichSelect id="rs" label="Outcome" ph="Pick" opts={OPTS} val={v} onChange={(x) => { setV(x); onV?.(x); }} />; }
const mount = (onV?: (v: string) => void) => render(<PrefsProvider><Host onV={onV} /></PrefsProvider>);

describe('RichSelect [FM-13]', () => {
  it('[FM-13] the field is a combobox that shows the placeholder, opens a listbox of options with an icon tile, a label and a description, and choosing shows the icon and label', () => {
    const got: string[] = []; const { container } = mount((v) => got.push(v));
    const box = container.querySelector('[role="combobox"]') as HTMLElement; expect(box.getAttribute('aria-expanded')).toBe('false'); expect(box.textContent).toContain('Pick');
    fireEvent.click(box); expect(box.getAttribute('aria-expanded')).toBe('true');
    const opts = [...container.querySelectorAll('[role="listbox"] [role="option"]')]; expect(opts).toHaveLength(3);
    expect(opts[0]!.querySelector('.rsi.i-success')).toBeTruthy(); expect(opts[0]!.querySelector('.rsd')!.textContent).toBe('First'); expect((opts[2] as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(opts[1]!); expect(got).toEqual(['b']); expect(container.querySelector('[role="listbox"]')).toBeNull();
    expect(box.querySelector('.rsi.i-danger')).toBeTruthy(); expect(box.textContent).toContain('Beta'); expect(box.textContent).not.toContain('Second');
  });
  it('[FM-13] the keyboard opens it (Enter, Space, down arrow), the arrows and Home / End move between the enabled options, and Escape closes it', () => {
    const { container } = mount(); const box = container.querySelector('[role="combobox"]') as HTMLElement;
    fireEvent.keyDown(box, { key: 'ArrowDown' }); expect(box.getAttribute('aria-expanded')).toBe('true');
    const list = container.querySelector('[role="listbox"]') as HTMLElement, btns = [...list.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    expect(document.activeElement).toBe(btns[0]); fireEvent.keyDown(list, { key: 'ArrowDown' }); expect(document.activeElement).toBe(btns[1]);
    fireEvent.keyDown(list, { key: 'Home' }); expect(document.activeElement).toBe(btns[0]); fireEvent.keyDown(list, { key: 'End' }); expect(document.activeElement).toBe(btns[1]);
    fireEvent.keyDown(document, { key: 'Escape' }); expect(box.getAttribute('aria-expanded')).toBe('false'); cleanup();
  });
  it('[FM-13] the Outcome of an activity offers its six outcomes with an emotion icon and a description', () => {
    expect(OUT_PICK).toHaveLength(6); expect(Object.keys(OUT_FACE).sort()).toEqual([...OUT_PICK].sort());
    expect(OUT_FACE.interested.icon).toBe('sentiment_very_satisfied'); expect(OUT_FACE.not_interested.icon).toBe('sentiment_dissatisfied');
  });
});

describe('Customer agreed from the selected recommendation [XR-13]', () => {
  it('[XR-13] the first selected recommendation that is a product fills the category, product, currency and amount; a recommendation without a product or none gives null', () => {
    const r = xrFromRec([{ code: '', amt: null }, { code: 'TD-03M', amt: 0.5 }])!;
    expect(r.xc).toBe('td'); expect(r.xf.product).toBe('TD-03M'); expect(r.xf.amount).toBe('500000000'); expect(r.xf.currency).toBe('IDR');
    expect(xrFromRec([{ code: '', amt: null }])).toBeNull(); expect(xrFromRec(undefined)).toBeNull(); expect(xrFromRec([])).toBeNull();
  });
  it('[XR-13] picking "agreed" uses the recommendation, else the category of the opportunity; the values stay editable', () => {
    const rec = xrFromRec([{ code: 'TD-03M', amt: 0.5 }])!;
    const a = outPick(initOut('ACT-1'), 'agreed', 'Equity Fund', rec); expect(a.xc).toBe('td'); expect(a.xf.product).toBe('TD-03M');
    const b = outPick(initOut('ACT-1'), 'agreed', 'Mutual Fund', null); expect(b.xc).toBe('mf'); expect(b.xf).toEqual(xInit('mf'));
    const c = outPick({ ...a, xf: { ...a.xf, amount: '1' } }, 'agreed', 'x', rec); expect(c.xf.amount).toBe('1');
  });
  it('[XR-13] the recommendations of the activity first, else the selection of the opportunity (an activity made some other way has none of its own)', () => {
    const a = [{ code: 'TD-03M', amt: 0.5 }], b = [{ code: 'RDPU-D01', amt: 0.2 }];
    expect(recSnapsOf({ exp: a }, { snap: b })).toEqual(a); expect(recSnapsOf({ exp: [] }, { snap: b })).toEqual(b); expect(recSnapsOf({}, { snap: b })).toEqual(b); expect(recSnapsOf(undefined, undefined)).toEqual([]);
    expect(xrFromRec(recSnapsOf({}, { snap: b }))!.xf.product).toBe('RDPU-D01');
    const src = readFileSync('src/features/activities/ActListPage.tsx', 'utf8'); expect(src).toContain('recSnapsOf(outA, outO ? HD.rxsel[outO.id] : undefined)'); expect(src).toContain('HD.rxsel[D.OPPS[a.oi]!.id]');
  });
  it('[XR-12] while a request of the opportunity is open, "Customer agreed" cannot be picked again in the Outcome list (it shows why)', () => {
    const src = readFileSync('src/features/activities/ActFlowDrawers.tsx', 'utf8');
    expect(src).toContain("k === 'agreed' && !!xrOpen"); expect(src).toContain("'xr.agreedBlocked'");
    expect(readFileSync('src/features/activities/ActListPage.tsx', 'utf8')).toContain('xrOpen={xrAwaiting(HD.exec, outO.id)}');
  });
  it('[XR-13] the form offers "Reset to recommendation" only with a recommendation', () => {
    const src = readFileSync('src/features/activities/XrFields.tsx', 'utf8');
    expect(src).toContain("t('xr.reset')"); expect(src).toContain('disabled={same}'); expect(src).toContain('{rec ? ');
  });
});

describe('the risk scale [RK-01]', () => {
  it('[RK-01] four levels from the lowest with a colour by position; the names, the enum of the rule editor and the engine read the scale', () => {
    expect(RISK_KEYS).toEqual(['Conservative', 'Moderate', 'Growth', 'Aggressive']); expect(RISK_SCALE.map((r) => r.intent)).toEqual(['info', 'success', 'warning', 'danger']);
    expect(RISK_SCALE.map((r) => r.level)).toEqual([1, 2, 3, 4]); expect(riskLevel('Growth')).toBe(3); expect(riskKeyOf(4)).toBe('Aggressive'); expect(riskKeyOf(0)).toBe('');
    expect(SR_ENUM.risk).toEqual(RISK_KEYS); expect(RMAX).toEqual({ Conservative: 1, Moderate: 2, Growth: 3, Aggressive: 4 });
    RISK_SCALE.forEach((r) => expect(BADGE_MAP.risk[r.key]!.intent).toBe(r.intent));
  });
  it('[RK-01] a scale of 3 to 6 levels takes its colours from the intents the design system already has: low is blue, high is red, no level repeats a colour', () => {
    const known = readFileSync('src/design-system/tokens/buildTokens.ts', 'utf8');
    for (const n of [3, 4, 5, 6]) { const r = riskRamp(n); expect(r).toHaveLength(n); expect(new Set(r).size).toBe(n); expect(r[n - 1]).toBe('danger'); r.forEach((x) => expect(known).toContain(x)); }
    expect(riskRamp(4)).toEqual(RISK_SCALE.map((x) => x.intent)); expect(riskRamp(2)).toHaveLength(3); expect(riskRamp(9)).toHaveLength(6);
  });
  it('[RK-01] a product fits a profile when its level is not higher; a product without a level always fits; the request check uses the same rule', () => {
    expect(riskFits(3, 'Growth')).toBe(true); expect(riskFits(4, 'Growth')).toBe(false); expect(riskFits(4, 'Aggressive')).toBe(true); expect(riskFits(0, 'Conservative')).toBe(true);
    expect(riskCheck('Growth', '2099-01-01', 4, '2026-10-03')).toBe('high'); expect(riskCheck('Growth', '2099-01-01', 3, '2026-10-03')).toBe('');
  });
  it('[RK-01] the seed uses the four levels: customers and products have Growth, the equity products are the highest level', () => {
    const S = createSeed(); expect(S.CUS.some((c) => c.risk === 'Growth')).toBe(true); expect(S.CUS.every((c) => (RISK_KEYS as readonly string[]).includes(c.risk))).toBe(true);
    expect(DIRECTORY.some((p) => p.risk === 3)).toBe(true); expect(DIRECTORY.some((p) => p.risk === 4)).toBe(true); expect(DIRECTORY.every((p) => p.risk >= 0 && p.risk <= 4)).toBe(true);
  });
});
