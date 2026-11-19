// The `catalog/<code>` route, the detail of a product (rules PD-05, PD-06): every role opens it and may download a document (written to the activity log); only an Administrator switches the availability.
import { useMemo, useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { EmptyState } from '../../design-system/components/States';
import { KEY_INFO } from '../../domain/products/columns.ts';
import { docOptions, ISSUERS, type DocKind, type Period } from '../../domain/products/directory.ts';
import { docBytes, docFile } from '../../domain/products/docs.ts';
import { holdersFor } from '../../domain/products/holders.ts';
import { canChangeAvail } from '../../domain/products/state.ts';
import { subLabel } from '../../domain/products/taxonomy.ts';
import { pgTarget, type PgTarget } from '../../domain/nav';
import { pageOf } from '../../domain/opportunities';
import { can } from '../../domain/roles/access.ts';
import { fill } from '../../i18n/fill.ts';
import { saveBlob } from '../../lib/download.ts';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { useLogOptional } from '../log/LogProvider';
import { ProductDetailView, type HolderListState } from './ProductDetailView';
import { fmtVal } from './format';
import { useProductState } from './useProductState';

export function ProductDetailPage({ id }: { id: string }) {
  const { prefs, t } = usePrefs(), lang = prefs.lang, { role, sess } = useSession(), sc = useScenarioOptional(), { toast } = useToast(), log = useLogOptional(), ps = useProductState();
  const [period, setPeriod] = useState<Period>('1Y'), [hl, setHl] = useState<HolderListState>({ q: '', page: 1, rpp: 5 });
  const p = ps.byCode(id), noteam = !!sc?.isOn('catalog', 'noteam'), actdeny = !!sc?.isOn('catalog', 'actdeny');
  const opps = ps.data.seed.OPPS, reqs = ps.data.exec.reqs;
  const holders = useMemo(() => (p ? holdersFor(p, ps.data.seed.CUS, role, sess?.name ?? null, { noteam }, { opps, reqs }) : null), [p, ps.data.seed.CUS, role, sess, noteam, opps, reqs]);
  const back = () => { window.location.hash = '#/catalog'; };
  if (!p || !holders) {
    return <><PageHeader crumbs={[['#/home', t('nav.home')], ['#/catalog', t('nav.catalog')]]} title={t('pd.det.nfT')} sub="" onBack={back} backLabel={t('hdr.back')} /><EmptyState size="lg" icon="inventory_2" title={t('pd.det.nfT')} desc={t('pd.det.nfD')} /></>;
  }
  const nm = lang === 'id' ? p.id : p.en;
  const onAvail = () => {
    if (!can(role, 'adm.rules', { actdeny })) { log?.denied('adm.rules'); toast(t('perm.action')); return; }
    const on = !ps.availOf(p.code); ps.setAvail([p.code], on);
    log?.write({ cat: 'cfg', a: 'avail', o: { t: 'cfg', id: 'catalog' }, m: { c: p.code, on } });
    toast(fill(t(on ? 'rl.c.onT' : 'rl.c.offT'), { p: nm }));
  };
  const onDoc = (kind: DocKind, pick?: string) => {
    const opts = docOptions(kind), sel = pick ?? opts[0]!.v, lbl = opts.find((o) => o.v === sel)?.label ?? sel, file = docFile(p, kind, sel);
    const rows: [string, string][] = [[t('pd.col.name'), nm], [t('pd.col.issuer'), ISSUERS[p.issuer] ?? p.issuer], [t('pd.col.sub'), subLabel(p.category, p.sub, ps.custom, lang, t)]];
    KEY_INFO[p.category].forEach((g) => g.rows.forEach((r) => { const v = fmtVal(p, r.k, r.kind, lang, t); if (v !== '—') rows.push([t('pd.col.' + r.k), v]); }));
    saveBlob(new Blob([docBytes(p, kind, lbl, { lang, now: new Date(), title: t('pd.doc.' + kind.k), demo: t('pd.doc.demo'), rows }) as BlobPart], { type: 'application/pdf' }), file);
    log?.write({ cat: 'exp', a: 'docdl', o: { t: 'file', id: file }, m: { d: t('pd.doc.' + kind.k) + ' · ' + lbl } });
    toast(fill(t('pd.doc.done'), { f: file }));
  };
  return (
    <ProductDetailView p={p} admin={canChangeAvail(role)} on={ps.availOf(p.code)} custom={ps.custom} period={period} holders={holders} hl={hl}
      onPeriod={setPeriod} onDoc={onDoc} onAvail={onAvail} onHQuery={(q) => setHl((s) => ({ ...s, q, page: 1 }))}
      onHPage={(v: PgTarget) => setHl((s) => ({ ...s, page: pgTarget(v, s.page, pageOf(holders.rows, s.page, s.rpp).pages) }))} onHRpp={(n) => setHl((s) => ({ ...s, rpp: n, page: 1 }))} onBack={back} />);
}
