// Shared by the Activities list tests: renders a golden case of tools/m7_capture_actl.py (role + session name, language, scenario flags, list state, load status).
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { aBase, alist, defaultActCols, emptyActFilters, initialActList, type ActListState } from '../../../src/domain/activities';
import { createHomeData } from '../../../src/domain/home/data';
import { can, roleHas } from '../../../src/domain/roles/access';
import type { RoleKey } from '../../../src/domain/roles/roles';
import { dictionaries } from '../../../src/i18n';
import { ActListView, type ActStatus } from '../../../src/features/activities/ActListView';

import { protoCan, protoHas } from './protoPerms';
export const ACT_NAMES: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan', apr: 'Siti Nurhaliza', aud: 'Bambang Hartono' };
export interface ActCase { name: string; role: string; lang: string; fx: string[]; a: Partial<ActListState> & { sel?: unknown; pgErr?: string }; selIds: string[]; actStatus: ActStatus; err: string; html: string }
const noop = () => undefined;
export function renderActCase(c: ActCase): string {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang }));
  const HD = createHomeData(), D = HD.seed, role = c.role as RoleKey, lang = c.lang as 'en' | 'id', on = (f: string) => c.fx.includes(f), name = ACT_NAMES[c.role]!;
  const { sel: _sel, pgErr, ...patch } = c.a; void _sel;
  const A: ActListState = { ...initialActList(), ...patch, f: { ...emptyActFilters(), ...(c.a.f ?? {}) }, cols: { ...defaultActCols(), out: false, ...(c.a.cols ?? {}) }, sel: new Set(c.selIds) };
  const env = { opps: D.OPPS, customers: D.CUS, lang };
  const base = aBase(D.ACTS, role, name, { empty: on('empty') }, { noteam: on('noteam') }), all = alist(base, A, env);
  const af = { actdeny: on('actdeny') };
  const actions = new Proxy({}, { get: () => noop }) as never;
  const body = <ActListView state={A} status={c.actStatus} err={c.err} base={base} all={all} env={env} role={role} fx={{ stale: on('stale'), conflict: on('conflict'), noteam: on('noteam') }}
    perms={{ complete: roleHas(role, 'act.complete'), canComplete: can(role, 'act.complete', af), manage: protoHas(role, 'act.manage'), canManage: protoCan(role, 'act.manage', af), export: roleHas(role, 'export'), canExport: can(role, 'export', af) }}
    pgErr={pgErr ?? null} dtFail={false} rebuild={0} dtLib={null} actions={actions} />;
  const html = renderToStaticMarkup(<PrefsProvider>{body}</PrefsProvider>);
  // AO-02 (2026-12-02): on a Completed row View outcome replaces the disabled Complete of the oracle; the fold puts the oracle's button back so every other part of the row is still compared
  const vo = dictionaries[lang]['act.viewOut']!, co = dictionaries[lang]['act.complete']!;
  const from = `<button type="button" class="btn b-transparent i-brand s-md" aria-label="${vo}">${vo}</button>`;
  return html.split(from).join(roleHas(role, 'act.complete') ? `<button type="button" class="btn b-transparent i-brand s-md" aria-label="${co}" disabled>${co}</button>` : '');
}
