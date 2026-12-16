// The purchase details of "Customer agreed" in the Activity outcome drawer (rules XR-03, XR-04, XR-05): the fields of the category come from the schema (domain/execution/schema.ts), never from this file.
import { DotText } from '../../design-system/components/DotText';
import type { ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Button } from '../../design-system/components/Button';
import { DetailRow, GroupTitle } from '../../design-system/components/Card';
import { Select, Switch } from '../../design-system/components/Controls';
import { DateField } from '../../design-system/components/Pickers';
import { Input } from '../../design-system/components/Field';
import { outErr, type OutForm } from '../../domain/activities';
import type { Risk } from '../../domain/data/types.ts';
import { currencyOf, fieldShown, formFields, xInit, type XField, type XRec, type XRoute } from '../../domain/execution';
import { fmtNum } from '../../domain/forms/formatters.ts';
import { EXEC_CATS, type ProductCat } from '../../domain/products/taxonomy.ts';
import { infoOf } from '../../domain/products/directory.ts';
import { isReduce, showsSince, type Holding } from '../../domain/products/portfolio.ts';
import { trendCls } from '../../domain/widgets.ts';
import { moneyCompact } from '../products/format';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { Fld } from '../shared/Fld';

/** What the form needs from the app: the products that can be chosen, the route of the category, the account and the risk profile of the customer. */
export interface XrKit {
  products(cat: ProductCat): readonly (readonly [string, string])[];
  route(cat: ProductCat): XRoute;
  /** the masked account of the customer, e.g. ••••4417 */ account: string;
  profile: { level: Risk; valid: string };
  /** the result of the check of the risk profile for the chosen product (rule XR-04) */ risk(cat: ProductCat, code: string): '' | 'exp' | 'high';
  /** what the customer holds in a category now (rule DC-01): the products an order that sells can be about */ held(cat: ProductCat): readonly Holding[];
  /** what the recommendation the RM selected on the opportunity fills in (rule XR-13); null when none was selected */ rec: XRec | null;
}
export interface XrFormProps { O: OutForm; kit: XrKit; onChange: (p: Partial<OutForm>) => void }
export function XrForm({ O, kit, onChange }: XrFormProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, sh = O.touched, E = outErr(O), cat = O.xc as ProductCat | '', xe = E.xf ?? {};
  const set = (k: string, v: string | boolean) => {
    const xf = { ...O.xf, [k]: v };
    if (k === 'order' && cat && isReduce(cat, String(v)) && !kit.held(cat).some((h) => h.code === String(xf.product ?? ''))) xf.product = '';   // a product the customer does not hold cannot be sold
    onChange({ xf, err: '' });
  };
  const heldOpts: readonly (readonly [string, string])[] = cat ? kit.held(cat).map((h) => { const p = infoOf(h.code); return [h.code, (p ? (lang === 'id' ? p.id : p.en) : h.code) + ' · ' + moneyCompact(h.value, lang)] as const; }) : [];
  const heldNow = cat ? kit.held(cat).find((h) => h.code === String(O.xf.product ?? '')) : undefined;
  const label = (f: XField) => t(f.k === 'product' ? 'xr.f.product.' + cat : 'xr.f.' + f.k);
  const err = (k: string) => (sh && xe[k] ? xe[k] : undefined);
  const field = (f: XField): ReactNode => {
    const v = O.xf[f.k], need = !!f.req || (!!f.reqIf && O.xf[f.reqIf[0]] === f.reqIf[1]);
    const id = 'xr-' + f.k;
    if (f.type === 'product') {
      // rule XR-19 (owner 2026-11-19): an order that sells (a sale, a redemption, a withdrawal, a surrender) is about a product the customer holds, with what the customer holds of it
      const sell = !!cat && isReduce(cat, String(O.xf.order ?? '')), opts = sell ? heldOpts : kit.products(cat as ProductCat), cur = sell ? heldNow : undefined;
      return <Fld key={f.k} label={label(f)} err={err(f.k)}><Select opts={[['', t('xr.sel')], ...opts]} val={String(v ?? '')} size="md" aria={label(f)} onChange={(x) => set(f.k, x)} />
        {sell && !opts.length ? <p className="mut">{t('xr.heldNone')}</p> : null}
        {cur ? <div className="pv box"><span className="fw6">{t('xr.held')}</span>{cur.units != null ? <DetailRow label={t('pd.h.units')}>{cur.units.toLocaleString(lang === 'id' ? 'id-ID' : 'en-US')}</DetailRow> : null}<DetailRow label={t('xr.mv')}>{moneyCompact(cur.value, lang)}</DetailRow>{cur.cost != null ? <DetailRow label={t('pr.unreal')}><span className={trendCls(cur.value - cur.cost)}>{(cur.value - cur.cost > 0 ? '+' : cur.value - cur.cost < 0 ? '−' : '') + moneyCompact(Math.abs(cur.value - cur.cost), lang)}</span></DetailRow> : null}{showsSince(cur.cat) ? <DetailRow label={t('pd.h.since')}>{dfmt(cur.since, lang)}</DetailRow> : null}</div> : null}
      </Fld>;
    }
    if (f.type === 'select') return <Fld key={f.k} label={label(f)} err={err(f.k)}><Select opts={f.opts!.map((o) => [o, t('xr.o.' + f.k + '.' + o)] as const)} val={String(v ?? '')} size="md" aria={label(f)} onChange={(x) => set(f.k, x)} /></Fld>;
    if (f.type === 'account') {
      const last4 = kit.account.slice(-4);
      return <Fld key={f.k} label={label(f)} err={err(f.k)}><Select opts={[['', t('xr.sel')], [last4, t('xr.o.account') + ' ' + kit.account]]} val={String(v ?? '')} size="md" aria={label(f)} onChange={(x) => set(f.k, x)} /></Fld>;
    }
    if (f.type === 'bool') return <div key={f.k} className="sec"><Switch id={'xrf-' + f.k} label={label(f)} checked={v === true} onChange={(on) => set(f.k, on)} />{err(f.k) ? <span className="hlp">{t(err(f.k)!)}</span> : null}</div>;
    if (f.type === 'money') { const cur = currencyOf(cat as ProductCat, O.xf); return <Input key={f.k} format="money" id={id} req={need} opt={!need} label={label(f)} cur={cur === 'IDR' ? 'Rp' : cur} val={fmtNum(String(v ?? ''))} err={err(f.k) ? t(err(f.k)!) : ''} onValue={(x) => set(f.k, x.replace(/,/g, ''))} />; }
    if (f.type === 'date') return <DateField key={f.k} id={id} req={need} opt={!need} label={label(f)} from={String(v ?? '')} err={err(f.k) ? t(err(f.k)!) : ''} onChange={(x) => set(f.k, x)} />;
    return <Input key={f.k} id={id} req={need} opt={!need} label={label(f)} type="text" val={String(v ?? '')} err={err(f.k) ? t(err(f.k)!) : ''} onChange={(x) => set(f.k, x)} inputProps={f.type === 'int' ? { inputMode: 'numeric' } : f.type === 'num' ? { inputMode: 'decimal' } : undefined} />;
  };
  const code = String(O.xf.product ?? ''), rk = cat && code ? kit.risk(cat, code) : '', route = cat ? kit.route(cat) : null;
  const rec = kit.rec, same = !!rec && O.xc === rec.xc && JSON.stringify(O.xf) === JSON.stringify(rec.xf);
  return (
    <>
      {rec ? <div className="sec"><p className="mut">{fill(t('xr.recNote'), { p: kit.products(rec.xc).find((x) => x[0] === rec.code)?.[1] ?? rec.code })}</p><div><Button label={t('xr.reset')} icon="restart_alt" type="outlined" intent="neutral" size="sm" disabled={same} onClick={() => onChange({ xc: rec.xc, xf: { ...rec.xf }, err: '' })} /></div></div> : null}
      <Fld label={t('xr.cat')} err={sh ? E.xc : undefined}><Select opts={[['', t('xr.sel')], ...EXEC_CATS.map((c) => [c, t('pd.cat.' + c)] as const)]} val={O.xc} size="md" aria={t('xr.cat')} onChange={(v) => onChange({ xc: v, xf: v ? xInit(v as ProductCat) : {}, err: '' })} /></Fld>
      {cat ? <>
        <GroupTitle text={t('xr.det') + ' · ' + t('pd.cat.' + cat)} />
        {[...formFields(cat)].sort((a, b) => Number(b.k === 'order') - Number(a.k === 'order')).filter((f) => fieldShown(f, O.xf)).map(field)}   {/* rule XR-18: the order type comes first, the product depends on it */}
        {code ? <p className="mut"><DotText>{rk === 'exp' ? fill(t('xr.risk.exp'), { p: t('risk.' + kit.profile.level), d: dfmt(kit.profile.valid, lang) }) : fill(t('xr.risk.ok'), { p: t('risk.' + kit.profile.level), d: dfmt(kit.profile.valid, lang), m: t(rk === 'high' ? 'xr.risk.no' : 'xr.risk.yes') })}</DotText></p> : null}
        {sh && rk ? <Alert intent="warning" text={fill(t(rk === 'exp' ? 'xr.err.rpExp' : 'xr.err.rpHigh'), { d: dfmt(kit.profile.valid, lang) })} /> : null}
        <GroupTitle text={t('xr.exec')} />
        <div className="sec"><span className="fw6">{t('xr.sendTo')}</span><div className="pv box"><DotText>{route && route.email.trim() ? fill(t('xr.sendWho'), { team: route.team }) : t('xr.noRoute')}</DotText></div><p className="mut">{t('xr.sendNote')}</p></div>
      </> : null}
    </>);
}
