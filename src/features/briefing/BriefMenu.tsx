// The Export button of Customer 360 (rule SH-01): a dropdown with the consolidated statement (latest period of WMS), the opportunity and both. A pick opens the briefing drawer.
import { useRef, useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Button } from '../../design-system/components/Button';
import { toOverlay } from '../../design-system/components/overlayHost';
import { useActionMenu } from '../../design-system/components/popoverHost';
import type { BriefWhat } from '../../domain/briefing';

export function BriefMenu({ disabled, hasOpp, onPick }: { disabled?: boolean; hasOpp: boolean; onPick: (w: BriefWhat) => void }) {
  const { t } = usePrefs(), [pos, setPos] = useState<{ top: number; right: number } | null>(null), ref = useRef<HTMLDivElement>(null);
  return (
    <>
      <Button label={t('tbl.export')} icon="file_download" type="outlined" intent="neutral" disabled={disabled} expanded={pos ? true : undefined} onClick={(e) => { if (pos) { setPos(null); return; } const r = e.currentTarget.getBoundingClientRect(); setPos({ top: r.bottom + 4, right: window.innerWidth - r.right }); }} />
      {pos ? <Menu refEl={ref} pos={pos} hasOpp={hasOpp} onPick={(w) => { setPos(null); onPick(w); }} onClose={() => setPos(null)} /> : null}
    </>);
}
function Menu({ refEl, pos, hasOpp, onPick, onClose }: { refEl: React.RefObject<HTMLDivElement>; pos: { top: number; right: number }; hasOpp: boolean; onPick: (w: BriefWhat) => void; onClose: () => void }) {
  const { t } = usePrefs();
  useActionMenu(refEl, onClose);
  return toOverlay(
    <div className="pop" role="menu" ref={refEl} aria-label={t('tbl.export')} style={{ position: 'fixed', top: pos.top, right: pos.right }}>
      <Button label={t('bf.m.stmt')} icon="account_balance" type="transparent" intent="neutral" onClick={() => onPick('stmt')} />
      <Button label={t('bf.m.opp')} icon="flag" type="transparent" intent="neutral" disabled={!hasOpp} title={hasOpp ? undefined : t('bf.m.none')} onClick={() => onPick('opp')} />
      <Button label={t('bf.m.all')} icon="folder_zip" type="transparent" intent="neutral" disabled={!hasOpp} title={hasOpp ? undefined : t('bf.m.none')} onClick={() => onPick('all')} />
    </div>);
}
