// The email of a briefing as it was sent (rule SH-01; a simulation: nothing leaves the device). The files are made again from the records, with the password of the email.
import { useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Button } from '../../design-system/components/Button';
import { DetailRow } from '../../design-system/components/Card';
import { CopyButton } from '../../design-system/components/CopyButton';
import { Drawer } from '../../design-system/components/Drawer';
import { makeBriefFiles, type BriefCtx, type BriefMail } from '../../domain/briefing';
import { saveBlob, useBriefLogo } from './useBriefEnv';

export function BriefMailDrawer({ mail, ctx, onClose }: { mail: BriefMail; ctx: BriefCtx; onClose: () => void }) {
  const { t } = usePrefs(), { logo, brand } = useBriefLogo(), [busy, setBusy] = useState(false), [err, setErr] = useState(false);
  const dl = async () => {
    if (busy || logo === undefined) return; setBusy(true); setErr(false);
    try { for (const f of await makeBriefFiles(mail.what, ctx, mail.cid, mail.oid, { password: mail.password, logo, brand, planned: mail.planned })) saveBlob(f.name, f.blob); } catch { setErr(true); } finally { setBusy(false); }
  };
  return (
    <Drawer title={t('bf.d.viewMail')} size="md" closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('take.close')} type="transparent" intent="neutral" onClick={onClose} /><span style={{ marginRight: 'auto' }} /><Button label={t('bf.d.dlAgain')} icon="file_download" disabled={busy || logo === undefined} onClick={dl} /></>}>
      {err ? <Alert intent="danger" text={t('bf.d.fail')} /> : null}
      <div className="pv box">
        <DetailRow label={t('bf.e.to')}><span className="rw" style={{ gap: '4px', alignItems: 'center' }}>{mail.to.join(', ')}<CopyButton value={mail.to.join(', ')} label={t('cp.email')} /></span></DetailRow>
        {mail.cc.length ? <DetailRow label={t('bf.e.cc')}><span className="rw" style={{ gap: '4px', alignItems: 'center' }}>{mail.cc.join(', ')}<CopyButton value={mail.cc.join(', ')} label={t('cp.email')} /></span></DetailRow> : null}
        <DetailRow label={t('bf.e.subjL')}><span className="fw6">{mail.subject}</span></DetailRow>
      </div>
      {mail.lines.map((x, i) => (
        <div key={i}>
          {x.h ? <span className="fw6">{x.h}</span> : null}
          {x.t ? <p className={x.h ? undefined : 'mut'}>{x.t}{x.h === t('bf.e.pwH') ? <CopyButton value={mail.password} label={t('cp.pw')} /> : null}</p> : null}
          {x.rows ? <div className="pv box">{x.rows.map(([k, v]) => <DetailRow key={k} label={k}>{v}</DetailRow>)}</div> : null}
        </div>))}
    </Drawer>);
}
