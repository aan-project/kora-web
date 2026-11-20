// The areas of a rule in a table cell (rules AR-06): two labels, then one label "N more" that opens (on hover and on focus) a medium bubble with the other areas as chips in a row; every area is one label "All". Made of the Chip and the Tooltip of the design system.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { areaName, isAllAreas } from '../../domain/areas/areas.ts';
import { Chip } from '../../design-system/components/Chip';
import { Tooltip } from '../../design-system/components/Tooltip';

export const AREA_SHOWN = 2;
export function AreaLabels({ areas }: { areas: readonly string[] }) {
  const { t } = usePrefs();
  if (isAllAreas(areas)) return <Chip label={t('sr.area.all')} selected tone="soft" />;
  const first = areas.slice(0, AREA_SHOWN), rest = areas.slice(AREA_SHOWN);
  return (
    <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center', flexWrap: 'nowrap' }} data-testid="sr-areas">
      {first.map((a) => <Chip key={a} label={areaName(a)} tone="soft" />)}
      {rest.length ? <Tooltip placement="bottom" title={t('sr.area.moreT').replace('{n}', String(rest.length))} trigger={<span tabIndex={0} data-testid="sr-areas-more"><Chip label={t('sr.area.more').replace('{n}', String(rest.length))} selected tone="soft" /></span>}>
        <span style={{ display: 'flex', flexWrap: 'wrap', gap: 8, maxWidth: 280 }}>{rest.map((a) => <Chip key={a} label={areaName(a)} tone="soft" />)}</span>
      </Tooltip> : null}
    </span>);
}
