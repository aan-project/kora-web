// Visual snapshot tolerance (rule VR-01, owner decision 2026-10-24). One place for every toHaveScreenshot of the visual spec.
// 1.76 lesson: with 0.003 an unstyled SegmentedControl and a faint 718x892 shape stayed inside the tolerance. 0.001 of a 1440x900 page is ~1,300 pixels.
// 1.81 lesson (rule VR-04): the pixel `threshold` 0.2 let the light sign-in gradient change from cyan to navy pass (`login-desktop-light` kept passing), so the login screen
// uses 0.1 (the form pages did not hold, see RELAXED_FLAKY); every other snapshot keeps 0.2 (a stricter value fails on the anti-aliasing of text edges, for example `avatar-menu-desktop-dark`).
export const VISUAL_TOL = { maxDiffPixelRatio: 0.001, threshold: 0.2 } as const;
export const STRICT_TOL = { maxDiffPixelRatio: 0.001, threshold: 0.1 } as const;
/** Snapshots with the stricter pixel threshold: the sign-in screen and the pages whose main content is a form (Branding, Design page forms and selection controls). */
export const STRICT_SNAPSHOTS = /^(login|branding|design-forms|design-selection)-/;   // the candidates; RELAXED_FLAKY removes the ones that did not hold at 0.1
/** Pages that proved flaky at 0.1 (each variant failed in some run of 5 to 6 repeated runs, on the anti-aliasing of text edges): all their variants are back at 0.2 (rule VR-04); never a reason to update a baseline. */
export const RELAXED_FLAKY = /^(branding|design-forms|design-selection)-/;
export const RELAXED_WHY = 'branding-* failed in 3 of 11 runs at 0.1 (phone dark, desktop light, phone light) and design-forms-* in 3 of 11 (desktop light, phone dark, phone light), design-selection-* in 1 full e2e run (desktop dark): text edges of long forms (1.82)';
export const tol = (name: string) => (STRICT_SNAPSHOTS.test(name) && !RELAXED_FLAKY.test(name) ? STRICT_TOL : VISUAL_TOL);
