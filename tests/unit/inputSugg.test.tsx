// v1.66: suggestion chips (Tenor, amounts) fill the field; Input format="money" equals the deprecated MoneyInput.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { Input, MoneyInput } from '../../src/design-system/components/Field';

afterEach(cleanup);
const wrap = (n: React.ReactNode) => <PrefsProvider>{n}</PrefsProvider>;

describe('suggestion chips', () => {
  it('Tenor: every chip fills the value and keeps the field valid, and the user can still type', async () => {
    render(wrap(<Input id="t" label="Tenor" suf="days" ph="90" inputProps={{ inputMode: 'numeric' }} sugg={[['30', '30'], ['90', '90'], ['180', '180'], ['365', '365']]} />));
    const input = screen.getByLabelText(/Tenor/) as HTMLInputElement;
    for (const v of ['30', '90', '180', '365']) {
      fireEvent.click(screen.getByRole('button', { name: v }));
      expect(input.value).toBe(v); expect(input.getAttribute('aria-invalid')).toBeNull(); expect(screen.getByRole('button', { name: v }).getAttribute('aria-pressed')).toBe('true');
    }
    await userEvent.setup().type(input, '7'); expect(input.value).toBe('3657');
  });
  it('a controlled field gets the chip value through onChange', () => {
    const onChange = vi.fn(); render(wrap(<Input id="c" label="Days" val="" onChange={onChange} sugg={[['30', '30']]} />));
    fireEvent.click(screen.getByRole('button', { name: '30' })); expect(onChange).toHaveBeenCalledWith('30');
  });
  it('money: a chip fills the formatted amount', () => {
    render(wrap(<Input id="m" label="Amount" format="money" sugg={[['1 bn', '1000000000'], ['5 bn', '5000000000']]} />));
    fireEvent.click(screen.getByRole('button', { name: '5 bn' })); expect((screen.getByLabelText(/Amount/) as HTMLInputElement).value).toBe('5,000,000,000');
  });
});

describe('money format', () => {
  it('Input format="money" renders exactly the markup of MoneyInput (prefix, suffix, inputMode decimal)', () => {
    const a = renderToStaticMarkup(wrap(<Input id="x" label="Amount" format="money" cur="USD" opt />)), b = renderToStaticMarkup(wrap(<MoneyInput id="x" label="Amount" cur="USD" opt />));
    expect(a).toBe(b); expect(a).toContain('class="pre"'); expect(a).toContain('USD'); expect(a).toContain('inputMode="decimal"');
  });
  it('formats thousands while typing', async () => {
    render(wrap(<Input id="m2" label="Amount" format="money" />));
    const i = screen.getByLabelText(/Amount/) as HTMLInputElement; await userEvent.setup().type(i, '1234567'); expect(i.value).toBe('1,234,567');
  });
});
