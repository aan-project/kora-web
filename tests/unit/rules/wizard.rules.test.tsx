// Rule guard: the Wizard variants status and chevron (SN-01; owner decision 2026-11-02). Ids: docs/design-system/rules-register.md.
// A failing test here means a rule is broken: do not weaken it.
import { readFileSync } from 'node:fs';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { Wizard } from '../../../src/design-system/components/Wizard';

const css = readFileSync('src/design-system/styles/52-login.css', 'utf8');
const rule = (sel: string) => { const m = new RegExp('^' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{[^}]*\\}', 'm').exec(css); expect(m, sel).not.toBeNull(); return m![0]; };

describe('Wizard status and error [SN-01]', () => {
  it('[SN-01] the status variant has no "Step n" caption, in English and in Indonesian', () => {
    for (const lang of ['en', 'id']) {
      localStorage.setItem('kora.react.prefs', JSON.stringify({ lang }));
      const c = render(<PrefsProvider><Wizard id="t" variant="status" cur={1} steps={[{ label: 'A' }, { label: 'B', err: true }, { label: 'C' }]} /></PrefsProvider>).container;
      expect(c.querySelectorAll('.wz-s').length).toBe(3); expect(c.querySelector('.wz-t')).toBeNull(); expect(c.textContent).not.toMatch(/Step \d|Langkah \d/);
      expect([...c.querySelectorAll('.wz-st')].length).toBe(3);   // the written status stays
    }
  });
  it('[SN-01] an error step has a white mark on a danger fill (status dot and chevron), with a dark-mode fill that holds 4.5:1', () => {
    expect(rule('.wz-status .wz-s.err .wz-n')).toMatch(/background:var\(--color-surface-danger-strong-2\)[^}]*color:var\(--color-text-white\)/);
    expect(rule('.wz-chevron .wz-s.err .wz-b')).toMatch(/background:var\(--color-surface-danger-strong-2\)[^}]*color:var\(--color-text-white\)/);
    expect(rule('[data-theme="dark"] .wz-status .wz-s.err .wz-n')).toContain('--color-surface-danger-default'); expect(rule('[data-theme="dark"] .wz-chevron .wz-s.err .wz-b')).toContain('--color-surface-danger-default');
    expect(rule('.wz-chevron .wz-s.err .wz-l')).toContain('color:inherit');
  });
});
