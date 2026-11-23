// Rule guards: the copy button (CB-01; owner decision 2026-11-23). A failing test here means a rule is broken: do not weaken it.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { ToastProvider } from '../../../src/app/providers/ToastProvider';
import { CopyButton } from '../../../src/design-system/components/CopyButton';
import { BriefMailDrawer } from '../../../src/features/briefing/BriefMailDrawer';
import { src } from './helpers';

afterEach(() => { cleanup(); vi.useRealTimers(); });
const mount = (ui: React.ReactNode) => render(<PrefsProvider><ToastProvider>{ui}</ToastProvider></PrefsProvider>);
const clip = (ok = true) => { const writeText = vi.fn(() => (ok ? Promise.resolve() : Promise.reject(new Error('no')))); Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true }); Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true }); return writeText; };

describe('the copy button [CB-01]', () => {
  it('[CB-01] it is an icon-only Button named after the value, with the copy icon, and it copies the value (not the label)', async () => {
    const w = clip(); mount(<CopyButton value="4EVET8YV" label="password" />);
    const b = screen.getByRole('button', { name: 'Copy password' }); expect(b.className).toMatch(/b-link/); expect(b.className).toMatch(/i-neutral/); expect(b.className).toMatch(/\bio\b/); expect(b.textContent).toContain('content_copy'); expect(b.getAttribute('title')).toBe('Copy password');
    await act(async () => { fireEvent.click(b); await Promise.resolve(); }); expect(w).toHaveBeenCalledWith('4EVET8YV');
  });
  it('[CB-01] after a copy the icon is a check for two seconds and a toast says it was copied', async () => {
    vi.useFakeTimers(); clip(); const done = vi.fn(); mount(<CopyButton value="x" label="email address" onCopied={done} />);
    await act(async () => { fireEvent.click(screen.getByRole('button')); await Promise.resolve(); await Promise.resolve(); });
    expect(screen.getByRole('button').textContent).toContain('check'); expect(document.body.textContent).toContain('email address copied'); expect(done).toHaveBeenCalledTimes(1);
    await act(async () => { vi.advanceTimersByTime(2100); }); expect(screen.getByRole('button').textContent).toContain('content_copy');
  });
  it('[CB-01] when the browser refuses, the toast says so and the icon stays', async () => {
    clip(false); Object.defineProperty(document, 'execCommand', { value: () => false, configurable: true }); mount(<CopyButton value="x" label="password" />);
    await act(async () => { fireEvent.click(screen.getByRole('button')); await new Promise((r) => setTimeout(r, 10)); });
    expect(document.body.textContent).toContain('Could not copy'); expect(screen.getByRole('button').textContent).toContain('content_copy');
  });
  it('[CB-01] the places that show a password, a recipient or a routing address carry it', () => {
    for (const f of ['src/features/briefing/BriefDrawer.tsx', 'src/features/briefing/BriefMailDrawer.tsx', 'src/features/integration/ExecRouting.tsx']) expect(src(f), f).toContain('<CopyButton');
    expect(src('src/features/briefing/BriefMailDrawer.tsx')).toMatch(/CopyButton value=\{mail\.password\}/);
    expect(BriefMailDrawer).toBeTruthy();
  });
  it('[CB-01] the component is on the Design page and its texts exist in both languages', () => {
    expect(src('src/features/design/ComponentSections.tsx')).toContain('<CopyButton'); expect(src('src/features/design/DesignPage.tsx')).toContain('CopySection');
    const en = JSON.parse(src('src/i18n/en.json')), id = JSON.parse(src('src/i18n/id.json')); for (const k of ['cp.aria', 'cp.done', 'cp.fail', 'cp.pw', 'cp.email', 'cp.phone', 'cp.wa']) { expect(en[k], k).toBeTruthy(); expect(id[k], k).toBeTruthy(); }
  });
});
