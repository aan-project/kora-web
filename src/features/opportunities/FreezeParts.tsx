// "Rest period" on the opportunity detail (rules FZ-03, FZ-09): a read-only fact. It says whether the days come from the master default or from the Signal rule that made the opportunity; the days
// are changed on the page Rest period (master default, Administrator) or in the rule (an Administrator publishes it; an RM or a Branch Manager sends the rule for approval).
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { useFreezeOptional } from '../../app/providers/FreezeProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { DetailItem } from '../../design-system/components/DetailList';
import type { Opportunity } from '../../domain/data/types.ts';
import { freezeOwn, qpFromRules } from '../../domain/freeze/freeze.ts';

/** The item of the opportunity card; it shows nothing when the page has no quiet-period state (static markup). */
export function FreezeFact({ o }: { o: Opportunity }) {
  const frz = useFreezeOptional(), app = useAppDataOptional(), { t } = usePrefs();
  if (!frz) return null;
  const own = freezeOwn(o, qpFromRules(app?.data.rules ?? []));
  return (
    <DetailItem label={t('fz.item')} hint={t('dl.h.rest')}>
      {own.length ? t('fz.byRule') : t('fz.default')}
      {own.length ? <div className="mut">{own.map((id) => <a key={id} href={'#/rules/' + id}>{id}</a>).reduce<React.ReactNode[]>((a, x, i) => (i ? [...a, ', ', x] : [x]), [])}</div> : null}
    </DetailItem>);
}
