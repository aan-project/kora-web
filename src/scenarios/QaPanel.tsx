// QA ("Negative Scenarios") button and drawer (prototype qaBtn() / qaLayer()). Prototype demonstration tooling, not a product feature.
// Markup parity: baseline/golden/qa-panel.json. The drawer is presentational (QaPanelView) so it can be compared with the golden directly.
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { usePrefs } from '../app/providers/PrefsProvider';
import { useSession } from '../app/providers/SessionProvider';
import { Badge } from '../design-system/components/Badge';
import { Button } from '../design-system/components/Button';
import { DetailRow } from '../design-system/components/Card';
import { Drawer } from '../design-system/components/Drawer';
import { EmptyState } from '../design-system/components/States';
import { fill } from '../i18n/fill';
import { SC_GROUPS, SEV_INTENT, scenariosOf, type Active } from './model';
import { SCM_ALL as SCM, SCT_ALL as SCT } from './registryAll';
import { useScenarioOptional, type ScenarioApi } from './ScenarioProvider';
import { screenIdOf } from './screenId';
import { Chip } from '../design-system/components/Chip';

export type QaWhere = 'hd' | 'fl' | 'lg';

/** Presentational opener: `n` is the number of active scenarios. */
export function QaButtonView({ where, n, onOpen }: { where: QaWhere; n: number; onOpen?: () => void }) {
  const { t } = usePrefs();
  const lbl = t('qa.btn') + (n ? ' · ' + fill(t('qa.activeN'), { n }) : '');
  return (
    <div className={`qa qa-${where}`}>
      <Button icon="bug_report" type={where === 'hd' ? 'transparent' : 'outlined'} intent="neutral" aria={t('qa.btn') + (n ? ' (' + n + ')' : '')} title={lbl} cls="qab" testid={`qa-open-${where}`} onClick={onOpen} />
      {n ? <Chip label={n > 9 ? '9+' : String(n)} selected hidden /> : null}
    </div>
  );
}

/** Header (`hd`), floating (`fl`, shown while a feature drawer is open) and login-corner (`lg`) opener. Renders nothing where no ScenarioProvider is mounted. */
export function QaButton({ where }: { where: QaWhere }) {
  const sc = useScenarioOptional();
  if (!sc) return null;
  return <QaButtonView where={where} n={sc.active.size} onOpen={sc.openPanel} />;
}

export interface QaPanelViewProps { scr: string | null; active: Active; still: boolean; onClose: () => void; onOn: (id: string) => void; onOff: (id: string) => void; onAll: () => void }

export function QaPanelView({ scr, active, still, onClose, onOn, onOff, onAll }: QaPanelViewProps) {
  const { t, prefs } = usePrefs();
  const list = scenariosOf(scr);
  const nAct = list.filter((x) => active.has(x[0])).length;
  const card = (id: string) => {
    const tx = SCT[prefs.lang][id]!, m = SCM[id]!, on = active.has(id);
    return (
      <section className="card" key={id} data-testid={'sc-' + id}>
        <div className="ch"><h2>{tx[0]}</h2><div className="rw"><Badge label={t('sev.' + m.sv)} intent={SEV_INTENT[m.sv]} noIcon what={t('bdg.w.sev')} />{on ? <Badge label={t('qa.active')} intent="purple" noIcon what={t('bdg.w.qaAct')} /> : null}</div></div>
        <div className="cb"><p>{tx[1]}</p>
          <DetailRow label={t('qa.component')}>{t(m.cmp)}</DetailRow><DetailRow label={t('qa.trigger')}>{t('trg.' + m.trg)}</DetailRow><DetailRow label={t('qa.expected')}>{tx[2]}</DetailRow><DetailRow label={t('qa.recovery')}>{t('rec.' + m.rec)}</DetailRow>
          <div>{on ? <Button label={t('qa.restore')} type="outlined" intent="neutral" testid={'sc-off-' + id} onClick={() => onOff(id)} /> : <Button label={t('qa.sim')} type="soft" intent="warning" testid={'sc-on-' + id} onClick={() => onOn(id)} />}</div>
        </div>
      </section>
    );
  };
  return (
    <Drawer title={t('qa.title')} size="md" cls="qa-h" id="qadrawer" layer={'l2' + (still ? ' still' : '')} closeLabel="Close" onClose={onClose}
      footer={scr ? <><Button label={t('qa.restoreAll')} type="transparent" intent="neutral" disabled={!active.size} testid="sc-all" onClick={onAll} /><Button label={t('take.close')} onClick={onClose} /></> : null}>
      <div className="rw"><Badge label={t('qa.label')} intent="warning" noIcon what={t('bdg.w.qaLabel')} />{scr ? <span className="mut">{t('scr.' + scr)}</span> : null}{nAct ? <Chip label={fill(t('qa.activeN'), { n: nAct })} selected /> : null}</div>
      {scr ? (
        <>
          <p className="mut">{t('qa.hint')}</p>
          {SC_GROUPS.map((g) => {
            const xs = list.filter((x) => SCM[x[0]]!.g === g);
            return xs.length ? <div className="sec" key={g}><div className="grp"><span className="fw6">{t('grp.' + g)}</span><Chip label={String(xs.length)} /></div>{xs.map((x) => card(x[0]))}</div> : null;
          })}
        </>
      ) : <EmptyState title={t('qa.select')} desc={t('qa.none')} icon="bug_report" size="md" />}
    </Drawer>
  );
}

const dec = (s: string): string => { try { return decodeURIComponent(s); } catch { return s; } };

/** Screen the panel lists, from the session, the open feature drawer and the current route. */
export function useScreenId(drawerId: string | null, hint?: string | null): string | null {
  const { signedIn } = useSession();
  const seg = useLocation().pathname.replace(/^\//, '').split('/');
  return screenIdOf({ signedIn, route: seg[0] || '', arg: dec(seg[1] || ''), sub: dec(seg[2] || ''), drawerId, hint });
}

function ConnectedPanel({ sc }: { sc: ScenarioApi }) {
  const { active, activate, restore, restoreAll, panelOpen, panelSeen, closePanel, markPanelSeen, drawerId } = sc;
  const scr = useScreenId(drawerId, sc.screenHint);
  useEffect(() => { if (panelOpen) markPanelSeen(); }, [panelOpen, markPanelSeen]);
  if (!panelOpen) return null;
  return <QaPanelView scr={scr} active={active} still={panelSeen} onClose={closePanel} onOn={activate} onOff={restore} onAll={restoreAll} />;
}

/** Mounted once inside the router; shows the drawer while the panel is open. Renders nothing where no ScenarioProvider is mounted. */
export function QaPanel() {
  const sc = useScenarioOptional();
  return sc ? <ConnectedPanel sc={sc} /> : null;
}
