// Preferences drawer (prototype logoOrPrefs). The profile drawer (prototype profDrawer) was removed in 1.83: nothing opened it since 1.66 (owner decision 2026-10-25).
import { useState } from 'react';
import { Alert } from '../../design-system/components/Alert';
import { Drawer } from '../../design-system/components/Drawer';
import { Icon } from '../../design-system/components/Icon';
import { IconTile } from '../../design-system/components/Hints';
import { SegmentedControl } from '../../design-system/components/SegmentedControl';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { CARD_SLOTS, CARD_VIEWS, PANEL_ITEMS, ROW_SUMMARY, looksOf, type PanelPos, type RowSummaryPref } from '../../app/providers/prefsModel';
import { Select } from '../../design-system/components/Controls';

/** The second drawer of My Preferences: where each item of the panel sits, the sidebar or the toolbar (rule PP-01). Opened from a link of the Preferences drawer, with Back (DR-03). */
export function PanelItemsDrawer({ onBack, onClose }: { onBack: () => void; onClose: () => void }) {
  const { t, prefs, setPref } = usePrefs();
  return (
    <Drawer title={t('prefs.panel')} size="sm" id="pf-panel" layer="l2" back={t('hdr.back')} onBack={onBack} onClose={onClose}>
      <p className="mut">{t('prefs.panelH')}</p>
      {PANEL_ITEMS.map((k) => <div className="rw" key={k} style={{ justifyContent: 'space-between' }}><span>{t('prefs.pi.' + k)}</span>
        <SegmentedControl id={'pf-pi-' + k} aria={t('prefs.pi.' + k)} val={prefs.items[k]} onChange={(v) => setPref('items', { ...prefs.items, [k]: v as PanelPos })} items={[['sidebar', t('prefs.piSb')], ['toolbar', t('prefs.piTb')]]} /></div>)}
    </Drawer>
  );
}

/** The third and the fourth drawer of My preferences: Stat view and KPI view (rule PP-05): the look of the cards in each place, the choice of one card or separate cards first. The options of a look
 *  are the registry of the Design System (`STAT_LOOKS`, `KPI_LOOKS`), so a look that is added there appears here by itself (WG-14). */
export function CardViewDrawer({ view, onBack, onClose }: { view: 'stat' | 'kpi'; onBack: () => void; onClose: () => void }) {
  const { t, prefs, setPref } = usePrefs(), en = prefs.lang === 'en';
  return (
    <Drawer title={t(`prefs.${view === 'stat' ? 'sv' : 'kv'}.t`)} size="sm" id={`pf-${view}`} layer="l2" back={t('hdr.back')} onBack={onBack} onClose={onClose}>
      <p className="mut">{t(`prefs.${view === 'stat' ? 'sv' : 'kv'}.h`)}</p>
      <div className="prefs-grp">
        {CARD_VIEWS[view].map((k) => <Select key={k} id={'pf-cd-' + k} label={t('prefs.cd.' + k)} hint={t('prefs.cd.h.' + k)} size="md" val={prefs.cards[k]}
          opts={k.endsWith('Group') ? CARD_SLOTS[k].map((v) => [v, t('prefs.cd.v.' + v)] as [string, string]) : looksOf(k).map((l) => [l.id, en ? l.en : l.idn] as [string, string])}
          onChange={(v) => setPref('cards', { ...prefs.cards, [k]: String(v) })} />)}
      </div>
    </Drawer>
  );
}

/** The fifth drawer of My preferences: Row summary (rule RSM-01): the side panel that holds the details and the actions of the row that was clicked, Off or Side panel. */
export function RowSummaryDrawer({ onBack, onClose }: { onBack: () => void; onClose: () => void }) {
  const { t, prefs, setPref } = usePrefs();
  return (
    <Drawer title={t('prefs.rs.t')} size="sm" id="pf-rows" layer="l2" back={t('hdr.back')} onBack={onBack} onClose={onClose}>
      <p className="mut">{t('prefs.rs.h')}</p>
      <div className="prefs-grp">
        <Select id="pf-rs" label={t('prefs.rs.f')} hint={t('prefs.rs.fh')} size="md" val={prefs.rowSummary}
          opts={ROW_SUMMARY.map((v) => [v, t('prefs.rs.v.' + v)] as [string, string])} onChange={(v) => setPref('rowSummary', String(v) as RowSummaryPref)} />
      </div>
    </Drawer>
  );
}

export function PrefsDrawer({ onClose }: { onClose: () => void }) {
  const { t, prefs, setPref, resetPrefs } = usePrefs(), [panel, setPanel] = useState(false), [view, setView] = useState<'stat' | 'kpi' | null>(null), [rows, setRows] = useState(false);
  if (rows) return <RowSummaryDrawer onBack={() => setRows(false)} onClose={onClose} />;
  if (panel) return <PanelItemsDrawer onBack={() => setPanel(false)} onClose={onClose} />;
  if (view) return <CardViewDrawer view={view} onBack={() => setView(null)} onClose={onClose} />;
  return (
    <Drawer title={t('prefs.title')} size="sm" onClose={onClose}
      footer={<>
        <button type="button" className="btn b-transparent i-neutral s-md" data-testid="prefs-reset" onClick={resetPrefs}>{t('prefs.reset2')}</button>
        <button type="button" className="btn b-fill i-brand s-md" data-testid="prefs-done" onClick={onClose}>{t('prefs.done')}</button>
      </>}>
      <Alert intent="info" text={t('prefs.noteG')} />
      <SegmentedControl id="pf-fs" label={t('prefs.fs')} val={prefs.fs} onChange={(v) => setPref('fs', v as 'small' | 'regular' | 'large')} items={(['small', 'regular', 'large'] as const).map((v) => [v, t('prefs.' + v)] as const)} full />
      <SegmentedControl id="pf-tbl" label={t('prefs.table')} val={prefs.table} onChange={(v) => setPref('table', v as 'sm' | 'md' | 'lg')} items={(['sm', 'md', 'lg'] as const).map((v) => [v, t('size.' + v)] as const)} full />
      <SegmentedControl id="pf-pt" label={t('prefs.pt.t')} hint={t('prefs.pt.h')} val={prefs.pageTabs} onChange={(v) => setPref('pageTabs', v as 'off' | 'on')} items={(['off', 'on'] as const).map((v) => [v, t('prefs.pt.v.' + v)] as const)} full />
      {/* the links of the drawer (PP-01, PP-05) are a list of their own under the fields; the rows touch each other, no gap between them (owner revision 2026-11-17) */}
      <div className="prefs-links">
      <a className="li prefs-link" href="#" role="button" data-testid="prefs-rows-open" onClick={(e) => { e.preventDefault(); setRows(true); }}>
        <IconTile icon="view_sidebar" /><div className="m"><span className="t">{t('prefs.rs.t')}</span><span className="mut">{t('prefs.rs.l')}</span></div><Icon name="chevron_right" />
      </a>
      <a className="li prefs-link" href="#" role="button" data-testid="prefs-panel-open" onClick={(e) => { e.preventDefault(); setPanel(true); }}>
        <IconTile icon="dashboard_customize" /><div className="m"><span className="t">{t('prefs.panel')}</span><span className="mut">{t('prefs.panelL')}</span></div><Icon name="chevron_right" />
      </a>
      <a className="li prefs-link" href="#" role="button" data-testid="prefs-stat-open" onClick={(e) => { e.preventDefault(); setView('stat'); }}>
        <IconTile icon="space_dashboard" /><div className="m"><span className="t">{t('prefs.sv.t')}</span><span className="mut">{t('prefs.sv.l')}</span></div><Icon name="chevron_right" />
      </a>
      <a className="li prefs-link" href="#" role="button" data-testid="prefs-kpi-open" onClick={(e) => { e.preventDefault(); setView('kpi'); }}>
        <IconTile icon="bar_chart" /><div className="m"><span className="t">{t('prefs.kv.t')}</span><span className="mut">{t('prefs.kv.l')}</span></div><Icon name="chevron_right" />
      </a>
      </div>
    </Drawer>
  );
}
