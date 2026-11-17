// The Choose columns drawer of the Export drawer (rules EX-02, EX-03): search, the presets Essential / All / My last choice, the columns in groups with a Clear per group, Reset and Apply.
// It edits the columns of the open export at once; Apply remembers the choice for the next export of the same kind. Opened on top of the Export drawer (layer l2, with Back).
import { Switch } from '../../design-system/components/Controls';
import { useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Button } from '../../design-system/components/Button';
import { GroupTitle } from '../../design-system/components/Card';
import { Chip } from '../../design-system/components/Chip';
import { Drawer } from '../../design-system/components/Drawer';
import { Icon } from '../../design-system/components/Icon';
import { colGroups, colPreset, saveLastCols } from '../../domain/export/columns.ts';
import type { ExpField } from '../../domain/export/model.ts';
import { fill } from '../../i18n/fill.ts';

export interface ExportColumnsDrawerProps { kind: string; fields: readonly ExpField[]; cols: ReadonlySet<string>; onSet(c: ReadonlySet<string>): void; onClose(): void }
const same = (a: ReadonlySet<string>, b: ReadonlySet<string> | null) => !!b && a.size === b.size && [...a].every((k) => b.has(k));

export function ExportColumnsDrawer({ kind, fields, cols, onSet, onClose }: ExportColumnsDrawerProps) {
  const { t } = usePrefs(), [q, setQ] = useState('');
  const ok = fields.filter((f) => f.ok), all = colPreset(kind, 'all', fields)!, ess = colPreset(kind, 'essential', fields), last = colPreset(kind, 'last', fields);
  const needle = q.trim().toLowerCase(), groups = colGroups(kind, fields).map((g) => ({ ...g, fields: g.fields.filter((f) => !needle || f.l.toLowerCase().includes(needle)) })).filter((g) => g.fields.length);
  const toggle = (k: string, on: boolean) => { const c = new Set(cols); if (on) c.add(k); else c.delete(k); onSet(c); };
  const apply = () => { saveLastCols(kind, cols); onClose(); };
  const sel = ok.filter((f) => cols.has(f.k)).length;
  return (
    <Drawer title={t('ex.cols.pick')} size="md" id="ex-cols" layer="l2" back={t('hdr.back')} closeLabel="Close" onBack={onClose} onClose={onClose}
      footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={() => onSet(all)} /><span className="mut" style={{ marginRight: 'auto' }}>{fill(t('ex.cols.sel'), { a: sel, b: ok.length })}</span><Button label={t('tbl.done')} onClick={apply} /></>}>
      <div className="inp s-md"><Icon name="search" /><input id="ex-cq" type="text" value={q} placeholder={t('ex.cols.search')} aria-label={t('ex.cols.search')} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="rw" style={{ gap: '8px' }}>
        {ess && ess.size !== all.size ? <Chip label={fill(t('ex.cols.ess'), { n: ess.size })} selected={same(cols, ess)} onClick={() => onSet(ess)} /> : null}
        <Chip label={fill(t('ex.cols.all'), { n: all.size })} selected={same(cols, all)} onClick={() => onSet(all)} />
        {last ? <Chip label={t('ex.cols.last')} selected={same(cols, last)} onClick={() => onSet(last)} /> : null}
      </div>
      {groups.length ? groups.map((g) => (
        <div className="sec" key={g.g}>
          <div className="rw" style={{ justifyContent: 'space-between' }}><GroupTitle text={t('ex.g.' + g.g)} /><Button label={t('ex.cols.clear')} type="transparent" intent="neutral" size="sm" onClick={() => { const c = new Set(cols); g.fields.forEach((f) => c.delete(f.k)); onSet(c); }} /></div>
          <div className="rw" style={{ gap: '8px 16px' }}>{g.fields.map((f) => (
            <div className="chk" key={f.k} style={{ flex: '1 1 40%' }}><Switch id={'excol-' + f.k} label={f.l} checked={cols.has(f.k) && f.ok} dis={!f.ok} onChange={(v) => toggle(f.k, v)} />{f.ok ? null : <span className="mut"><Icon name="lock" /> {t('ex.cols.locked')}</span>}</div>))}
          </div>
        </div>)) : <p className="mut">{t('ex.cols.none')}</p>}
    </Drawer>);
}
