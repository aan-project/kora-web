// Design System page: List rows, Activity log, Signal rules, Table (ported from the frozen prototype's dsView; the long texts are in dsListData.ts).
import { Avatar } from '../../design-system/components/Avatar';
import { DotText } from '../../design-system/components/DotText';
import { Fragment, useMemo, useState } from 'react';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { badgeProps } from '../../domain/badgeIcons';
import { Button, LinkButton } from '../../design-system/components/Button';
import { DetailRow } from '../../design-system/components/Card';
import { Input } from '../../design-system/components/Field';
import { Pagination } from '../../design-system/components/Pagination';
import { Select } from '../../design-system/components/Controls';
import { SegmentedControl } from '../../design-system/components/SegmentedControl';
import { Icon } from '../../design-system/components/Icon';
import { IconTile } from '../../design-system/components/Hints';
import { ProductLogo } from '../../design-system/components/ProductLogo';
import { issuerLogo } from '../products/issuerLogo';
import { PriBadge, StBadge } from '../../design-system/components/DomainBadges';
import { RowSummaryLayout, RowSummaryPanel } from '../../design-system/components/RowSummary';
import { oTitle } from '../../domain/data/format.ts';
import { TODAY } from '../../domain/time.ts';
import { createHomeData } from '../../domain/home/data.ts';
import type { LogEntry } from '../../domain/log';
import { SR_STS } from '../../domain/rules';
import { LogList } from '../log/LogList';
import { SrRdBadge, SrScoreBadge, SrStBadge } from '../rules/RulesKitTable';
import { Table } from '../home/HomeCards';
import { PrioRow } from '../home/HomeParts';
import { DsApi, DsDemo, DsH, DsSec, DsTo, sty, useB } from './ds';
import { QuickViewExamples, TimelineExamples } from './TimelineExamples';
import { ALOG_API, ALOG_LEAD, ALOG_RULES, LISTS_API, LISTS_LEAD, SIG_LEAD, SIG_RULES, TBL_LEAD, TBL_RULES, type Tx } from './dsListData';
import { CustomerName, UserName } from '../shared/UserName';

/** The records the examples are built from: the running app's, or the demo data when the page is shown on its own. */
function useDemoData() {
  const app = useAppDataOptional();
  return useMemo(() => app?.data ?? createHomeData(), [app?.data]);
}
const useTx = () => { const B = useB(); return (x: Tx) => (typeof x === 'string' ? x : B(x[0], x[1])); };
const Rules = ({ items }: { items: readonly (readonly [string, string])[] }) => { const B = useB(); return <ul className="dsrules">{items.map((x) => <li key={x[0]}>{B(x[0], x[1])}</li>)}</ul>; };
const apiRows = (rows: readonly (readonly Tx[])[], f: (x: Tx) => string) => rows.map((r) => [f(r[0]!), f(r[1]!), f(r[2]!), f(r[3]!)] as const);

export function ListsSection() {
  const B = useB(), f = useTx(), { t, prefs } = usePrefs(), HD = useDemoData(), D = HD.seed, o1 = D.OPPS[0]!, cus = D.CUS.find((c) => c.id === o1.cid)!;
  return (
    <DsSec id="lists" title={B('List rows', 'Baris daftar')} lead={B(LISTS_LEAD[0], LISTS_LEAD[1])}>
      <DsDemo label={B('Opportunity row', 'Baris peluang') + ' · PrioRow'}><div className="dsframe" style={sty('flex:1 1 100%')}><PrioRow o={o1} lang={prefs.lang} customer={cus.name} roleTake canTake roleAssign={false} canAssign={false} /></div></DsDemo>
      <DsDemo label={B('Schedule item (rail)', 'Item jadwal (rail)') + ' · .si2'}>
        <div className="sch" style={{ width: 320 }}><button type="button" className="si2 i-info"><span className="tm"><span className="fw6">09:30</span></span><span className="bd"><span className="fw6">{B('Call customer', 'Telepon customer')}</span><span><DotText>Lina Wijaya · {t('ch.phone')}</DotText></span></span><span className="st" /></button></div>
      </DsDemo>
      <DsDemo label={B('Avatar: the picture of a user of the bank, the initials of a customer (rules PIC-01 to PIC-03)', 'Avatar: gambar untuk pengguna bank, inisial untuk nasabah (aturan PIC-01 sampai PIC-03)') + ' · Avatar variant picture | initials'}>
        <div style={sty('display:flex;align-items:center;gap:16px;flex-wrap:wrap')}>{['Andi Wijaya', 'Maya Putri', 'Yohanes Setiawan'].map((n) => <Avatar key={n} name={n} variant="picture" />)}<Avatar name="Dewi Lestari" variant="picture" cls="av" /><Avatar name="Fikri Ramadhan" variant="picture" cls="c3av" /><Avatar name="Budi Santoso" /></div>
        <p className="mut">{B('Pictures: ToonHead by Johan Melin, made with DiceBear, licensed CC BY 4.0.', 'Gambar: ToonHead karya Johan Melin, dibuat dengan DiceBear, lisensi CC BY 4.0.')}</p>
      </DsDemo>
      <DsDemo label={B('The middle dot of a line, also in a badge of every colour (rules DOT-01 and DOT-02)', 'Titik pemisah dalam satu baris, juga di badge semua warna (aturan DOT-01 dan DOT-02)') + ' · DotText'}>
        <p className="mut"><DotText>OPP-0001 · Andi Wijaya · Today</DotText></p>
        <div style={sty('display:flex;gap:8px;flex-wrap:wrap')}>{['brand', 'info', 'success', 'warning', 'danger', 'neutral', 'purple', 'cyan'].map((i) => <Badge key={i} intent={i} label={i + ' · ' + B('today', 'hari ini')} />)}</div>
      </DsDemo>
      <DsDemo label={B('Row with a trailing chevron (rules IC-01 and CD-15)', 'Baris dengan chevron di ujung (aturan IC-01 dan CD-15)') + ' · .li IconTile'}>
        <div className="card" style={sty('max-width:420px')}><div className="cb flush"><div className="li"><IconTile icon="group" /><div className="m"><span className="t"><CustomerName name="Budi Santoso" /></span><span className="mut">{B('Review idle funds', 'Tinjau dana menganggur')}</span></div><Icon name="chevron_right" /></div></div></div>
      </DsDemo>
      <DsDemo label={B('Row that opens another screen, plain icon (rule PP-10)', 'Baris yang membuka layar lain, ikon polos (aturan PP-10)') + ' · .li Icon'}>
        <div style={sty('flex:1 1 100%;max-width:420px')}>{([['dashboard_customize', 'prefs.panel'], ['space_dashboard', 'prefs.sv.t'], ['bar_chart', 'prefs.kv.t']] as const).map(([icon, k]) => <div className="li" key={k}><Icon name={icon} /><div className="m"><span className="t">{t(k)}</span></div><Icon name="chevron_right" /></div>)}</div>
      </DsDemo>
      <DsDemo label={B('Logo of an issuer (rule PD-07)', 'Logo penerbit (aturan PD-07)') + ' · ProductLogo'}>
        <div className="rw" style={sty('gap:16px;align-items:center')}>{(['sm', 'md', 'lg'] as const).map((z) => <ProductLogo key={z} size={z} name="Manulife AM" src={issuerLogo('manulife-aset-manajemen-indonesia')} />)}<ProductLogo size="md" name="Unknown Issuer" /></div>
      </DsDemo>
      <DsDemo label={B('A long name in a table cell: at most 320px, the middle cut with an ellipsis, the last word stays (rule TB-20)', 'Nama panjang di sel tabel: maksimal 320px, bagian tengah dipotong dengan elipsis, kata terakhir tetap tampil (aturan TB-20)') + ' · .tcl .mid'}>
        <div className="tcl"><ProductLogo size="sm" name="Manulife AM" src={issuerLogo('manulife-aset-manajemen-indonesia')} /><span><a href="#/design" className="btn b-link i-neutral s-md" title="Manulife Obligasi Negara Indonesia Pendapatan Tetap Syariah Dollar Seri B"><span className="mid"><span className="mid-s">Manulife Obligasi Negara Indonesia Pendapatan Tetap Syariah Dollar Seri</span><span className="mid-e"> B</span></span></a><div className="mut">RDPT-D02</div></span></div>
      </DsDemo>
      <p className="mut">{B('The chevron at the end of a row is text-tertiary, from one shared rule for .li, .rem and .alog-chev. A leading tile icon keeps its intent colour and an icon inside a button keeps the button colour. A row has no side padding of its own: the card body gives the 16px inset.', 'Chevron di ujung baris berwarna text-tertiary, dari satu aturan bersama untuk .li, .rem, dan .alog-chev. Ikon tile di depan tetap memakai warna intent dan ikon di dalam tombol memakai warna tombol. Baris tidak punya padding samping sendiri: body card memberi inset 16px.')}</p>
      <DsApi rows={apiRows(LISTS_API, f)} />
    </DsSec>
  );
}

export function AlogSection() {
  const B = useB(), f = useTx(), HD = useDemoData(), D = HD.seed, o = D.OPPS[4]!;
  const mk = (id: string, tm: string, cat: string, a: string, obj: LogEntry['o'], m: LogEntry['m'], ok: boolean): LogEntry => ({ id, ts: TODAY + 'T' + tm + ':00', u: 'Andi Wijaya', r: 'rm', cat, a, o: obj, m, d: null, ok, scr: '', dev: '', ip: '' });
  const L = [mk('DS-1', '14:32', 'biz', 'take', { t: 'opp', id: o.id }, { ch: 'phone' }, true), mk('DS-2', '11:20', 'chg', 'resched', { t: 'act', id: D.ACTS[0]!.id }, null, true), mk('DS-3', '09:15', 'deny', 'denied', null, { p: 'opp.assign' }, false), mk('DS-4', '08:58', 'auth', 'login', null, { dev: 'Chrome · Windows' }, true)];
  return (
    <DsSec id="alog" title={B('Activity log', 'Log aktivitas')} lead={B(ALOG_LEAD[0], ALOG_LEAD[1])}>
      <DsDemo label={B('Compact timeline grouped by day', 'Timeline ringkas per hari') + ' · LogList'}>
        <div className="card alog-card" style={{ maxWidth: 640 }}><LogList entries={L} env={{ opps: D.OPPS, acts: D.ACTS, customers: D.CUS }} /></div>
      </DsDemo>
      <DsApi rows={apiRows(ALOG_API, f)} />
      <Rules items={ALOG_RULES} />
      <TimelineExamples />
      <DsTo p="quick-view" />
      <QuickViewExamples />
    </DsSec>
  );
}

export function SigrulesSection() {
  const B = useB(), { t } = usePrefs(), [op, setOp] = useState('and');
  return (
    <DsSec id="sigrules" title={B('Signal rules', 'Signal rule')} lead={B(SIG_LEAD[0], SIG_LEAD[1])}>
      <DsH>{B('Condition row', 'Baris kondisi')}</DsH>
      <DsDemo label={B('Field · operator · value', 'Field · operator · nilai') + ' · .src'}>
        <div className="src" style={{ width: '100%' }}>
          <div className="src-f"><Select opts={[['idle_days', t('sr.fld.idle_days')]]} val="idle_days" size="md" aria={B('Field', 'Field')} /></div>
          <div className="src-o"><Select opts={[['gt', t('sr.op.gt')]]} val="gt" size="md" aria={B('Operator', 'Operator')} /></div>
          <div className="src-v"><Input id="dsc1" val="14" size="md" /></div>
          <div className="src-x"><Button icon="close" type="transparent" intent="neutral" size="sm" aria={B('Remove condition', 'Hapus kondisi')} /></div>
          <div className="src-s mut"><DotText>{B('Source: Core Banking · days', 'Sumber: Core Banking · hari')}</DotText></div>
        </div>
      </DsDemo>
      <DsH>{B('Status and markers', 'Status dan penanda')}</DsH>
      <DsDemo label={B('Rule status', 'Status rule') + ' · SrStBadge'}>{SR_STS.map((x) => <SrStBadge key={x} s={x} size="md" />)}</DsDemo>
      <DsDemo label={B('Scoring changed', 'Scoring diubah') + ' · SrScoreBadge'}><SrScoreBadge size="md" /><span className="mut">{B('Shown in the rule list, the editor, the result drawer and the recommendation detail whenever a rule has its own weights.', 'Tampil di daftar rule, editor, drawer hasil, dan detail rekomendasi setiap kali rule punya bobot sendiri.')}</span></DsDemo>
      <DsH>{B('Customers of a result', 'Customer dari hasil')}</DsH>
      <DsDemo label={B('Result table: the Overview tab and the View result drawer (rules DT-12, DT-14)', 'Tabel hasil: tab Overview dan drawer View result (aturan DT-12, DT-14)') + ' · Table Button'}>
        <div style={{ width: '100%', minWidth: 0 }}><Table minW={560}
          head={<><th>{t('det.name')}</th><th>{t('det.seg')}</th><th>{t('det.risk')}</th><th>{t('det.status')}</th><th className="fr"><span className="sr-only">{t('tbl.action')}</span></th></>}
          rows={<><tr><td><span className="fw6"><CustomerName name="Budi Santoso" id="CUS-0001" /></span><div className="mut"><DotText>CUS-0001 · <UserName name="Andi Wijaya" /></DotText></div></td><td>Priority</td><td>{B('Moderate', 'Moderat')}</td><td><Badge label={t('sr.r.new')} {...badgeProps('fixed', 'sr.r.new')} /></td>
            <td className="fr"><Button label={t('sr.res.more')} type="transparent" size="md" /></td></tr></>} /></div>
      </DsDemo>
      <p className="mut">{B('More information opens the drawer of the customer: the facts, Why (or Reason), the best recommendation and the Rules met table. From the View result drawer it opens in place of the result, with a Back button before its title that returns to the result as it was.', 'More information membuka drawer customer: fakta, Mengapa (atau Alasan), rekomendasi terbaik, dan tabel Rule terpenuhi. Dari drawer View result, drawer ini menggantikan hasil, dengan tombol Back sebelum judulnya yang kembali ke hasil seperti semula.')}</p>
      <DsH>{B('Row that waits for an action', 'Baris yang menunggu tindakan')}</DsH>
      <DsDemo label={B('A very soft brand tint and one line that says the action (rule AC-02)', 'Tinta brand yang sangat lembut dan satu baris yang menyebut tindakannya (aturan AC-02)') + ' · tr.tr-act'}>
        <div className="tw t-sm dsapi" style={{ width: '100%' }}><table className="dtbl nosel"><thead><tr><th>{B('Rule', 'Rule')}</th><th>{B('Status', 'Status')}</th></tr></thead><tbody>
          <tr className="tr-act"><td>{B('AUM drop of 7% or more', 'Penurunan AUM 7% atau lebih')}</td><td><SrStBadge s="proposed" size="sm" /><div className="srna">{t('sr.act.approve')}</div></td></tr>
          <tr><td>{B('Idle cash above 30 days', 'Dana menganggur di atas 30 hari')}</td><td><SrStBadge s="active" size="sm" /></td></tr></tbody></table></div>
      </DsDemo>
      <DsDemo label={B('Flood warning', 'Peringatan flood') + ' · Alert'}><Alert intent="warning" text={B('This rule matches more than 10% of the customers checked. Publishing asks for a second confirmation.', 'Rule ini cocok dengan lebih dari 10% customer yang diperiksa. Publish meminta konfirmasi kedua.')} /></DsDemo>
      <DsH>{B('Rule list row actions', 'Aksi baris daftar rule')}</DsH>
      <DsDemo label={B('View · View result · more menu', 'View · View result · menu lainnya') + ' · .acts LinkButton Button'}>
        <div className="acts"><LinkButton label={t('tbl.view')} href="#/design" type="transparent" size="md" /><Button label={t('sr.viewRes')} type="transparent" size="md" /><Button icon="more_vert" type="transparent" intent="neutral" size="md" aria={t('tbl.more')} /></div>
      </DsDemo>
      <DsH>{B('Condition group', 'Grup kondisi')}</DsH>
      <DsDemo label={B('AND / OR group with a condition', 'Grup AND / OR dengan satu kondisi') + ' · .sbg SegmentedControl'}>
        <div className="sbg sbroot" style={{ width: '100%' }}>
          <div className="sbgh"><span className="fw6 sbgt">{t('sr.g.root')}</span><span className="mut sbgl">{t('sr.g.how')}</span>
            <SegmentedControl id="dsgrp" items={[['and', t('sr.g.optAll')], ['or', t('sr.g.optAny')]]} val={op} aria={t('sr.g.how')} onChange={setOp} /><span className="sp" />
            <Button label={t('sr.cond.add')} icon="add" type="outlined" intent="neutral" size="sm" />
            <Button label={t('sr.g.add')} icon="account_tree" type="outlined" intent="neutral" size="sm" /></div>
          <div className="sbk"><div className="sbn"><div className="sbrow"><button type="button" className="sbh" aria-label={B('Drag to reorder', 'Seret untuk mengurutkan')}><Icon name="drag_indicator" /></button><span className="srnm" aria-hidden="true">1</span>
            <div className="sbf"><button type="button" className="sbfb" aria-haspopup="listbox" aria-expanded="false"><span className="sbfl1"><span className="fw6">{t('sr.fld.idle_days')}</span><span className="mut"><DotText>Core Banking · {t('sr.dt.days')}</DotText></span></span><Icon name="expand_more" /></button></div>
            <div className="sbo"><Select opts={[['gt', t('sr.op.gt')]]} val="gt" size="md" aria={t('sr.cond.op')} /></div><div className="sbv"><Input id="dsc2" val="30" size="md" /></div>
            <div className="sbx"><Button icon="more_vert" type="transparent" intent="neutral" size="sm" aria={t('sr.m.t')} /></div></div></div></div>
        </div>
      </DsDemo>
      <DsH>{B('Validation levels', 'Level validasi')}</DsH>
      <DsDemo label={B('Blocking error · Warning · Information', 'Error memblokir · Peringatan · Informasi') + ' · Alert compact'}>
        <div style={sty('display:flex;flex-direction:column;gap:8px;width:100%')}>
          <Alert compact intent="danger" text={B('Blocking error: stops Submit and Publish.', 'Error memblokir: menghentikan Kirim dan Terbitkan.')} />
          <Alert compact intent="warning" text={B('Warning: the author decides.', 'Peringatan: penulis yang memutuskan.')} />
          <Alert compact intent="info" text={B('Information: context only.', 'Informasi: hanya konteks.')} />
        </div>
      </DsDemo>
      <DsH>{B('Data readiness', 'Kesiapan data')}</DsH>
      <DsDemo label={B('Ready · Warning · Blocked', 'Siap · Peringatan · Terblokir') + ' · SrRdBadge'}>{['ready', 'warn', 'blocked'].map((x) => <SrRdBadge key={x} s={x} size="md" />)}</DsDemo>
      <DsH>{B('Rule tip', 'Tips rule')}</DsH>
      <DsDemo label={B('Contextual tip, dismissible', 'Tips kontekstual, dapat ditutup') + ' · .sbtip'}>
        <ul className="sbtips" style={{ width: '100%' }}><li className="sbtip i-info"><span className="sbtp-i"><Icon name="lightbulb" /></span>
          <div className="sbtp-b"><span className="fw6">{B('Start simple', 'Mulai sederhana')}</span><span className="mut">{B('Start with one clear condition. Add more only when the rule is too broad.', 'Mulai dari satu kondisi yang jelas. Tambah lagi hanya jika rule terlalu luas.')}</span></div>
          <Button icon="close" type="transparent" intent="neutral" size="sm" aria={t('sr.tip.dis')} /></li></ul>
      </DsDemo>
      <DsH>{B('Rules', 'Aturan')}</DsH>
      <Rules items={SIG_RULES} />
    </DsSec>
  );
}

export function TablesSection() {
  const B = useB(), { t, prefs } = usePrefs(), D = useDemoData().seed;
  return (
    <DsSec id="tables" title={B('Table', 'Tabel')} lead={B(TBL_LEAD[0], TBL_LEAD[1])}>
      <DsDemo label={B('Basic table', 'Tabel dasar') + ' · Table'}><div style={sty('flex:1 1 100%;min-width:0')}><Table minW={480}
        head={<><th>{t('tbl.customer')}</th><th>{B('Opportunity', 'Peluang')}</th><th>{t('tbl.status')}</th><th className="num">{B('Score', 'Skor')}</th></>}
        rows={D.OPPS.slice(0, 3).map((o) => <tr key={o.id}><td><CustomerName name={D.CUS.find((c) => c.id === o.cid)!.name} id={o.cid} /></td><td>{oTitle(o, prefs.lang)}</td><td><StBadge st={o.status} size="sm" /></td><td className="num">{o.score}</td></tr>)} /></div></DsDemo>
      <DsH>{B('Table with rows that open', 'Tabel dengan baris yang bisa dibuka')}</DsH>
      <DsDemo label={B('Rows that open: a button in the first column opens the row under it', 'Baris yang bisa dibuka: tombol di kolom pertama membuka baris di bawahnya') + ' · Table Button expanded'}>
        <Table minW={480}
          head={<><th className="srx-c"><span className="sr-only">{t('tbl.action')}</span></th><th>{t('tbl.customer')}</th><th>{t('tbl.status')}</th></>}
          rows={<>{[false, true].map((o) => <Fragment key={String(o)}>
            <tr><td className="srx-c"><Button icon={o ? 'expand_less' : 'expand_more'} type="transparent" intent="neutral" size="sm" aria={o ? B('Hide details', 'Sembunyikan rincian') : B('Show details', 'Tampilkan rincian')} expanded={o} controls={'dsx-' + o} /></td><td><span className="fw6">{o ? 'Bintang Santika' : 'Adrian Wirawan'}</span></td><td><Badge label={t('sr.r.new')} {...badgeProps('fixed', 'sr.r.new')} /></td></tr>
            {o ? <tr id="dsx-true" className="srx-d"><td colSpan={3}><div className="srbm"><DetailRow label={t('sr.res.why')}>{B('The reason of this row.', 'Alasan baris ini.')}</DetailRow></div></td></tr> : null}</Fragment>)}</>} />
      </DsDemo>
      <DsH>{B('Rules', 'Aturan')}</DsH>
      <DsTo p="row-summary" />
      <DsDemo label={B('The table and the panel of the clicked row; the table has no Action column', 'Tabel dan panel baris yang diklik; tabel tanpa kolom Action') + ' · RowSummaryLayout · RowSummaryPanel'}>
        <div style={sty('flex:1 1 100%;min-width:0')}><RowSummaryLayout panel={
          <RowSummaryPanel title={t('rsm.title')} closeLabel={t('rsm.close')} onClose={() => undefined} name={<CustomerName name={D.CUS.find((c) => c.id === D.OPPS[1]!.cid)!.name} id={D.OPPS[1]!.cid} />} sub={D.OPPS[1]!.id}
            badges={<><PriBadge pri={D.OPPS[1]!.pri} size="sm" /><StBadge st={D.OPPS[1]!.status} size="sm" /></>} items={[[t('tbl.customer'), <CustomerName key="c" name={D.CUS.find((c) => c.id === D.OPPS[1]!.cid)!.name} id={D.OPPS[1]!.cid} />], [B('Opportunity', 'Peluang'), oTitle(D.OPPS[1]!, prefs.lang)]]}
            actions={<><Button label={t('tbl.take')} full size="sm" /><LinkButton label={t('tbl.view')} href="#/design/row-summary" type="outlined" intent="neutral" size="sm" cls="full" /><Button label={t('tbl.assign')} type="outlined" intent="neutral" full size="sm" /><Button label={t('tbl.dismiss')} type="outlined" intent="danger" full size="sm" /></>} />}>
          <Table minW={320} head={<><th>{t('tbl.customer')}</th><th>{t('tbl.status')}</th></>}
            rows={D.OPPS.slice(0, 3).map((o, i) => <tr key={o.id} className={i === 1 ? 'rs-on' : undefined}><td><CustomerName name={D.CUS.find((c) => c.id === o.cid)!.name} id={o.cid} /></td><td><StBadge st={o.status} size="sm" /></td></tr>)} />
        </RowSummaryLayout></div>
      </DsDemo>
      <DsTo p="pagination" />
      <DsDemo label={B('Pagination', 'Paginasi') + ' · Pagination'}><div style={{ width: '100%' }}><Pagination total={200} start={90} shown={10} pages={20} page={10} rpp={10} size="md" /></div></DsDemo>
      <DsTo p="table" />
      <Rules items={TBL_RULES} />
    </DsSec>
  );
}
