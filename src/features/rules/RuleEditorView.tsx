// The Signal-rule editor page (prototype srHead() in edit mode, srEditPage() with srBuilder / srGroupHtml / srLeafHtml / srValueCtl / srFieldPanel / srLogicSummary / srTools and the node menu srNodePop).
// Presentational: the editor state (SrEditorState) and the commands come in as props (RuleEditorPage supplies them).
import { useReportDirty } from '../../lib/pageDirty';
import { DotText } from '../../design-system/components/DotText';
import { Fragment, useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { useActionMenu } from '../../design-system/components/popoverHost';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useFormLayout, type FormLayout } from '../../lib/formLayout';
import { PageHeader } from '../../app/shell/PageHeader';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { ChangeNotice } from '../../design-system/components/ChangeNotice';
import { Select, Switch } from '../../design-system/components/Controls';
import { SegmentedControl } from '../../design-system/components/SegmentedControl';
import { DateField, MultiSelect } from '../../design-system/components/Pickers';
import { AREA_ALL, AREAS, areaName } from '../../domain/areas/areas.ts';
import { Input, Textarea } from '../../design-system/components/Field';
import { Icon } from '../../design-system/components/Icon';
import { Tooltip } from '../../design-system/components/Tooltip';
import { ErrorState, AlertAction } from '../../design-system/components/States';
import { Wizard } from '../../design-system/components/Wizard';
import { can, roleHas } from '../../domain/roles/access.ts';
import { TYPES } from '../../domain/home/rmHome.ts';
import { RX_F, type RxWeights } from '../../domain/rx/weights.ts';
import {
  SR_CAND, SR_CAND_CLASS, SR_DEPTH, SR_ENUM, SR_FIELDS, SR_FLOOD, SR_MAXC, SR_OPS, SR_RI, srCanEdit, srCatalog, srDirty, srDV, srErr, srExpr, srExprText, srFindings, srFld, srForm, srFmtCur, srGroupLvl, srKind, srLeaves,
  srIsDerived, srLoc, srMapBad, srMoveTargets, srNums, srOpL, srStepErr, srTips, srTipsVis, srTy, srUnitCode, srVisible, srWordDiff, srWork,
  type RcError, type SrEditorState, type SrFindings, type SrGroup, type SrLeaf, type SrListCtx,
} from '../../domain/rules';
import { featureById, ftPackOn } from '../../domain/features/index.ts';
import { fill } from '../../i18n/fill.ts';
import { useIntegration } from '../integration/useIntegration';
import { Table } from '../home/HomeCards';
import { GroupTitle } from '../../design-system/components/Card';
import { FREEZE_DEFAULT, FREEZE_KEYS } from '../../domain/freeze/freeze.ts';
import { Fld } from '../shared/Fld';
import { PRODUCT_CATS } from '../../domain/products/taxonomy.ts';
import { RcSection, type RcActions } from './RcSection';
import { ScopeSection, type ScopeActions } from './ScopeSection';
import { SrFindPanel, SrSumItem } from './RulesLogic';
import { SrScoreBadge } from './RulesKitTable';
import { UserName, fillUsers } from '../shared/UserName';
import { badgeProps } from '../../domain/badgeIcons';
import { Chip } from '../../design-system/components/Chip';

export interface RuleEditorActions {
  onBack(): void; onStep(i: number): void; onUndo(): void; onRedo(): void; onSumToggle(): void; onLogicDismiss(): void;
  onAddLeaf(gid: string): void; onAddGroup(gid: string): void; onOp(gid: string, op: 'and' | 'or'): void; onMenu(id: string, e: MouseEvent<HTMLElement>): void;
  onFieldOpen(id: string): void; onFieldPick(nid: string, f: string): void; onFieldQuery(q: string): void; onFieldKind(k: string): void; onFieldClear(): void;
  onCond(id: string, key: 'op' | 'v', value: string): void; onVal(id: string, key: 'v' | 'v2', raw: string): void; onValCommit(id: string): void; onIn(id: string, v: string): void; onGoto(x: { at: string; fk: string; dr: string }): void; onDrawer(d: string): void;
  onForm(key: string, value: string): void; onRec(k: string): void; onRecAll(): void; onWon(): void; onQpOn(): void; onQp(k: string, v: string): void; onQpReset(): void; onWReset(): void; onW(k: string, v: string): void;
  /** the Recommendation candidates commands; only the provider-backed editor has them (rule RC-11) */ rc?: RcActions;
  /** rules FT-04, FT-05: the negation of a group and the reference of a condition to a field; the provider-backed editor has them */ onNot?(gid: string): void; onRefMode?(id: string, on: boolean): void; onRefPick?(id: string, f: string): void; onRefK?(id: string, raw: string): void;
  /** rules UI-02 to UI-04: the evaluation per entity (the scope, the relation blocks, the group "Any of"); the provider-backed editor has them */ sc?: ScopeActions;
  onViewResult(): void; onSave(): void; onSubmit(): void; onPublish(): void; onRetry(): void; onReload(): void;
}
export interface RuleEditorProps { ctx: SrListCtx; S: SrEditorState; weights: RxWeights; hidden: ReadonlySet<string>; stDir?: string | null; deny: boolean; menuId?: string; A: RuleEditorActions }

const wTxt = (t: (k: string) => string, w: RxWeights): string => RX_F.map((k) => t('hr.w.' + k) + ' ' + (w as any)[k]).join(' · ');

/** srHead() in edit mode. */
export function RuleEditorHead({ role, id, onBack }: { role: string; id: string; onBack: () => void }) {
  const { t } = usePrefs(), [layout, setLayout] = useFormLayout('rule');
  const crumbs: [string, string][] = [['#/home', t('nav.home')]];
  if (role === 'adm') crumbs.push(['#/rules', t('nav.rules')]);
  crumbs.push(['#/rules', t('nav.rulesL')]);
  if (!id) crumbs.push(['#/rules/new', t('sr.titleN')]); else crumbs.push(['#/rules/' + id, id], ['#/rules/' + id + '/edit', t('sr.crumbE')]);
  return <PageHeader crumbs={crumbs} title={id ? fill(t('sr.titleE'), { id }) : t('sr.titleN')} sub={t(roleHas(role as any, 'adm.signals') ? 'sr.noteA' : 'sr.noteP')} onBack={onBack} backLabel={t('hdr.back')} actions={<SegmentedControl id="formlayout" aria={t('fl.t')} val={layout} onChange={(v) => setLayout(v as FormLayout)} items={[['h', t('fl.h'), 'view_week'], ['v', t('fl.v'), 'view_agenda']]} />} />;
}

/** The node menu (srNodePop). `m` is where it opens. */
export function SrNodePop({ S, m, A }: { S: SrEditorState; m: { id: string; top: number; left: number; trigger?: HTMLElement | null }; A: { onMenuAct(act: string, id: string, to?: string): void; onMenuClose?(): void } }) {
  const { t, prefs } = usePrefs(), ref = useRef<HTMLDivElement>(null);
  useActionMenu(ref, A.onMenuClose ?? (() => undefined), m.trigger);   // pointer outside, Escape, Tab, arrows; focus back on the trigger
  const l = srLoc(S.tree, m.id);
  if (!l) return null;
  const n = l.n, isG = n.t === 'g', par = l.par, gs = srMoveTargets(S, n, par ? par.id : '', prefs.lang);
  const it = (act: string, ic: string, label: string, dis: boolean, to?: string, intent = 'neutral') => <Button key={act + (to || '')} label={label} icon={ic} type="transparent" intent={intent} disabled={dis} onClick={() => A.onMenuAct(act, n.id, to)} />;
  return <div className="pop srpop" ref={ref} role="menu" aria-label={t('sr.m.t')} style={{ position: 'fixed', top: m.top, left: m.left, right: 'auto' } as CSSProperties}>
    {isG && (ftPackOn() || (n as SrGroup).not) ? it('srnot', 'block', t((n as SrGroup).not ? 'sr.m.notOff' : 'sr.m.notOn'), false) : null}
    {it('srdupn', 'content_copy', t(isG ? 'sr.m.dupG' : 'sr.m.dupC'), false)}
    {it('srup', 'arrow_upward', t('sr.m.up'), l.i <= 0)}
    {it('srdn', 'arrow_downward', t('sr.m.dn'), !!par && l.i >= par.kids.length - 1)}
    <div className="sbml" role="presentation">{t('sr.m.to')}</div>
    {gs.length ? gs.map((g) => it('srmv', 'subdirectory_arrow_right', g.label, false, g.id)) : <p className="mut sbmn">{t('sr.m.noG')}</p>}
    {it('srdeln', 'delete_outline', t(isG ? 'sr.m.delG' : 'sr.m.delC'), false, undefined, 'danger')}
  </div>;
}

const catOf = (id: string): string => featureById(id)?.category ?? 'cash';
const CAT_ORDER = ['cash', 'transactions', 'transfers', 'investing', 'obligations', 'portfolio', 'failures', 'service', 'warnings'];
function FieldPanel({ S, c, A }: { S: SrEditorState; c: SrLeaf; A: RuleEditorActions }) {
  const { t } = usePrefs(), fp = S.fp as { q?: string; kind?: string }, q = String(fp.q || '').trim().toLowerCase(), kf = fp.kind || '';
  const dOn = ftPackOn(), cat = srCatalog(useIntegration(), undefined, dOn), L0 = cat.filter((f) => { const lab = t('sr.fld.' + f[0]).toLowerCase(), ds = t('sr.fdesc.' + f[0]).toLowerCase(); return (!kf || srKind(f[0]) === kf) && (!q || lab.includes(q) || ds.includes(q) || f[2].toLowerCase().includes(q)); });
  const L = dOn ? [...L0.filter((f) => !srIsDerived(f[0])), ...L0.filter((f) => srIsDerived(f[0])).sort((a, b) => CAT_ORDER.indexOf(catOf(a[0])) - CAT_ORDER.indexOf(catOf(b[0])))] : L0;   // rule FT-03: the derived features by category
  const kinds = ['cur', 'num', 'days', 'pct', 'yrs', 'enum', 'bool', 'date'].filter((k) => cat.some((f) => srKind(f[0]) === k));
  return <div className="sbfp"><div className="sbfps">
    <div className="inp s-md"><Icon name="search" /><input id="sbfp-q" type="text" value={fp.q || ''} placeholder={t('sr.fp.search')} aria-label={t('sr.fp.search')} autoComplete="off" onChange={(e) => A.onFieldQuery(e.target.value)} /></div>
    <Select opts={[['', t('sr.fp.allT')] as const, ...kinds.map((k) => [k, t('sr.dt.' + k)] as const)]} val={kf} size="md" aria={t('sr.fp.type')} onChange={A.onFieldKind} />
  </div>
  {L.length ? <ul className="sbfl" role="listbox" aria-label={t('sr.cond.field')}>{L.map((f, i) => (
    <Fragment key={f[0]}>{dOn && srIsDerived(f[0]) && !(L[i - 1] && srIsDerived((L[i - 1] as { 0: string })[0])) ? <li role="presentation" className="sbml">{t('sr.fp.derived')}</li> : null}
    {dOn && srIsDerived(f[0]) && catOf(f[0]) !== (L[i - 1] && srIsDerived((L[i - 1] as { 0: string })[0]) ? catOf((L[i - 1] as { 0: string })[0]) : '') ? <li role="presentation" className="sbml"><Badge label={t('ft.cat.' + catOf(f[0]))} {...badgeProps('featureCategory', catOf(f[0]))} /></li> : null}
    <li><button type="button" role="option" className={`sbfo${f[0] === c.f ? ' on' : ''}`} aria-selected={f[0] === c.f} onClick={() => A.onFieldPick(c.id, f[0])}>
      <span className="sbfol"><span className="fw6">{t('sr.fld.' + f[0])}</span><span className="mut"><DotText>{f[2]} · {t('sr.dt.' + srKind(f[0]))}</DotText></span></span><span className="mut sbfod">{t('sr.fdesc.' + f[0])}</span></button></li></Fragment>))}</ul>
    : <div className="sbfe"><Icon name="search_off" /><span className="fw6">{t('sr.fp.noneT')}</span><span className="mut">{t('sr.fp.noneD')}</span><div><Button label={t('sr.fp.clear')} type="outlined" intent="neutral" size="sm" onClick={A.onFieldClear} /></div></div>}
  </div>;
}

function ValueCtl({ c, er, A }: { c: SrLeaf; er: boolean; A: RuleEditorActions }) {
  const { t, prefs } = usePrefs(), ty = srTy(c.f), u = srUnitCode(c.f), cur = u === 'b', sf = u === 'd' ? t('sr.u.d') : u === 'p' ? '%' : u === 'y' ? t('sr.u.y') : '';
  const inp = (p: 'v' | 'v2', type: string, lab: string) => type === 'date' ? <DateField id={'sbv-' + c.id + '-' + p} aria={lab} from={c[p]} size="md" err={er && p === 'v' ? ' ' : ''} onChange={(f) => { A.onVal(c.id, p, f); A.onValCommit(c.id); }} /> : (
    <Input id={'sbv-' + c.id + '-' + p} val={cur ? srFmtCur(c[p]) : c[p]} size="md" type={type} pre={cur ? 'Rp' : ''} suf={type === 'date' ? '' : sf} err={er && p === 'v' ? ' ' : ''}
      onChange={(v) => A.onVal(c.id, p, v)} inputProps={{ onBlur: () => A.onValCommit(c.id), ...(type === 'text' ? { inputMode: cur ? 'numeric' : 'decimal' } : {}), autoComplete: 'off', 'aria-label': lab }} />);
  if (ty === 'enum' && c.op === 'in') {
    const sel = String(c.v).split('|').filter(Boolean);
    return <div className="sbch" role="group" aria-label={t('sr.cond.val')}>{(SR_ENUM[c.f] as readonly string[]).map((v) => (
      <Chip key={v} label={srDV(c.f, v, prefs.lang)} selected={sel.includes(v)} onClick={() => A.onIn(c.id, v)} />))}</div>;
  }
  if (ty === 'enum' || ty === 'bool') return <Select opts={[['', t('brf.sel')] as const, ...(SR_ENUM[c.f] as readonly string[]).map((v) => [v, srDV(c.f, v, prefs.lang)] as const)]} val={c.v} size="md" aria={t('sr.cond.val')} onChange={(v) => A.onCond(c.id, 'v', v)} />;
  const type = ty === 'date' ? 'date' : 'text';
  if (c.op === 'btw') return <div className="sbr">{inp('v', type, t('sr.cond.from'))}<span className="mut" aria-hidden="true">–</span>{inp('v2', type, t('sr.cond.to'))}</div>;
  return inp('v', type, t('sr.cond.val'));
}

/** Rule FT-05: the value of a condition is another numeric field of the same kind, times an optional multiplier. */
function RefCtl({ c, er, A, derived }: { c: SrLeaf; er: boolean; A: RuleEditorActions; derived: boolean }) {
  const { t } = usePrefs(), ctx = useIntegration(), r = c.ref as { f: string; k: string };
  const opts = srCatalog(ctx, undefined, derived).filter((f) => f[1] === 'num' && f[0] !== c.f && srKind(f[0]) === srKind(c.f));
  const all = opts.some((f) => f[0] === r.f) ? opts : [...opts, ...(srFld(r.f) ? [srFld(r.f) as (typeof opts)[number]] : [])];
  return <div className="sbr">
    <Select opts={[['', t('sr.vf.none')] as const, ...all.map((f) => [f[0], t('sr.fld.' + f[0])] as const)]} val={r.f} size="md" aria={t('sr.vf.ref')} onChange={(v) => A.onRefPick?.(c.id, v)} />
    <Input id={'sbv-' + c.id + '-k'} val={r.k} size="md" type="text" pre="×" err={er ? ' ' : ''} onChange={(v) => A.onRefK?.(c.id, v)} inputProps={{ onBlur: () => A.onValCommit(c.id), inputMode: 'decimal', autoComplete: 'off', placeholder: '1', 'aria-label': t('sr.vf.mult') }} /></div>;
}

interface BCtx { S: SrEditorState; E: ReturnType<typeof srErr>; nums: Record<string, number>; menu: string; A: RuleEditorActions; ctx: SrListCtx; leafN: number }

function Leaf({ c, B }: { c: SrLeaf; B: BCtx }) {
  const { t, prefs } = usePrefs(), { S, E, nums, A } = B, k = srFld(c.f) || SR_FIELDS[0]!, er = S.touched && E.cond && (E.cond as Record<string, string>)[c.id] ? (E.cond as Record<string, string>)[c.id]! : '';
  const open = !!(S.fp && (S.fp as { id: string }).id === c.id), mn = B.menu === c.id, ops = SR_OPS[k[1]]!.map((o) => [o, srOpL(c.f, o, prefs.lang)] as const);
  return <div className={`sbn${er ? ' sber' : ''}`} data-nid={c.id}><div className="sbrow">
    <button type="button" className="sbh" draggable data-drag={c.id} aria-haspopup="menu" aria-expanded={mn} aria-label={fill(t('sr.dnd.h'), { n: nums[c.id] as number })} title={t('sr.dnd.t')} onClick={(e) => A.onMenu(c.id, e)}><Icon name="drag_indicator" /></button>
    <span className="srnm" aria-hidden="true">{nums[c.id]}</span>
    <div className="sbf"><button type="button" className="sbfb" aria-haspopup="listbox" aria-expanded={open} title={t('sr.fdesc.' + c.f)} aria-label={t('sr.cond.field') + ': ' + t('sr.fld.' + c.f) + '. ' + t('sr.fdesc.' + c.f)} onClick={() => A.onFieldOpen(c.id)}>
      <span className="sbfl1"><span className="fw6">{t('sr.fld.' + c.f)}</span><span className="mut"><DotText>{k[2]} · {t('sr.dt.' + srKind(c.f))}</DotText></span></span><Icon name="expand_more" /></button></div>
    <div className="sbo"><Select opts={ops} val={c.op} size="md" aria={t('sr.cond.op')} onChange={(v) => A.onCond(c.id, 'op', v)} /></div>
    <div className="sbv">{(ftPackOn() || c.ref) && k[1] === 'num' ? <><SegmentedControl id={'rf' + c.id} items={[['v', t('sr.vf.value')], ['f', t('sr.vf.field')]]} val={c.ref ? 'f' : 'v'} aria={t('sr.vf.t')} onChange={(v) => A.onRefMode?.(c.id, v === 'f')} />{c.ref ? <RefCtl c={c} er={!!er} A={A} derived={ftPackOn()} /> : <ValueCtl c={c} er={!!er} A={A} />}</> : <ValueCtl c={c} er={!!er} A={A} />}</div>
    <div className="sbx"><Button icon="more_vert" type="transparent" intent="neutral" size="sm" aria={t('sr.m.t')} onClick={(e) => A.onMenu(c.id, e as any)} /></div>
  </div>{er ? <span className="hlp sbhl">{t(er)}</span> : null}
  {srMapBad(S as any, B.ctx.fx).includes(c.f) ? <span className="hlp sbhl"><Icon name="link_off" /> {t('sr.cond.unm')} <Button label={t('sr.cond.unmGo')} type="link" intent="brand" size="sm" onClick={() => A.onDrawer('srrd')} /></span> : null}
  {open ? <FieldPanel S={S} c={c} A={A} /> : null}</div>;
}

function Group({ g, B, isRoot, path }: { g: SrGroup; B: BCtx; isRoot: boolean; path: number[] }) {
  const { t } = usePrefs(), { S, E, A } = B, emp = !g.kids.length, er = S.touched && E.grp && (E.grp as Record<string, 1>)[g.id], mn = B.menu === g.id, lvl = srGroupLvl(S.tree, g.id);
  const title = isRoot ? t('sr.g.root') : fill(t('sr.g.n'), { n: path.join('.') }), full = srLeaves(S.tree).length >= SR_MAXC;
  return <div className={`sbg${isRoot ? ' sbroot' : ''}${er ? ' sber' : ''}`} data-nid={g.id} data-depth={lvl}>
    <div className="sbgh">
      {isRoot ? null : <button type="button" className="sbh" draggable data-drag={g.id} aria-haspopup="menu" aria-expanded={mn} aria-label={fill(t('sr.dnd.hg'), { n: title })} title={t('sr.dnd.t')} onClick={(e) => A.onMenu(g.id, e)}><Icon name="drag_indicator" /></button>}
      <span className="fw6 sbgt">{title}</span><span className="mut sbgl">{t('sr.g.how')}</span>
      <SegmentedControl id={'g' + g.id} items={[['and', t('sr.g.optAll')], ['or', t('sr.g.optAny')]]} val={g.op} aria={t('sr.g.how')} onChange={(v) => A.onOp(g.id, v as 'and' | 'or')} />
      {ftPackOn() || g.not ? <Chip label={t('sr.g.not')} title={t('sr.g.notT')} selected={!!g.not} testid={'sr-not-' + g.id} onClick={() => A.onNot?.(g.id)} /> : null}<span className="sp" />
      <Button label={t('sr.cond.add')} icon="add" type="outlined" intent="neutral" size="sm" disabled={full} onClick={() => A.onAddLeaf(g.id)} />
      <Button label={t('sr.g.add')} icon="account_tree" type="outlined" intent="neutral" size="sm" disabled={lvl + 1 > SR_DEPTH || full} onClick={() => A.onAddGroup(g.id)} />
      {isRoot ? null : <Button icon="more_vert" type="transparent" intent="neutral" size="sm" aria={t('sr.m.t')} onClick={(e) => A.onMenu(g.id, e as any)} />}</div>
    <div className="sbk" data-gid={g.id}>{g.kids.map((k, i) => k.t === 'c' ? <Leaf key={k.id} c={k} B={B} /> : <Group key={k.id} g={k} B={B} isRoot={false} path={path.concat(g.kids.slice(0, i + 1).filter((x) => x.t === 'g').length)} />)}
      {emp ? <div className={`sbe${er ? ' err' : ''}`} data-empty="1"><Icon name="inbox" /><span>{t('sr.g.empty')}</span></div> : null}</div></div>;
}

const markDiff = (x: { head: string; mid: string | null; tail: string }): ReactNode => {
  const parts: ReactNode[] = [];
  if (x.head) parts.push(x.head); if (x.mid !== null) parts.push(<mark key="m" className="sbdf">{x.mid}</mark>); if (x.tail) parts.push(x.tail);
  return parts.map((p, i) => <Fragment key={i}>{i ? ' ' : ''}{p}</Fragment>);
};

function Builder({ B }: { B: BCtx }) {
  const { t } = usePrefs(), { S, E, A } = B;
  let note: ReactNode = null;
  if (S.logicNote) {
    const L = S.logicNote as { from: string; to: string; m0?: number | null; m1?: number | null }, df = srWordDiff(L.from, L.to);
    note = <ChangeNotice cls="sbnote" title={t('sr.logic.t')} text={t('sr.logic.d')} rows={[[t('sr.logic.before').replace(/:$/, ''), markDiff(df[0])], [t('sr.logic.after').replace(/:$/, ''), markDiff(df[1])]]}
      foot={L.m0 != null && L.m1 != null ? <><Icon name="groups" /><span className="mut">{t('sr.logic.cntL')}</span><span className="fw6">{L.m0}</span><Icon name="arrow_forward" /><span className="fw6">{L.m1}</span></> : undefined}
      actions={<><Button label={t('sr.undo')} icon="undo" type="outlined" intent="neutral" size="sm" onClick={A.onUndo} /><Button label={t('sr.dismiss')} type="transparent" intent="neutral" size="sm" onClick={A.onLogicDismiss} /></>} />;
  } else if (S.orderNote) {
    note = <ChangeNotice cls="sbnote" tone="info" icon="info" role="status" title={t('sr.order.t')} actions={<Button label={t('sr.dismiss')} type="transparent" intent="neutral" size="sm" onClick={A.onLogicDismiss} />} />;
  }
  const rootErr = S.touched && E.conds ? <span className="hlp">{fill(t(E.conds as string), { m: SR_MAXC })}</span> : null;
  return <>{note}<div className="sbtree"><Group g={S.tree} B={B} isRoot path={[]} /></div>{rootErr}</>;
}

function LogicSummary({ S, E, A }: { S: SrEditorState; E: ReturnType<typeof srErr>; A: RuleEditorActions }) {
  const { t, prefs } = usePrefs(), tr = S.tree, nums = srNums(tr), lf = srLeaves(tr);
  if (!lf.length) return <p className="mut">{t('sr.sum.none')}</p>;
  const bad = (E && E.cond ? E.cond : null) as Record<string, string> | null, open = !!S.sumOpen;
  return <div className="sbsumw"><p className="sbsum">{fill(t('sr.sum.lead'), { x: srExprText(tr, prefs.lang) })}</p>
    {open ? <><p className="mut">{t(tr.op === 'or' ? 'sr.sum.rootAny' : 'sr.sum.rootAll')}</p><ul className="sbsl">{tr.kids.filter((x) => x.t === 'c' || x.kids.length).map((x) => <SrSumItem key={x.id} n={x} nums={nums} top={false} bad={bad} />)}</ul></> : null}
    <div className="sbexp"><span className="mut">{t('sr.sum.eff')}</span> <code>{srExpr(tr, nums, true, prefs.lang)}</code></div>
    <div><Button label={t(open ? 'sr.sum.hide' : 'sr.sum.show')} iconRight={open ? 'expand_less' : 'expand_more'} type="transparent" intent="neutral" size="sm" onClick={A.onSumToggle} /></div></div>;
}

function Tools({ F, nTips, A }: { F: SrFindings; nTips: number; A: RuleEditorActions }) {
  const { t } = usePrefs(), rd = F.rd;
  const tb = (d: string, ic: string, lab: string, dot: string, cnt: number | string) => (
    <Tooltip key={d} placement="top" trigger={
      <button type="button" className="anv-b jtl" aria-label={lab} aria-haspopup="dialog" onClick={() => A.onDrawer(d)}>
        <span className="anv-n"><Icon name={ic} /></span>{dot ? <span className={`jdot i-${dot}`} aria-hidden="true" /> : null}{cnt ? <Chip label={String(cnt)} selected hidden /> : null}<span className="anv-t">{lab}</span></button>}>{lab}</Tooltip>);
  return <div className="anv-tools" role="group" aria-label={t('sr.ctx.t')}>{tb('srrd', 'fact_check', t('sr.ctx.int'), SR_RI[rd.st] as string, '')}{tb('srtp', 'lightbulb', t('sr.ctx.tips'), '', nTips || '')}{tb('srac', 'history', t('sr.ctx.act'), '', '')}</div>;
}

export function RuleEditorView(p: RuleEditorProps) {
  const { t, prefs } = usePrefs(), { ctx, S, A } = p, { role, actor, rules, fx, d } = ctx, lang = prefs.lang;
  const canP = (perm: string) => can(role, perm, { actdeny: p.deny });
  const gone = (desc?: string) => <Card body={<ErrorState size="lg" icon="error_outline" title={t('sr.goneT')} desc={desc || t('sr.goneD')} cta={<LinkButton label={t('sr.backList')} href="#/rules" type="outlined" intent="neutral" />} />} />;
  const ex = S.id ? rules.find((x) => x.id === S.id) ?? null : null;
  if (S.id && (!ex || !srVisible(ex, role, actor))) return gone();
  if (!S.id && !roleHas(role, 'sig.propose')) return gone(t('sr.noEditD'));
  if (ex && !srCanEdit(ex, role, actor) && !S.done) {
    const w = srWork(ex), why = w && ['proposed', 'approved'].includes(w.status) ? 'sr.noEditRev' : w && w.owner !== actor ? 'sr.noEditOwn' : 'sr.noEditD';
    return <Card body={<ErrorState size="lg" icon="lock" title={t('sr.noEditT')} desc={fill(t(why), { n: w ? w.owner : ex.owner })} cta={<LinkButton label={t('tbl.view')} href={'#/rules/' + ex.id} type="outlined" intent="neutral" />} />} />;
  }
  if (S.done) {
    const r = ex, w = r ? srWork(r) || r : null;
    return <Card body={<div className="state ok s-lg" role="status"><Icon name="check_circle" /><h3>{t('sr.done.' + S.done)}</h3>
      <p className="mut">{fill(t('sr.doneD.' + S.done), { n: r ? r.name : '', v: r ? (S.done === 'publish' ? r.ver : ((w as any) && (w as any).n) || r.ver) : '' })}</p>
      <div className="rw" style={{ justifyContent: 'center' }}><LinkButton label={t('sr.backList')} href="#/rules" type="outlined" intent="neutral" />{r ? <LinkButton label={t('sr.d.open')} href={'#/rules/' + r.id} /> : null}</div></div>} />;
  }
  // rule FP-01: the field list of a condition closes with a press outside it (the field button, the list and the popovers drawn over it are inside), so it never stays open under another dropdown
  const fpId = (S.fp as { id?: string } | null)?.id ?? '';
  useEffect(() => {
    if (!fpId) return;
    const down = (e: globalThis.MouseEvent) => { const n = e.target as Element | null; if (n && !n.closest('.sbfp, .sbfb, .fpop-fix')) A.onFieldOpen(fpId); };
    document.addEventListener('mousedown', down, true); return () => document.removeEventListener('mousedown', down, true);
  }, [fpId, A]);
  useReportDirty(srDirty(S as any), true);   // PT-03: the tab of the editor shows that the draft is not saved; the editor asks by itself before it is left
  const R = srForm(S), isNew = !ex, E = srErr(R, S.full, S.id, rules, fx, typeof A.rc === 'object' ? A.rc.cat : undefined), F = srFindings(R, S.id, undefined, { rules, d, fx, lang, cat: typeof A.rc === 'object' ? A.rc.cat : undefined }), sh = S.touched;
  const ek = (k: string): string => (sh && (E as any)[k] ? (E as any)[k] : ''), et = (k: string): string => (ek(k) ? fill(t(ek(k)), { n: ({ name: 80, why: 200, obj: 200, note: 500 } as Record<string, number>)[k] ?? '' }) : '');
  const w = ex ? srWork(ex) : null, wChanged = S.wOn && RX_F.some((k) => Number(S.wv[k]) !== (p.weights as any)[k]), dirty = srDirty(S as any);
  const msgs: Record<string, string> = { save: 'sr.e.save', conflict: 'sr.e.conflict', dup: 'sr.e.dup', src: 'sr.e.src', trans: 'sr.e.trans', resub: 'sr.e.resub' };
  const al = S.err ? <Alert intent="danger" text={fill(t(msgs[S.err] || 'sr.e.save'), { v: (ex ? ex.ver : 0) + 1, u: 'Fikri Ramadhan' })} extra={S.err === 'save' ? <AlertAction k="state.retry" onClick={A.onRetry} /> : S.err === 'conflict' ? <AlertAction k="sr.reload" onClick={A.onReload} /> : undefined} /> : null;
  const wd = w && (w as any).dec && w.status === 'rejected' ? (w as any).dec : null;
  const dec = wd ? <Alert intent="warning" text={fill(t('sr.rejNote'), { n: wd.reason || '—', u: wd.by })} />
    : (w && w.status === 'rejected' && (w as any).rej ? <Alert intent="warning" text={fill(t('sr.rejNote0'), { n: (w as any).rej })} /> : null);
  const rev = ex && S.newRev ? <Alert intent="info" role="status" text={fill(t('sr.noteRev'), { v: ex.ver, n: ex.ver + 1 })} /> : null;
  const sel = (k: string, label: string, opts: readonly (readonly [string, string])[], req: boolean) => <Fld label={label} err={ek(k)} req={req} opt={!req}><Select opts={opts} val={S[k]} size="md" aria={label} onChange={(v) => A.onForm(k, v)} /></Fld>;
  const used = [...new Set(srLeaves(S.tree).map((c) => c.f))];
  const wsum = RX_F.reduce((n, k) => n + (Number(S.wv[k]) || 0), 0);
  /** Rule AR-02: the Administrator picks the areas (the MultiSelect of the design system, the list of Core Banking, `All` alone); every other role works in the own area, which is shown and cannot be changed. */
  const admArea = roleHas(role, 'sig.publish'), areas: string[] = S.areas ?? [AREA_ALL];
  const areaField = admArea
    ? <MultiSelect key={areas.includes(AREA_ALL) ? 'all' : 'some'} id="srd-area" req label={t('sr.f.area')} opts={[[AREA_ALL, t('sr.area.all')], ...AREAS.map((a) => [a.id, a.name] as const)]} val={areas} ph={t('sr.area.ph')} hint={t('sr.area.hintA')} onChange={(v) => { const had = areas.includes(AREA_ALL), next = v.includes(AREA_ALL) && !had ? [AREA_ALL] : v.filter((x) => x !== AREA_ALL); A.onForm('areas', (next.length ? next : [AREA_ALL]) as never); }} />
    : <Input id="srd-area" label={t('sr.f.area')} val={areas.map((a) => (a === AREA_ALL ? t('sr.area.all') : areaName(a))).join(', ')} hint={t('sr.area.hintP')} onChange={() => undefined} ro />;
  const c1 = <Card title={t('sr.s1')} body={<>
    <div className="rw sbfam"><Badge label={t('sr.family')} {...badgeProps('fixed', 'sr.family')} /><span className="mut">{t('sr.familyD')}</span></div>
    <Input id="srd-name" req label={t('sr.f.name')} val={S.name} err={et('name')} onChange={(v) => A.onForm('name', v)} inputProps={{ maxLength: 80 }} />
    <Textarea id="srd-obj" req label={t('sr.f.obj') + ' (' + S.obj.length + '/200)'} val={S.obj} max={200} err={ek('obj')} hint={t('sr.f.objH')} onChange={(v) => A.onForm('obj', v)} />
    <div className="g2">{sel('type', t('sr.f.type'), TYPES.map((k) => [k, t('type.' + k)] as const), true)}{sel('sev', t('sr.f.sev'), ['high', 'medium', 'low'].map((k) => [k, t('pri.' + k)] as const), true)}</div>
    {areaField}
    <Textarea id="srd-note" opt label={t('sr.f.rat') + ' (' + S.note.length + '/500)'} val={S.note} max={500} err={ek('note')} onChange={(v) => A.onForm('note', v)} />
    <div className="g2"><Input id="srd-tags" opt label={t('sr.f.tags')} val={S.tags} hint={t('sr.f.tagsH')} onChange={(v) => A.onForm('tags', v)} inputProps={{ maxLength: 80 }} /><DateField id="srd-review" opt label={t('sr.f.review')} from={S.review} onChange={(f) => A.onForm('review', f)} /></div>
    <div className="g2"><DateField id="srd-from" opt label={t('sr.f.from')} from={S.from} onChange={(f) => A.onForm('from', f)} /><DateField id="srd-to" opt label={t('sr.f.to')} from={S.to} err={et('to')} onChange={(f) => A.onForm('to', f)} /></div>
    <p className="mut">{fillUsers(t('sr.f.owner'), { n: <UserName name={S.owner} role={S.ownerRole} />, r: t('role.' + S.ownerRole + '.name') })}</p></>} />;
  const B: BCtx = { S, E, nums: srNums(S.tree), menu: p.menuId || '', A, ctx, leafN: 0 };
  const c2 = <>
    <Card title={t('sr.s2')} actions={<><Button label={t('sr.undo')} icon="undo" type="outlined" intent="neutral" size="sm" disabled={S.hi <= 0} onClick={A.onUndo} /><Button label={t('sr.redo')} icon="redo" type="outlined" intent="neutral" size="sm" disabled={S.hi >= S.hs.length - 1} onClick={A.onRedo} /></>} body={<><p className="mut">{t('sr.s2d')}</p><Builder B={B} /></>} />
    {A.sc ? <ScopeSection S={S} E={E as never} sh={sh} A={A.sc} /> : null}
    <Card title={t('sr.sum.t')} body={<LogicSummary S={S} E={E} A={A} />} />
    <Card title={t('sr.fd.t')} body={<SrFindPanel touched={sh} hasTree={srLeaves(S.tree).length > 0} F={F} onGoto={A.onGoto} />} /></>;
  const c3 = <><Card title={t('sr.s3')} body={<>
    <Textarea id="srd-why" opt label={t('sr.f.why') + ' (' + S.why.length + '/200)'} val={S.why} max={200} err={ek('why')} hint={fill(t('sr.f.whyH'), { v: used.map((k) => '{' + k + '}').join(' ') || '—' })} onChange={(v) => A.onForm('why', v)} />
    <div className="sec"><span className="fw6">{t('sr.s4')}</span> <span className="mut">{t('sr.s4d')}</span>
      <Switch id="srd-recall" label={t('sr.rec.all')} checked={S.recAll} onChange={() => A.onRecAll()} />
      {S.recAll ? null : <><div className="sbstack">{[...PRODUCT_CATS, 'other' as const].map((k) => {
        const keys = (SR_CAND[S.type] as readonly string[]).filter((x) => (k === 'other' ? !PRODUCT_CATS.some((c) => (SR_CAND_CLASS[c] ?? []).includes(x)) : (SR_CAND_CLASS[k] ?? []).includes(x)));
        if (k === 'other' && !keys.length) return null;
        return <div className="sec" key={k} data-rec-class={k}><span className="fw6">{k === 'other' ? t('sr.rec.other') : t('pd.cat.' + k)}</span>{keys.length ? <div className="srl">{keys.map((x) => <Switch key={x} id={'srd-rec-' + x} label={t('sr.cand.' + x)} checked={S.recSel.includes(x)} onChange={() => A.onRec(x)} />)}</div> : <p className="mut">{t('sr.rec.noauto')}</p>}</div>;
      })}</div>{ek('recs') ? <span className="hlp">{t(E.recs as string)}</span> : null}</>}</div>
  </>} />
    {A.rc && typeof A.rc === 'object' ? <RcSection rc={S.rc} E={E.rc as RcError[] | undefined} sh={sh} R={A.rc} /> : null}</>;
  const wRows = RX_F.map((k) => <tr key={k}><td><span className="fw6">{t('rx.f.' + k)}</span></td><td className="num" style={{ width: 112 }}><div className={`inp s-sm${E.w && sh ? ' err' : ''}`}>
    <input type="number" min={0} max={100} step={1} value={String(S.wv[k])} aria-label={t('rx.f.' + k)} onChange={(e) => A.onW(k, e.target.value)} /></div></td><td className="num">{(p.weights as any)[k]}%</td></tr>);
  const c5 = <Card title={t('sr.s5')} body={<><Alert intent="info" role="status" text={t('sr.s5d')} />
    <Switch id="srd-won" label={t('sr.w.use')} checked={S.wOn} onChange={() => A.onWon()} />
    {S.wOn ? <><div className="rw">{wChanged ? <SrScoreBadge size="sm" /> : <Badge label={t('sr.w.same')} {...badgeProps('fixed', 'sr.w.same')} />}<Button label={t('sr.w.reset')} type="transparent" intent="neutral" size="sm" onClick={A.onWReset} /></div>
      <Table head={<><th>{t('rx.th.f')}</th><th className="num">{t('sr.w.rule')}</th><th className="num">{t('sr.w.master')}</th></>}
        rows={<>{wRows}<tr><td><span className="fw6">{t('rx.th.tot')}</span></td><td className="num"><span className="fw6" id="srw-sum">{wsum}%</span></td><td className="num">100%</td></tr></>} minW={420} />
      {ek('w') ? <Alert intent="danger" text={fill(t('sr.v.w'), { n: wsum })} /> : null}</>
      : <span className="mut">{t('sr.w.masterD')}: {wTxt(t, p.weights)}</span>}</>} />;
  const c6 = <Card title={t('sr.s6')} body={<><Alert intent="info" role="status" text={t('sr.s6d')} />
    <div className="g3"><Input id="srd-cool" req label={t('sr.f.cool')} val={S.cool} err={et('cool')} suf={t('sr.u.d')} onChange={(v) => A.onForm('cool', v)} inputProps={{ inputMode: 'numeric' }} />
      <Input id="srd-stale" req label={t('sr.f.stale')} val={S.stale} err={et('stale')} suf={t('sr.u.d')} onChange={(v) => A.onForm('stale', v)} inputProps={{ inputMode: 'numeric' }} />
      <Input id="srd-cap" req label={t('sr.f.cap')} val={S.cap} err={et('cap')} onChange={(v) => A.onForm('cap', v)} inputProps={{ inputMode: 'numeric' }} /></div>
    <div className="sec"><GroupTitle text={t('sr.qp.t')} /><p className="mut">{t('sr.qp.d')}</p>
      <Switch id="srd-qpon" label={t('sr.qp.use')} checked={S.qpOn} onChange={() => A.onQpOn()} />
      {S.qpOn ? <><div className="rw"><Button label={t('sr.qp.reset')} type="transparent" intent="neutral" size="sm" onClick={A.onQpReset} /></div>
        <Table head={<><th>{t('out.outcome')}</th><th className="num">{t('sr.qp.rule')}</th><th className="num">{t('sr.qp.master')}</th></>}
          rows={<>{FREEZE_KEYS.map((k) => <tr key={k}><td><span className="fw6">{t('out.' + k)}</span></td><td className="num" style={{ width: 120 }}><div className={`inp s-sm${ek('qp') ? ' err' : ''}`}><input type="number" min={0} max={730} step={1} data-qp={k} value={S.qpv[k]} aria-label={t('out.' + k)} onChange={(e) => A.onQp(k, e.target.value)} /></div></td><td className="num">{FREEZE_DEFAULT[k]}</td></tr>)}</>} minW={420} />
        {ek('qp') ? <p className="mut" role="alert">{fill(t('fz.range'), { max: 730 })}</p> : null}</>
        : <span className="mut">{t('sr.qp.masterD')}</span>}</div>
    <Fld label={t('sr.f.miss')} err="" req><Select opts={[['ne', t('sr.miss.ne')], ['nm', t('sr.miss.nm')]]} val={S.miss} size="md" aria={t('sr.f.miss')} onChange={(v) => A.onForm('miss', v)} /></Fld><p className="mut">{t('sr.miss.d')}</p></>} />;
  const resub = !!w && w.status === 'rejected';
  const noPerm = !canP('sig.propose'), why0 = S.busy ? t('sr.dis.busy') : noPerm ? t('sr.dis.perm') : '', blk = sh && F.nErr ? t(F.nErr === 1 ? 'sr.bar.blk1' : 'sr.bar.blk').replace('{n}', String(F.nErr)) : '';
  const barMsg = why0 || blk || (dirty ? t('sr.unsaved') : (isNew ? t('sr.bar.new') : t('sr.saved')));
  const direct = roleHas(role, 'sig.publish') && (!w || w.ownerRole === 'adm');   // rule AR-05: what the Administrator makes is published by the Administrator, without approval
  const subBtn = direct ? <Button label={S.busy ? t('sr.saving') : t(S.flood ? 'sr.pubAny' : 'sr.pub')} iconRight="publish" disabled={S.busy || !canP('sig.publish')} title={S.busy ? t('sr.dis.busy') : !canP('sig.publish') ? t('sr.dis.perm') : ''} onClick={A.onPublish} />
    : <Button label={S.busy ? t('sr.saving') : t(resub ? 'sr.resubmit' : 'sr.submit')} iconRight="send" disabled={S.busy || !canP('sig.propose')} title={why0} onClick={A.onSubmit} />;   // every other role sends a rule for approval; a Branch Manager approves and an Administrator publishes (rule RL-02)
  const bar = <div className="odbar st" role="region" aria-label={t('sr.bar.t')}><div className="odbar-r"><span className="odbar-ic"><Icon name={dirty ? 'edit_note' : 'task_alt'} /></span>
    <div className="m"><div className="odbar-l"><span className="fw6">{S.name.trim() || t('sr.titleN')}</span>{ex ? <span className="mut">{ex.id}</span> : null}</div><div className="odbar-t mut" role="status">{barMsg}</div></div></div>
    <div className="odbar-a"><Button label={t('sr.viewRes')} icon="play_arrow" type="outlined" intent="neutral" disabled={S.busy} title={S.busy ? t('sr.dis.busy') : ''} onClick={A.onViewResult} />
      <Button label={t('sr.saveD')} type="transparent" intent="neutral" disabled={S.busy || !canP('sig.propose')} title={why0} onClick={A.onSave} /></div></div>;
  const flood = S.flood ? <Alert intent="warning" text={fill(t('sr.floodT'), { p: SR_FLOOD.pct, m: SR_FLOOD.min })} /> : null;
  const cur = Math.min(Math.max(S.step || 0, 0), 4), stE = srStepErr(E, sh);
  const [layout] = useFormLayout('rule'), vert = layout === 'v', [vsec, setVsec] = useState(0);   // DK-24: horizontal (the stepper along the top, one step at a time, Back and Next) or vertical (every step is a section of one page, a rail of the steps in the side column, no Back and Next)
  const stp = <Wizard id="srstp" variant={vert ? 'vertical' : 'numbered'} cur={vert ? vsec : cur} aria={t('sr.stp.aria')} onStep={vert ? (i) => { setVsec(i); document.getElementById('sbs-' + i)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } : A.onStep} steps={[
    { label: t('sr.stp.1'), sub: S.name.trim() || '—', err: stE[0] },
    { label: t('sr.stp.2'), sub: fill(t('sr.stp.cond'), { n: srLeaves(S.tree).length }), err: stE[1] },
    { label: t('sr.stp.3'), sub: S.recAll ? t('sr.cs.rec.all') : fill(t('sr.cs.rec.n'), { n: S.recSel.length }), err: stE[2] },
    { label: t('sr.stp.4'), sub: S.wOn && wChanged ? fill(t('sr.cs.w.custom'), { n: wsum }) : t('sr.cs.w.master'), err: stE[3] },
    { label: t('sr.stp.5'), sub: `${S.cool} ${t('sr.u.d')} · ${S.stale} ${t('sr.u.d')} · ${S.cap}`, err: stE[4] }]} />;
  const panes = [c1, c2, c3, c5, c6];
  const body = vert ? <div className="sbstack">{panes.map((c, i) => <section key={i} id={'sbs-' + i} aria-label={t('sr.stp.' + (i + 1))}>{c}</section>)}</div> : panes[cur];
  const nav = vert ? <Card title="" body={<div className="sbnav last">{subBtn}</div>} /> : <Card title="" body={<div className={`sbnav${cur === 4 ? ' last' : ''}`}>{cur > 0 ? <Button label={t('sn.back')} icon="arrow_back" type="outlined" intent="neutral" onClick={() => A.onStep(cur - 1)} /> : null}
    {cur < 4 ? <Button label={t('sn.next')} iconRight="arrow_forward" intent="brand" onClick={() => A.onStep(cur + 1)} /> : subBtn}</div>} />;
  const tips = srTipsVis(srTips(S, F, lang), p.hidden).length;
  return <div className="sbpage"><div className="sbmain">{al}{dec}{rev}{flood}{vert ? null : <div className="sbstw">{stp}</div>}
    {vert ? body : <div className={`sbpane${p.stDir ? ' sb-' + p.stDir : ''}`} data-step={cur}>{body}</div>}</div>
    <aside className={`sbaside${vert ? ' sbs' : ''}`} aria-label={t('sr.bar.t')}>{vert ? <div className="stpv">{stp}</div> : null}<Tools F={F} nTips={tips} A={A} />{bar}{nav}</aside></div>;
}
