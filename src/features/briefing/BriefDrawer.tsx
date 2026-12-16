// The export drawer of the briefing of Customer 360 (rule SH-01): the statement of WMS, the file of the opportunity or both, as password-protected PDFs.
// The same pieces as the Export drawer (Export option, Recipients, Subject, Message); the password is shown and is also written in the email.
import { useMemo, useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Button } from '../../design-system/components/Button';
import { DetailRow } from '../../design-system/components/Card';
import { TagInput, type TagSuggestion } from '../../design-system/components/Controls';
import { Drawer } from '../../design-system/components/Drawer';
import { FieldLabel, Input, Textarea } from '../../design-system/components/Field';
import { CopyButton } from '../../design-system/components/CopyButton';
import { Icon } from '../../design-system/components/Icon';
import { addBriefMail, briefFileNames, buildBriefMail, makeBriefFiles, newPassword, statementOf, type BriefCtx, type BriefMail, type BriefWhat } from '../../domain/briefing';
import { DEMO_IDENTITIES } from '../../domain/auth/identity.ts';
import { isEmail, MIN_CHARS } from '../../domain/export/recipients.ts';
import { dfmt } from '../../domain/data/format.ts';
import { fill } from '../../i18n/fill.ts';
import { saveBlob, useBriefLogo } from './useBriefEnv';

export interface BriefDrawerProps { ctx: BriefCtx; cid: string; oid: string | null; what: BriefWhat; rm: string; onClose: () => void; onLog?: (a: 'briefexport' | 'briefsend', n: number) => void; onSent?: (m: BriefMail) => void }
interface Rcp { id: string; name: string; email: string }
const staff = (): Rcp[] => DEMO_IDENTITIES.filter((i) => i.status !== 'inactive').map((i) => ({ id: 'u:' + i.id, name: i.name, email: i.email }));

export function BriefDrawer({ ctx, cid, oid, what, rm, onClose, onLog, onSent }: BriefDrawerProps) {
  const { t } = usePrefs(), l = ctx.lang, { logo, brand } = useBriefLogo(), dir = useMemo(staff, []);
  const cu = ctx.seed.CUS.find((x) => x.id === cid), names = useMemo(() => briefFileNames(what, ctx, cid, oid), [what, ctx, cid, oid]), [pw] = useState(() => newPassword());
  const rmRcp = dir.find((r) => r.name === rm), [via, setVia] = useState<'download' | 'email'>('download'), [to, setTo] = useState<Rcp[]>(rmRcp ? [rmRcp] : []);
  const [subject, setSubject] = useState(fill(t('bf.d.subj'), { c: cu?.name ?? cid, d: dfmt(ctx.today, l) })), [body, setBody] = useState(''), [touched, setTouched] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(false);
  const [done, setDone] = useState<{ n: number; to: string[]; mail?: BriefMail } | null>(null);
  const mail = via === 'email', noStmt = what !== 'opp' && !statementOf(cid, ctx), bad = mail && (!to.length || !subject.trim());
  const toSug = (r: Rcp): TagSuggestion => ({ id: r.id, label: r.name, sub: r.email, tag: t('ex.h.tag.staff'), group: t('ex.h.grp.staff'), picture: true });
  const known = new Map([...dir, ...to].map((r) => [r.id, r] as const));
  const run = async () => {
    setTouched(true); if (busy || bad || logo === undefined) return; setBusy(true); setErr(false);
    try {
      const files = await makeBriefFiles(what, ctx, cid, oid, { password: pw, logo, brand });
      if (!mail) { for (const f of files) saveBlob(f.name, f.blob); onLog?.('briefexport', files.length); setDone({ n: files.length, to: [] }); }
      else {
        const m = buildBriefMail('export', ctx, { cid, oid, what, password: pw, files: files.map((f) => f.name), to: to.map((r) => r.email), subject: subject.trim(), body: body.trim() });
        addBriefMail(m); onLog?.('briefsend', files.length); onSent?.(m); setDone({ n: files.length, to: to.map((r) => r.email), mail: m });
      }
    } catch { setErr(true); } finally { setBusy(false); }
  };
  const pwBox = <div className="pv box"><DetailRow label={t('bf.d.pw')}><span className="rw" style={{ gap: '4px', alignItems: 'center' }}><span className="fw6">{pw}</span><CopyButton value={pw} label={t('cp.pw')} /></span></DetailRow></div>;
  if (done) {
    return (
      <Drawer title={t('tbl.export')} size="md" closeLabel="Close" onClose={onClose} footer={<><Button label={t('take.close')} type="transparent" intent="neutral" onClick={onClose} /></>}>
        <div className="state ok s-md" role="status"><Icon name="check_circle" /><h3>{t(done.to.length ? 'bf.d.sentT' : 'bf.d.doneT')}</h3><p className="mut">{done.to.length ? fill(t('bf.d.sentD'), { n: done.n, to: done.to.join(', ') }) : fill(t('bf.d.doneD'), { n: done.n })}</p></div>
        <div className="pv box"><DetailRow label={t('ex.file')}>{names.join(', ')}</DetailRow></div>
        {pwBox}
      </Drawer>);
  }
  return (
    <Drawer title={t('tbl.export')} size="md" closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('take.close')} type="transparent" intent="neutral" onClick={onClose} /><span style={{ marginRight: 'auto' }} /><Button label={busy ? t('ex.busy') : t(mail ? 'ex.h.send' : 'ex.h.go')} icon={mail ? 'send' : 'file_download'} disabled={busy || logo === undefined} onClick={run} /></>}>
      {err ? <Alert intent="danger" text={t('bf.d.fail')} /> : null}
      {noStmt ? <Alert intent="warning" text={t('bf.d.nostmt')} /> : null}
      <div className="pv box"><DetailRow label={t('bf.d.what')}>{names.join(', ')}</DetailRow><DetailRow label={t('bf.f.cust')}>{cu?.name ?? cid}</DetailRow></div>
      {pwBox}
      <p className="mut">{t('bf.d.pwN')}</p>
      <div className="fld" role="group" aria-labelledby="bf-via-l">
        <label id="bf-via-l"><FieldLabel label={t('ex.h.opt')} /></label>
        <div className="seg">{([['download', 'file_download', 'ex.h.dl'], ['email', 'mail_outline', 'ex.h.em']] as const).map(([v, ic, k]) => <Button key={v} label={t(k)} icon={ic} type={via === v ? 'soft' : 'outlined'} intent={via === v ? 'brand' : 'neutral'} pressed={via === v} onClick={() => setVia(v)} />)}</div>
      </div>
      {mail ? (
        <>
          <TagInput id="bf-to" label={t('ex.h.to')} req ph={t('ex.h.toPh')} sel={to.map(toSug)} min={MIN_CHARS}
            suggest={(q) => { const n = q.trim().toLowerCase(); return n.length < MIN_CHARS ? [] : dir.filter((r) => !to.some((x) => x.id === r.id) && (r.name.toLowerCase().includes(n) || r.email.toLowerCase().includes(n))).slice(0, 8).map(toSug); }}
            free={(raw) => (isEmail(raw) ? { id: raw.trim().toLowerCase(), label: raw.trim().toLowerCase(), tag: t('ex.h.tag.ext') } : null)}
            onSel={(ls) => setTo(ls.map((x) => known.get(x.id) ?? { id: x.id, name: x.label, email: x.id }))}
            hint={t('ex.h.toHint')} keep={fill(t('ex.h.keep'), { n: MIN_CHARS })} none={t('ex.h.none')} err={touched && !to.length ? t('ex.h.v.to') : ''} />
          <Input id="bf-subject" req label={t('ex.h.subject')} val={subject} err={touched && !subject.trim() ? t('v.req') : ''} inputProps={{ maxLength: 120 }} onChange={setSubject} />
          <Textarea id="bf-body" label={t('ex.h.msg')} opt val={body} onChange={setBody} />
          <p className="mut">{fill(t('bf.d.hint'), { n: names.length })}</p>
        </>) : null}
      <p className="mut">{t('bf.d.demo')}</p>
    </Drawer>);
}
