/** The prototype's fixed "today" (the first prototype: const TODAY='2026-10-03'). All demo data is relative to it, so calendar marks and presets use it too. */
export const BASE_TODAY = '2026-10-03';
/** The demo clock (rule RN-12, owner decision 2026-10-27). It stays BASE_TODAY until the daily run's "Advance 1 day" moves it; it is an exported live binding, so every importer sees the new date.
 * Only `setToday` writes it (the run state at load, the Advance and Reset commands, and the run function while it computes a business date). */
export let TODAY = BASE_TODAY;
export function setToday(d: string): void { TODAY = d; }
