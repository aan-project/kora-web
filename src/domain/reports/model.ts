// Reports model (prototype section 13: REP_SECS, repSecOk, REP_SCOPES, repNew, repFilt, scopeLbl, repIssues, repModel, repRecord and the saved configurations / history store).
// Pure: the oracle's globals come in through `PerfEnv` (language, role, scenarios, seed, clock). Storage is in `store.ts`.
import { translate } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { scOn } from '../../scenarios/model';
import { CHS4, SEGS3 } from '../analytics/anState.ts';
import { periodOf } from '../analytics/period.ts';
import { perText, perfModel, type Model, type PerfEnv, type PerfFilter } from '../analytics/perf.ts';
import { FILE_RE } from '../export/model.ts';
import { TYPES } from '../home/rmHome.ts';
import { dAdd } from '../data/dates.ts';
import { roleHas, teamMembers } from '../roles/access.ts';

export const REP_SECS = ['exec', 'kpi', 'cmp', 'opp', 'eng', 'conv', 'rec', 'team', 'find', 'act', 'app'] as const;
export const repSecOk = (env: Pick<PerfEnv, 'role'>, k: string): boolean => k !== 'rec' || roleHas(env.role, 'rx.view');
export const REP_SCOPES: Readonly<Record<string, readonly string[]>> = { rm: ['personal'], sup: ['team', 'rm', 'seg', 'type', 'ch'], mkt: ['org', 'seg', 'type', 'ch'], adm: ['org'] };
export const repScopes = (env: Pick<PerfEnv, 'role'>): readonly string[] => REP_SCOPES[env.role] ?? [];
export { CHS4, SEGS3 };

export interface RepCfg {
  id: string; name: string; preset: string; from: string; to: string; scope: string; sv: string; seg: string; type: string; ch: string; sections: string[]; fmt: 'pdf' | 'xlsx' | 'json'; file: string; save: boolean;
  sim?: boolean; role?: string; by?: string; created?: string; updated?: string;
}
export interface RepRun { id: string; type: string; period: string; scope: string; by: string; role: string; created: string; status: string; file: string; fmt: string; bytes: number }
export interface RepPreview { cfg: RepCfg; F: PerfFilter; scopeLabel: string; gen: string }
export interface RepStore { cfgs: RepCfg[]; runs: RepRun[] }

export function repNew(env: Pick<PerfEnv, 'role'>): RepCfg {
  return { id: '', name: '', preset: 'last30', from: '', to: '', scope: repScopes(env)[0] as string, sv: '', seg: '', type: '', ch: '', sections: REP_SECS.filter((k) => repSecOk(env, k)), fmt: 'pdf', file: '', save: false };
}
export function repFilt(c: RepCfg): PerfFilter {
  const F: PerfFilter = { rm: '', seg: c.seg || '', type: c.type || '', product: '', status: '', ch: c.ch || '' };
  if (c.scope === 'rm') F.rm = c.sv;
  if (c.scope === 'seg') F.seg = c.sv;
  if (c.scope === 'type') F.type = c.sv;
  if (c.scope === 'ch') F.ch = c.sv;
  return F;
}
export function scopeLbl(env: Pick<PerfEnv, 'lang'>, c: RepCfg): string {
  const t = (k: string) => translate(env.lang, k);
  return t('rp.sc.' + c.scope) + (c.sv ? ': ' + (c.scope === 'type' ? t('type.' + c.sv) : c.scope === 'ch' ? t('ch.' + c.sv) : c.sv) : '');
}

export interface RepIssues { scope?: string; sv?: 1; ref?: string[]; per?: string; secs?: 1; file?: 1; name?: 1; block: boolean }
export function repIssues(env: PerfEnv, c: RepCfg): RepIssues {
  const t = (k: string) => translate(env.lang, k), I: RepIssues = { block: false }, role = env.role;
  if (!repScopes(env).includes(c.scope) || scOn(env.active, 'reports', 'rpscope')) I.scope = fill(t('rp.e.scope'), { s: t('rp.sc.' + (repScopes(env).includes(c.scope) ? (role === 'mkt' || role === 'adm' ? 'team' : 'org') : c.scope)) });
  if (['rm', 'seg', 'type', 'ch'].includes(c.scope) && !c.sv) I.sv = 1;
  const ref: string[] = [];
  if (c.scope === 'rm' && c.sv && !teamMembers(env.flags, env.sessName).includes(c.sv)) ref.push(fill(t('rp.ref.rm'), { v: c.sv }));
  ([['seg', SEGS3], ['type', TYPES], ['ch', CHS4]] as const).forEach(([k, L]) => {
    const v = c.scope === k ? c.sv : c[k];
    if (v && !(L as readonly string[]).includes(v)) ref.push(fill(t('rp.ref.' + k), { v }));
  });
  if (ref.length) I.ref = ref;
  const P = periodOf(c.preset, c.from, c.to);
  if (P.err) I.per = P.err;
  if (!c.sections.filter((k) => repSecOk(env, k)).length) I.secs = 1;
  if (c.file && (!FILE_RE.test(c.file) || /\.$/.test(c.file))) I.file = 1;
  if (c.save && !c.name.trim()) I.name = 1;
  I.block = !!(I.scope || I.sv || I.ref || I.per || I.secs || I.file || I.name);
  return I;
}

export const repModel = (env: PerfEnv, R: RepPreview): Model => perfModel(env, periodOf(R.cfg.preset, R.cfg.from, R.cfg.to), R.F);
export const repCfgs = (st: RepStore, role: string): RepCfg[] => st.cfgs.filter((c) => c.role === role || c.sim);
export const repRuns = (st: RepStore, role: string): RepRun[] => st.runs.filter((r) => r.role === role);

/** prototype `rp-saved` activation: one simulated saved configuration that references data that no longer exists. */
export function simCfg(env: PerfEnv, sessName: string): RepCfg {
  const sup = env.role === 'sup', mk = env.role === 'mkt', t = (k: string) => translate(env.lang, k);
  return { ...repNew(env), id: 'RCF-SIM', sim: true, name: t('rp.simName'), preset: 'prevmonth', scope: sup ? 'rm' : mk ? 'seg' : (repScopes(env)[0] as string), sv: sup ? 'Taufik Hidayat' : mk ? 'Platinum' : '', seg: sup || mk ? '' : 'Platinum', role: env.role, created: dAdd(-20), by: sessName };
}
export { perText };
