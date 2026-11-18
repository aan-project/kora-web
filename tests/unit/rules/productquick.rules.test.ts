// Rule guard PD-16 (owner 2026-11-18): the name or label of a product shows a quick view on hover, like the name of a user (UN-01) and of a customer (UN-02). Regression, see the register (Regresi, PD-16r):
// the quick view is a new component (ProductName and the product card) that the owner has not approved yet (CLAUDE.md, rule PR-04), so the rule has no code to test.
import { describe, it } from 'vitest';

describe('Product name quick view (PD-16)', () => {
  it.todo('[PD-16] a product name or label is the trigger of the product card: hover after a short delay, keyboard focus and tap, a non-modal card with logo, name, asset class, issuer, risk and the link to the product detail');
});
