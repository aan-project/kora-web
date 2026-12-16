// Compact activity timeline (prototype LogList + histCard): time · category icon (or avatar) · title, object, meta, result · chevron. Read-only; opening an entry is the log detail drawer (M11).
import { useLoadMore } from '../shared/useLoadMore';
import { Fragment, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Card, GroupTitle } from '../../design-system/components/Card';
import { EmptyState } from '../../design-system/components/States';
import { Icon } from '../../design-system/components/Icon';
import { Avatar } from '../../design-system/components/Avatar';
import { dots } from '../../design-system/components/DotText';
import { IconTile } from '../../design-system/components/Hints';
import { LGCAT, lgCap, lgDay, lgMeta, lgObj, lgTitle, type LogEntry, type LogLabelEnv } from '../../domain/log';
import { localeOf } from '../../lib/dateFormat';

export function LogResult({ ok }: { ok: boolean | null | undefined }) {
  const { t } = usePrefs();
  if (ok === null || ok === undefined) return null;
  return <span className={`alog-res${ok ? '' : ' bad'}`}><Icon name={ok ? 'check_circle' : 'cancel'} />{t(ok ? 'lg.ok' : 'lg.fail')}</span>;
}
export interface LogListProps {
  entries: readonly LogEntry[]; who?: boolean; env: Omit<LogLabelEnv, 'lang'>; onOpen?: (id: string) => void;
  /** `static`: rows are not buttons (no detail drawer, no chevron), so a name in a row can be a profile-card trigger. Default `button`: the markup of My log, Audit log, Home and the History tabs (rule AL-05). */
  rows?: 'button' | 'static';
  /** the sentence after the actor (default: the log action), the meta text, the actor name node, the avatar node and a node under the meta line (a link): used by the Activity log of a rule (rule AL-02) */
  titleOf?: (e: LogEntry) => string; metaOf?: (e: LogEntry) => string; nameOf?: (e: LogEntry) => ReactNode; faceOf?: (e: LogEntry) => ReactNode; extraOf?: (e: LogEntry) => ReactNode;
}
export function LogList({ entries, who = false, env, onOpen, rows = 'button', titleOf, metaOf, nameOf, faceOf, extraOf }: LogListProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, lenv = { ...env, lang };
  let day = '';
  return (
    <div className="tl alog">
      {entries.map((e) => {
        const d = e.ts.slice(0, 10), head = d !== day ? ((day = d), <div className="alog-d"><GroupTitle text={lgDay(d, lang, localeOf(lang))} /></div>) : null;
        const [ic, it] = LGCAT[e.cat]!, meta = metaOf ? metaOf(e) : lgMeta(e, lang), ob = lgObj(e, lenv), person = who && e.u, ttl = titleOf ? titleOf(e) : lgTitle(e, lang), st = rows === 'static', Row = st ? 'div' : 'button';
        return (
          <Fragment key={e.id}>
            {head}
            <Row {...(st ? {} : { type: 'button' as const, 'data-act': 'logd', 'data-id': e.id, onClick: () => onOpen?.(e.id) })} className={`ti alog-i${st ? ' alog-st' : ''}`}>
              <span className="alog-tm">{e.ts.slice(11, 16)}</span>{person ? (faceOf?.(e) ?? <Avatar name={e.u} variant="picture" />) : <IconTile icon={ic} intent={it} />}
              <span className="tc">
                <span className="alog-t">{person ? <><span className="fw6">{nameOf?.(e) ?? e.u}</span> {lgCap(ttl)}</> : who && !e.u ? <><span className="fw6">{t('lg.system')}</span> {lgCap(ttl)}</> : ttl}</span>
                {ob ? <span className="mut">{dots(ob)}</span> : null}
                <span className="alog-m"><span>{t('lg.c.' + e.cat)}</span>{meta ? <span>{dots(meta)}</span> : null}<LogResult ok={e.ok} /></span>
                {extraOf?.(e)}
              </span>
              {st ? null : <span className="alog-chev"><Icon name="chevron_right" /></span>}
            </Row>
          </Fragment>
        );
      })}
    </div>
  );
}
/** "History" tab card of a record (prototype histCard). */
export function HistCard({ entries, env, onOpen }: { entries: readonly LogEntry[]; env: LogListProps['env']; onOpen?: (id: string) => void }) {
  const { t } = usePrefs(), { shown, tail } = useLoadMore(entries);   // LS-02: 10 at a time
  return <Card title={t('lg.hist')} flush body={entries.length ? <><LogList entries={shown} who env={env} onOpen={onOpen} />{tail}</> : <EmptyState size="lg" icon="history" title={t('lg.noneT')} desc={t('lg.noneHist')} />} />;
}
