// Pure rules of the negative-scenario engine (prototype scOn / scAny / scHeal / api timing). No React, no timers.
import { SCEN as PROTO, type ScenarioRow } from './registry';
import { SCEN_ALL as SCEN, SCM_ALL as SCM } from './registryAll';

export type Active = ReadonlySet<string>;

/** Groups in the order the panel lists them. */
export const SC_GROUPS = ['data', 'net', 'perm', 'val', 'ui', 'biz'] as const;
/** Severity → badge intent as the panel uses it. The prototype has no entry for 'medium' (3 scenarios use it), so those badges fall back to the default intent. */
export const SEV_INTENT: Readonly<Record<string, string>> = { crit: 'danger', high: 'warning', med: 'info', low: 'neutral' };

export const scOn = (active: Active, scr: string, fx: string): boolean => SCEN.some((s) => s[1] === scr && s[2] === fx && active.has(s[0]));
export const scAny = (active: Active, fx: string): boolean => SCEN.some((s) => s[2] === fx && active.has(s[0]));
export const scenariosOf = (scr: string | null): readonly ScenarioRow[] => (scr ? SCEN.filter((x) => x[1] === scr) : []);
/** The screens of the prototype's 200 scenarios (the daily run's own screen, `rules-monitoring`, is listed by `scenariosOf`). */
export const screensWithScenarios = (): string[] => [...new Set(PROTO.map((s) => s[1]))];

/** scHeal(scr): retry / refresh healing removes the active scenarios of that screen whose group is net or ui, or whose recovery is refresh or retry. */
export function scHeal(active: Active, scr: string): Set<string> {
  const next = new Set(active);
  SCEN.filter((x) => x[1] === scr && active.has(x[0]) && (['net', 'ui'].includes(SCM[x[0]]!.g) || SCM[x[0]]!.rec === 'refresh' || SCM[x[0]]!.rec === 'retry')).forEach((x) => next.delete(x[0]));
  return next;
}

export const API_FAST_MS = 600;
export const API_SLOW_MS = 3500;

/** What the fake API does for a screen, from its active effects: how long it waits and why it rejects (null = resolves). Order is the prototype's. */
export function apiPlan(fx: (effect: string) => boolean): { delay: number; reject: string | null } {
  const delay = fx('timeout') || fx('slow') ? API_SLOW_MS : API_FAST_MS;
  const reject = fx('session') ? 'session' : fx('forbidden') ? 'forbidden' : fx('timeout') ? 'timeout' : fx('unavailable') ? 'unavailable' : fx('error') || fx('roledata') ? 'error' : fx('save') ? 'save' : null;
  return { delay, reject };
}
