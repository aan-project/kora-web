// Login screen (prototype loginView() + login()/lgTick/act cases demo, lgacct, lgforget, lgforgot, loginretry, pw, theme, lang).
// Uses the prototype's class names so the migrated CSS applies. The brand logo comes from Branding (LogoOnBrand). Prototype demonstration only.
import { DotText } from '../../design-system/components/DotText';
import { Avatar } from '../../design-system/components/Avatar';
import { LogoOnBrand, useLogo } from '../../design-system/components/Logo';
import { QaButton } from '../../scenarios/QaPanel';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { scOn } from '../../scenarios/model';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Alert } from '../../design-system/components/Alert';
import { Button } from '../../design-system/components/Button';
import { Drawer } from '../../design-system/components/Drawer';
import { Icon } from '../../design-system/components/Icon';
import { DEMO_PW, LG_ACCTS, decide, lgAcct, lockLeft, precheck, type LoginFlags, requestDelayMs } from '../../domain/auth/authModel';
import { readJSON, removeKey, writeJSON } from '../../lib/reactStorage';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { useVeil } from '../../app/providers/VeilProvider';
import { lgDev } from '../../domain/log';
import { useLogOptional } from '../log/LogProvider';

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));
const readLock = () => Number(readJSON<unknown>('lglock', 0, 'session')) || 0;

/** Two demo accounts can share a role (Andi Wijaya and Maya Putri are RMs): the second and later ones are told apart by the first name, and keep a test id of their own. */
const dup = (a: readonly [string, string, string]): boolean => LG_ACCTS.filter((x) => x[2] === a[2]).length > 1;
const first = (a: readonly [string, string, string]): boolean => LG_ACCTS.find((x) => x[2] === a[2]) === a;

export function LoginView() {
  const { t, prefs, brand, setPref } = usePrefs(), logo = useLogo();
  const { signIn } = useSession(), log = useLogOptional();
  const { toast } = useToast();
  const veil = useVeil();
  const sc = useScenarioOptional();
  /** Live flags of the login scenarios (prototype scOn('login', x) is read when the form is sent and again when the request answers). */
  const flagsNow = useCallback((): LoginFlags => sc ? { locked: sc.isOn('login', 'locked'), pw: sc.isOn('login', 'pw'), timeout: sc.isOn('login', 'timeout'), error: sc.isOn('login', 'error'), invalid: sc.isOn('login', 'invalid') } : {}, [sc]);
  const lgOn = (fx: string) => !!sc && scOn(sc.active, 'login', fx);
  const [u, setU] = useState('');
  const [pw, setPw] = useState('');
  const [rem, setRem] = useState(false);
  const [eu, setEu] = useState('');
  const [ep, setEp] = useState('');
  const [err, setErr] = useState('');
  const [errRetry, setErrRetry] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fails, setFails] = useState(0);
  const [lockUntil, setLockUntil] = useState<number>(readLock);
  const [now, setNow] = useState<number>(() => Date.now());
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [forgot, setForgot] = useState(false), [sso, setSso] = useState(false);
  const [edit, setEdit] = useState(false);
  const [remU, setRemU] = useState<string>(() => readJSON<string>('rem', '', 'local'));
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const lock = lockLeft(lockUntil, now);
  useEffect(() => { // prototype lgTick(): 1 s countdown while locked
    if (!lock) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [lock > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const remA = lgAcct(remU);
  const showChip = !!remU && !edit;
  const isDark = prefs.mode === 'dark';

  const submit = useCallback((uu: string, pp: string, remember: boolean) => {
    const input = { user: uu, pw: pp, lockLeftSec: lockLeft(readLock(), Date.now()), flags: flagsNow() };
    const pre = precheck(input);
    if (pre.kind === 'blocked') return;
    setU(uu.trim()); setPw(pp); setRem(remember); setErr(''); setErrRetry(false);
    setEu(pre.kind === 'invalid' && pre.user ? t('auth.req') : '');
    setEp(pre.kind === 'invalid' ? (pre.pw === 'required' ? t('auth.req') : pre.pw === 'pwFlag' ? t('lg.pw') : '') : '');
    if (pre.kind === 'invalid') return;
    setBusy(true);
    timer.current = setTimeout(() => {
      setBusy(false);
      const o = decide({ ...input, flags: flagsNow() }, fails, Date.now());
      if (o.kind === 'timeout') { setErr(t('lg.timeout')); setErrRetry(true); return; }
      if (o.kind === 'error') { setErr(t('lg.api')); setErrRetry(true); return; }
      if (o.kind === 'badpw') {
        log?.write({ cat: 'auth', a: 'loginfail', m: { x: 'lg.m.badpw' }, ok: false, who: uu.trim() || '—' });
        setFails(o.fails); setPw('');
        if (o.lockUntil !== null) { writeJSON('lglock', o.lockUntil, 'session'); setLockUntil(o.lockUntil); setNow(Date.now()); }
        setErr(t('auth.bad')); return;
      }
      setFails(0); setEdit(false);
      if (remember) { writeJSON('rem', uu.trim(), 'local'); setRemU(uu.trim()); } else { removeKey('rem', 'local'); setRemU(''); }
      const rn = t('role.' + o.acct.role + '.name');
      veil.run('veil.in', () => { signIn(o.acct, rn); log?.write({ cat: 'auth', a: 'login', m: { dev: lgDev() } }, { name: o.acct.name, role: o.acct.role }); }, () => toast(fill(t('lg.detected'), { r: rn }))); // prototype: toast after the veil
    }, requestDelayMs(input.flags));
  }, [fails, signIn, t, toast, veil, flagsNow, log]);

  const onSubmit = (e: FormEvent) => { e.preventDefault(); submit(showChip ? remU : u, pw, rem); };
  const setDemo = (user: string) => { setU(user); setPw(DEMO_PW); setEu(''); setEp(''); setErr(''); setEdit(true); };
  const steps: [string, string][] = [['lg.s1', 'sensors'], ['lg.s2', 'bolt'], ['lg.s3', 'insights']];
  const failMsg = !lock && fails > 0 && fails < 5;

  return (
    <div className="lgx"><div className="lgf">
      <section className="lga" aria-label={t('app.sub')}>
        <i className="au a1" /><i className="au a2" /><i className="au a3" />
        <div className="lga-top"><span className="lga-logo"><LogoOnBrand h={40} />{logo.ob ? null : <span className="fw6">{brand.appName}</span>}</span></div>
        <div className="lga-mid"><span className="lga-pill"><Icon name="auto_awesome" />{t('lg.pill')}</span><h2>{t('app.tagline')}</h2><p>{t('app.sub')}</p></div>
        <ol className="lga-steps">{steps.map(([k, ic], i) => <li key={k} className={`lgs s${i + 1}`}><span className="n">{i + 1}</span><Icon name={ic} /><span className="tx">{t(k)}</span></li>)}</ol>
      </section>
      <section className="lgb">
        <div className="lg-u">
          <div className="lgt" role="group" aria-label={t('hdr.lang')}>
            {([['en', 'EN', 'English'], ['id', 'ID', 'Bahasa Indonesia']] as const).map(([v, a, l]) =>
              <button key={v} type="button" aria-pressed={prefs.lang === v} title={l} lang={v} onClick={() => setPref('lang', v)}>{a}</button>)}
          </div>
          <Button icon={isDark ? 'light_mode' : 'dark_mode'} type="outlined" intent="neutral" size="sm" aria={t('hdr.theme')} testid="theme" onClick={() => setPref('mode', isDark ? 'light' : 'dark')} />
          <QaButton where="lg" />
        </div>
        <div className="lg-c">
          <div className="lg-h"><h1 data-testid="login-title">{t('auth.title')}</h1><p className="mut">{t('auth.sub')}</p></div>
          <form id="lf" noValidate onSubmit={onSubmit}>
            {lgOn('expired') && <Alert intent="info" text={t('lg.expired')} />}
            {lgOn('locked') && <Alert intent="warning" text={t('lg.locked')} />}
            {lock > 0 && <Alert intent="warning" text={fill(t('lg.cool'), { s: lock })} />}
            {err && <Alert intent="danger" text={err} extra={errRetry ? <Button label={t('state.retry')} type="transparent" intent="neutral" size="sm" testid="retry" onClick={() => submit(showChip ? remU : u, pw, rem)} /> : null} />}
            {showChip && (
              <div className="lgme"><Avatar name={remA ? remA.name : remU} variant={remA ? 'picture' : 'initials'} />
                <span className="m"><span className="fw6">{t('lg.welcome')}{remA ? ', ' + remA.name.split(' ')[0] : ''}</span><span className="mut">{remU}</span></span>
                <Button label={t('lg.notYou')} type="link" size="sm" testid="forget" onClick={() => { removeKey('rem', 'local'); setRemU(''); setU(''); setRem(false); setEdit(true); }} /></div>
            )}
            <div className={showChip ? 'lg-hide' : ''}>
              <div className="fld"><label htmlFor="u">{t('auth.user')}<span className="req" aria-hidden="true">*</span></label>
                <div className={`inp s-md${eu ? ' err' : ''}`}><Icon name="person_outline" />
                  <input id="u" type="text" value={u} autoComplete="username" aria-required="true" aria-invalid={eu ? true : undefined} onChange={(e) => setU(e.target.value)} /></div>
                {eu && <span className="hlp" id="u-d">{eu}</span>}</div>
            </div>
            <div className="fld"><label htmlFor="pw">{t('auth.pw')}<span className="req" aria-hidden="true">*</span></label>
              <div className={`inp s-md${ep ? ' err' : ''}`}><Icon name="lock" />
                <input id="pw" type={show ? 'text' : 'password'} value={pw} autoComplete="current-password" aria-required="true" aria-invalid={ep ? true : undefined}
                  onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => setCaps(e.getModifierState('CapsLock'))} onKeyUp={(e) => setCaps(e.getModifierState('CapsLock'))} />
                <Button icon={show ? 'visibility_off' : 'visibility'} type="transparent" intent="neutral" size="sm" aria={t('auth.show')} id="pwb" testid="pwb" onClick={() => setShow((v) => !v)} /></div>
              {ep && <span className="hlp" id="pw-d">{ep}</span>}</div>
            <p className="lg-caps" id="lgcaps" role="status" hidden={!caps}><Icon name="keyboard_capslock" />{t('lg.caps')}</p>
            {failMsg && <p className="lg-left" role="status"><Icon name="shield" />{fill(t('lg.tries'), { n: 5 - fails })}</p>}
            <div className="lg-row"><label className="chk"><input type="checkbox" id="rem" checked={rem} onChange={(e) => setRem(e.target.checked)} />{t('auth.remember')}</label>
              <Button label={t('lg.forgot')} type="link" size="sm" testid="forgot" onClick={() => setForgot((v) => !v)} /></div>
            {forgot && <Alert intent="info" text={t('lg.forgotD')} extra={<Button label={t('take.close')} type="transparent" intent="neutral" size="sm" onClick={() => setForgot(false)} />} />}
            <Button label={busy ? t('auth.busy') : t('auth.login')} size="lg" full btnType="submit" disabled={busy || lgOn('locked') || lock > 0} testid="submit" />
          </form>
          <div className="lg-or"><span>{t('lg.or')}</span></div>
          <Button label={t('lg.sso')} icon="login" type="outlined" intent="neutral" size="lg" full testid="sso" onClick={() => setSso(true)} />
          <Button label={t('auth.fill')} icon="badge" type="outlined" intent="neutral" size="lg" full testid="demo" onClick={() => setDemo('andi.wijaya@kora-demo.id')} />
          <div className="lg-demo"><span className="mut">{t('lg.demoOther')}</span>
            {LG_ACCTS.map((a, i) => <span key={a[0]}>{i > 0 && <span className="mut">·</span>}<Button label={t('role.' + a[2] + '.name') + (dup(a) ? ' (' + a[1].split(' ')[0] + ')' : '')} type="link" size="sm" title={a[0] + '@kora-demo.id'} testid={'acct-' + (first(a) ? a[2] : a[0])} onClick={() => setDemo(a[0] + '@kora-demo.id')} /></span>)}
            <span className="mut">{fill(t('lg.demoPw'), { p: DEMO_PW })}</span></div>
          <p className="lg-foot mut"><Icon name="verified_user" /><DotText>{t('lg.foot')}</DotText></p>
        </div>
      </section>
    </div>
    {sso ? (
      <Drawer title={t('lg.ssoT')} size="sm" closeLabel="Close" onClose={() => setSso(false)} footer={<Button label={t('take.close')} onClick={() => setSso(false)} />}>
        <p className="mut">{t('lg.ssoD')}</p>
        {LG_ACCTS.map((a) => <Button key={a[0]} label={a[1] + ' · ' + t('role.' + a[2] + '.name')} type="outlined" intent="neutral" full testid={'sso-' + (first(a) ? a[2] : a[0])} disabled={busy} onClick={() => { setSso(false); submit(a[0] + '@kora-demo.id', DEMO_PW, false); }} />)}
      </Drawer>
    ) : null}
    </div>
  );
}
