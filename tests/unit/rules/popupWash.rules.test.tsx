// Rule guard: the gradient at the top of a popup (PU-01). Do not change a test to make it pass: change the register first, with the owner's decision.
import { describe, expect, it } from 'vitest';
import { allCss } from './helpers';

describe('popups', () => {
  it('[PU-01] menus, popovers, drop-down lists and quick view cards have the soft brand gradient at the top', () => {
    expect(allCss()).toContain('.pop,.fpop,.slp,.tgs,.pcx{background-image:linear-gradient(180deg,var(--color-surface-brand-subtle-1) 0,transparent 72px)}');
  });
});
