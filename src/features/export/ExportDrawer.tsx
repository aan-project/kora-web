// The Export drawer (prototype expDrawer, redesigned on 2026-11-08, rules EX-01 to EX-07): one drawer for every list, detail, Analytics and Reports export, on one screen:
// Rows, Data to send, File type (one or more pills, one file each), Export option (Download file | Send via email, the .seg Segmented buttons) and, for email, Recipients (suggestions after 3 characters), Subject and Message. Presentational: the request, the list context and the actions come in as props.
import { DotText } from '../../design-system/components/DotText';
import { useMemo, useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Button } from '../../design-system/components/Button';
import { DetailRow, GroupTitle } from '../../design-system/components/Card';
import { Chip } from '../../design-system/components/Chip';
import { Select, Switch, TagInput, type TagSuggestion, RadioGroup } from '../../design-system/components/Controls';
import { Drawer } from '../../design-system/components/Drawer';
import { FieldLabel, Input, Textarea } from '../../design-system/components/Field';
import { Icon } from '../../design-system/components/Icon';
import { AlertAction } from '../../design-system/components/States';
import { dataAsOf } from '../../domain/analytics/perf.ts';
import { isEmail, maskNik, MIN_CHARS, recipientDirectory, searchRecipients, type ExpRecipient } from '../../domain/export/recipients.ts';
import { expFields, expFmtOff, expFmts, expIssues, expScopes, expSecs, type ExpCtx, type ExpReq, type RepSecs } from '../../domain/export/model.ts';
import { can, roleHas } from '../../domain/roles/access.ts';
import { scOn } from '../../scenarios/model';
import { fill } from '../../i18n/fill.ts';
import { ExportColumnsDrawer } from './ExportColumnsDrawer';

export interface ExportActions {
  onName(v: string): void; onFile(v: string): void; onScope(v: string): void; onFmt(v: string): void; onFmts(v: string[]): void; onVia(v: 'download' | 'email'): void; onTo(v: ExpRecipient[]): void; onSubject(v: string): void; onBody(v: string): void; onCol(k: string, on: boolean): void; onColsSet(c: ReadonlySet<string>): void; onSec(k: string, on: boolean): void; onSecs(keys: string[]): void; onMode(m: 'summary' | 'detailed'): void; onRel(): void;
  onRmPerm(): void; onFmtFix(): void; onHeal(x: string): void; onRun(): void; onAgain(): void; onEdit(): void; onClose(): void;
}
export interface ExportDrawerProps { E: ExpReq; ctx: ExpCtx; rep?: RepSecs; actions: ExportActions }
const ERRS: Record<string, string> = { gen: 'ex.e.gen', empty: 'ex.e.empty' };
/** the order of the file type pills */
const FMT_ORDER = ['xlsx', 'csv', 'pdf', 'json'] as const;

export function ExportDrawer({ E, ctx, rep, actions: A }: ExportDrawerProps) {
  const { t } = usePrefs(), { env } = ctx, role = env.role, on = (fx: string) => scOn(env.active, 'export', fx), [colsOpen, setColsOpen] = useState(false), [fd, setFd] = useState(false), [dm, setDm] = useState<'all' | 'sel' | null>(null);
  const dir = useMemo(() => recipientDirectory(env), [env]);
  if (E.done) {
    const d = E.done, fl = d.files ?? [d.file];
    return (
      <Drawer title={t('ex.title')} size="md" closeLabel="Close" onClose={A.onClose}
        footer={<><Button label={t('take.close')} type="transparent" intent="neutral" onClick={A.onClose} /><span style={{ marginRight: 'auto' }} /><Button label={t('ex.edit')} icon="tune" type="outlined" intent="neutral" onClick={A.onEdit} />{d.to ? null : <Button label={t('ex.again')} icon="file_download" onClick={A.onAgain} />}</>}>
        <div className="state ok s-md" role="status"><Icon name="check_circle" /><h3>{t(d.to ? 'ex.h.sentT' : 'ex.doneT')}</h3><p className="mut"><DotText>{d.to ? fill(t('ex.h.sentD'), { n: fl.length, to: d.to.join(', ') }) : fill(t('ex.doneD'), { f: fl.join(', '), s: (d.bytes / 1024).toFixed(1), n: d.n })}</DotText></p></div>
        <div className="pv box"><DetailRow label={t('ex.file')}>{fl.join(', ')}</DetailRow><DetailRow label={t('ex.records')}><span className="fw6">{d.n}</span></DetailRow><DetailRow label={t('ex.fmt')}>{E.fmts.map((f) => t('ex.fmts.' + f)).join(', ')}</DetailRow><DetailRow label={t('ex.d.size')}>{(d.bytes / 1024).toFixed(1)} KB</DetailRow>{d.to ? <DetailRow label={t('ex.h.to')}>{d.to.join(', ')}</DetailRow> : null}</div>
        <p className="mut">{t(d.to ? 'ex.h.sentNote' : 'ex.local')}</p>
      </Drawer>);
  }
  const F = expFields(env, E), SC2 = expSecs(env, E, rep), I = expIssues(E, ctx, rep), sh = E.touched, asof = dataAsOf(env), scopes = expScopes(E, ctx);
  const selF = F.filter((f) => E.cols.has(f.k) && f.ok), nOk = F.filter((f) => f.ok).length, mail = E.via === 'email', nFiles = E.fmts.length;
  const mode = dm ?? (selF.length === nOk ? 'all' : 'sel');
  const alerts = (
    <>
      {E.err ? <Alert intent="danger" text={t(ERRS[E.err] || 'ex.e.gen')} extra={<AlertAction k="state.retry" onClick={A.onRun as never} />} /> : null}
      {on('expstale') ? <Alert intent="warning" text={fill(t('ex.stale'), { d: asof })} extra={<AlertAction k="det.refresh" onClick={(() => A.onHeal('ex-stale')) as never} />} /> : null}
      {I.empty ? <Alert intent="warning" text={t('ex.e.none')} extra={on('expempty') ? <AlertAction k="det.refresh" onClick={(() => A.onHeal('ex-empty')) as never} /> : undefined} /> : null}
      {I.perm ? <Alert intent="danger" text={fill(t('ex.e.perm'), { f: I.perm.join(', ') })} extra={<Button label={t('ex.rmperm')} type="transparent" intent="neutral" size="sm" onClick={A.onRmPerm} />} /> : null}
      {I.fmt ? <Alert intent="danger" text={t('ex.e.fmt')} extra={<Button label={t('ex.pickfmt')} type="transparent" intent="neutral" size="sm" onClick={A.onFmtFix} />} /> : null}
    </>);
  const kindLabel = (k: ExpRecipient['kind']) => t(k === 'staff' ? 'ex.h.tag.staff' : k === 'customer' ? 'ex.h.tag.cus' : 'ex.h.tag.ext');
  const toSug = (r: ExpRecipient): TagSuggestion => ({ id: r.id, label: r.name, sub: r.nik ? `${r.email} · NIK ${maskNik(r.nik)}` : r.email, tag: kindLabel(r.kind), picture: r.kind === 'staff', group: t(r.kind === 'staff' ? 'ex.h.grp.staff' : 'ex.h.grp.cus') });
  const known = new Map([...dir, ...E.to].map((r) => [r.id, r] as const));
  const fmtOpts = FMT_ORDER.filter((f) => expFmts(E).includes(f));
  const pickFmt = (f: string) => { setFd(true); A.onFmts(E.fmts.includes(f as never) ? E.fmts.filter((x) => x !== f) : [...E.fmts, f].sort((a, b) => FMT_ORDER.indexOf(a as never) - FMT_ORDER.indexOf(b as never))); };
  const goLabel = E.busy ? t('ex.busy') : t(mail ? 'ex.h.send' : 'ex.h.go');
  const footer = (
    <>
      <Button label={t('take.close')} type="transparent" intent="neutral" onClick={A.onClose} /><span style={{ marginRight: 'auto' }} />
      <Button label={goLabel} icon={mail ? 'send' : 'file_download'} disabled={E.busy || !can(role, 'export', env.flags)} onClick={A.onRun} />
    </>);
  return (
    <>
      <Drawer title={t('ex.title')} size="md" closeLabel="Close" onClose={A.onClose} footer={footer}>
        {alerts}
        <Select id="ex-scope" label={t('ex.h.rows')} opts={scopes.map((s) => [s[0], `${t('ex.sc1.' + s[0] + '.t')} · ${fill(t(s[1] === 1 ? 'ex.h.nRow1' : 'ex.h.nRows'), { n: s[1] })}`] as const)} val={E.scope} dis={scopes.length < 2} aria={t('ex.h.rows')} hint={`${ctx.filt} · ${t('ex.asof')}: ${asof}`} onChange={A.onScope} />
        {F.length ? (
          <div className="sec">
            <Select id="ex-data" label={t('ex.h.data')} opts={[['all', fill(t('ex.h.data.all'), { n: nOk })], ['sel', fill(t('ex.h.data.sel'), { a: selF.length, b: nOk })]]} val={mode} aria={t('ex.h.data')}
              onChange={(v) => { setDm(v as 'all' | 'sel'); if (v === 'all') A.onColsSet(new Set(F.filter((f) => f.ok).map((f) => f.k))); else setColsOpen(true); }} />
            {mode === 'sel' ? <div><Button label={t('ex.cols.pick')} icon="view_column" type="outlined" intent="neutral" size="sm" onClick={() => setColsOpen(true)} /></div> : null}
            {sh && I.cols ? <span className="hlp">{t('ex.v.cols')}</span> : null}
          </div>) : null}
        {SC2.length && (E.kind === 'opp' || E.kind === 'c360') ? (() => {
          // 2.53 (rule EX-08): the level is a field of chips (one of two), the sections are a multi-select of what the level offers
          const avail = SC2.filter((s) => s.ok && (E.mode === 'detailed' || !s.det)), locked = SC2.filter((s) => !s.ok);
          return (
            <>
              <div className="fld" role="group" aria-labelledby="ex-lvl-l">
                <label id="ex-lvl-l"><FieldLabel label={t('ex.mode')} req /></label>
                <div className="rw" style={{ gap: '8px' }}>{(['summary', 'detailed'] as const).map((m) => <Chip key={m} label={t('ex.mode.' + m)} selected={E.mode === m} onClick={() => A.onMode(m)} />)}</div>
                <span className="mut">{t('ex.modeD')}</span>
              </div>
              <div className="fld" role="group" aria-labelledby="ex-secs-l">
                <label id="ex-secs-l"><FieldLabel label={t('ex.secs')} req /></label>
                <div className="rw" style={{ gap: '8px' }}>
                  {avail.map((s) => <Chip key={s.k} label={s.l} selected={!!E.secs?.has(s.k)} onClick={() => A.onSec(s.k, !E.secs?.has(s.k))} />)}
                  {locked.map((s) => <Chip key={s.k} label={s.l} disabled />)}
                </div>
                {sh && I.secs ? <span className="hlp">{t('ex.v.secs')}</span> : null}
              </div>
              {locked.map((s) => <p className="mut" key={s.k}><Icon name="lock" /> <DotText>{s.l} · {s.why}</DotText></p>)}
            </>);
        })() : SC2.length ? (
          <div className="sec"><GroupTitle text={t('ex.secs')} />
            {E.kind === 'opp' || E.kind === 'c360' ? <RadioGroup name="exmode" label={t('ex.secs')} hideLabel val={E.mode} opts={(['summary', 'detailed'] as const).map((m) => [m, t('ex.mode.' + m)] as const)} onChange={(v) => A.onMode(v as 'summary' | 'detailed')} /> : null}
            {SC2.map((s) => {
              const o = !!E.secs?.has(s.k) && s.ok && (E.mode === 'detailed' || !s.det);
              return <div className="chk" key={s.k}><Switch id={'exsec-' + s.k} label={s.l} checked={o} dis={!s.ok || (E.mode === 'summary' && !!s.det)} onChange={(v) => A.onSec(s.k, v)} />{s.ok ? null : <span className="mut"><Icon name="lock" /> {s.why}</span>}</div>;
            })}
            {sh && I.secs ? <span className="hlp">{t('ex.v.secs')}</span> : null}
          </div>) : null}
        <div className="fld" role="group" aria-labelledby="ex-fmt-l">
          <label id="ex-fmt-l"><FieldLabel label={t('ex.h.fmt')} req /></label>
          <div className="rw" style={{ gap: '8px' }}>{fmtOpts.map((f) => { const off = expFmtOff(env, f); return <Chip key={f} label={`${t('ex.fmts.' + f)} (.${f})`} selected={E.fmts.includes(f)} disabled={off} onClick={() => pickFmt(f)} />; })}</div>
          {I.nofmt && (sh || fd) ? <span className="hlp">{t('ex.h.v.fmt')}</span> : null}
        </div>
        <Input id="ex-file" req label={t('ex.file')} val={E.file} suf={nFiles === 1 ? '.' + E.fmts[0] : undefined} err={(sh || on('expname')) && I.file ? t('ex.v.file') : ''} inputProps={{ maxLength: 100 }} onChange={A.onFile} />
        {(sh || on('expname')) && I.file ? <p className="mut">{fill(t('ex.fileOut'), { f: (E.file || '—') + (nFiles === 1 ? '.' + E.fmts[0] : '') })}</p> : null}
        {E.fmts.includes('csv') && (SC2.length || E.related) ? <p className="mut">{t(E.kind === 'an' || E.kind === 'rep' ? 'ex.csvKpi' : 'ex.csvOne')}</p> : null}
        {E.kind === 'opps' && roleHas(role, 'rx.view') && E.fmts.some((f) => f !== 'csv') ? <div className="sec"><span className="fw6">{t('ex.relRow.t')}</span><Switch id="ex-rel" label={t('ex.relOn')} checked={E.related} onChange={() => A.onRel()} /><span className="mut">{t('ex.relRow.d')}</span></div> : null}
        <div className="fld" role="group" aria-labelledby="ex-via-l">
          <label id="ex-via-l"><FieldLabel label={t('ex.h.opt')} /></label>
          <div className="seg">
            {([['download', 'file_download', 'ex.h.dl'], ['email', 'mail_outline', 'ex.h.em']] as const).map(([v, ic, k]) => <Button key={v} label={t(k)} icon={ic} type={E.via === v ? 'soft' : 'outlined'} intent={E.via === v ? 'brand' : 'neutral'} pressed={E.via === v} onClick={() => A.onVia(v)} />)}
          </div>
        </div>
        {mail ? (
          <>
            <TagInput id="ex-to" label={t('ex.h.to')} req ph={t('ex.h.toPh')} sel={E.to.map(toSug)} min={MIN_CHARS}
              suggest={(q) => searchRecipients(dir, q, E.to).map(toSug)} free={(raw) => (isEmail(raw) ? { id: raw.trim().toLowerCase(), label: raw.trim().toLowerCase(), tag: t('ex.h.tag.ext') } : null)}
              onSel={(l) => A.onTo(l.map((x) => known.get(x.id) ?? { id: x.id, name: x.label, email: x.id, nik: '', kind: 'external' as const }))}
              hint={t('ex.h.toHint')} keep={fill(t('ex.h.keep'), { n: MIN_CHARS })} none={t('ex.h.none')} err={sh && I.to ? t('ex.h.v.to') : ''} />
            <Input id="ex-subject" req label={t('ex.h.subject')} val={E.subject} err={sh && I.subject ? t('v.req') : ''} inputProps={{ maxLength: 120 }} onChange={A.onSubject} />
            <Textarea id="ex-body" label={t('ex.h.msg')} opt val={E.body} onChange={A.onBody} />
            <p className="mut">{fill(t('ex.h.msgHint'), { n: nFiles })}</p>
          </>) : null}
      </Drawer>
      {colsOpen ? <ExportColumnsDrawer kind={E.kind} fields={F} cols={E.cols} onSet={A.onColsSet} onClose={() => setColsOpen(false)} /> : null}
    </>);
}
