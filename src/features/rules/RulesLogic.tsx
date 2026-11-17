// Shared pieces of the Signal-rules pages: the readable condition list (srSumHtml / srCondList), the findings panel (srFindHtml) and the change table (Object, Before, After).
import { trendCls } from '../../domain/widgets';
import type { ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { Alert } from '../../design-system/components/Alert';
import { srLeaves, srNums, srSumText, type SrFindings, type SrGroup, type SrNode } from '../../domain/rules';
import { fill } from '../../i18n/fill.ts';
import { badgeProps } from '../../domain/badgeIcons';
import { Table } from '../home/HomeCards';

/** srSumHtml(n, nums, top, bad). */
export function SrSumItem({ n, nums, top, bad }: { n: SrNode; nums: Record<string, number>; top: boolean; bad?: Record<string, string> | null }) {
  const { t, prefs } = usePrefs();
  if (n.t === 'c') {
    const b = !!(bad && bad[n.id]);
    return <li><span className={`srnm${b ? ' inc' : ''}`}>{nums[n.id] || '?'}</span><span>{srSumText(n, prefs.lang)}</span>{b ? <span className="mut"> ({t('sr.sum.inc')})</span> : null}</li>;
  }
  const k = n.kids.filter((x) => x.t === 'c' || x.kids.length), head = (n.not ? t('sr.NOT') + ' · ' : '') + t(n.op === 'or' ? 'sr.sum.any' : 'sr.sum.all');   // rule FT-04
  return <li className="srsg">{top && !n.not ? null : <span className="srsh">{head}</span>}<ul>{k.map((x) => <SrSumItem key={x.id} n={x} nums={nums} top={false} bad={bad} />)}</ul></li>;
}
/** srCondList(tree). */
export function SrCondList({ tree }: { tree: SrGroup }) {
  const nums = srNums(tree);
  if (tree.not) return <ul className="sbsl"><SrSumItem n={tree} nums={nums} top={false} /></ul>;   // rule FT-04: a negated root keeps its marker
  return <ul className="sbsl">{tree.kids.filter((x) => x.t === 'c' || x.kids.length).map((x) => <SrSumItem key={x.id} n={x} nums={nums} top={false} />)}</ul>;
}

export type SrDiffRow = readonly [string, string, string];
/** The changes between two versions of a rule as a table (rules DT-09 and DT-15): Object, Before, After, one row per change; `matched` adds a last row with the number of
 *  customers each version matches today, with the difference, so the effect of the change is read in the same place. */
export function SrDiffTable({ rows, matched }: { rows: readonly SrDiffRow[]; matched?: readonly [number, number] }) {
  const { t } = usePrefs();
  if (!rows.length) return <p className="mut">{t('sr.diff.none')}</p>;
  const d = matched ? matched[1] - matched[0] : 0;
  return <Table head={<><th>{t('lg.th.obj')}</th><th>{t('lg.before')}</th><th>{t('lg.after')}</th></>} minW={480}
    rows={<>{rows.map((c, k) => <tr key={k}><td>{t(c[0])}</td><td>{c[1]}</td><td>{c[2]}</td></tr>)}
      {matched ? <tr data-testid="sr-diff-imp"><td className="fw6">{t('sr.rv.imp')}</td><td>{matched[0]}</td><td><span className="fw6">{matched[1]}</span> <span className={`mut ${trendCls(d)}`.trim()}>({(d >= 0 ? '+' : '') + d})</span></td></tr> : null}</>} />;
}

/** srFindHtml(S, F): blocking errors, warnings and information with an optional "go to" button. */
export function SrFindPanel({ touched, hasTree, F, onGoto }: { touched: boolean; hasTree: boolean | SrGroup; F: SrFindings; onGoto?: (x: { at: string; fk: string; dr: string }) => void }) {
  const { t } = usePrefs();
  const vis = F.items.filter((x) => x.lv !== 'err' || touched);
  const al = { err: 'danger', warn: 'warning', info: 'info' } as const, nm = { err: 'sr.fd.lvE', warn: 'sr.fd.lvW', info: 'sr.fd.lvI' } as const;
  const lvs = ['err', 'warn', 'info'] as const;
  const head = lvs.map((l) => <Badge key={l} label={fill(t('sr.fd.cnt.' + l), { n: vis.filter((x) => x.lv === l).length })} {...badgeProps('validation', l)} />);
  const rows = lvs.flatMap((l) => vis.filter((x) => x.lv === l).map((x, i) => (
    <li key={l + i}><Alert compact role="status" intent={al[l]} text={`${t(nm[l])}: ${fill(t(x.k), x.v)} ${t('sr.fd.blk.' + l)}`}
      extra={(x.at || x.fk || x.dr) ? <Button label={t('sr.fd.goto')} type="transparent" intent="neutral" size="sm" onClick={() => onGoto?.({ at: x.at || '', fk: x.fk || '', dr: x.dr || '' })} /> : undefined} /></li>)));
  const E = F.E as { cond?: unknown; grp?: unknown }, ev = F.ev, rd = F.rd;
  const simOk = (hasTree === true || hasTree === false ? hasTree : srLeaves(hasTree).length > 0) && !(E && (E.cond || E.grp));
  const imp = simOk && ev && ev.evald != null ? fill(t('sr.fd.imp'), { r: t('sr.rd.' + rd.st), s: t('sr.fd.sim.ok'), m: ev.matched, e: ev.evald }) : fill(t('sr.fd.imp0'), { r: t('sr.rd.' + rd.st), s: t(simOk ? 'sr.fd.sim.ok' : 'sr.fd.sim.no') });
  const body: ReactNode = rows.length ? <ul>{rows}</ul> : <p className="mut">{t('sr.fd.none')}</p>;
  return <div className="sbfind" aria-live="polite"><div className="rw sbfh">{head}</div>{body}<p className="mut sbimp">{imp}</p></div>;
}
