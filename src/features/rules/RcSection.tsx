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
import { RC_BASES, RC_CHANNELS, RC_MAX, RC_TP_MAX, rcErrors, rcNewItem, type RcAmount, type RcBlock, type RcError, type RcItem } from '../../domain/rules';
import type { Product } from '../../domain/rx/catalog.ts';
import { pName } from '../../domain/rx/catalog.ts';
import { fill } from '../../i18n/fill.ts';
import { Fld } from '../shared/Fld';

export const RC_CATS = ['dep', 'mm', 'fif', 'bal', 'eq', 'bond', 'ins', 'cc', 'loan'] as const;
export interface RcActions {
  /** null: the catalogue could not be loaded (rule RC-05) */ cat: readonly Product[] | null;
  /** adds the candidate (the block is made when there is none) or, with an index, replaces that candidate */ onItemSave(i: number | null, item: RcItem): void; onDrop(): void; onItemRemove(i: number): void;
}
const refVal = (it: RcItem): string => (it.ref.kind === 'product' ? 'p:' + it.ref.code : 'c:' + it.ref.cat);
const num = (v: string): number | undefined => (v.trim() === '' || !Number.isFinite(Number(v)) ? undefined : Number(v));
const CODES = ['prodmissing', 'catmissing', 'produnavail', 'dup'], CH = ['chnone', 'chbad', 'chdup'], AMT = ['amtbasis', 'amtpct', 'amtfixed', 'amtrange'], TP = ['tplong'];

/** The drawer of a candidate (rule DK-31): the fields of one candidate; Save checks them and puts the candidate in the table, Cancel leaves the table as it was. */
function RcDrawer({ start, index, others, R, onClose }: { start: RcItem; index: number | null; others: readonly RcItem[]; R: RcActions; onClose: () => void }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, [it, setIt] = useState<RcItem>(start), [sh, setSh] = useState(false);
  const at = index ?? others.length, list = index == null ? [...others, it] : others.map((o, k) => (k === index ? it : o));
  const E: RcError[] = rcErrors({ items: list }, R.cat, true).filter((e) => e.item === at);
  const errs = (...codes: string[]): string => (sh ? E.filter((e) => codes.includes(e.code)).map((e) => fill(t('rc.err.' + e.code), { v: e.v ?? '' })).join(' ') : '');
  const pop = refOptions(R.cat, t, lang), a = it.amt, set = (patch: Partial<RcItem>) => setIt((x) => ({ ...x, ...patch }));
  const amt = (patch: Partial<RcAmount>): RcAmount | null => ({ ...(it.amt ?? { basis: 'idle' as const, pct: 10 }), ...patch });
  const move = (j: number, d: number) => { const ch = it.ch.slice(); const [c] = ch.splice(j, 1); ch.splice(j + d, 0, c as string); set({ ch }); };
  const save = () => { setSh(true); if (E.length) return; R.onItemSave(index, it); onClose(); };
  const e1 = errs(...CODES), e2 = errs(...CH), e3 = errs(...AMT), e4 = errs(...TP);
  const drawerTitle = index == null ? t('rc.addItem') : fill(t('rc.edit'), { n: index + 1 });
  return (
    <Drawer id="rc-drawer" title={drawerTitle} size="md" onClose={onClose}
      footer={<><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={onClose} /><Button label={t('rc.save')} onClick={save} /></>}>
      <Fld label={t('rc.ref')} req><Select opts={pop} val={refVal(it)} size="md" aria={t('rc.ref')} onChange={(v) => set({ ref: v.startsWith('p:') ? { kind: 'product', code: v.slice(2) } : { kind: 'cat', cat: v.slice(2) } })} />{e1 ? <span className="hlp">{e1}</span> : null}</Fld>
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
        {a ? <div className="g3">
          {a.basis === 'fixed' ? <Input id="rc-fixed" label={t('rc.fixed')} val={a.fixed == null ? '' : String(a.fixed)} suf={t('rc.bn')} onChange={(v) => set({ amt: amt({ fixed: num(v) }) })} inputProps={{ inputMode: 'decimal' }} />
            : <Input id="rc-pct" label={t('rc.pct')} val={a.pct == null ? '' : String(a.pct)} suf="%" onChange={(v) => set({ amt: amt({ pct: num(v) }) })} inputProps={{ inputMode: 'decimal' }} />}
          <Input id="rc-min" opt label={t('rc.min')} val={a.min == null ? '' : String(a.min)} suf={t('rc.bn')} onChange={(v) => set({ amt: amt({ min: num(v) }) })} inputProps={{ inputMode: 'decimal' }} />
          <Input id="rc-max" opt label={t('rc.max')} val={a.max == null ? '' : String(a.max)} suf={t('rc.bn')} onChange={(v) => set({ amt: amt({ max: num(v) }) })} inputProps={{ inputMode: 'decimal' }} /></div> : null}
        {e3 ? <span className="hlp">{e3}</span> : null}
      </Fld>
      <Textarea id="rc-tp" opt label={t('rc.tp') + ' (' + it.tp.length + '/' + RC_TP_MAX + ')'} val={it.tp} max={RC_TP_MAX} err={e4} hint={t('rc.tpH')} onChange={(v) => set({ tp: v })} />
    </Drawer>);
}
const refOptions = (cat: readonly Product[] | null, t: (k: string) => string, lang: 'en' | 'id'): [string, string][] => [
  ...(cat ?? []).map((p) => ['p:' + p.code, pName(p, lang) + (p.avail ? '' : ' (' + t('rc.unavail') + ')')] as [string, string]),
  ...RC_CATS.map((c) => ['c:' + c, t('rc.catopt') + ': ' + t('rc.cat.' + c)] as [string, string]),
];

/** The Recommendation candidates of a rule (rules RC-01, DK-31): a table of the candidates; Add candidate and Edit open a drawer with the fields, and the table shows the new data once the drawer is saved. */
export function RcSection({ rc, E, sh, R }: { rc: RcBlock | null | undefined; E: RcError[] | undefined; sh: boolean; R: RcActions }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, [dw, setDw] = useState<null | { index: number | null }>(null);
  const items = rc?.items ?? [], labels = new Map(refOptions(R.cat, t, lang));
  const errs = (i: number): string => (sh && E ? E.filter((e) => e.item === i).map((e) => fill(t('rc.err.' + e.code), { v: e.v ?? '' })).join(' ') : '');
  const whole = sh && E ? E.filter((e) => e.item < 0).map((e) => fill(t('rc.err.' + e.code), { v: e.v ?? '' })).join(' ') : '';
  const full = items.length >= RC_MAX, add = <Button label={t('rc.addItem')} icon="add" type="outlined" intent="neutral" size="sm" disabled={full} title={full ? fill(t('rc.maxT'), { n: RC_MAX }) : ''} onClick={() => setDw({ index: null })} />;
  const am = (it: RcItem): string => { const a = it.amt; return a ? t('rc.basis.' + a.basis) + ' ' + (a.basis === 'fixed' ? a.fixed + ' ' + t('rc.bn') : a.pct + '%') + (a.min != null ? ' · ' + t('rc.min') + ' ' + a.min : '') + (a.max != null ? ' · ' + t('rc.max') + ' ' + a.max : '') : t('rc.sum.none'); };
  const drawer = dw ? <RcDrawer key={dw.index ?? 'new'} start={dw.index == null ? rcNewItem(items.length + 1, items) : items[dw.index]!} index={dw.index} others={items} R={R} onClose={() => setDw(null)} /> : null;
  return (
    <div className="sbstack" id="rcsec">
      <Card title={t('rc.t')} actions={rc ? <>{add}<Button label={t('rc.drop')} type="transparent" intent="neutral" size="sm" onClick={R.onDrop} /></> : undefined}
        body={<>
          <p className="mut">{t('rc.d')}</p>{whole ? <span className="hlp">{whole}</span> : null}
          {items.length ? (
            <div className="tw t-md"><table style={{ minWidth: 560 }}>
              <thead><tr><th>#</th><th>{t('rc.ref')}</th><th>{t('rc.sum.ch')}</th><th>{t('rc.sum.amt')}</th><th><span className="sr-only">{t('tbl.action')}</span></th></tr></thead>
              <tbody>{items.map((it, i) => (
                <tr key={it.id + i} data-rc-item={i}>
                  <td>{i + 1}</td>
                  <td>{labels.get(refVal(it)) ?? refVal(it).slice(2)}{errs(i) ? <span className="hlp"><br />{errs(i)}</span> : null}</td>
                  <td>{it.ch.map((c, j) => (j + 1) + '. ' + t('ch.' + c)).join(' › ')}</td>
                  <td>{am(it)}</td>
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
