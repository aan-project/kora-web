// Rule guards: the hover tooltip of the badge (BD-13; owner decision 2026-10-30). A badge says what it is for on hover and tap ("Status is Active", "Risk profile is Moderate"); it stays non-focusable (BD-10).
// A failing test is a broken rule: do not weaken it.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { Badge } from '../../../src/design-system/components/Badge';
import { CStBadge, PriBadge } from '../../../src/design-system/components/DomainBadges';
import { BADGE_MAP, badgeProps } from '../../../src/domain/badgeIcons';
import en from '../../../src/i18n/en.json';
import id from '../../../src/i18n/id.json';
import { allCss, rules } from './helpers';

afterEach(() => { cleanup(); localStorage.clear(); });
const wrap = (n: React.ReactNode) => render(<PrefsProvider>{n}</PrefsProvider>);
const tip = () => document.querySelector('[role=tooltip]');

describe('the tooltip of a badge [BD-13]', () => {
  it('[BD-13] a domain badge says what it is for: "Status is Active", "Priority is High", "Risk profile is Moderate"; nothing is in the page until the pointer is on it', async () => {
    const u = userEvent.setup(); wrap(<><CStBadge st="active" /><PriBadge pri="high" /><Badge label="Moderate" {...badgeProps('risk', 'Moderate')} /></>);
    expect(tip()).toBeNull(); expect(document.body.textContent).not.toMatch(/ is /);   // the text of the page and of a cell never carries the tooltip
    const a = screen.getByText('Active').closest('.bdg') as HTMLElement; expect(a.textContent).toBe('Active');
    await u.hover(a); expect(tip()?.textContent).toBe('Status is Active'); expect(a.getAttribute('aria-describedby')).toBe(tip()!.id);
    await u.unhover(a); await waitFor(() => expect(tip()).toBeNull());
    await u.hover(screen.getByText('High').closest('.bdg') as HTMLElement); expect(tip()?.textContent).toBe('Priority is High'); await u.unhover(screen.getByText('High').closest('.bdg') as HTMLElement);
    await u.hover(screen.getByText('Moderate').closest('.bdg') as HTMLElement); expect(tip()?.textContent).toBe('Risk profile is Moderate');
    await u.keyboard('{Escape}'); expect(tip()).toBeNull();
  });
  it('[BD-13] a fixed badge has its own sentence, `what` names what a badge outside the map shows, `tip` is the whole sentence, and a badge with no information still has one: its own label (owner 2026-11-14)', async () => {
    const u = userEvent.setup();
    wrap(<><Badge label="Owner missing" {...badgeProps('fixed', 'own.missing')} /><Badge label="Run done" intent="success" noIcon what="Daily run status" /><Badge label="Custom" intent="info" noIcon tip="Written by hand." /><Badge label="Plain" intent="info" noIcon /></>);
    await u.hover(screen.getByText('Owner missing')); expect(tip()?.textContent).toBe('No owner is assigned yet.'); await u.unhover(screen.getByText('Owner missing'));
    await u.hover(screen.getByText('Run done')); expect(tip()?.textContent).toBe('Daily run status is Run done'); await u.unhover(screen.getByText('Run done'));
    await u.hover(screen.getByText('Custom')); expect(tip()?.textContent).toBe('Written by hand.'); await u.unhover(screen.getByText('Custom'));
    await u.hover(screen.getByText('Plain')); expect(tip()?.textContent).toBe('Plain');
  });
  it('[BD-13] the tooltip follows the language: Indonesian "Status adalah Aktif"', async () => {
    localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: 'id' }));
    const u = userEvent.setup(); wrap(<CStBadge st="active" />);
    const b = document.querySelector('.bdg') as HTMLElement; await u.hover(b); expect(tip()?.textContent).toMatch(/^Status adalah /);
  });
  it('[BD-13] touch: a tap opens it, a tap outside closes it; the badge stays non-interactive (no tabindex, no role, no button)', () => {
    wrap(<><CStBadge st="active" /><p>elsewhere</p></>);
    const b = document.querySelector('.bdg') as HTMLElement;
    fireEvent.pointerDown(b, { pointerType: 'touch' }); fireEvent.click(b); expect(tip()?.textContent).toBe('Status is Active');
    fireEvent.pointerDown(screen.getByText('elsewhere'), { pointerType: 'touch' }); expect(tip()).toBeNull();
    expect(b.hasAttribute('tabindex')).toBe(false); expect(b.getAttribute('role')).toBeNull(); expect(b.querySelector('button,a,input')).toBeNull();
  });
  it('[BD-13] every domain of the central map has a name and every fixed value has a sentence, in English and Indonesian; the bubble never catches the pointer', () => {
    for (const d of Object.keys(BADGE_MAP).filter((x) => x !== 'fixed')) for (const dict of [en, id] as Record<string, string>[]) expect(dict['bdg.d.' + d], d).toBeTruthy();
    for (const k of Object.keys(BADGE_MAP.fixed)) for (const dict of [en, id] as Record<string, string>[]) expect(dict['bdg.fx.' + k], k).toBeTruthy();
    expect(rules(allCss(), '.tt-np').join(';')).toContain('pointer-events:none');
  });
});
