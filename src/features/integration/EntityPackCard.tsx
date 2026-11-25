// The card "Goal and insurance entities" of Data & Integration (rules PK-02, PK-03, PK-09, owner decision 2026-10-29): the switch of the entity pack (EN-06) and the commands of the demo rule pack R01-R20.
// Presentational, built from the design-system Card and Button and the checkbox of the governance drawer. Rendered for an Administrator only; the page decides.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Button } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { fill } from '../../i18n/fill.ts';
import { Alert } from '../../design-system/components/Alert';

export interface EntityPackActions { onSwitch(want: boolean): void; onLoad(): void; onDelete(): void }
export function EntityPackCard({ on, n, A }: { on: boolean; n: number; A: EntityPackActions }) {
  const { t } = usePrefs();
  return <Card title={t('ent.t')} body={<>
    <Alert intent="info" role="status" text={t('ent.d')} />
    <div className="sec"><label className="chk"><input id="ent-pack-sw" type="checkbox" role="switch" checked={on} onChange={(e) => A.onSwitch(e.target.checked)} />{t('ent.sw')}</label><span className="mut" role="status">{t(on ? 'ent.t.on' : 'ent.t.off')}</span></div>
    <div className="sec"><span className="fw6">{t('ent.pack.t')}</span><span className="mut">{t('ent.pack.d')}</span><span className="mut" data-testid="pack-count">{fill(t('ent.pack.n'), { n })}</span>
      <div className="rw"><Button label={t('ent.pack.load')} icon="playlist_add" type="outlined" intent="neutral" testid="pack-load" onClick={A.onLoad} /><Button label={t('ent.pack.del')} icon="delete_outline" type="outlined" intent="danger" testid="pack-del" disabled={!n} onClick={A.onDelete} /></div></div></>} />;
}
