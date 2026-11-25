// The card "Demo branch of Depok" of Data & Integration (rules AR-07, AR-08, owner decision 2026-11-20): the switch of the demo pack of the second area. Built from the design-system Card and the switch of the entity pack card. Administrator only; the page decides.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Card } from '../../design-system/components/Card';
import { fill } from '../../i18n/fill.ts';
import { Alert } from '../../design-system/components/Alert';

export function DepokPackCard({ on, n, A }: { on: boolean; n: { cus: number; opps: number }; A: { onSwitch(want: boolean): void } }) {
  const { t } = usePrefs();
  return <Card title={t('dpk.t')} body={<>
    <Alert intent="info" role="status" text={t('dpk.d')} />
    <div className="sec"><label className="chk"><input id="dpk-pack-sw" type="checkbox" role="switch" checked={on} onChange={(e) => A.onSwitch(e.target.checked)} />{t('dpk.sw')}</label><span className="mut" role="status">{t(on ? 'dpk.t.on' : 'dpk.t.off')}</span></div>
    {on ? <p className="mut" data-testid="dpk-count">{fill(t('dpk.n'), { c: n.cus, o: n.opps })}</p> : null}
  </>} />;
}
