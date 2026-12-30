// Rule guard: the Tile look of the stat card (WG-17). Do not change a test to make it pass: change the register first, with the owner's decision.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { StatCards } from '../../../src/design-system/components/Widgets';
import { STAT_LOOKS } from '../../../src/design-system/tokens/cardLooks';
import { allCss } from './helpers';

afterEach(cleanup);
const INTENTS = ['brand', 'info', 'success', 'warning', 'danger', 'neutral', 'purple', 'cyan'];

describe('Tile look of the stat card', () => {
  it('[WG-17] is a look of its own: icon tile, the title above the value, the change with its comparison under the value only when there is one', () => {
    expect(STAT_LOOKS.map((l) => l.id)).toContain('tile');
    const { container } = render(<PrefsProvider><StatCards variant="tile" animate={false} items={[{ intent: 'success', label: 'Return', n: '7.6%', delta: 1.4, note: 'vs last year' }, { intent: 'brand', label: 'Open', n: 24 }]} /></PrefsProvider>);
    const [a, b] = Array.from(container.querySelectorAll('.wg.wg-tile')) as HTMLElement[];
    expect(a!.firstElementChild!.classList.contains('hp-ic')).toBe(true);
    const c = a!.querySelector('.wg-c')!;
    expect(Array.from(c.children).map((e) => e.className.split(' ')[0])).toEqual(['wg-t', 'wg-v', 'wg-n']);
    expect(c.querySelector('.wg-n .dlt')).toBeTruthy(); expect(c.querySelector('.wg-n')!.textContent).toContain('vs last year');
    expect(b!.querySelector('.wg-n')).toBeNull();
  });
  it('[WG-17] every intent has its own solid tile and the card has the soft corner gradient', () => {
    const css = allCss();
    for (const i of INTENTS) expect(css, i).toContain(`.wg-tile .hp-ic.i-${i}{`);
    expect(css).toContain('.wg-tile .wg-n .dlt{height:auto;padding:0;background:none;border-radius:0}');
    expect(css).toContain('.wg.wg-tile{background-image:linear-gradient(225deg,color-mix(in srgb,var(--int-def) 16%,transparent),transparent 45%)}');
  });
});
