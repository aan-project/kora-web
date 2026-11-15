// KanbanCard with onOpen: the whole card is the View action (stretched title button, no nested interactive); Take Action and More do not trigger it.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { KanbanCard } from '../../src/design-system/components/KanbanCard';

afterEach(cleanup);
const card = (p: { onOpen?: () => void; onTake?: () => void; onMore?: () => void } = {}) => render(
  <KanbanCard id="o1" title="PT Maju" desc="Dormant account" priority={<b>High</b>} due="in 2d" owner="Andi" onOpen={p.onOpen}
    actions={<button type="button" onClick={p.onTake}>Take Action</button>} menu={<button type="button" aria-label="More actions" onClick={p.onMore}>more</button>} />);

describe('KanbanCard onOpen', () => {
  it('the title is a real button named after the card (no role=button on the card itself: nested interactive), and clicking it opens once', () => {
    const onOpen = vi.fn(); const { container } = card({ onOpen });
    const a = container.querySelector('article')!, b = screen.getByRole('button', { name: 'PT Maju' });
    expect(a.getAttribute('role')).toBeNull(); expect(a.getAttribute('tabindex')).toBeNull(); expect(b.className).toBe('kbt-b'); expect(b.closest('h3')).toBeTruthy();
    fireEvent.click(b); expect(onOpen).toHaveBeenCalledTimes(1);
    expect(a.querySelectorAll('[role="button"] button, [role="button"] a').length).toBe(0);
  });
  it('the cover rule makes the whole card the click target, and Take Action / More sit above it', () => {
    const css = readFileSync('src/design-system/styles/53-opportunity-kanban.css', 'utf8');
    expect(css).toContain('.kbt-b::after{content:"";position:absolute;inset:0;'); expect(css).toContain('.kbk-o{position:relative;cursor:pointer;');
    expect(css).toContain('.kbk-o .kba,.kbk-o .kbmn{position:relative;z-index:1}'); expect(css).toContain('.kbt-b:focus-visible::after{outline:2px solid var(--color-border-brand-strong)');
  });
  it('Take Action and the More menu keep their own behaviour and never open the card', () => {
    const onOpen = vi.fn(), onTake = vi.fn(), onMore = vi.fn(); card({ onOpen, onTake, onMore });
    fireEvent.click(screen.getByText('Take Action')); fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    expect(onTake).toHaveBeenCalledTimes(1); expect(onMore).toHaveBeenCalledTimes(1); expect(onOpen).not.toHaveBeenCalled();
  });
  it('Enter and Space on the title open it; Enter on an inner button does not', async () => {
    const onOpen = vi.fn(), onTake = vi.fn(); card({ onOpen, onTake });
    const u = userEvent.setup(); screen.getByRole('button', { name: 'PT Maju' }).focus();
    await u.keyboard('{Enter}'); await u.keyboard(' '); expect(onOpen).toHaveBeenCalledTimes(2);
    screen.getByText('Take Action').focus(); await u.keyboard('{Enter}');
    expect(onTake).toHaveBeenCalledTimes(1); expect(onOpen).toHaveBeenCalledTimes(2);
  });
  it('without onOpen it is a plain article (plain title, no pointer class)', () => {
    const { container } = card(); const a = container.querySelector('article')!;
    expect(a.className).toBe('kbk'); expect(container.querySelector('.kbt-b')).toBeNull(); expect(container.querySelector('h3')!.textContent).toBe('PT Maju');
  });
});
