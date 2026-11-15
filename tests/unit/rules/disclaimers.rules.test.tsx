// Rule guards: the Disclaimers card (DC-01; owner decision 2026-11-02). Ids: docs/design-system/rules-register.md.
// A failing test here means a rule is broken: do not weaken it.
import { readFileSync } from 'node:fs';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { Disclaimers } from '../../../src/design-system/components/Card';

const PAGES: [string, string[]][] = [
  ['src/features/rules/RulesListView.tsx', ["t('sr.protoT2')"]],
  ['src/features/integration/IntegrationView.tsx', ["t('di.note')", "t('di.ins.note')", "t('di.ro')"]],
  ['src/features/admin/UsersView.tsx', ["t('users.note')"]],
  ['src/features/admin/BrandingView.tsx', ["t('adm.global')"]],
];

describe('Disclaimers [DC-01]', () => {
  it('[DC-01] a card titled Disclaimers holds the notes, one paragraph each, and draws nothing without a note', () => {
    localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: 'en' }));
    const c = render(<PrefsProvider><Disclaimers items={['One', null, false, 'Two']} /></PrefsProvider>).container;
    expect(c.querySelector('.card h2')!.textContent).toBe('Disclaimers'); expect([...c.querySelectorAll('.cb p.mut')].map((x) => x.textContent)).toEqual(['One', 'Two']);
    const none = render(<PrefsProvider><Disclaimers items={[null, false]} /></PrefsProvider>).container; expect(none.querySelector('.card')).toBeNull();
  });
  it('[DC-01] the pages that had a standing note under the head (Signal rules, Source systems, Users & Roles, Branding) put it in Disclaimers, not in a p.mut of their own', () => {
    for (const [f, keys] of PAGES) {
      const s = readFileSync(f, 'utf8'); expect(s, f).toContain('<Disclaimers');
      for (const k of keys) { expect(s, `${f} ${k}`).toContain(k); expect(s, `${f} ${k}`).not.toMatch(new RegExp(`<p className="mut">\\{${k.replace(/[()'.]/g, (m) => '\\' + m)}`)); }
    }
  });
});
