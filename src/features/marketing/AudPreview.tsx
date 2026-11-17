// The preview of an audience (DS 2.68, owner revision 2026-11-11, rule AU-01): the stat cards by segment above the customers as a TABLE of the List pattern (search, Advanced filter, Show / hide columns, Pagination), shared by
// the audience builder (step 1, card Preview) and the engagement request (card Audience preview). Made of existing parts only (StatCards, ListTable, SegBadge, Badge). Presentational.
import { useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Badge } from '../../design-system/components/Badge';
import { SegBadge } from '../../design-system/components/DomainBadges';
import { StatCards, type StatItem } from '../../design-system/components/Widgets';
import { badgeProps } from '../../domain/badgeIcons';
import { cActive } from '../../domain/custList.ts';
import type { SeedData } from '../../domain/data/types.ts';
import { agoLabel, oTitle } from '../../domain/data/format.ts';
import { holdings } from '../../domain/data/seed.ts';
import { lastEng, type AudMatch } from '../../domain/marketing';
import { ListTable, type LtCol, type LtFilter } from '../shared/ListTable';
import { CustomerName, UserName } from '../shared/UserName';

const SEGS = ['Priority', 'Affluent', 'Mass'] as const;

export function AudPreview({ id, rows, D, lang, part = false, nc = false }: { id: string; rows: readonly AudMatch[]; D: SeedData; lang: 'en' | 'id'; /** some values could not be read (the scenario "partial") */ part?: boolean; /** the count is unavailable (the scenario "nocount") */ nc?: boolean }) {
  const { t } = usePrefs(), [sf, setSf] = useState('');   // TB-31: a stat card above the table is a filter: it keeps the customers of its segment
  const n = rows.length, pc = (k: number) => (n ? Math.round((k / n) * 100) : 0), by = (s: string) => rows.filter((m) => m.c.seg === s).length;
  const stats: StatItem[] = [
    { k: 'all', on: false, intent: 'info', n: nc ? '—' : n, label: t('aud.st.total'), pct: nc ? 0 : 100 },
    { k: 'Priority', on: sf === 'Priority', intent: 'brand', n: by('Priority'), label: 'Priority', pct: pc(by('Priority')) },
    { k: 'Affluent', on: sf === 'Affluent', intent: 'cyan', n: by('Affluent'), label: 'Affluent', pct: pc(by('Affluent')) },
    { k: 'Mass', on: sf === 'Mass', intent: 'secondary', n: by('Mass'), label: 'Mass', pct: pc(by('Mass')) },
  ];
  const idx = new Map(rows.map((m, i) => [m.c.id, i] as const));
  const gap = (m: AudMatch) => part && (idx.get(m.c.id) ?? 0) % 3 === 0;
  const rel = (m: AudMatch) => { if (gap(m)) return '—'; const cu = m.c, o = cActive(cu, D.OPPS)[0], h = holdings(cu, D.OPPS).filter((x) => x[0] !== 'Cash').sort((a, b) => b[1] - a[1])[0]; return o ? oTitle(o, lang) : h ? h[0] : '—'; };
  const last = (m: AudMatch) => { const le = gap(m) ? null : lastEng(m.c.id, D, lang); return le ? agoLabel(le, lang) : '—'; };
  const why = (m: AudMatch) => (gap(m) ? '—' : m.reasons.join(' · '));
  const first: LtCol<AudMatch> = { k: 'cust', h: t('aud.th.cust'), cell: (m) => <><div><CustomerName name={m.c.name} id={m.c.id} /></div><div className="mut">{m.c.id}</div></>, text: (m) => m.c.name + ' ' + m.c.id };
  const cols: LtCol<AudMatch>[] = [
    { k: 'seg', h: t('aud.th.seg'), cell: (m) => <SegBadge seg={m.c.seg} size="sm" />, text: (m) => m.c.seg },
    { k: 'rm', h: t('f.rm'), cell: (m) => <UserName name={m.c.rm} />, text: (m) => m.c.rm },
    { k: 'rel', h: t('aud.th.rel'), cell: (m) => <div style={{ whiteSpace: 'normal' }}>{rel(m)}</div>, text: rel, min: 160 },
    { k: 'why', h: t('aud.th.why'), cell: (m) => <div style={{ whiteSpace: 'normal' }}>{why(m)}{m.manual ? <> <Badge label={t('aud.manual')} {...badgeProps('fixed', 'aud.manual')} /></> : null}</div>, text: why, min: 200 },
    { k: 'last', h: t('aud.th.last'), cell: last, text: last, sort: (m) => (gap(m) ? '' : lastEng(m.c.id, D, lang) ?? '') },
  ];
  const filters: LtFilter<AudMatch>[] = [
    { k: 'seg', label: t('aud.th.seg'), opts: SEGS.map((s) => [s, s] as const), pick: (m) => m.c.seg },
    { k: 'manual', label: t('aud.th.why'), opts: [['manual', t('aud.manual')]], pick: (m) => (m.manual ? 'manual' : '') },
  ];
  return (
    <>
      <StatCards slot="statOther" items={stats} onStat={(k) => setSf((s) => (k === 'all' || s === k ? '' : k))} />
      <ListTable id={id} rows={sf ? rows.filter((m) => m.c.seg === sf) : rows} rowKey={(m) => m.c.id} first={first} cols={cols} filters={filters} minW={880} rpp={5} />
    </>);
}
