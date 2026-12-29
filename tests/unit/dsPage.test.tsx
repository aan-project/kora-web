// Design System page against the frozen prototype's dsView() output (golden: baseline/golden/ds-page.json): frame and every ported section, en + id.
import { itOracle } from './helpers/rl02';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import golden from '../../baseline/golden/ds-page.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { DesignSections, DS_ADDED, DS_ORDER } from '../../src/features/design/DesignPage';
import { canon } from './helpers/canon';

// The page prints computed CSS values (font sizes, swatch hex codes). jsdom has no resolved theme, so the values the prototype saw are replayed.
vi.mock('../../src/lib/cssVar', async () => {
  const g = await import('../../baseline/golden/ds-page.json');
  const cv = g.pages.en.cv as Record<string, string>;
  return { cv: (n: string) => cv[n] ?? '' };
});

// The money / group inputs restore the caret in a layout effect; React warns about that on every server render. This suite only uses
// renderToStaticMarkup for markup comparison, so exactly that warning is filtered (same as uiKitForms); everything else is passed through.
beforeAll(() => {
  const orig = console.error.bind(console);
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (String(a[0]).includes('useLayoutEffect does nothing on the server')) return; orig(...a); });
});
afterAll(() => { vi.restoreAllMocks(); });
beforeEach(() => { localStorage.clear(); });

describe('design system page equals the prototype (golden)', () => {
  it('golden provenance, section order and port progress', () => {
    expect(golden.meta.sha256).toBe('9f7510b624e29b653548026064d327f489c4edeaf57f73ac602402c4eb5d4474');
    expect(golden.meta.pageErrors).toEqual([]);
    const proto = DS_ORDER.filter((id) => !DS_ADDED.has(id));
    expect(golden.pages.en.order).toEqual(proto);
    expect(golden.pages.id.order).toEqual(proto);
    // every section is ported: the page renders one section per id in DS_ORDER and no placeholder
    const d = document.createElement('div'); d.innerHTML = renderToStaticMarkup(<PrefsProvider><DesignSections /></PrefsProvider>);
    expect(Array.from(d.querySelectorAll('section.dss')).map((s) => s.getAttribute('data-ds'))).toEqual([...DS_ORDER]);
    expect(d.textContent).not.toMatch(/being ported|sedang dipindahkan/i);
    for (const lang of ['en', 'id']) { localStorage.setItem('kora.react.prefs', JSON.stringify({ lang })); const e = document.createElement('div'); e.innerHTML = renderToStaticMarkup(<PrefsProvider><DesignSections /></PrefsProvider>); expect(e.textContent).not.toMatch(/being ported|sedang dipindahkan/i); for (const h of Array.from(e.querySelectorAll('section.dss h2'))) expect(DS_ORDER.includes(h.textContent as never)).toBe(false); }
  });
  for (const lang of ['en', 'id'] as const) {
    describe(lang, () => {
      const g = golden.pages[lang];
      const doc = () => {
        localStorage.setItem('kora.react.prefs', JSON.stringify({ lang }));
        const d = document.createElement('div');
        d.innerHTML = renderToStaticMarkup(<PrefsProvider><DesignSections /></PrefsProvider>);
        return d;
      };
      it('added section kanban is rendered (not in the prototype golden)', () => { expect(doc().querySelector('section[data-ds="kanban"] .kb')).toBeTruthy(); });
      for (const id of DS_ORDER.filter((x) => !DS_ADDED.has(x))) {
        // WG-16 (2.162.0): the Widgets section shows the KPI icon cards in place of the prototype's KPI examples (owner 2026-11-23); guarded by tests/unit/rules/kpidelta.rules.test.tsx
        (id === 'widgets' ? (t: string, f: () => void) => it.skip(t, f) : (t: string, f: () => void) => itOracle('dsPage', t, f))(`section ${id}`, () => {
          const mine = doc().querySelector(`section[data-ds="${id}"]`)!.outerHTML, gold = (g.sections as Record<string, string>)[id]!;
          // "What's new" shows the live change log (docs/design-system/changelog.md, v1.66) in front of the prototype's: the frame is compared, the rows and the version line are not.
          const frame = (h: string) => { if (id === 'principles') { const d = document.createElement('div'); d.innerHTML = h; d.querySelectorAll('.dsp, .dsp-a').forEach((e) => e.remove()); return d.innerHTML; }   // DS 2.91: Principles is the Rules log; its rows and the number of rules come from the register, so only the frame and the lead are compared
          if (id !== 'changes') return h; const d = document.createElement('div'); d.innerHTML = h; d.querySelectorAll('.dslog, .dslog-more, .dslead').forEach((e) => e.remove()); return d.innerHTML; };
          // DL-05 (owner 2026-12-18): DetailItem has the prop `hint`; its words in the API table are not in the prototype, so the canonical row is read back as it was.
          const noHint = (h: string) => (id === 'cards' ? h.replace('DetailItem({label, hint, children})', 'DetailItem({label, children})').replace(/(DetailItem\(\{label, children\}\)<\/code><\/td><td>)string · string · html/, '$1string · html').replace(/hint: (an info icon on the label|ikon info pada label)[^.]*\(DL-05\)\. /, '') : h);
          // PT-02 (owner 2026-12-28): the example of WorkspaceTabs and its API table are new in the section Navigation; they are not in the prototype.
          const noWs = (h: string) => { if (id !== 'nav') return h; const d = document.createElement('div'); d.innerHTML = h; const demo = d.querySelector('[data-testid="workspace-tabs"]')!.closest('.dsx')!; demo.nextElementSibling!.remove(); demo.remove();
            const pref = d.querySelector('#ds-theme')!.closest('.dsx')!; pref.nextElementSibling!.remove(); pref.remove(); return d.innerHTML; };   // PP-10 (owner 2026-12-29): the example of PrefRow and ThemeCards
          // Owner request 2026-12-29: the examples of the list row with a plain icon (List rows) and of the user menu (overlays) are not in the prototype.
          const noEx = (h: string) => { if (id !== 'lists' && id !== 'overlays') return h; const d = document.createElement('div'); d.innerHTML = h;
            if (id === 'lists') d.innerHTML = d.innerHTML.replace(/, except a settings navigation row \(PP-10\)|, kecuali baris navigasi pengaturan \(PP-10\)/, '');
            if (id === 'lists') Array.from(d.querySelectorAll('.dsx')).find((x) => /PP-10/.test(x.textContent ?? ''))!.remove();
            else { const demo = Array.from(d.querySelectorAll('.dsx')).find((x) => /\.pop\.upop Button/.test(x.textContent ?? ''))!; demo.previousElementSibling!.remove(); demo.previousElementSibling!.remove(); demo.remove(); }
            return d.innerHTML; };
          expect(noHint(canon(frame(noWs(noEx(mine)))))).toBe(canon(frame(gold)));
        });
      }
    });
  }
});
