// The search of the sidebar (DS 2.70, rule SQ-01..SQ-04): the domain search (`domain/search`) behind the GlobalSearch component. Pages go to their route; an article of the Help Center opens with the word marked (the page takes it).
import { useMemo, useState } from 'react';
import { GlobalSearch, type SiteGroup, type SiteHit } from '../../design-system/components/GlobalSearch';
import { searchSite, setPendingMark } from '../../domain/search';
import { usePrefs } from '../providers/PrefsProvider';
import { useSession } from '../providers/SessionProvider';

export function SidebarSearch({ placement = 'side' }: { placement?: 'side' | 'below' }) {
  const { t, prefs } = usePrefs(), { role } = useSession(), [q, setQ] = useState('');
  const groups = useMemo<SiteGroup[]>(() => {
    const r = searchSite(q, role, prefs.lang, t);
    return [
      { key: 'pages', title: t('sq.pages'), hits: r.pages.map((p) => ({ id: 'p:' + p.href, icon: p.icon, title: p.label, sub: p.path || undefined, href: p.href })) },
      { key: 'content', title: t('sq.content'), hits: r.content.map((c) => ({ id: 'c:' + c.id, icon: 'article', title: c.title, sub: c.snippet, href: '#/help/' + c.id })) },
    ];
  }, [q, role, prefs.lang, t]);
  const go = (h: SiteHit) => { if (h.id.startsWith('c:')) setPendingMark(q); setQ(''); };
  return <GlobalSearch id="sq" q={q} groups={groups} label={t('sq.label')} placeholder={t('sq.ph')} noneTitle={q.trim() ? t('sq.noneT').replace('{q}', q.trim()) : ''} noneDesc={t('sq.noneD')} clearLabel={t('tbl.clearSearch')} onQuery={setQ} onGo={go} placement={placement} />;
}
