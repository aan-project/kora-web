// Rule guard: every tab bar scrolls sideways with the mouse (TB-34; owner 2026-11-23). A failing test here means a rule is broken: do not weaken it.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { Tabs } from '../../../src/design-system/components/Tabs';
import { allCss } from './helpers';

afterEach(cleanup);
const items = [['a', 'A'], ['b', 'B'], ['c', 'C']] as const;
const strip = (fit: boolean) => { const c = render(<Tabs items={items} active="a" />).container.querySelector('.tabs') as HTMLElement; Object.defineProperty(c, 'scrollWidth', { value: fit ? 100 : 400, configurable: true }); Object.defineProperty(c, 'clientWidth', { value: 100, configurable: true }); return c; };
describe('tab bars scroll sideways [TB-34]', () => {
  it('[TB-34] the wheel moves a tab bar that does not fit, sideways; a bar that fits is left alone', () => {
    const b = strip(false); fireEvent.wheel(b, { deltaY: 60 }); expect(b.scrollLeft).toBe(60);
    cleanup(); const f = strip(true); fireEvent.wheel(f, { deltaY: 60 }); expect(f.scrollLeft).toBe(0);
  });
  it('[TB-34] a drag with the mouse moves the bar and is not a click on the tab; a plain click still selects', () => {
    let picked = ''; const c = render(<Tabs items={items} active="a" onChange={(v) => { picked = v; }} />).container.querySelector('.tabs') as HTMLElement; Object.defineProperty(c, 'scrollWidth', { value: 400, configurable: true }); Object.defineProperty(c, 'clientWidth', { value: 100, configurable: true });
    const tab = c.querySelectorAll('[role="tab"]')[2] as HTMLElement;
    const pe = (type: string, init: MouseEventInit) => Object.assign(new MouseEvent(type, { bubbles: true, ...init }), { pointerType: 'mouse' });   // jsdom has no PointerEvent
    fireEvent(c, pe('pointerdown', { button: 0, clientX: 200 })); fireEvent(window, pe('pointermove', { clientX: 150 })); expect(c.scrollLeft).toBe(50); expect(c.className).toContain('drag'); fireEvent(window, pe('pointerup', {})); fireEvent.click(tab); expect(picked).toBe('');
    fireEvent.click(tab); expect(picked).toBe('c');
  });
  it('[TB-34] the tab bar scrolls by the CSS too (overflow-x auto) and shows a grabbing cursor while it is dragged', () => {
    const css = allCss(); expect(css).toContain('.tabs{overflow-x:auto;scrollbar-width:thin}'); expect(css).toContain('.tabs.drag{cursor:grabbing;user-select:none}');
  });
});
