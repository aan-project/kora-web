// Signal rules, the editor's context tips (prototype srTips / srTipsVis): short hints about the focused condition, checks, and how a rule works. Pure; text is built in `lang`.
import { translate, type Lang } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { SR_FLOOD, srFld, srGroups, srKind, srLeaves, srNums, srOpL, type SrGroup } from './model.ts';
import type { SrFindings } from './validate.ts';

export interface SrTip { id: string; lv: 'info' | 'warn'; g: 'know' | 'cond' | 'check'; ic?: string; h?: string; x: string; m?: string }
const T = (lang: Lang, k: string): string => translate(lang, k);

/** srTips(S, F): `S.focus` picks the condition the tips talk about (the first one when none is focused). */
export function srTips(S: { tree: SrGroup; focus: string; touched: boolean; miss: string }, F: SrFindings, lang: Lang): SrTip[] {
  const L: SrTip[] = [], lf = srLeaves(S.tree), ev = F.ev, foc = lf.find((c) => c.id === S.focus) || lf[0], t = (k: string) => T(lang, k);
  if (!lf.length) L.push({ id: 'start', lv: 'info', g: 'know', ic: 'flag', x: t('sr.tip.start') });
  if (foc) L.push({ id: 'f:' + foc.f, lv: 'info', g: 'cond', ic: 'tune', h: t('sr.fld.' + foc.f), x: t('sr.fdesc.' + foc.f), m: fill(t('sr.tip.src'), { s: (srFld(foc.f) as readonly string[])[2] }) });
  if (foc) L.push({ id: 'op:' + foc.op, lv: 'info', g: 'cond', ic: 'rule', h: srOpL(foc.f, foc.op, lang), x: t('sr.opx.' + foc.op), m: fill(t('sr.tip.vt'), { y: t('sr.dt.' + srKind(foc.f)) }) });
  const E = F.E, bad = lf.find((c) => E.cond && E.cond[c.id]);
  if (bad && S.touched) L.push({ id: 'bad:' + bad.id, lv: 'warn', g: 'check', x: fill(t('sr.tip.bad'), { n: srNums(S.tree)[bad.id] as number, m: t((E.cond as Record<string, string>)[bad.id] as string) }) });
  if (lf.length && !E.cond && !E.grp) {
    if (ev.flood) L.push({ id: 'broad', lv: 'warn', g: 'check', x: fill(t('sr.tip.broad'), { p: ev.pct, x: SR_FLOOD.pct }) });
    else if (!ev.matched && ev.evald) L.push({ id: 'narrow', lv: 'warn', g: 'check', x: t('sr.tip.narrow') });
  }
  if (S.tree.op === 'or' && S.tree.kids.length > 1) L.push({ id: 'orroot', lv: 'info', g: 'know', x: t('sr.tip.orroot') });
  if (srGroups(S.tree).some((g) => g.n.kids.length === 1 && g.par)) L.push({ id: 'single', lv: 'info', g: 'know', x: t('sr.tip.single') });
  if (ev.ne || S.miss === 'nm') L.push({ id: 'ne', lv: 'info', g: 'know', x: t('sr.tip.ne') });
  L.push({ id: 'elig', lv: 'info', g: 'know', x: t('sr.tip.elig') });
  return L.filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i);
}
/** srTipsVis: the tips the user has not dismissed. */
export const srTipsVis = (tips: readonly SrTip[], hidden: ReadonlySet<string>): SrTip[] => tips.filter((x) => !hidden.has(x.id));
