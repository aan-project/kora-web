// The areas of a rule in a table cell (rule AR-06): plain labels (text, not chips): the first two areas, then "N more", which opens (on hover and on focus) a medium bubble with the other areas as chips in a row; every area is the text "All". Made of the Tooltip and the Chip (the bubble only) of the design system.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { areaName, isAllAreas } from '../../domain/areas/areas.ts';
import { Chip } from '../../design-system/components/Chip';
import { Tooltip } from '../../design-system/components/Tooltip';

export const AREA_SHOWN = 2;
export function AreaLabels({ areas }: { areas: readonly string[] }) {
  const { t } = usePrefs();
  if (isAllAreas(areas)) return <span data-testid="sr-areas">{t('sr.area.all')}</span>;
  const first = areas.slice(0, AREA_SHOWN), rest = areas.slice(AREA_SHOWN), names = first.map(areaName).join(', ');
  return (
    <span data-testid="sr-areas">{names}{rest.length ? <>, <Tooltip placement="bottom" title={t('sr.area.moreT').replace('{n}', String(rest.length))} trigger={<span tabIndex={0} data-testid="sr-areas-more">{t('sr.area.more').replace('{n}', String(rest.length))}</span>}>
      <span style={{ display: 'flex', flexWrap: 'wrap', gap: 8, maxWidth: 280 }}>{rest.map((a) => <Chip key={a} label={areaName(a)} tone="soft" />)}</span>
    </Tooltip></> : null}</span>);
}
