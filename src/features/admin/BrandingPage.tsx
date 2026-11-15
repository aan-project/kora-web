// The `branding` route (prototype pageHead('branding') + adminView + admSave / admreset / the logo drawer handlers and lgUpload).
// The draft lives in page state (per page visit, disclosed); saving goes through api('administration') and PrefsProvider.setBrand; the saved brand is applied app-wide by PrefsProvider.
import { useCallback, useEffect, useRef, useState } from 'react';
import { loadFont } from '../../app/providers/appearance';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { Alert } from '../../design-system/components/Alert';
import { BDEF } from '../../design-system/tokens/palette.ts';
import { draftInvalid, draftOf, draftPatch, logoCheck, SAMPLE_LOGO, type BrandDraft, type LogoSlot } from '../../domain/admin/brand.ts';
import { can } from '../../domain/roles/access.ts';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { useLogOptional } from '../log/LogProvider';
import { BrandingHead, BrandingView, LogoDrawer, type DraftAlert } from './BrandingView';

const SCR = 'administration';
interface Upload { name: string; size: number; url: string }
interface LogoState { slot: LogoSlot; err: string; up: boolean; pending: Upload | null; staged: string | undefined; name: string }

export function BrandingPage() {
  const { t, brand, setBrand, resetBrand } = usePrefs(), { role } = useSession(), sc = useScenarioOptional(), { toast } = useToast(), log = useLogOptional();
  const [A, setA] = useState<BrandDraft>(() => draftOf(brand)), [alert, setAlert] = useState<DraftAlert | null>(null), [busy, setBusy] = useState(false), [lg, setLg] = useState<LogoState | null>(null);
  const live = useRef({ A, brand, lg }); live.current = { A, brand, lg };
  const alive = useRef(true); useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const api = sc?.api, isOn = sc?.isOn, registerHooks = sc?.registerHooks;
  const actdeny = !!isOn?.(SCR, 'actdeny'), canEdit = can(role, 'adm.brand', { actdeny });
  useEffect(() => { const close = () => setLg(null); window.addEventListener('hashchange', close); return () => window.removeEventListener('hashchange', close); }, []);
  // scenario side effects (prototype scApply / scUndo): a bad colour or an unavailable font in the draft; undoing the error scenarios clears their messages
  useEffect(() => (registerHooks ? registerHooks({
    onApply: (id) => { if (id === 'ad-color') setA((a) => ({ ...a, primary: '#12G45Z' })); if (id === 'ad-font') setA((a) => ({ ...a, font: 'Poppins' })); },
    onUndo: (id) => {
      if (id === 'ad-color') setA((a) => ({ ...a, primary: live.current.brand.primary }));
      if (id === 'ad-font') setA((a) => ({ ...a, font: live.current.brand.font || 'Figtree' }));
      if (['ad-config', 'ad-save', 'ad-upload', 'ad-ftype', 'ad-fsize'].includes(id)) { setAlert(null); setLg((l) => (l ? { ...l, err: '' } : l)); }
    },
  }) : undefined), [registerHooks]);

  const run = useCallback(<T,>(make: (fx: (n: string) => boolean) => T): Promise<T> => api ? api(SCR, make) : new Promise<T>((res, rej) => { try { res(make(() => false)); } catch (e) { rej(e); } }), [api]);
  const text = (k: 'name' | 'primary' | 'secondary', v: string) => setA((a) => ({ ...a, [k]: v, nameErr: k === 'name' && v.trim() ? false : a.nameErr }));

  const save = useCallback(() => {
    if (!can(role, 'adm.brand', { actdeny: !!isOn?.(SCR, 'actdeny') })) { toast(t('perm.action')); return; }
    const d = live.current.A, nameErr = !d.name.trim();
    setAlert(null); setA((a) => ({ ...a, nameErr }));
    if (draftInvalid(d)) { setAlert({ i: 'danger', m: 'adm.fixErr' }); return; }
    setBusy(true);
    run((fx) => { if (fx('config')) throw 'config'; if (fx('savefail')) throw 'savefail'; return true; }).then(() => {
      if (!alive.current) return;
      setBusy(false);
      let fb = false, cur = live.current.A;
      if (isOn?.(SCR, 'font') && cur.font !== 'Figtree') { cur = { ...cur, font: 'Figtree' }; fb = true; setA(cur); }
      const r = setBrand(draftPatch(cur));
      if (!r.ok) { setAlert({ i: 'danger', m: 'adm.errContrast' }); return; }
      log?.write({ cat: 'cfg', a: 'brand', o: { t: 'cfg', id: 'branding' } });
      setAlert(fb ? { i: 'warning', m: 'adm.fontfb' } : null); toast(t('adm.saved'));
    }).catch((e) => { if (!alive.current) return; setBusy(false); setAlert({ i: 'danger', m: e === 'config' ? 'adm.config' : 'adm.savefail', retry: e !== 'config' }); });
  }, [role, isOn, run, setBrand, log, toast, t]);

  const reset = () => { if (!canEdit) return; resetBrand(); setA(draftOf(BDEF)); setAlert(null); toast(t('adm.saved')); };
  const font = (v: string) => { setA((a) => ({ ...a, font: v })); setAlert(null); loadFont(document, v); };

  const upload = (f: Upload) => {
    const l = live.current.lg; if (!l) return;
    const bad = logoCheck(l.slot, f.name, f.size, { ftype: !!isOn?.(SCR, 'ftype'), fsize: !!isOn?.(SCR, 'fsize') });
    if (bad) { setLg({ ...l, err: bad, pending: null }); return; }
    setLg({ ...l, err: '', pending: f, up: true });
    run((fx) => { if (fx('upload')) throw 'upload'; return true; }).then(() => {
      if (!alive.current) return; setLg((x) => (x ? { ...x, up: false, staged: f.url, name: f.name, pending: null } : x));
    }).catch(() => { if (!alive.current) return; setLg((x) => (x ? { ...x, up: false, err: 'adm.upfail' } : x)); });
  };
  const onFile = (f: File) => {
    const rd = new FileReader();
    rd.onload = () => upload({ name: f.name, size: f.size, url: String(rd.result) });
    rd.onerror = () => upload({ name: f.name, size: f.size, url: '' });
    rd.readAsDataURL(f);
  };
  const apply = () => { if (lg && lg.staged !== undefined) { const k = lg.slot, v = lg.staged; setA((a) => ({ ...a, [k]: v })); } setLg(null); };

  return (
    <>
      <BrandingHead />
      {actdeny ? <Alert intent="warning" text={t('perm.denied')} /> : null}
      <BrandingView A={A} brand={brand} alert={alert} busy={busy} canEdit={canEdit} onText={text} onFont={font} onFw={(v) => setA((a) => ({ ...a, fw: v }))} onDmode={(v) => setA((a) => ({ ...a, dmode: v }))} onDlang={(v) => setA((a) => ({ ...a, dlang: v }))} onPmode={(v) => setA((a) => ({ ...a, pmode: v }))}
        onLogo={(slot) => setLg({ slot, err: '', up: false, pending: null, staged: undefined, name: '' })} onReset={reset} onSave={save}
        onRetry={() => { sc?.heal(SCR); save(); }} />
      {lg ? <LogoDrawer slot={lg.slot} cur={A[lg.slot]} staged={lg.staged} name={lg.name} err={lg.err} up={lg.up} hasPending={!!lg.pending}
        onChoose={() => document.getElementById('lg-file')?.click()} onFile={onFile} onSample={() => upload({ name: 'sample-logo.svg', size: 24000, url: SAMPLE_LOGO })}
        onRemove={() => setLg({ ...lg, staged: '', err: '', name: '', pending: null })} onRetry={() => { sc?.heal(SCR); if (lg.pending) upload(lg.pending); }} onApply={apply} onClose={() => setLg(null)} /> : null}
    </>);
}
export const BrandingRoute = BrandingPage;
