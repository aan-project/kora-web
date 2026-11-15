// Rule guards: sign-in, Signal rules, Design page, tooltip behaviour (ids: docs/design-system/rules-register.md).
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { Tooltip } from '../../../src/design-system/components/Tooltip';
import { LoginView } from '../../../src/features/auth/LoginView';
import { SessionProvider } from '../../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../../src/app/providers/ToastProvider';
import { VeilProvider } from '../../../src/app/providers/VeilProvider';
import { MemoryRouter } from 'react-router-dom';
import { LOCK_MS, MAX_FAILS, decide } from '../../../src/domain/auth/authModel';
import { roleHas } from '../../../src/domain/roles/access';
import { DS_ORDER } from '../../../src/features/design/DesignPage';
import { allCss, rules, src } from './helpers';

afterEach(cleanup);
const css = allCss();
const en = JSON.parse(src('src/i18n/en.json')) as Record<string, string>;

describe('sign-in', () => {
  it('[LG-01] sign-in is full screen with two framed panels (form and glass aura) and no role picker: the role is detected from the account', () => {
    render(<PrefsProvider><SessionProvider><ToastProvider><VeilProvider><MemoryRouter><LoginView /></MemoryRouter></VeilProvider></ToastProvider></SessionProvider></PrefsProvider>);
    expect(document.querySelector('select')).toBeNull(); expect(screen.queryByText(/choose your role|pilih peran/i)).toBeNull(); expect(css).toMatch(/\.lg[a-z-]*\{[^}]*(min-height:100vh|height:100vh)/);
  });
  it('[LG-02] five failed attempts lock sign-in for one minute', () => {
    expect(MAX_FAILS).toBe(5); expect(LOCK_MS).toBe(60000); let f = 0; for (let i = 0; i < 4; i++) { const o = decide({ user: 'x', pw: 'bad', lockLeftSec: 0 }, f, 0); expect(o.kind).toBe('badpw'); f = (o as { fails: number }).fails; }
    expect(decide({ user: 'x', pw: 'bad', lockLeftSec: 0 }, f, 1000)).toMatchObject({ kind: 'badpw', lockUntil: 61000 });
  });
});

describe('Signal rules', () => {
  it('[SG-04] the Signal rules page is open to RM, Supervisor and Marketing (view and propose), and to Admin; there is no other role', () => {
    for (const r of ['rm', 'sup', 'adm']) { expect(roleHas(r as never, 'sig.view'), r).toBe(true); expect(roleHas(r as never, 'sig.propose'), r).toBe(true); }
    expect(roleHas('mkt' as never, 'sig.view')).toBe(true); expect(roleHas('mkt' as never, 'sig.propose')).toBe(true);   // the Approver and Auditor lines were removed with the roles (2026-10-30, RL-01)
  });
  it('[SG-05] rules are evaluated in a daily run, not in real time: the texts say "daily run" and nothing promises real-time evaluation', () => {
    expect(en['sr.k.run']).toBe('Daily run'); expect(en['sr.noteA']).toMatch(/next daily run/); expect(Object.values(en).filter((v) => /real[- ]?time/i.test(v) && /rule|signal/i.test(v))).toEqual([]);
  });
});

describe('Design page', () => {
  it('[DS-05] the Design page order: guide, foundations (with Motion), components, patterns and layout, content and quality; Signal rules is a section without its own contents entry', () => {
    const o = [...DS_ORDER]; expect(o.slice(0, 3)).toEqual(['start', 'changes', 'principles']); expect(o.indexOf('colors')).toBeLessThan(o.indexOf('buttons')); expect(o.indexOf('motion')).toBeLessThan(o.indexOf('buttons')); expect(o.at(-1)).toBe('scenarios'); expect(o).toContain('sigrules');
    expect(o).not.toContain('sidebar');
  });
  it('[DS-06] the Design page search is a 44px field and the contents list becomes wrapping chips below 1100px; there is no Previous / Next at the end of a section', () => {
    expect(src('src/design-system/styles/18-design-system-search-larger-field.css')).toMatch(/44px/); expect(src('src/design-system/styles/16-design-system-documentation.css') + css).toMatch(/max-width:1100px/); expect(src('src/features/design/ds.tsx')).not.toMatch(/Previous|Sebelumnya/);
  });
  it('[DS-07] colour tokens show their hex on the page and copy it on click', () => { expect(src('src/features/design/GuideSections.tsx')).toMatch(/onCopy/); expect(src('src/features/design/DesignPage.tsx')).toMatch(/ds\.copied/); });
});

describe('tooltip behaviour', () => {
  it('[CD-10] a Tooltip opens on hover and on focus, closes with Escape, and its bubble is described by role=tooltip', async () => {
    render(<PrefsProvider><Tooltip label="More" >Body text</Tooltip></PrefsProvider>);
    const b = screen.getByRole('button', { name: 'More' }); const tip = screen.getByRole('tooltip', { hidden: true }); expect(b.getAttribute('aria-describedby')).toBe(tip.id);
    const u = userEvent.setup(); await u.hover(b); expect(tip.hasAttribute('data-open')).toBe(true); await u.unhover(b); b.focus(); expect(tip.hasAttribute('data-open')).toBe(true); fireEvent.keyDown(document, { key: 'Escape' }); expect(tip.hasAttribute('data-open')).toBe(false);
  });
  it('[CD-11] the info trigger is a fixed 16px icon box that cannot stretch (it once printed an 11-letter icon name and was 144px wide)', () => {
    expect(rules(css, '.tt-trigger .ic').join(';')).toMatch(/width:16px/); expect(rules(css, '.tt-trigger .ic').join(';')).toMatch(/overflow:hidden/); expect(rules(css, '.tt-trigger').join(';')).toMatch(/max-width:24px/);
  });
});
