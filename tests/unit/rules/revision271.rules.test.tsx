// Rule guards of DS 2.71 (owner revision 2026-11-12): panel items (PP-01..PP-03) and the default font weight (FW-01).
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { effPrefs, PANEL_ITEMS } from '../../../src/app/providers/prefsModel';
import { buildTokens } from '../../../src/design-system/tokens/buildTokens';
import { BDEF } from '../../../src/design-system/tokens/palette';
import { PrefsDrawer } from '../../../src/features/profile/ProfileDrawers';
import { translate } from '../../../src/i18n';
import { allCss } from './helpers';

const en = (k: string) => translate('en', k);
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(cleanup);

describe('panel items and font weight', () => {
  it('[PP-01] the items are in the sidebar by default, a stored choice moves one to the toolbar, and My Preferences has the choice under Font size and no language section', () => {
    const d = effPrefs(BDEF, {}); PANEL_ITEMS.forEach((k) => expect(d.items[k], k).toBe('sidebar'));
    expect(effPrefs(BDEF, { items: { search: 'toolbar', qa: 'nope' as never } }).items).toMatchObject({ search: 'toolbar', qa: 'sidebar', lang: 'sidebar' });
    render(<PrefsProvider><PrefsDrawer onClose={() => undefined} /></PrefsProvider>);
    const text = document.querySelector('aside.drawer')!.textContent!;
    expect(text.indexOf(en('prefs.fs'))).toBeLessThan(text.indexOf(en('prefs.table'))); expect(text.indexOf(en('prefs.table'))).toBeLessThan(text.indexOf(en('prefs.panel')));   // the link to the panel items is last (DS 2.72)
    expect(text).not.toContain('Bahasa Indonesia'); expect(text).not.toContain(en('prefs.sidebar')); expect(document.querySelectorAll('[id^="pf-pi-"]')).toHaveLength(0);   // no language, no sidebar setting, the items are in the second drawer
    fireEvent.click(document.querySelector('[data-testid="prefs-panel-open"]') as HTMLElement);
    expect(document.querySelectorAll('[id^="pf-pi-"]')).toHaveLength(PANEL_ITEMS.length); expect(document.querySelector('[data-testid="dback"]')).toBeTruthy();
    fireEvent.click(document.querySelector('#pf-pi-theme button:last-child') as HTMLElement);
    expect(JSON.parse(localStorage.getItem('kora.react.prefs')!).items.theme).toBe('toolbar');
  });
  it('[PP-02] the action row shows three items and a more button for the rest; an item in the toolbar leaves the row', () => {
    const s = readFileSync('src/app/shell/AppShell.tsx', 'utf8');
    expect(s).toMatch(/vis = sbUtil\.slice\(0, 3\), more = sbUtil\.slice\(3\)/); expect(s).toContain('<UtilMore>'); expect(s).toMatch(/!inTb\(k\) && n/);
    expect(readFileSync('src/app/shell/UtilMore.tsx', 'utf8')).toMatch(/icon="more_horiz"/);
  });
  it('[PP-03] the toolbar is the topbar of a desktop that goes away with the page and comes back on a small scroll up (PP-09), only on a desktop, with the search, bell and profile opening at the top', () => {
    const css = allCss(); expect(css).toMatch(/\.topbar\.tool\{position:sticky;top:0;z-index:45\}/);
    const s = readFileSync('src/app/shell/AppShell.tsx', 'utf8'); expect(s).toContain('ref={toolRef} className="topbar tool"'); expect(s).toMatch(/const inTb = \(k: PanelItem\) => !below &&/);
    expect(readFileSync('src/features/notifications/NotificationHost.tsx', 'utf8')).toContain('top={top}'); expect(readFileSync('src/design-system/components/GlobalSearch.tsx', 'utf8')).toContain("placement === 'below'");
  });
  it('[FW-01] the default weight is written only when it is not 400, applies to the text of the body, and the option shows the soft name', () => {
    expect(buildTokens({ ...BDEF }, ':root', 'regular')).not.toContain('--fw-shift'); expect(buildTokens({ ...BDEF, fontWeight: 300 }, ':root', 'regular')).toContain(';--fw-shift:-100'); expect(buildTokens({ ...BDEF, fontWeight: 500 }, ':root', 'regular')).toContain(';--fw-shift:100'); expect(buildTokens({ ...BDEF, fontWeight: 600 }, ':root', 'regular')).toContain(';--fw-shift:200');
    expect(allCss()).toMatch(/body\{[^}]*font-weight:400/); expect(allCss()).toMatch(/\.rsnm \.rsns\{[^}]*color:var\(--color-text-tertiary\)[^}]*font-weight:400/);   // soft colour, normal weight
    const v = readFileSync('src/features/admin/BrandingView.tsx', 'utf8'); expect(v).toContain('id="adm-fw"'); expect(v.indexOf('id="adm-fw"')).toBeGreaterThan(v.indexOf("t('adm.fontFam')"));
    expect(['300', '400', '500', '600'].map((w) => en('adm.fw.' + w))).toEqual(['Light', 'Regular', 'Medium', 'Semibold']);
  });
});
