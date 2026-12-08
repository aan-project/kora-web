// Shared by the opportunity-detail tests: renders the detail the way the golden was captured (role + session name, language, scenario flags, tab, left-panel tab, decision-bar state;
// activity history = seeded demo history without scenario flags).
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { createHomeData } from '../../../src/domain/home/data';
import { lgHistFor, lgSeed, type LogEnv } from '../../../src/domain/log';
import { inScope } from '../../../src/domain/roles/access';
import type { RoleKey } from '../../../src/domain/roles/roles';
import { rxFor, RXW_DEF, type RxEnv } from '../../../src/domain/rx';
import { detailFlags, detailPerms, OppDetailView } from '../../../src/features/opportunities/OppDetailView';
import { DetailBranch } from '../../../src/features/opportunities/OppDetailPage';

import { protoCan, protoHas } from './protoPerms';
export const NAMES: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan', apr: 'Siti Nurhaliza', aud: 'Bambang Hartono' };
export interface DetailCase { name: string; oid: string; role: string; lang: string; fx: string[]; tab: string; lt: string; bar: boolean }
const noop = () => undefined;

export function renderDetailCase(c: DetailCase, over: { onTab?: (v: string) => void } = {}): string {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang }));
  const HD = createHomeData(), D = HD.seed, role = c.role as RoleKey, on = (f: string) => c.fx.includes(f), lang = c.lang as 'en' | 'id';
  const fx = detailFlags(on), o = D.OPPS.find((z) => z.id === c.oid)!;
  const rxEnv: RxEnv = { lang, flags: fx.rx, weights: RXW_DEF, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS };
  const logEnv: LogEnv = { lang, opps: D.OPPS, acts: D.ACTS, customers: D.CUS, rx: { ...rxEnv, flags: {} } };
  const hist = lgHistFor('opp', o.id, lgSeed(logEnv), D.OPPS, D.ACTS);
  const shown = inScope(role, o.rm, NAMES[c.role]!, { noteam: on('noteam') });
  const view = shown ? <OppDetailView o={o} data={D} catalog={HD.catalog} rxsel={HD.rxsel} R={rxFor(o, rxEnv)} fx={fx} perms={{ ...detailPerms(role, fx.actdeny, ''), take: protoHas(role, 'opp.take'), canTake: protoCan(role, 'opp.take', { actdeny: fx.actdeny }) }} tab={c.tab} lt={c.lt} barOpen={c.bar} hist={hist} logEnv={logEnv}
    actions={{ onTab: over.onTab ?? noop }} recBody={null} /> : null;
  return renderToStaticMarkup(<PrefsProvider><DetailBranch id={c.oid} role={role} status="ok" err="" found shown={shown} view={view} /></PrefsProvider>);
}
