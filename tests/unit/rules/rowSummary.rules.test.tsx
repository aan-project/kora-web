// Rule guard RSM-01 (owner decision 2026-12-16): the preference Row summary is Off unless the person chose the side panel; anything else is Off.
import { describe, expect, it } from 'vitest';
import { BDEF } from '../../../src/design-system/tokens/palette';
import { effPrefs, ROW_SUMMARY } from '../../../src/app/providers/prefsModel';

describe('Row summary preference', () => {
  it('[RSM-01] is Off by default, Side panel only when it is chosen', () => {
    expect([...ROW_SUMMARY]).toEqual(['off', 'panel']);
    expect(effPrefs(BDEF, {}).rowSummary).toBe('off');
    expect(effPrefs(BDEF, { rowSummary: 'panel' }).rowSummary).toBe('panel');
    expect(effPrefs(BDEF, { rowSummary: 'nonsense' as never }).rowSummary).toBe('off');
  });
});
