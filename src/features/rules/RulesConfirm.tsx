// The second-layer confirmation of the Signal-rules screens. Kept apart from RulesListView so RulesProvider (loaded with the app) does not pull in the table code.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Dialog } from '../../design-system/components/Modal';
import { SR_FLOOD } from '../../domain/rules';
import { fill } from '../../i18n/fill.ts';

export type SrConfirmKind = 'leave' | 'delrule' | 'publishflood' | 'archive' | 'discard' | 'delgrp' | 'reset' | 'rollback' | 'packload' | 'packdel' | 'entoff';
export interface SrConfirm { k: SrConfirmKind; id: string; v?: string | number; c?: number; to?: string; d?: number }
const CF_KIND: Record<SrConfirmKind, string> = { leave: 'warning', delrule: 'danger', publishflood: 'warning', archive: 'warning', discard: 'danger', delgrp: 'danger', reset: 'danger', rollback: 'confirm', packload: 'confirm', packdel: 'danger', entoff: 'warning' };
/** srCfDrawer(): the second-layer confirmation. `name` is the name of the rule `id`, when there is one. */
export function RulesConfirm({ cf, name, onOk, onCancel }: { cf: SrConfirm; name: string; onOk(): void; onCancel(): void }) {
  const { t } = usePrefs(), k = cf.k;
  return <Dialog kind={CF_KIND[k] || 'confirm'} id="srcfmodal" title={t('sr.cf.' + k + '.t')} text={fill(t('sr.cf.' + k + '.d'), { n: name, v: cf.v ?? '', c: cf.c ?? 0, p: SR_FLOOD.pct })}
    ok={{ label: t('sr.cf.' + k + '.b'), onClick: onOk }} cancel={{ label: t('fnd.cancel'), onClick: onCancel }} onClose={onCancel} />;
}
