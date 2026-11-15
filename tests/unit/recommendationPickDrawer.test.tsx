// [OP-03] RecommendationPickDrawer: list of option cards, Continue disabled until a choice, empty and error states.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { RecommendationPickDrawer } from '../../src/design-system/components/RecommendationPickDrawer';

afterEach(cleanup);
const items = [{ id: 'a', title: 'Time Deposit 3 months', desc: 'Rp1.0B · Score 90/100', tags: ['#1'] }, { id: 'b', title: 'Mutual Fund', desc: 'Score 70/100', tags: ['#2'] }];
const draw = (p: Partial<Parameters<typeof RecommendationPickDrawer>[0]> = {}) => render(<PrefsProvider><RecommendationPickDrawer items={items} chosen={null} onChoose={() => undefined} onContinue={() => undefined} onCancel={() => undefined} {...p} /></PrefsProvider>);

describe('RecommendationPickDrawer', () => {
  it('lists the recommendations as option cards; Continue is disabled until one is chosen', () => {
    const onChoose = vi.fn(); const { rerender } = draw({ onChoose }); const cont = () => screen.getByRole('button', { name: /^Continue/ }) as HTMLButtonElement;
    expect(screen.getAllByRole('button', { pressed: false })).toHaveLength(2); expect(cont().disabled).toBe(true);
    fireEvent.click(screen.getByText('Mutual Fund')); expect(onChoose).toHaveBeenCalledWith('b');
    rerender(<PrefsProvider><RecommendationPickDrawer items={items} chosen="b" onChoose={onChoose} onContinue={() => undefined} onCancel={() => undefined} /></PrefsProvider>);
    expect(cont().disabled).toBe(false); expect(screen.getByText('Mutual Fund').closest('button')!.getAttribute('aria-pressed')).toBe('true');
  });
  it('Continue and Cancel call their handlers', () => {
    const onContinue = vi.fn(), onCancel = vi.fn(); draw({ chosen: 'a', onContinue, onCancel });
    fireEvent.click(screen.getByRole('button', { name: /^Continue/ })); fireEvent.click(screen.getByRole('button', { name: 'Cancel' })); expect(onContinue).toHaveBeenCalledTimes(1); expect(onCancel).toHaveBeenCalledTimes(1);
  });
  it('an empty list shows the empty state with Cancel only (no Continue, nothing to take action on)', () => {
    draw({ items: [] }); expect(screen.getByText('No recommendation available')).toBeTruthy(); expect(screen.queryByRole('button', { name: /^Continue/ })).toBeNull(); expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });
  it('a failed engine shows the error state with Retry; a selection error shows an alert', () => {
    const onRetry = vi.fn(); draw({ failed: true, onRetry }); expect(screen.getByRole('alert').textContent).toContain('could not be loaded'); fireEvent.click(screen.getByRole('button', { name: /retry/i })); expect(onRetry).toHaveBeenCalled(); cleanup();
    draw({ error: 'Refresh the balance first.' }); expect(screen.getByRole('alert').textContent).toContain('Refresh the balance first.');
  });
});
