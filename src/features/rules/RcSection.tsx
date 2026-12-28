// The "Recommendation candidates" section of the rule editor (rules RC-01, RC-05, RC-11): what the rule offers. Built only from design-system components; shown only where the editor has the commands (the provider).
import { Button } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { Drawer } from '../../design-system/components/Drawer';
import { EmptyState } from '../../design-system/components/States';
import { Chip } from '../../design-system/components/Chip';
import { Select } from '../../design-system/components/Controls';
import { Input, Textarea } from '../../design-system/components/Field';
import { useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { RC_BASES, RC_CHANNELS, RC_MAX, RC_TP_MAX, rcClassOf, rcErrors, rcNewItem, type RcAmount, type RcBlock, type RcError, type RcItem } from '../../domain/rules';
import { fmtNum } from '../../domain/forms/formatters.ts';
import { infoOf } from '../../domain/products/directory.ts';
import { PRODUCT_CATS } from '../../domain/products/taxonomy.ts';
import { moneyCompact } from '../products/format';
import type { Product } from '../../domain/rx/catalog.ts';
import { pName } from '../../domain/rx/catalog.ts';
import { fill } from '../../i18n/fill.ts';
import { sizeOf } from '../shared/ListTable';
import { Fld } from '../shared/Fld';

export interface RcActions {
  /** null: the catalogue could not be loaded (rule RC-05) */ cat: readonly Product[] | null;
  /** adds the candidate (the block is made when there is none) or, with an index, replaces that candidate */ onItemSave(i: number | null, item: RcItem): void; onDrop(): void; onItemRemove(i: number): void;
}
const num = (v: string): number | undefined => (v.trim() === '' || !Number.isFinite(Number(v)) ? undefined : Number(v));
/** an amount in billions of rupiah <-> the money field of the design system (full rupiah with separators) */
const toRp = (b: number | undefined): string => (b == null ? '' : fmtNum(String(Math.round(b * 1e9))));
const fromRp = (v: string): number | undefined => { const n = Number(v.replace(/[^\d]/g, '')); return v.trim() === '' || !Number.isFinite(n) ? undefined : Number((n / 1e9).toFixed(6)); };
const CLS = ['catmissing'], PROD = ['prodmissing', 'produnavail', 'dup'], CH = ['chnone', 'chbad', 'chdup'], AMT = ['amtbasis', 'amtpct', 'amtfixed', 'amtrange'], TP = ['tplong'];
const engineOf = (cat: readonly Product[] | null, cls: string): Product[] => (cat ?? []).filter((p) => infoOf(p.code)?.category === cls);

/** The drawer of a candidate (rule DK-31): the fields of one candidate, one or two to a row (never three: a drawer is narrow); Save checks them and puts the candidate in the table, Cancel leaves the table as it was. */
function RcDrawer({ start, index, others, R, onClose }: { start: RcItem; index: number | null; others: readonly RcItem[]; R: RcActions; onClose: () => void }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, [it, setIt] = useState<RcItem>(start), [sh, setSh] = useState(false);
  const at = index ?? others.length, list = index == null ? [...others, it] : others.map((o, k) => (k === index ? it : o));
  const E: RcError[] = rcErrors({ items: list }, R.cat, true).filter((e) => e.item === at);
  const msg = (e: RcError): string => fill(t('rc.err.' + e.code), { v: e.code === 'catmissing' && PRODUCT_CATS.includes(e.v as never) ? t('pd.cat.' + e.v) : e.v ?? '' });
  const errs = (...codes: string[]): string => (sh ? E.filter((e) => codes.includes(e.code)).map(msg).join(' ') : '');
  const cls = rcClassOf(it.ref, R.cat ?? []), prod = it.ref.kind === 'product' ? it.ref.code : '', a = it.amt, set = (patch: Partial<RcItem>) => setIt((x) => ({ ...x, ...patch }));
  const classOpts: [string, string][] = PRODUCT_CATS.map((k) => [k, t('pd.cat.' + k) + (engineOf(R.cat, k).length ? '' : ' (' + t('rc.noengine') + ')')]);
  const prodOpts: [string, string][] = [['', t('rc.allProducts')], ...engineOf(R.cat, cls).map((p) => [p.code, pName(p, lang) + (p.avail ? '' : ' (' + t('rc.unavail') + ')')] as [string, string])];
  const amt = (patch: Partial<RcAmount>): RcAmount | null => ({ ...(it.amt ?? { basis: 'idle' as const, pct: 10 }), ...patch });
  const move = (j: number, d: number) => { const ch = it.ch.slice(); const [c] = ch.splice(j, 1); ch.splice(j + d, 0, c as string); set({ ch }); };
  const save = () => { setSh(true); if (E.length) return; R.onItemSave(index, it); onClose(); };
  const e1 = errs(...CLS), e1b = errs(...PROD), e2 = errs(...CH), e3 = errs(...AMT), e4 = errs(...TP);
  const drawerTitle = index == null ? t('rc.addItem') : fill(t('rc.edit'), { n: index + 1 });
  return (
    <Drawer id="rc-drawer" title={drawerTitle} size="md" onClose={onClose}
      footer={<><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={onClose} /><Button label={t('rc.save')} onClick={save} /></>}>
      <Fld label={t('rc.cls')} req><Select opts={classOpts} val={cls} size="md" aria={t('rc.cls')} onChange={(v) => set({ ref: { kind: 'class', cls: v } })} />{e1 ? <span className="hlp">{e1}</span> : null}</Fld>
      <Fld label={t('rc.prod')} req={false} opt><Select opts={prodOpts} val={prod} size="md" aria={t('rc.prod')} onChange={(v) => set({ ref: v ? { kind: 'product', code: v } : { kind: 'class', cls } })} />{e1b ? <span className="hlp">{e1b}</span> : null}</Fld>
      <Fld label={t('rc.ch')} req>
        <div className="rw">{it.ch.map((c, j) => <span key={c} className="rw">
          <Chip label={(j + 1) + '. ' + t('ch.' + c)} onRemove={() => set({ ch: it.ch.filter((z) => z !== c) })} removeLabel={fill(t('rc.chrm'), { c: t('ch.' + c) })} />
          {j > 0 ? <Button icon="arrow_back" type="transparent" intent="neutral" size="sm" aria={fill(t('rc.chup'), { c: t('ch.' + c) })} onClick={() => move(j, -1)} /> : null}
          {j < it.ch.length - 1 ? <Button icon="arrow_forward" type="transparent" intent="neutral" size="sm" aria={fill(t('rc.chdn'), { c: t('ch.' + c) })} onClick={() => move(j, 1)} /> : null}</span>)}</div>
        <div className="rw">{RC_CHANNELS.filter((c) => !it.ch.includes(c)).map((c) => <Chip key={c} label={t('ch.' + c)} icon="add" selected={false} onClick={() => set({ ch: [...it.ch, c] })} />)}</div>
        {e2 ? <span className="hlp">{e2}</span> : null}
      </Fld>
      <Fld label={t('rc.amt')} req={false} opt>
        <Select opts={[['', t('rc.amt.none')], ...RC_BASES.map((b) => [b, t('rc.basis.' + b)] as [string, string])]} val={a ? a.basis : ''} size="md" aria={t('rc.amt')}
          onChange={(v) => set({ amt: v ? { basis: v as RcAmount['basis'], ...(v === 'fixed' ? { fixed: a?.fixed ?? 1 } : { pct: a?.pct ?? 10 }), ...(a?.min != null ? { min: a.min } : {}), ...(a?.max != null ? { max: a.max } : {}) } : null })} />
        {e3 ? <span className="hlp">{e3}</span> : null}
      </Fld>
      {a ? <>
        {a.basis === 'fixed' ? <Input format="money" id="rc-fixed" label={t('rc.fixed')} cur="Rp" val={toRp(a.fixed)} onValue={(v) => set({ amt: amt({ fixed: fromRp(v) }) })} />
          : <Input id="rc-pct" label={t('rc.pct')} val={a.pct == null ? '' : String(a.pct)} suf="%" onChange={(v) => set({ amt: amt({ pct: num(v) }) })} inputProps={{ inputMode: 'decimal' }} />}
        <div className="g2">
          <Input format="money" id="rc-min" opt label={t('rc.min')} cur="Rp" val={toRp(a.min)} onValue={(v) => set({ amt: amt({ min: fromRp(v) }) })} />
          <Input format="money" id="rc-max" opt label={t('rc.max')} cur="Rp" val={toRp(a.max)} onValue={(v) => set({ amt: amt({ max: fromRp(v) }) })} />
        </div></> : null}
      <Textarea id="rc-tp" opt label={t('rc.tp') + ' (' + it.tp.length + '/' + RC_TP_MAX + ')'} val={it.tp} max={RC_TP_MAX} err={e4} hint={t('rc.tpH')} onChange={(v) => set({ tp: v })} />
    </Drawer>);
}

/** The Recommendation candidates of a rule (rules RC-01, DK-31): a table with one column for each field of the drawer; Add candidate and Edit open the drawer, and the table shows the new data once it is saved. */
export function RcSection({ rc, E, sh, R }: { rc: RcBlock | null | undefined; E: RcError[] | undefined; sh: boolean; R: RcActions }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, [dw, setDw] = useState<null | { index: number | null }>(null);
  const items = rc?.items ?? [];
  const errs = (i: number): string => (sh && E ? E.filter((e) => e.item === i).map((e) => fill(t('rc.err.' + e.code), { v: e.code === 'catmissing' && PRODUCT_CATS.includes(e.v as never) ? t('pd.cat.' + e.v) : e.v ?? '' })).join(' ') : '');
  const whole = sh && E ? E.filter((e) => e.item < 0).map((e) => fill(t('rc.err.' + e.code), { v: e.v ?? '' })).join(' ') : '';
  const full = items.length >= RC_MAX, add = <Button label={t('rc.addItem')} icon="add" type="outlined" intent="neutral" size="sm" disabled={full} title={full ? fill(t('rc.maxT'), { n: RC_MAX }) : ''} onClick={() => setDw({ index: null })} />;
  const money = (b: number | undefined): string => (b == null ? '—' : moneyCompact(b * 1e9, lang));
  const clsName = (it: RcItem): string => { const k = rcClassOf(it.ref, R.cat ?? []); return k ? t('pd.cat.' + k) : '—'; };
  const prodName = (it: RcItem): string => (it.ref.kind === 'product' ? (R.cat ?? []).find((p) => p.code === (it.ref as { code: string }).code) ? pName((R.cat ?? []).find((p) => p.code === (it.ref as { code: string }).code), lang) : it.ref.code : t('rc.allProducts'));
  const drawer = dw ? <RcDrawer key={dw.index ?? 'new'} start={dw.index == null ? rcNewItem(items.length + 1, items) : items[dw.index]!} index={dw.index} others={items} R={R} onClose={() => setDw(null)} /> : null;
  return (
    <div className="sbstack" id="rcsec">
      <Card title={t('rc.t')} actions={rc ? <>{add}<Button label={t('rc.drop')} type="transparent" intent="neutral" size="sm" onClick={R.onDrop} /></> : undefined}
        body={<>
          <p className="mut">{t('rc.d')}</p>{whole ? <span className="hlp">{whole}</span> : null}
          {items.length ? (
            <div className={`tw t-${sizeOf(prefs.table)}`}><table className="dtbl nosel" style={{ minWidth: 1040 }}>
              <thead><tr><th>#</th><th className="fl f2">{t('rc.cls')}</th><th>{t('rc.prod')}</th><th>{t('rc.sum.ch')}</th><th>{t('rc.amt')}</th><th className="num">{t('rc.pct')}</th><th className="num">{t('rc.colFixed')}</th><th className="num">{t('rc.min')}</th><th className="num">{t('rc.max')}</th><th>{t('rc.tp')}</th><th><span className="sr-only">{t('tbl.action')}</span></th></tr></thead>
              <tbody>{items.map((it, i) => (
                <tr key={it.id + i} data-rc-item={i}>
                  <td>{i + 1}</td>
                  <td className="fl f2">{clsName(it)}{errs(i) ? <span className="hlp"><br />{errs(i)}</span> : null}</td>
                  <td>{prodName(it)}</td>
                  <td>{it.ch.map((c, j) => (j + 1) + '. ' + t('ch.' + c)).join(' › ')}</td>
                  <td>{it.amt ? t('rc.basis.' + it.amt.basis) : t('rc.sum.none')}</td>
                  <td className="num">{it.amt && it.amt.basis !== 'fixed' && it.amt.pct != null ? it.amt.pct + '%' : '—'}</td>
                  <td className="num">{it.amt && it.amt.basis === 'fixed' ? money(it.amt.fixed) : '—'}</td>
                  <td className="num">{money(it.amt?.min)}</td>
                  <td className="num">{money(it.amt?.max)}</td>
                  <td>{it.tp ? (it.tp.length > 32 ? it.tp.slice(0, 31) + '…' : it.tp) : '—'}</td>
                  <td className="fr"><div className="acts">
                    <Button icon="edit" type="transparent" intent="neutral" size="sm" aria={fill(t('rc.edit'), { n: i + 1 })} title={fill(t('rc.edit'), { n: i + 1 })} onClick={() => setDw({ index: i })} />
                    <Button icon="delete" type="transparent" intent="neutral" size="sm" aria={fill(t('rc.rm'), { n: i + 1 })} title={fill(t('rc.rm'), { n: i + 1 })} onClick={() => R.onItemRemove(i)} /></div></td>
                </tr>))}</tbody>
            </table></div>
          ) : rc ? <EmptyState size="sm" icon="lightbulb" title={t('rc.empty')} /> : <div className="rw"><Button label={t('rc.add')} icon="add" type="outlined" intent="neutral" size="sm" onClick={() => setDw({ index: null })} /></div>}
        </>} />
      {drawer}
    </div>);
}
