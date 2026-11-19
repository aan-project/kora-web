// The `rules/:id` route (prototype srRoute() for detail + srHead() + srDetailPage() with the srClick / change handlers for the detail tabs). State that outlives a render (tab, live-vs-revision, comparison,
// rejection reason and error) and every command live in the RulesProvider; the page only wires them to the view.
import { goBack } from '../../app/routing/navHistory';
import { useCallback } from 'react';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { srCanEdit, srVisible, type SrListCtx } from '../../domain/rules';
import { RuleDetailHead, RuleDetailView, type RuleDetailActions } from './RuleDetailView';
import { useRulesOptional } from './RulesProvider';

export function RuleDetailPage({ id }: { id: string }) {
  const { t } = usePrefs(), { role } = useSession(), { toast } = useToast(), R = useRulesOptional();
  const back = useCallback(() => goBack('#/rules'), []);
  if (!R) return null;
  const c = R.ctx(), ctx: SrListCtx = { rules: R.rules, role, actor: c.actor, fx: c.fx, d: c.d, lang: c.lang }, deny = R.denyOn('signal-rule-detail');
  const edit = (rid: string) => {
    const r = R.rules.find((x) => x.id === rid);
    if (!r || !srVisible(r, role, c.actor)) { toast(t('sr.goneT'), 'danger'); return; }
    if (!srCanEdit(r, role, c.actor)) { toast(t('perm.action')); return; }
    window.location.hash = '#/rules/' + rid + '/edit';
  };
  const actions: RuleDetailActions = {
    onTab: R.setDetailTab, onShow: R.setDetailShow, onResult: (rid, rev) => R.openResult(rid, rev), onToggle: R.toggle,
    onPrimary: (act, rid) => { if (act === 'srpublish') R.publish(rid); else if (act === 'srapprove') R.approve(rid); else edit(rid); },
    onReason: (v) => R.setSrv({ reason: v }), onReject: () => R.reject(id), onPublish: (rid) => R.publish(rid), onApprove: (rid) => R.approve(rid), onEdit: edit, onWithdraw: R.withdraw, onDelete: (rid) => R.ask('delrule', rid),
    onRestore: (rid, v) => R.ask('rollback', rid, { v: String(v) }), onCmp: R.setCmp, onRetry: () => R.retryScreen('signal-rule-detail'), onBack: back,
  };
  return (
    <>
      <RuleDetailHead ctx={ctx} id={id} deny={deny} actions={actions} />
      <RuleDetailView inline={R.inlineResult} ctx={ctx} id={id} tab={R.detail.tab} show={R.detail.show} srv={R.srv} hl={R.detail.hl} cmp={R.cmp} weights={R.weights} inScope={R.inScope} deny={deny} actions={actions} />
    </>);
}
