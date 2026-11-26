// Products & rates, the drawers of the list: Advanced filter, Manage sub classes (Administrator, rule PD-03) and the confirmation of a bulk switch (rule PD-10).
import { RISK_SCALE } from '../../domain/risk/scale.ts';
import { useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Button } from '../../design-system/components/Button';
import { Chip } from '../../design-system/components/Chip';
import { Select } from '../../design-system/components/Controls';
import { Drawer } from '../../design-system/components/Drawer';
import { Input } from '../../design-system/components/Field';
import { GroupTitle } from '../../design-system/components/Card';
import { ISSUERS, isUnmapped, type ProductInfo } from '../../domain/products/directory.ts';
import { BUILTIN_SUBS, subLabel, type CustomSub, type ProductCat } from '../../domain/products/taxonomy.ts';
import { fill } from '../../i18n/fill.ts';
import type { ProductFilters } from './ProductsView';
import { Fld } from '../shared/Fld';

export function ProductsFilterDrawer({ f, all, cat, onFilter, onReset, onClose }: { f: ProductFilters; all: readonly ProductInfo[]; cat: ProductCat; onFilter(k: keyof ProductFilters, v: string): void; onReset(): void; onClose(): void }) {
  const { t } = usePrefs();
  const issuers = [...new Set(all.filter((p) => p.category === cat).map((p) => p.issuer))];
  const sec = (label: string, el: React.ReactNode) => <Fld label={label} req={false}>{el}</Fld>;
  return (
    <Drawer title={t('tbl.adv')} size="sm" closeLabel="Close" onClose={onClose} footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={onReset} /><Button label={t('tbl.done')} onClick={onClose} /></>}>
      {sec(t('pd.col.risk'), <Select opts={[['', t('tbl.all')], ...RISK_SCALE.map((r) => [String(r.level), t('risk.' + r.key)] as const)]} val={f.risk} size="md" aria={t('pd.col.risk')} onChange={(v) => onFilter('risk', v)} />)}
      {sec(t('pd.col.issuer'), <Select opts={[['', t('tbl.all')], ...issuers.map((i) => [i, ISSUERS[i] ?? i] as const)]} val={f.issuer} size="md" aria={t('pd.col.issuer')} onChange={(v) => onFilter('issuer', v)} />)}
      {sec(t('pd.col.avail'), <Select opts={[['', t('tbl.all')], ['on', t('rl.c.on')], ['off', t('rl.c.off')]]} val={f.avail} size="md" aria={t('pd.col.avail')} onChange={(v) => onFilter('avail', v)} />)}
    </Drawer>);
}

/** The home of the sub classes of the active category; an Administrator adds a sub class (the products the source sent with it are then mapped). */
export function SubsDrawer({ cat, custom, all, onAdd, onClose }: { cat: ProductCat; custom: readonly CustomSub[]; all: readonly ProductInfo[]; onAdd(en: string, id: string): '' | 'empty' | 'dup'; onClose(): void }) {
  const { t, prefs } = usePrefs(), [en, setEn] = useState(''), [idn, setIdn] = useState(''), [err, setErr] = useState('');
  const unm = [...new Set(all.filter((p) => p.category === cat && isUnmapped(p, custom)).map((p) => p.sub))];
  const add = () => { const e = onAdd(en, idn); setErr(e); if (!e) { setEn(''); setIdn(''); } };
  return (
    <Drawer title={t('pd.subs.manage')} size="md" closeLabel="Close" onClose={onClose} footer={<><Button label={t('take.close')} type="outlined" intent="neutral" onClick={onClose} /><Button label={t('pd.subs.addBtn')} icon="add" onClick={add} /></>}>
      <p className="mut">{fill(t('pd.subs.lead'), { c: t('pd.cat.' + cat) })}</p>
      <div className="sec"><GroupTitle text={t('pd.subs.home')} />
        <div className="rw">{BUILTIN_SUBS[cat].map((k) => <Chip key={k} label={subLabel(cat, k, custom, prefs.lang, t)} />)}{custom.filter((c) => c.cat === cat).map((c) => <Chip key={c.code} label={prefs.lang === 'id' ? c.id : c.en} selected />)}</div></div>
      {unm.length ? <div className="sec"><GroupTitle text={t('pd.subs.unm')} />
        <div className="rw">{unm.map((k) => <Chip key={k} label={fill(t('pd.subs.src'), { c: k })} onClick={() => { setEn(k.charAt(0).toUpperCase() + k.slice(1)); setIdn(k.charAt(0).toUpperCase() + k.slice(1)); }} />)}</div>
        <p className="mut">{t('pd.subs.unmD')}</p></div> : null}
      <div className="sec"><GroupTitle text={t('pd.subs.add')} />
        <Input id="pd-sub-en" req label={t('pd.subs.en')} val={en} err={err === 'empty' && !en.trim() ? t('v.req') : err === 'dup' ? t('pd.subs.dup') : ''} onChange={setEn} inputProps={{ maxLength: 40 }} />
        <Input id="pd-sub-id" req label={t('pd.subs.id')} val={idn} err={err === 'empty' && !idn.trim() ? t('v.req') : ''} onChange={setIdn} inputProps={{ maxLength: 40 }} />
      </div>
    </Drawer>);
}
