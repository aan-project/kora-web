// Rules log (rules RLG-01 to RLG-08, owner decision 2026-11-14): the page Principles of the Design System shows the log of every rule of the design system and of the Praisindo skill. The card shows the two newest rule objects
// (a dot list), the button "View all N rules" opens the drawer (size xl) with the whole log: status tabs, the search combo, the Advanced filter, Export and Show / hide columns, the table with sortable headers and the standard
// pagination; Export writes the rows the person sees to one CSV. Made of existing parts only (Drawer, DrawerTabs, ListTable, Badge, Tooltip, Button); the data is generated from the register (tools/gen_rules_log.mjs).
import { DotText } from '../../design-system/components/DotText';
import { useMemo, useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useToastOptional } from '../../app/providers/ToastProvider';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { Drawer } from '../../design-system/components/Drawer';
import { DrawerTabs } from '../../design-system/components/Tabs';
import { Tooltip } from '../../design-system/components/Tooltip';
import { badgeProps } from '../../domain/badgeIcons';
import { fill } from '../../i18n/fill';
import { dfmt } from '../../lib/dateFormat';
import { saveBlob } from '../../lib/download';
import { ListTable, type LtCol, type LtFilter } from '../shared/ListTable';
import { RULES_LOG, countBy, rulesLogCsv, type RuleLogRow } from './rulesLogData';
import { useB } from './ds';

type Lang = 'en' | 'id';
/** How many rule objects the card shows (owner decision 2026-11-14: two). */
const CARD_OBJECTS = 2;
const ST_KEYS = ['active', 'replaced', 'pending'] as const;
const objName = (r: RuleLogRow, lang: Lang) => (lang === 'id' ? r.idn : r.en);
const forKey = (r: RuleLogRow) => (r.ds && r.sk ? 'both' : r.sk ? 'skill' : 'ds');

/** The labels of the log in both languages. */
function useL() {
  const B = useB();
  return {
    label: {   // the words of the Badges and of the columns
      st: { active: B('Active', 'Aktif'), replaced: B('Replaced', 'Digantikan'), pending: B('Pending owner', 'Menunggu owner') },
      by: { owner: B('Owner', 'Owner'), system: B('System', 'Sistem') },
      ds: B('DS', 'DS'), skill: B('Skill', 'Skill'), both: B('DS and Skill', 'DS dan Skill'),
    },
    reqBy: B('Requested by', 'Diminta oleh'), forL: B('For', 'Untuk'),
  };
}

/** The status Badge of a row (central map, domain ruleLogStatus). */
export function RuleStatusBadge({ st }: { st: RuleLogRow['st'] }) { const L = useL(); return <Badge label={L.label.st[st]} {...badgeProps('ruleLogStatus', st)} />; }
/** The For badges of a row: DS is brand and Skill is warning (RLG-03). */
export function RuleForBadges({ r }: { r: RuleLogRow }) {
  const L = useL();
  return <span className="rlg-for">{r.ds ? <Badge label={L.label.ds} {...badgeProps('ruleLogAudience', 'ds')} /> : null}{r.sk ? <Badge label={L.label.skill} {...badgeProps('ruleLogAudience', 'skill')} /> : null}</span>;
}

/** The card of the page: the two newest rule objects and the two buttons. */
export function RulesLogCard() {
  const { prefs } = usePrefs(), lang = prefs.lang as Lang, B = useB(), L = useL();
  const [open, setOpen] = useState(false);
  const newest = useMemo(() => { const seen = new Set<string>(), out: RuleLogRow[] = []; for (const r of RULES_LOG) { if (seen.has(r.en)) continue; seen.add(r.en); out.push(r); if (out.length === CARD_OBJECTS) break; } return out; }, []);
  const n = RULES_LOG.length, toast = useToastOptional()?.toast ?? (() => undefined);
  const forText = (r: RuleLogRow) => (r.ds && r.sk ? L.label.both : r.sk ? L.label.skill : L.label.ds);
  const doExport = () => { const c = exportRows(RULES_LOG, lang, L); saveBlob(new Blob([c], { type: 'text/csv;charset=utf-8' }), `rules-log-${today()}.csv`); toast(fill(B('{n} rules exported.', '{n} aturan diekspor.'), { n })); };
  return (
    <>
      <ul className="dsp" data-testid="rules-log-list">
        {newest.map((r) => (
          <li key={r.id}>
            <span className="fw6"><DotText>{objName(r, lang)} · {r.id}</DotText></span>
            <span>{r.desc}</span>
            <span className="dsp-m"><RuleStatusBadge st={r.st} /><span>{L.reqBy} {L.label.by[r.by]}</span><span aria-hidden="true">·</span><span>{L.forL} {forText(r)}</span><span aria-hidden="true">·</span><span>{dfmt(r.date, lang)}</span></span>
          </li>))}
      </ul>
      <div className="dsp-a">
        <Button label={fill(B('View all {n} rules', 'Lihat semua {n} aturan'), { n })} icon="list_alt" type="outlined" intent="neutral" testid="rules-log-open" onClick={() => setOpen(true)} />
        <Button label={B('Export', 'Export')} icon="download" type="outlined" intent="neutral" testid="rules-log-export" onClick={doExport} />
      </div>
      {open ? <RulesLogDrawer onClose={() => setOpen(false)} /> : null}
    </>);
}

const today = () => new Date().toISOString().slice(0, 10);
/** The CSV of rows: the rule, its object, its description, status, latest date, requested by and for (RLG-04). */
function exportRows(rows: readonly RuleLogRow[], lang: Lang, L: ReturnType<typeof useL>, only?: readonly string[]): string {
  const all: [string, string, (r: RuleLogRow) => string][] = [
    ['id', 'Rule', (r) => r.id], ['obj', 'Object', (r) => objName(r, lang)], ['desc', 'Description', (r) => r.full ?? r.desc], ['st', 'Status', (r) => L.label.st[r.st]],
    ['date', 'Latest date', (r) => r.date], ['by', 'Requested by', (r) => L.label.by[r.by]], ['for', 'For', (r) => (r.ds && r.sk ? L.label.both : r.sk ? L.label.skill : L.label.ds)],
  ];
  const use = all.filter(([k]) => !only || only.includes(k) || (k === 'id' && only.includes('obj')));
  return rulesLogCsv(use.map(([, h]) => h), rows.map((r) => use.map(([, , f]) => f(r))));
}

/** The drawer: every rule, with the tabs by status. */
export function RulesLogDrawer({ onClose }: { onClose: () => void }) {
  const { prefs } = usePrefs(), lang = prefs.lang as Lang, B = useB(), L = useL(), toast = useToastOptional()?.toast ?? (() => undefined);
  const [tab, setTab] = useState('all');
  const rows = useMemo(() => (tab === 'all' ? RULES_LOG : RULES_LOG.filter((r) => r.st === tab)), [tab]);
  const tabs = [['all', B('All', 'Semua'), countBy(RULES_LOG)] as const, ...ST_KEYS.map((s) => [s, L.label.st[s], countBy(RULES_LOG, s)] as const)];
  const first: LtCol<RuleLogRow> = { k: 'obj', h: B('Rule object', 'Objek aturan'), cell: (r) => <><span className="fw6">{objName(r, lang)}</span><div className="mut">{r.id}</div></>, text: (r) => objName(r, lang) + ' ' + r.id, sort: (r) => objName(r, lang) };
  const cols: LtCol<RuleLogRow>[] = [
    { k: 'desc', h: B('Description', 'Deskripsi'), min: 280, cell: (r) => <div className="rlg-d"><Tooltip trigger={<span className="c2" tabIndex={0}>{r.desc}</span>}>{r.full ?? r.desc}</Tooltip></div>, text: (r) => r.full ?? r.desc },
    { k: 'st', h: B('Status', 'Status'), cell: (r) => <RuleStatusBadge st={r.st} />, text: (r) => L.label.st[r.st] },
    { k: 'date', h: B('Latest date', 'Tanggal terakhir'), cell: (r) => dfmt(r.date, lang), text: (r) => dfmt(r.date, lang), sort: (r) => r.date },
    { k: 'by', h: B('Requested by', 'Diminta oleh'), cell: (r) => L.label.by[r.by], text: (r) => L.label.by[r.by] },
    { k: 'for', h: B('For', 'Untuk'), cell: (r) => <RuleForBadges r={r} />, text: (r) => (r.ds && r.sk ? L.label.both : r.sk ? L.label.skill : L.label.ds) },
  ];
  const dates = useMemo(() => [...new Set(RULES_LOG.map((r) => r.date))].sort().reverse(), []);
  const filters: LtFilter<RuleLogRow>[] = [
    { k: 'st', label: B('Status', 'Status'), opts: ST_KEYS.map((s) => [s, L.label.st[s]] as const), pick: (r) => r.st },
    { k: 'by', label: B('Requested by', 'Diminta oleh'), opts: [['owner', L.label.by.owner], ['system', L.label.by.system]], pick: (r) => r.by },
    { k: 'for', label: B('For', 'Untuk'), opts: [['ds', B('DS only', 'Hanya DS')], ['skill', B('Skill only', 'Hanya Skill')], ['both', L.label.both]], pick: forKey },
    { k: 'date', label: B('Latest date', 'Tanggal terakhir'), opts: dates.map((d) => [d, dfmt(d, lang)] as const), pick: (r) => r.date },
  ];
  return (
    <Drawer title={B('Rules log', 'Log aturan')} size="xl" closeLabel={B('Close', 'Tutup')} onClose={onClose}
      footer={<Button label={B('Close', 'Tutup')} onClick={onClose} />}>
      <p className="mut">{B('Every rule of the design system and of the Praisindo skill, from the first to the latest.', 'Setiap aturan design system dan skill Praisindo, dari yang pertama sampai yang terbaru.')}</p>
      <DrawerTabs items={tabs} active={tab} size="md" onChange={setTab} />
      <div className="rlg-t"><ListTable key={tab} id="rules-log" rows={rows} rowKey={(r) => r.id} first={first} cols={cols} filters={filters} minW={840} rpp={10} layer="l2"
        tools={({ rows: seen, cols: shown }) => (
          <Button label={B('Export', 'Export')} icon="download" type="outlined" intent="neutral" size="md" testid="rules-log-table-export"
            onClick={() => { saveBlob(new Blob([exportRows(seen, lang, L, ['obj', ...shown.map((c) => c.k)])], { type: 'text/csv;charset=utf-8' }), `rules-log-${today()}.csv`); toast(fill(B('{n} rules exported.', '{n} aturan diekspor.'), { n: seen.length })); }} />)} /></div>
    </Drawer>);
}
