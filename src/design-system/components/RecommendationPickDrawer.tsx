// Recommendation pick drawer: the first step of Take Action when an opportunity has no selected recommendation. A list of OptionCards (one choice), Continue disabled until a card is
// selected, Cancel. States: list, empty (nothing to take action on) and error (engine failed, with Retry). Presentational: the host passes the items and handles the choice.
import type { ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { fill } from '../../i18n/fill.ts';
import { Alert } from './Alert';
import { Button } from './Button';
import { Drawer } from './Drawer';
import { PlanCard } from './PlanCard';
import { EmptyState, ErrorState, RetryButton } from './States';

export interface PickItem { id: string; title: string; desc: string; tags?: readonly string[]; /** the rank (1 = best match), the stars (0 to 5) and the score (0 to 100) of the plan (rule DR-15) */ rank?: number; stars?: number | null; score?: number | null }
export interface RecommendationPickDrawerProps {
  items: readonly PickItem[]; chosen: string | null; onChoose: (id: string) => void; onContinue: () => void; onCancel: () => void;
  /** translated message of a failed selection (stale balance, no longer available ...) */ error?: string;
  /** the recommendations could not be computed */ failed?: boolean; onRetry?: () => void; /** shown before the lead text, for example the customer (a node, so it can be a name trigger) */ subtitle?: ReactNode;
  /** the DrawerSummary of the customer and the opportunity above the list (rule DR-14); without it the `subtitle` is part of the lead text */ summary?: ReactNode;
}

export function RecommendationPickDrawer({ items, chosen, onChoose, onContinue, onCancel, error, failed, onRetry, subtitle, summary }: RecommendationPickDrawerProps) {
  const { t } = usePrefs();
  const empty = !failed && !items.length;
  return (
    <Drawer title={t('rpk.title')} size="md" id="rp-drawer" onClose={onCancel}
      footer={<><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={onCancel} />{empty || failed ? null : <Button label={t('rpk.continue')} iconRight="arrow_forward" disabled={!chosen} onClick={onContinue} />}</>}>
      {failed ? <ErrorState size="md" title={t('rpk.err.t')} desc={t('state.errD')} cta={<RetryButton onClick={onRetry} />} />
        : empty ? <EmptyState size="md" icon="lightbulb" title={t('rpk.empty.t')} desc={t('rpk.empty.d')} />
          : <>
            {summary}
            <p className="mut">{subtitle && !summary ? <>{subtitle} · </> : null}{t('rpk.lead')}</p>
            {error ? <Alert intent="danger" text={error} /> : null}
            <div className="sbtg" role="radiogroup" aria-label={t('rpk.title')}>
              {items.map((x, i) => <PlanCard key={x.id} label={i === 0 ? t('rpk.best') : fill(t('rpk.alt'), { n: String(x.rank ?? i + 1) })} stars={x.stars} title={x.title} desc={x.desc} score={x.score} tags={x.tags} selected={chosen === x.id} selLabel={t('rx.selected')} onSelect={() => onChoose(x.id)} />)}
            </div>
          </>}
    </Drawer>
  );
}
