import { beforeEach, describe, expect, it } from 'vitest';
import { applyAppearance } from '../../src/app/providers/appearance';
import { effPrefs } from '../../src/app/providers/prefsModel';
import { buildTokens } from '../../src/design-system/tokens/buildTokens';
import { BDEF } from '../../src/design-system/tokens/palette';

describe('applyAppearance (prototype applyAll)', () => {
  beforeEach(() => { document.head.innerHTML = ''; document.documentElement.removeAttribute('data-theme'); });
  it('writes tokens, theme, language and title', () => {
    const prefs = effPrefs(BDEF, { mode: 'dark', lang: 'id' });
    applyAppearance(document, BDEF, prefs);
    expect(document.getElementById('tok')?.textContent).toBe(buildTokens(BDEF, ':root', 'regular'));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.lang).toBe('id');
    expect(document.title).toBe('Kora');
    expect(document.getElementById('favl')).not.toBeNull();
  });
  it('loads a non-default brand font once, never Figtree', () => {
    const b = { ...BDEF, font: 'Inter' };
    applyAppearance(document, b, effPrefs(b, {})); applyAppearance(document, b, effPrefs(b, {}));
    expect(document.querySelectorAll('#ff-Inter').length).toBe(1);
    applyAppearance(document, BDEF, effPrefs(BDEF, {}));
    expect(document.getElementById('ff-Figtree')).toBeNull();
  });
});
