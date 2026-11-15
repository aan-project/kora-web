// Rule guard MO-08 (owner decision 2026-11-14, DS 2.94): the hover of the buttons, the option "Fluid" with the icons that grow and the chevron of the link. Do not weaken a test to make it pass.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/design-system/styles/67-motion.css', 'utf8'), G = ':root:not([data-motion="off"])';
const rule = (sel: string) => { const l = css.split('\n').find((x) => x.startsWith(G + ' ' + sel + '{')); expect(l, sel).toBeTruthy(); return l!; };

describe('Button hover (MO-08)', () => {
  it('[MO-08] each type has its own effect, made with the background: fill sweeps and grows, soft fills from below, outlined fills from below with the soft tint (int-sub), transparent wipes in over the whole border box', () => {
    expect(rule('.b-fill:not(:disabled)')).toMatch(/linear-gradient\(100deg.*background-size:300% 100%.*background-position:130% 0/); expect(rule('.b-fill:not(:disabled):hover')).toMatch(/transform:scale\(1\.02\).*background-position:-30% 0/);
    expect(rule('.b-soft:not(:disabled)')).toMatch(/background-position:bottom;background-size:100% 0%/); expect(rule('.b-soft:not(:disabled):hover')).toMatch(/background-size:100% 100%.*color:var\(--int-on\)/);
    expect(rule('.b-outlined:not(:disabled)')).toMatch(/linear-gradient\(var\(--int-sub\).*background-position:bottom;background-size:100% 0%;background-origin:border-box/); expect(rule('.b-outlined:not(:disabled):hover')).toMatch(/background-size:100% 100%\}$/);   // 2.110.0: the soft tint int-sub, the border and the text stay (owner decision 2026-11-15; it was the invert of 2.100)
    expect(rule('.b-transparent:not(:disabled)')).toMatch(/background-size:0% 100%;background-origin:border-box/);   // the tint covers the border box: the radius of the button stays whole (owner request 2026-11-15)
     expect(rule('.b-transparent:not(:disabled):hover')).toMatch(/background-color:transparent;background-size:100% 100%/);
  });
  it('[MO-08] every icon of a button grows to 1.2 with the spring easing, a link shows nothing extra on hover (no chevron, no underline), a disabled button does nothing', () => {
    expect(css).toContain('--ease-spring:cubic-bezier(.34,1.56,.64,1)');
    expect(rule('.btn .ic')).toContain('transition:transform var(--dur-slow) var(--ease-spring)'); expect(rule('.btn:not(:disabled):hover .ic')).toContain('transform:scale(1.2)');
    expect(css).not.toMatch(/\.b-link:not\(:has\(\.ic\)\)/); expect(css).not.toContain('content:"›"');   // 2.99: the chevron of the link is gone (owner 2026-11-14)
    expect(rule('.b-soft:not(:disabled)')).toContain('background-origin:border-box');   // 2.99: the soft fill covers the border, so the hover is a full block
    const hov = css.split('\n').filter((l) => l.startsWith(G) && /:hover/.test(l) && /\.(b-fill|b-soft|b-outlined|b-transparent|b-link|btn)/.test(l) && !/\.tw|\.chp/.test(l)); expect(hov.length).toBe(5);   // fill, soft, outlined, transparent, the icon
    for (const l of hov) expect(l.includes(':not(:disabled)'), l).toBe(true);
  });
  it('[MO-08] the press (.98) comes after the hover rules so it wins while pressing; the transition of the fill uses the tokens and no moving rule is outside the guard', () => {
    expect(css.indexOf('.b-fill:not(:disabled):hover{')).toBeLessThan(css.indexOf('.btn:active:not(:disabled){transform:scale(.98)}'));
    expect(rule('.btn')).toMatch(/background-size var\(--dur-slow\) var\(--ease-out\),background-position var\(--dur-slow\) var\(--ease-out\)/);
    const moving = css.split('\n').filter((l) => /animation:|transition:/.test(l) && !l.startsWith('@keyframes') && !l.startsWith(':root{') && !l.startsWith('/*')); moving.forEach((l) => expect(l.startsWith(G), l).toBe(true));
  });
  it('[MO-09] the exact values are the ones built: the sweep is 30% of --color-text-white over --dur-slow and the press stays .98 (owner decision 2026-11-15)', () => {
    expect(rule('.b-fill:not(:disabled)')).toMatch(/color-mix\(in srgb,var\(--color-text-white\) 30%,transparent\)/);
    expect(css).toContain('.btn:active:not(:disabled){transform:scale(.98)}'); expect(css).toMatch(/--dur-slow:\.32s/);
  });
});
