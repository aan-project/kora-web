// Rule guards: the form that reports a problem (ids IR-*: docs/design-system/rules-register.md). It lives at #/help/report.
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../../src/app/providers/SessionProvider';
import { listIssues, resetIssues } from '../../../src/domain/issues';
import { HelpRoute } from '../../../src/features/help/HelpPage';
import { translate } from '../../../src/i18n';
import { signIn } from './helpers';

const en = (k: string) => translate('en', k);
const open = () => { signIn('rm'); return render(<PrefsProvider><SessionProvider><HelpRoute id="report" /></SessionProvider></PrefsProvider>); };
const type = (c: HTMLElement, id: string, v: string) => fireEvent.change(c.querySelector('#' + id)!, { target: { value: v } });
const send = (c: HTMLElement) => fireEvent.click(Array.from(c.querySelectorAll('button')).find((b) => b.textContent === en('ir.send'))!);

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetIssues(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('report a problem', () => {
  it('opens without an Alert; the warning about customer data is helper text', () => {
    const { container, getByText } = open();
    expect(container.querySelector('[role="alert"], .al')).toBeNull();
    expect(getByText(en('ir.hint')).closest('p')?.className).toContain('mut');
  });
  it('[IR-04] there is no way to attach a file or a screenshot', () => {
    const { container } = open();
    expect(container.querySelector('#ir-what')).toBeTruthy();   // the form is really there
    expect(container.querySelector('input[type="file"]')).toBeNull();
  });
  it('a report without a description is not sent: the error shows on the field after the button is pressed', () => {
    const n = listIssues().length;
    const { container, getByText } = open();
    send(container);
    expect(getByText(en('ir.err.empty'))).toBeTruthy();
    expect(listIssues()).toHaveLength(n);
  });
  it('text with an account number or a CIF is not sent, the error names the field, and there is no "send anyway"', () => {
    const n = listIssues().length;
    const { container, getByText, queryByText } = open();
    type(container, 'ir-what', 'rekening 1234 5678 90 salah');
    send(container);
    expect(getByText(en('ir.err.acct'))).toBeTruthy();
    type(container, 'ir-what', 'tombol mati');
    type(container, 'ir-exp', 'CIF 0023481');
    send(container);
    expect(getByText(en('ir.err.cif'))).toBeTruthy();
    expect(listIssues()).toHaveLength(n);
    expect(queryByText(/anyway/i)).toBeNull();
  });
  it('[IR-09] after sending, the person sees "Report sent" and the number, and nothing about a status or a reply', () => {
    const n = listIssues().length;
    const { container } = open();
    type(container, 'ir-what', 'Tombol Simpan tidak muncul');
    send(container);
    const id = 'RPT-' + String(n + 1).padStart(4, '0');
    expect(container.textContent).toContain(en('ir.sent.t'));
    expect(container.querySelector('[role="status"]')?.textContent).toContain('RPT-');   // a screen reader hears the number
    expect(container.textContent).toContain(id);
    expect(container.textContent?.toLowerCase()).not.toContain('status');
    expect(listIssues().find((r) => r.id === id)).toMatchObject({ name: 'Andi Wijaya', role: 'rm', lang: 'en', what: 'Tombol Simpan tidak muncul' });
  });
  it('two quick clicks make one report', () => {
    const n = listIssues().length;
    const { container } = open();
    type(container, 'ir-what', 'Layar kosong');
    const b = Array.from(container.querySelectorAll('button')).find((x) => x.textContent === en('ir.send'))!;
    fireEvent.click(b); fireEvent.click(b);
    expect(listIssues()).toHaveLength(n + 1);
  });
  it('when the browser cannot save, an Alert says so and no number is shown', () => {
    const n = listIssues().length;
    const { container } = open();
    type(container, 'ir-what', 'Layar kosong');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    send(container);
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(en('ir.err.store'));
    expect(container.textContent).not.toMatch(/RPT-\d{4}/);
    vi.restoreAllMocks();
    expect(listIssues()).toHaveLength(n);
  });
});
