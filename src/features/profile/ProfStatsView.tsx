// The three role statistics of the profile (prototype profStats): one markup and one data source for the profile drawer and for the header of the user menu.
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useLogOptional } from '../log/LogProvider';
import { useRulesOptional } from '../rules/RulesProvider';
import { profStats } from './profStats';

/** The stats of the signed-in role, computed from the running app's data (null = the source is not available -> "—"). */
export function useProfStats(noteam?: boolean): [string, number | null][] {
  const { sess, role } = useSession();
  const app = useAppDataOptional(), rules = useRulesOptional(), lg = useLogOptional();
  return profStats({ role, sessName: sess?.name ?? null, noteam, opps: app?.data.seed.OPPS, custs: app?.data.seed.CUS, acts: app?.data.seed.ACTS, mkt: app?.data.mkt, rules: rules?.ctx(), log: lg?.all });
}

/** `inline`: spans instead of divs and no group role, for use inside a button (the user menu header, where the button already has the name). */
export function ProfStats({ stats, inline }: { stats: readonly (readonly [string, number | null])[]; inline?: boolean }) {
  const { t } = usePrefs(), Tag = inline ? 'span' : 'div';
  return (
    <Tag className="pfst" role={inline ? undefined : 'group'} aria-label={inline ? undefined : t('prof.t')}>
      {stats.map(([k, v]) => <Tag className="pfs" key={k}><span className="fw6">{v === null ? '—' : String(v)}</span><span className="mut">{t('prof.s.' + k)}</span></Tag>)}
    </Tag>
  );
}

/** Hook + markup in one: for places that only show the stats. */
export function ProfStatsBlock({ noteam, inline }: { noteam?: boolean; inline?: boolean }) { return <ProfStats stats={useProfStats(noteam)} inline={inline} />; }
