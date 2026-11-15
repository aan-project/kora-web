// The form that reports a problem (rules IR-02, IR-03, IR-04, IR-09). Only text: no file. A report with a CIF or an account number is not sent. After sending, only "Report sent" and the number show.
import { useRef, useState, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useLogOptional } from '../log/LogProvider';
import { Alert } from '../../design-system/components/Alert';
import { Button } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { Drawer } from '../../design-system/components/Drawer';
import { Select } from '../../design-system/components/Controls';
import { Input, Textarea } from '../../design-system/components/Field';
import { EmptyState } from '../../design-system/components/States';
import { submitIssue, scanSensitive, type IssueKind } from '../../domain/issues';
import { ROLES } from '../../domain/roles/roles';
import { fill } from '../../i18n/fill';

const KINDS: readonly IssueKind[] = ['bug', 'data', 'idea'];
const verdict = (text: string): 'cif' | 'acct' | null => { const k = scanSensitive(text).map((h) => h.kind); return k.includes('account') ? 'acct' : k.includes('cif') ? 'cif' : null; };

/** The state and the two parts of the form: `body` (the fields) and `send` (the button, which sits in the footer of the drawer or of the card, rule DR-09); `send` is null once the report was sent. */
function useIssueForm(): { body: ReactNode; send: ReactNode } {
  const { prefs, t } = usePrefs(), { sess, role } = useSession();
  const [kind, setKind] = useState<IssueKind>('bug'), [page, setPage] = useState(''), [what, setWhat] = useState(''), [expected, setExpected] = useState(''), [error, setError] = useState('');
  const [errs, setErrs] = useState<{ what?: string; expected?: string; error?: string }>({}), [store, setStore] = useState(false), [sent, setSent] = useState<string | null>(null);
  const lock = useRef(false), log = useLogOptional();
  const pages = ROLES[role].nav.filter((k) => k !== 'help');
  const reason = (v: 'cif' | 'acct' | null): string | undefined => (v ? t('ir.err.' + v) : undefined);

  const submit = () => {
    if (lock.current) return;
    const e = { what: !what.trim() ? t('ir.err.empty') : reason(verdict(what)), expected: reason(verdict(expected)), error: reason(verdict(error)) };
    setErrs(e); setStore(false);
    if (e.what || e.expected || e.error) return;
    lock.current = true;
    const r = submitIssue({ kind, what, expected, page: page ? '#/' + page : '', lastError: error, lang: prefs.lang }, { name: sess?.name ?? '', role });
    if (r.ok) { setSent(r.id); log?.write({ cat: 'biz', a: 'irsent', o: { t: 'cfg', id: 'issues' }, d: [[t('ir.th.id'), '', r.id]] }); } else { setStore(r.reason === 'storage'); lock.current = false; }
  };
  const again = () => { lock.current = false; setSent(null); setWhat(''); setExpected(''); setError(''); setErrs({}); };

  if (sent) return { send: null, body: <div role="status"><EmptyState title={t('ir.sent.t')} desc={fill(t('ir.sent.d'), { id: sent })} icon="task_alt" cta={<Button label={t('ir.again')} type="outlined" intent="neutral" onClick={again} />} /></div> };
  return {
    send: <Button label={t('ir.send')} onClick={submit} />,
    body: (
    <div className="hcq">
      <p className="mut">{t('ir.hint')}</p>
      <Select id="ir-kind" label={t('ir.kind')} val={kind} opts={KINDS.map((k) => [k, t('ir.k.' + k)] as const)} onChange={(v) => setKind(v as IssueKind)} />
      <Select id="ir-page" label={t('ir.page')} val={page} opts={[['', t('ir.p.none')], ...pages.map((k) => [k, t('nav.' + k)] as const)]} onChange={setPage} />
      <Textarea id="ir-what" label={t('ir.what')} val={what} max={1000} req err={errs.what} onChange={setWhat} />
      <Textarea id="ir-exp" label={t('ir.expected')} val={expected} max={1000} opt err={errs.expected} onChange={setExpected} />
      <Input id="ir-err" label={t('ir.error')} val={error} opt err={errs.error} onChange={setError} />
      <p className="mut">{t('ir.ctx')}</p>
      {store ? <Alert intent="danger" text={t('ir.err.store')} /> : null}
    </div>) };
}

/** The form as a card (the page `#/help/report`): the button in the footer of the card. */
export function IssueForm() { const { t } = usePrefs(), f = useIssueForm(); return <Card title={t('ir.t')} body={f.body} footer={f.send ?? undefined} />; }
/** The form as a drawer (the button "Report a problem" of the front page): the button in the footer of the drawer, not in the body (owner revision 2026-11-11, DS 2.68). */
export function IssueDrawer({ onClose }: { onClose: () => void }) { const { t } = usePrefs(), f = useIssueForm(); return <Drawer title={t('ir.t')} size="md" id="hc-report" footer={f.send ?? undefined} onClose={onClose}>{f.body}</Drawer>; }
