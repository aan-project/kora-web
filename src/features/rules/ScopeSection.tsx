// The evaluation per entity in the editor (rules UI-01 to UI-05, owner decision 2026-10-29, P6c stage 3): the control "Evaluate per", the conditions on the instance, the relation blocks and the group "Any of".
// Presentational and built from the design-system Card, Select, Input, Button, SegmentedControl and Badge with the classes of the condition builder (.sbn, .sbrow, .sbfb, .sbfp). Rendered ONLY while the entity pack is active (rule UI-01).
import { Fragment, useState, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { Select } from '../../design-system/components/Controls';
import { DateField } from '../../design-system/components/Pickers';
import { Input } from '../../design-system/components/Field';
import { Icon } from '../../design-system/components/Icon';
import { SegmentedControl } from '../../design-system/components/SegmentedControl';
import { badgeProps } from '../../domain/badgeIcons';
import { ENT_RELS, SCOPE_KINDS, entFields, entFld, relDef } from '../../domain/features/scope.ts';
import { ftPackOn } from '../../domain/features/index.ts';
import { SR_ENUM, SR_MAXA, SR_MAXB, srBillion, srCatalog, srDV, srFld, srFmtCur, srKind, srOpL, srOpsFor, srTy, srUnitCode, type SrEditorState, type SrGroup, type SrLeaf, type SrTg } from '../../domain/rules';
import { fill } from '../../i18n/fill.ts';
import { useIntegration } from '../integration/useIntegration';
import { Fld } from '../shared/Fld';
import { Alert } from '../../design-system/components/Alert';

export interface ScopeActions {
  onKind(k: string): void; onAdd(tg: SrTg): void; onDel(tg: SrTg, id: string): void; onField(tg: SrTg, id: string, f: string): void; onOp(tg: SrTg, id: string, op: string): void; onVal(tg: SrTg, id: string, key: 'v' | 'v2', raw: string): void;
  onGroupOp(tg: SrTg, op: 'and' | 'or'): void; onRef(tg: SrTg, id: string, ref: { f: string; k: string } | null): void;
  onBlockAdd(): void; onBlockRel(id: string, rel: string): void; onBlockDel(id: string): void; onAnyAdd(): void; onAnyLv(id: string, lv: string, rel?: string): void; onAnyDel(id: string): void;
}
type Errs = { scope?: string; ent?: Record<string, string>; rb?: Record<string, string>; any?: Record<string, string>; cond?: Record<string, string> };
interface Ctx { S: SrEditorState; E: Errs; sh: boolean; A: ScopeActions; open: string; setOpen(k: string): void; q: string; setQ(q: string): void }
const tgKey = (tg: SrTg): string => (tg.w === 'scope' ? 'scope' : tg.w + ':' + tg.id);
interface FItem { id: string; label: string; sub: string; group: string; badge?: string }

function kindOf(S: SrEditorState, tg: SrTg): string | null {
  const sc = S.scope; if (!sc) return null;
  if (tg.w === 'scope') return sc.kind;
  if (tg.w === 'block') { const b = (S.relationBlocks ?? []).find((x) => x.id === tg.id); return b ? relDef(sc.kind, b.rel)?.to ?? null : null; }
  const a = (S.anyOf ?? []).find((x) => x.id === tg.id); return !a || a.lv === 'customer' ? null : a.lv === 'scope' ? sc.kind : relDef(sc.kind, a.rel ?? '')?.to ?? null;
}

/** The list of fields of a condition: an entity (its attributes, then its features under a Badge of their category, never a customer field) or the customer (the catalogue). */
function FieldList({ items, cur, onPick, kind, title }: { items: FItem[]; cur: string; onPick(f: string): void; kind: string | null; title: string }) {
  const { t } = usePrefs(), [q, setQ] = useState('');
  const ql = q.trim().toLowerCase(), L = items.filter((f) => !ql || f.label.toLowerCase().includes(ql) || f.sub.toLowerCase().includes(ql));
  return <div className="sbfp" data-scope-fp={kind ?? 'customer'}><div className="sbfps"><div className="inp s-md"><Icon name="search" /><input type="text" value={q} placeholder={t('sr.fp.search')} aria-label={t('sr.fp.search')} autoComplete="off" onChange={(e) => setQ(e.target.value)} /></div></div>
    {L.length ? <ul className="sbfl" role="listbox" aria-label={title}>{L.map((f, i) => (
      <Fragment key={f.id}>{f.group && f.group !== L[i - 1]?.group ? <li role="presentation" className="sbml">{f.badge ? <Badge label={t('ft.cat.' + f.badge)} {...badgeProps('featureCategory', f.badge)} /> : f.group}</li> : null}
        <li><button type="button" role="option" className={`sbfo${f.id === cur ? ' on' : ''}`} aria-selected={f.id === cur} onClick={() => onPick(f.id)}><span className="sbfol"><span className="fw6">{f.label}</span><span className="mut">{f.sub}</span></span></button></li></Fragment>))}</ul>
      : <div className="sbfe"><Icon name="search_off" /><span className="fw6">{t('sr.fp.noneT')}</span><span className="mut">{t('sr.fp.noneD')}</span></div>}</div>;
}

function useItems(kind: string | null): FItem[] {
  const { t } = usePrefs(), int = useIntegration();
  if (kind) {
    const F = entFields(kind as never), at = F.filter((f) => f.attr).map((f): FItem => ({ id: f.id, label: t('sr.efld.' + f.id), sub: t('sr.dt.' + (f.u === 'b' ? 'cur' : f.u === 'd' ? 'days' : f.u === 'p' ? 'pct' : f.ty === 'num' ? 'num' : f.ty)), group: t('sr.sc.fp.attr') }));
    const ft = F.filter((f) => !f.attr).sort((a, b) => (a.cat ?? '').localeCompare(b.cat ?? '')).map((f): FItem => ({ id: f.id, label: t('sr.efld.' + f.id), sub: t('sr.dt.' + (f.u === 'b' ? 'cur' : f.u === 'd' ? 'days' : f.u === 'p' ? 'pct' : f.ty === 'num' ? 'num' : f.ty)), group: t('ft.cat.' + f.cat), badge: f.cat }));
    return [...at, ...ft];
  }
  return srCatalog(int, undefined, true).map((f): FItem => ({ id: f[0], label: t('sr.fld.' + f[0]), sub: f[2] + ' · ' + t('sr.dt.' + srKind(f[0])), group: '' }));
}

/** The value of a condition by its type; a number may carry a unit (an amount is typed in rupiah and kept in billions, like the main conditions). */
function Val({ c, kind, er, onVal }: { c: SrLeaf; kind: string | null; er: boolean; onVal(key: 'v' | 'v2', raw: string): void }) {
  const { t, prefs } = usePrefs(), ef = kind ? entFld(kind, c.f) : undefined, ty = ef ? ef.ty : srTy(c.f), u = ef ? ef.u : srUnitCode(c.f) ?? '', cur = u === 'b', sf = u === 'd' ? t('sr.u.d') : u === 'p' ? '%' : u === 'y' ? t('sr.u.y') : '';
  if (ty === 'enum' || ty === 'bool') {
    const vals: readonly string[] = ty === 'bool' ? ['true', 'false'] : ef ? ef.values ?? [] : SR_ENUM[c.f] ?? [];
    return <Select opts={[['', t('brf.sel')] as const, ...vals.map((v) => [v, ty === 'bool' ? t('sr.b.' + v) : ef ? t('sr.eval.' + v) : srDV(c.f, v, prefs.lang)] as const)]} val={c.v} size="md" aria={t('sr.cond.val')} onChange={(v) => onVal('v', v)} />;
  }
  const isDate = ty === 'date', type = 'text';
  const inp = (p: 'v' | 'v2', lab: string) => isDate ? <DateField id={'scv-' + c.id + '-' + p} aria={lab} from={c[p]} size="md" err={er && p === 'v' ? ' ' : ''} onChange={(f) => onVal(p, f)} /> : <Input id={'scv-' + c.id + '-' + p} val={cur ? srFmtCur(c[p]) : c[p]} size="md" type={type} pre={cur ? 'Rp' : ''} suf={sf} err={er && p === 'v' ? ' ' : ''}
    onChange={(v) => onVal(p, cur ? srBillion(v.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 15)) : v)} inputProps={{ ...(type === 'text' ? { inputMode: cur ? 'numeric' : 'decimal' } : {}), autoComplete: 'off', 'aria-label': lab }} />;
  return c.op === 'btw' ? <div className="sbr">{inp('v', t('sr.cond.from'))}<span className="mut" aria-hidden="true">–</span>{inp('v2', t('sr.cond.to'))}</div> : inp('v', t('sr.cond.val'));
}

/** One condition. A customer branch may compare with another numeric field of the same kind (rule UI-04). */
function Row({ C, tg, c, n, kind, items, msg }: { C: Ctx; tg: SrTg; c: SrLeaf; n: number; kind: string | null; items: FItem[]; msg: string }) {
  const { t, prefs } = usePrefs(), int = useIntegration(), key = tgKey(tg) + '|' + c.id, open = C.open === key, ef = kind ? entFld(kind, c.f) : undefined;
  const label = kind ? (ef ? t('sr.efld.' + c.f) : c.f) : srFld(c.f) ? t('sr.fld.' + c.f) : c.f, sub = items.find((x) => x.id === c.f)?.sub ?? '';
  const ops = srOpsFor(kind, c.f).map((o) => [o, kind && ef?.ty === 'date' ? t('sr.opd.' + o) : srOpL(c.f, o, prefs.lang)] as const), isNum = !kind && srFld(c.f)?.[1] === 'num';
  const er = C.sh && !!msg;
  const nums = isNum ? srCatalog(int, undefined, true).filter((f) => f[1] === 'num' && f[0] !== c.f && srKind(f[0]) === srKind(c.f)) : [];
  return <div className={`sbn${er ? ' sber' : ''}`} data-nid={c.id} data-scope-row={tgKey(tg)}><div className="sbrow">
    <span aria-hidden="true" /><span className="srnm" aria-hidden="true">{n}</span>
    <div className="sbf"><button type="button" className="sbfb" aria-haspopup="listbox" aria-expanded={open} aria-label={t('sr.cond.field') + ': ' + label} onClick={() => C.setOpen(open ? '' : key)}>
      <span className="sbfl1"><span className="fw6">{label}</span><span className="mut">{sub}</span></span><Icon name="expand_more" /></button></div>
    <div className="sbo"><Select opts={ops} val={c.op} size="md" aria={t('sr.cond.op')} onChange={(v) => C.A.onOp(tg, c.id, v)} /></div>
    <div className="sbv">{isNum && nums.length ? <><SegmentedControl id={'scrf' + c.id} items={[['v', t('sr.vf.value')], ['f', t('sr.vf.field')]]} val={c.ref ? 'f' : 'v'} aria={t('sr.vf.t')} onChange={(v) => C.A.onRef(tg, c.id, v === 'f' ? { f: (nums[0] as { 0: string })[0], k: '' } : null)} />
      {c.ref ? <div className="sbr"><Select opts={[['', t('sr.vf.none')] as const, ...nums.map((f) => [f[0], t('sr.fld.' + f[0])] as const)]} val={c.ref.f} size="md" aria={t('sr.vf.ref')} onChange={(v) => C.A.onRef(tg, c.id, { f: v, k: c.ref!.k })} />
        <Input id={'sck-' + c.id} val={c.ref.k} size="md" type="text" pre="×" err={er ? ' ' : ''} onChange={(v) => C.A.onRef(tg, c.id, { f: c.ref!.f, k: v.replace(/[^\d.]/g, '').slice(0, 12) })} inputProps={{ inputMode: 'decimal', autoComplete: 'off', placeholder: '1', 'aria-label': t('sr.vf.mult') }} /></div>
        : <Val c={c} kind={kind} er={er} onVal={(k, v) => C.A.onVal(tg, c.id, k, v)} />}</> : <Val c={c} kind={kind} er={er} onVal={(k, v) => C.A.onVal(tg, c.id, k, v)} />}</div>
    <div className="sbx"><Button icon="delete_outline" type="transparent" intent="danger" size="sm" aria={fill(t('sr.sc.rmc'), { n })} onClick={() => C.A.onDel(tg, c.id)} /></div></div>
    {er ? <span className="hlp sbhl">{t(msg)}</span> : null}
    {open ? <FieldList items={items} cur={c.f} kind={kind} title={t('sr.cond.field')} onPick={(f) => { C.A.onField(tg, c.id, f); C.setOpen(''); }} /> : null}</div>;
}

/** The conditions of one target (the scope, a block or a branch): the leaves, "all / any" and "Add a condition". */
function Conds({ C, tg, tree }: { C: Ctx; tg: SrTg; tree: SrGroup }) {
  const { t, prefs } = usePrefs(), kind = kindOf(C.S, tg), items = useItems(kind), leaves = tree.kids.filter((k): k is SrLeaf => k.t === 'c');
  const msg = (c: SrLeaf): string => (C.E.ent?.[c.id] ?? C.E.cond?.[c.id] ?? '');
  void prefs;
  return <div className="sbg" data-nid={tree.id}><div className="sbgh"><span className="mut sbgl">{t('sr.g.how')}</span>
    <SegmentedControl id={'scg' + tgKey(tg)} items={[['and', t('sr.g.optAll')], ['or', t('sr.g.optAny')]]} val={tree.op} aria={t('sr.g.how')} onChange={(v) => C.A.onGroupOp(tg, v as 'and' | 'or')} /><span className="sp" />
    <Button label={t('sr.sc.add')} icon="add" type="outlined" intent="neutral" size="sm" disabled={leaves.length >= 12} onClick={() => C.A.onAdd(tg)} /></div>
    <div className="sbk">{leaves.length ? leaves.map((c, i) => <Row key={c.id} C={C} tg={tg} c={c} n={i + 1} kind={kind} items={items} msg={msg(c)} />) : <div className="sbe"><Icon name="inbox" /><span>{t('sr.sc.none')}</span></div>}</div></div>;
}

export function ScopeSection({ S, E, sh, A }: { S: SrEditorState; E: Errs; sh: boolean; A: ScopeActions }) {
  const { t } = usePrefs(), [open, setOpen] = useState(''), [q, setQ] = useState('');
  if (!ftPackOn()) return null;   // rule UI-01: nothing of the evaluation per entity while the pack is off
  const C: Ctx = { S, E, sh, A, open, setOpen, q, setQ }, sc = S.scope, blocks = S.relationBlocks ?? [], any = S.anyOf ?? [];
  const em = (k: string | undefined): ReactNode => (sh && k ? <span className="hlp">{t(k)}</span> : null);
  const kinds: (readonly [string, string])[] = [['', t('sr.sc.perC')], ...SCOPE_KINDS.map((k) => [k, t('sr.sc.k.' + k)] as const)];
  const per = <Card title={t('sr.sc.t')} body={<>
    <Alert intent="info" role="status" text={t('sr.sc.d')} />
    <Fld label={t('sr.sc.per')} err={sh && E.scope && !E.scope.startsWith('sr.v.any') ? E.scope : ''} req><Select opts={kinds} val={sc ? sc.kind : ''} size="md" aria={t('sr.sc.per')} onChange={A.onKind} /></Fld>
    <p className="mut">{t('sr.sc.warn')}</p>
    {sc ? <><div className="sec"><span className="fw6">{t('sr.sc.ent.t')}</span><span className="mut">{t('sr.sc.ent.d')}</span></div><Conds C={C} tg={{ w: 'scope' }} tree={sc.tree} /></> : null}</>} />;
  if (!sc) return per;
  const rels = Object.keys(ENT_RELS[sc.kind as keyof typeof ENT_RELS] ?? {});
  const relCard = <Card title={t('sr.sc.rel.t')} actions={<Button label={t('sr.sc.rel.add')} icon="add" type="outlined" intent="neutral" size="sm" disabled={blocks.length >= SR_MAXB || !rels.length} onClick={A.onBlockAdd} />} body={<>
    <Alert intent="info" role="status" text={t('sr.sc.rel.d')} />{em(E.rb?.['*'])}
    {blocks.length ? blocks.map((b, i) => <div className="sec" key={b.id} data-block={b.id}><div className="rw"><span className="fw6">{fill(t('sr.sc.rel.n'), { n: i + 1 })}</span>
      <Select opts={rels.map((r) => [r, t('sr.sc.r.' + r)] as const)} val={b.rel} size="md" aria={t('sr.sc.rel.pick')} onChange={(v) => A.onBlockRel(b.id, v)} /><span className="sp" />
      <Button icon="delete_outline" type="transparent" intent="danger" size="sm" aria={fill(t('sr.sc.rel.rm'), { n: i + 1 })} onClick={() => A.onBlockDel(b.id)} /></div>
      {em(E.rb?.[b.id])}<Conds C={C} tg={{ w: 'block', id: b.id }} tree={b.tree} /></div>) : <p className="mut">{t('sr.sc.rel.none')}</p>}</>} />;
  const lvOpts = (): (readonly [string, string])[] => [['customer', t('sr.sc.l.customer')], ['scope', t('sr.sc.l.scope')], ...rels.map((r) => ['block:' + r, t('sr.sc.l.block') + ' · ' + t('sr.sc.r.' + r)] as const)];
  const anyCard = <Card title={t('sr.sc.any.t')} actions={<Button label={t('sr.sc.any.add')} icon="add" type="outlined" intent="neutral" size="sm" disabled={any.length >= SR_MAXA} onClick={A.onAnyAdd} />} body={<>
    <Alert intent="info" role="status" text={t('sr.sc.any.d')} />{em(E.any?.['*'])}
    {any.length ? any.map((a, i) => <div className="sec" key={a.id} data-branch={a.id}><div className="rw"><span className="fw6">{fill(t('sr.sc.any.n'), { n: i + 1 })}</span>
      <Select opts={lvOpts()} val={a.lv === 'block' ? 'block:' + (a.rel ?? '') : a.lv} size="md" aria={t('sr.sc.any.lv')} onChange={(v) => (v.startsWith('block:') ? A.onAnyLv(a.id, 'block', v.slice(6)) : A.onAnyLv(a.id, v))} /><span className="sp" />
      <Button icon="delete_outline" type="transparent" intent="danger" size="sm" aria={fill(t('sr.sc.any.rm'), { n: i + 1 })} onClick={() => A.onAnyDel(a.id)} /></div>
      {em(E.any?.[a.id] ?? E.rb?.[a.id])}<Conds C={C} tg={{ w: 'any', id: a.id }} tree={a.tree} /></div>) : <p className="mut">{t('sr.sc.any.none')}</p>}</>} />;
  return <>{per}{relCard}{anyCard}</>;
}
