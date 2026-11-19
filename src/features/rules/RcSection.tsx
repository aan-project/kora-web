// The "Recommendation candidates" section of the rule editor (rules RC-01, RC-05, RC-11): what the rule offers. Built only from design-system components; shown only where the editor has the commands (the provider).
import { Button } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { Chip } from '../../design-system/components/Chip';
import { Select } from '../../design-system/components/Controls';
import { Input, Textarea } from '../../design-system/components/Field';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { RC_BASES, RC_CHANNELS, RC_MAX, RC_TP_MAX, type RcAmount, type RcBlock, type RcError, type RcItem } from '../../domain/rules';
import type { Product } from '../../domain/rx/catalog.ts';
import { pName } from '../../domain/rx/catalog.ts';
import { fill } from '../../i18n/fill.ts';
import { Fld } from '../shared/Fld';

export const RC_CATS = ['dep', 'mm', 'fif', 'bal', 'eq', 'bond', 'ins', 'cc', 'loan'] as const;
export interface RcActions {
  /** null: the catalogue could not be loaded (rule RC-05) */ cat: readonly Product[] | null;
  onAdd(): void; onDrop(): void; onItemAdd(): void; onItemRemove(i: number): void; onItem(i: number, patch: Partial<RcItem>): void;
}
const refVal = (it: RcItem): string => (it.ref.kind === 'product' ? 'p:' + it.ref.code : 'c:' + it.ref.cat);
const num = (v: string): number | undefined => (v.trim() === '' || !Number.isFinite(Number(v)) ? undefined : Number(v));

export function RcSection({ rc, E, sh, R }: { rc: RcBlock | null | undefined; E: RcError[] | undefined; sh: boolean; R: RcActions }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang;
  const errs = (i: number, ...codes: string[]): string => (sh && E ? E.filter((e) => e.item === i && codes.includes(e.code)).map((e) => fill(t('rc.err.' + e.code), { v: e.v ?? '' })).join(' ') : '');
  // rule DK-30 (owner 2026-11-19): a step is not forced to be one card, so each candidate is a card of its own (title "Candidate n", the remove button in its header); the first card explains the section and adds or drops the candidates
  if (!rc) return <div className="sbstack" id="rcsec"><Card title={t('rc.t')} body={<><p className="mut">{t('rc.d')}</p><div className="rw"><Button label={t('rc.add')} icon="add" type="outlined" intent="neutral" size="sm" onClick={R.onAdd} /></div></>} /></div>;
  const pop: [string, string][] = [
    ...(R.cat ?? []).map((p) => ['p:' + p.code, pName(p, lang) + (p.avail ? '' : ' (' + t('rc.unavail') + ')')] as [string, string]),
    ...RC_CATS.map((c) => ['c:' + c, t('rc.catopt') + ': ' + t('rc.cat.' + c)] as [string, string]),
  ];
  const set = (i: number, patch: Partial<RcItem>) => R.onItem(i, patch);
  const amt = (it: RcItem, patch: Partial<RcAmount>): RcAmount | null => ({ ...(it.amt ?? { basis: 'idle' as const, pct: 10 }), ...patch });
  const move = (i: number, it: RcItem, j: number, d: number) => { const ch = it.ch.slice(); const [c] = ch.splice(j, 1); ch.splice(j + d, 0, c as string); set(i, { ch }); };
  const whole = sh && E ? E.filter((e) => e.item < 0).map((e) => fill(t('rc.err.' + e.code), { v: e.v ?? '' })).join(' ') : '';
  return (
    <div className="sbstack" id="rcsec">
      <Card title={t('rc.t')} actions={<><Button label={t('rc.addItem')} icon="add" type="outlined" intent="neutral" size="sm" disabled={rc.items.length >= RC_MAX} title={rc.items.length >= RC_MAX ? fill(t('rc.maxT'), { n: RC_MAX }) : ''} onClick={R.onItemAdd} />
        <Button label={t('rc.drop')} type="transparent" intent="neutral" size="sm" onClick={R.onDrop} /></>} body={<><p className="mut">{t('rc.d')}</p>{whole ? <span className="hlp">{whole}</span> : null}</>} />
      {rc.items.map((it, i) => {
        const a = it.amt, e1 = errs(i, 'prodmissing', 'catmissing', 'produnavail', 'dup'), e2 = errs(i, 'chnone', 'chbad', 'chdup'), e3 = errs(i, 'amtbasis', 'amtpct', 'amtfixed', 'amtrange'), e4 = errs(i, 'tplong');
        return (
          <div key={it.id + i} data-rc-item={i}><Card title={fill(t('rc.n'), { n: i + 1 })} actions={<Button icon="delete" type="transparent" intent="neutral" size="sm" aria={fill(t('rc.rm'), { n: i + 1 })} title={fill(t('rc.rm'), { n: i + 1 })} onClick={() => R.onItemRemove(i)} />} body={<>
            <Fld label={t('rc.ref')} req><Select opts={pop} val={refVal(it)} size="md" aria={t('rc.ref') + ' ' + (i + 1)} onChange={(v) => set(i, { ref: v.startsWith('p:') ? { kind: 'product', code: v.slice(2) } : { kind: 'cat', cat: v.slice(2) } })} />{e1 ? <span className="hlp">{e1}</span> : null}</Fld>
            <Fld label={t('rc.ch')} req>
              <div className="rw">{it.ch.map((c, j) => <span key={c} className="rw">
                <Chip label={(j + 1) + '. ' + t('ch.' + c)} onRemove={() => set(i, { ch: it.ch.filter((z) => z !== c) })} removeLabel={fill(t('rc.chrm'), { c: t('ch.' + c) })} />
                {j > 0 ? <Button icon="arrow_back" type="transparent" intent="neutral" size="sm" aria={fill(t('rc.chup'), { c: t('ch.' + c) })} onClick={() => move(i, it, j, -1)} /> : null}
                {j < it.ch.length - 1 ? <Button icon="arrow_forward" type="transparent" intent="neutral" size="sm" aria={fill(t('rc.chdn'), { c: t('ch.' + c) })} onClick={() => move(i, it, j, 1)} /> : null}</span>)}</div>
              <div className="rw">{RC_CHANNELS.filter((c) => !it.ch.includes(c)).map((c) => <Chip key={c} label={t('ch.' + c)} icon="add" selected={false} onClick={() => set(i, { ch: [...it.ch, c] })} />)}</div>
              {e2 ? <span className="hlp">{e2}</span> : null}
            </Fld>
            <Fld label={t('rc.amt')} req={false} opt>
              <Select opts={[['', t('rc.amt.none')], ...RC_BASES.map((b) => [b, t('rc.basis.' + b)] as [string, string])]} val={a ? a.basis : ''} size="md" aria={t('rc.amt') + ' ' + (i + 1)}
                onChange={(v) => set(i, { amt: v ? { basis: v as RcAmount['basis'], ...(v === 'fixed' ? { fixed: a?.fixed ?? 1 } : { pct: a?.pct ?? 10 }), ...(a?.min != null ? { min: a.min } : {}), ...(a?.max != null ? { max: a.max } : {}) } : null })} />
              {a ? <div className="g3">
                {a.basis === 'fixed' ? <Input id={`rc-fixed-${i}`} label={t('rc.fixed')} val={a.fixed == null ? '' : String(a.fixed)} suf={t('rc.bn')} onChange={(v) => set(i, { amt: amt(it, { fixed: num(v) }) })} inputProps={{ inputMode: 'decimal' }} />
                  : <Input id={`rc-pct-${i}`} label={t('rc.pct')} val={a.pct == null ? '' : String(a.pct)} suf="%" onChange={(v) => set(i, { amt: amt(it, { pct: num(v) }) })} inputProps={{ inputMode: 'decimal' }} />}
                <Input id={`rc-min-${i}`} opt label={t('rc.min')} val={a.min == null ? '' : String(a.min)} suf={t('rc.bn')} onChange={(v) => set(i, { amt: amt(it, { min: num(v) }) })} inputProps={{ inputMode: 'decimal' }} />
                <Input id={`rc-max-${i}`} opt label={t('rc.max')} val={a.max == null ? '' : String(a.max)} suf={t('rc.bn')} onChange={(v) => set(i, { amt: amt(it, { max: num(v) }) })} inputProps={{ inputMode: 'decimal' }} /></div> : null}
              {e3 ? <span className="hlp">{e3}</span> : null}
            </Fld>
            <Textarea id={`rc-tp-${i}`} opt label={t('rc.tp') + ' (' + it.tp.length + '/' + RC_TP_MAX + ')'} val={it.tp} max={RC_TP_MAX} err={e4} hint={t('rc.tpH')} onChange={(v) => set(i, { tp: v })} />
          </>} /></div>);
      })}
    </div>);
}
