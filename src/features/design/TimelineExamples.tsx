// Design page › Activity log: the static variant of LogList (the Activity log of a Signal rule), the ProfileCard (internal user and customer) and the user / customer name triggers
// (rules AL-01 to AL-05, PC-01 to PC-05, UN-01 and UN-02). Live examples of the real components with fixed sample data.
import { DotText } from '../../design-system/components/DotText';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { ProfileCard, ProfileCardBody, type ProfileCardData } from '../../design-system/components/ProfileCard';
import type { LogEntry } from '../../domain/log';
import { LogList } from '../log/LogList';
import { CustomerName, ProductName, UserName, fillUsers } from '../shared/UserName';
import { DsApi, DsDemo, DsH, sty, useB } from './ds';
import { badgeProps } from '../../domain/badgeIcons';

const E = (id: string, ts: string, u: string, r: string, a: string, cat: string): LogEntry => ({ id, ts, u, r, cat, a, o: null, m: null, d: null, ok: null, scr: '', dev: '', ip: '' });
const ON = <Badge label="Active" {...badgeProps('personStatus', 'active')} />;
const STAFF_ADMIN: ProfileCardData = { picture: true, name: 'Andi Wijaya', subtitle: 'Senior Relationship Manager', rows: [['NIK', '3174011505900001'], ['Role', 'Relationship Manager'], ['Branch', 'Jakarta Selatan'], ['Team', 'TEAM-JKT-01'], ['Status', ON]] };
const CERT = (title: string, sub: string, on: boolean, until: string) => ({ icon: 'workspace_premium', title, sub, rows: [['Status', <Badge key="s" label={on ? 'Active' : 'Expired'} {...badgeProps('fixed', on ? 'pc.cert.on' : 'pc.cert.off')} />], ['Valid until', until]] as const });
const STAFF_RM: ProfileCardData = { picture: true, ...STAFF_ADMIN, side: { title: 'Certifications', items: [CERT('WAPERD', 'Mutual fund agent', true, '31 Dec 2027'), CERT('SBN', 'Government bond seller', false, '31 Dec 2025'), CERT('AAJI', 'Insurance agent', true, '31 Dec 2027')] } };
const STAFF_BASIC: ProfileCardData = { picture: true, name: 'Maya Putri', subtitle: 'Relationship Manager', rows: [['Role', 'Relationship Manager']] };
const CUSTOMER: ProfileCardData = { name: 'Budi Santoso', subtitle: 'Priority', rows: [['NIK', '3173••••••••8920'], ['Customer ID', 'CUS-0001'], ['Status', ON], ['AUM', 'Rp4.8B'], ['Risk profile', 'Moderate'], ['RM', 'Andi Wijaya']], action: { label: 'View Detail', href: '#/customers/CUS-0001' } };
const CUSTOMER_LIMITED: ProfileCardData = { name: 'Budi Santoso', subtitle: 'Priority' };
const SYS: ProfileCardData = { name: '', system: true };
const PRODUCT: ProfileCardData = { name: 'Fixed Income Fund D02', subtitle: 'Mutual fund', rows: [['Product code', 'RDPT-D02'], ['Issuer', 'Manulife AM'], ['Risk level', 'Moderate']], logo: { name: 'Manulife AM' }, action: { label: 'View product', href: '#/catalog/RDPT-D02' } };

export function TimelineExamples() {
  const B = useB();
  const entries: LogEntry[] = [
    E('a', '2026-10-03T14:32:00', 'Fikri Ramadhan', 'adm', 'published', 'cfg'), E('b', '2026-10-03T', 'Yohanes Setiawan', 'sup', 'edited', 'cfg'),
    E('c', '2026-10-02T', 'Maya Putri', 'rm', 'edited', 'cfg'), E('d', '2026-10-02T', '', 'sys', 'created', 'chg'),
  ];
  const TEXT: Record<string, string> = { published: 'published v2', edited: 'edited the draft', created: 'created the draft' };
  const NOTE: Record<string, string> = { b: B('Raised the AUM threshold.', 'Menaikkan ambang AUM.') };
  return (
    <>
      <DsH>{B('Activity log of an object (LogList, static rows)', 'Log aktivitas sebuah objek (LogList, baris statis)')}</DsH>
      <p className="mut"><DotText>{B('The Activity log tab of the Signal rule detail uses the History list item: time · avatar · actor and action · category and note. The rows are not buttons (a rule event has no detail drawer), so the actor can be a profile-card trigger, and a link such as "View version" can sit in the row. The time column is empty for an event without a time (seed events); a time is never invented.', 'Tab Log aktivitas pada detail Signal rule memakai item list History: jam · avatar · pelaku dan aksi · kategori dan catatan. Barisnya bukan tombol (peristiwa rule tidak punya drawer detail), sehingga pelaku bisa menjadi pemicu kartu profil, dan tautan seperti "Lihat versi" bisa ada di baris. Kolom jam kosong untuk peristiwa tanpa jam (seed); jam tidak pernah dikarang.')}</DotText></p>
      <DsDemo label={B('Static rows with and without a time, a note, a system actor and a link', 'Baris statis dengan dan tanpa jam, catatan, aktor sistem, dan tautan') + ' · LogList rows="static"'}>
        <div className="card alog-card" style={sty('width:100%;max-width:640px')}>
          <LogList entries={entries} who rows="static" env={{ opps: [], acts: [], customers: [] }}
            titleOf={(e) => TEXT[e.a] ?? e.a} metaOf={(e) => NOTE[e.id] ?? ''}
            nameOf={(e) => (e.u ? <UserName name={e.u} role={e.r} /> : B('System', 'Sistem'))} faceOf={(e) => (e.u ? <UserName name={e.u} role={e.r} trigger="avatar" /> : <ProfileCard data={SYS} trigger="avatar" />)}
            extraOf={(e) => (e.id === 'a' ? <span className="alog-lkr"><Button label={B('View version', 'Lihat versi')} type="link" size="sm" onClick={() => undefined} /></span> : null)} />
        </div>
      </DsDemo>
      <DsApi rows={[
        ['LogList({entries, who, rows, titleOf, metaOf, nameOf, faceOf, extraOf})', 'rows: button · static', 'button', B('static = rows are not buttons (no chevron, no detail drawer) and the other props change the sentence, the meta text, the actor name and avatar nodes and add a node under the meta line. Without them the list is the History list of My log, Audit log and Home.', 'static = baris bukan tombol (tanpa chevron dan drawer detail) dan prop lain mengubah kalimat, teks meta, node nama dan avatar pelaku, serta menambah node di bawah baris meta. Tanpa itu list-nya adalah list History pada My log, Audit log, dan Home.')],
      ]} />
    </>
  );
}

/** The cards that open on a name (DS-29): the profile card, and the names of a user, a customer, a company and a product, on their own page of the Design System (Quick view cards). */
export function QuickViewExamples() {
  const B = useB();
  return (
    <>
      <DsH>{B('Profile card (a small popover on a name or an avatar)', 'Kartu profil (popover kecil pada nama atau avatar)')}</DsH>
      <DsDemo label={B('Internal user, for an administrator (every row) and for another RM (name, position, role)', 'Internal user, untuk administrator (semua baris) dan untuk RM lain (nama, posisi, peran)') + ' · ProfileCardBody preview'}>
        <div style={sty('display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start')}><ProfileCardBody data={STAFF_ADMIN} preview /><ProfileCardBody data={STAFF_BASIC} preview /><ProfileCardBody data={SYS} preview /></div>
      </DsDemo>
      <DsDemo label={B('Relationship Manager with certifications: two columns, the facts on the left and the certifications on the right (rule PC-06); one column on a phone', 'Relationship Manager dengan sertifikasi: dua kolom, fakta di kiri dan sertifikasi di kanan (aturan PC-06); satu kolom di ponsel') + ' · ProfileCardBody preview'}>
        <div style={sty('display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start')}><ProfileCardBody data={STAFF_RM} preview /></div>
      </DsDemo>
      <DsDemo label={B('Customer, for a viewer who may open the customer (rows and View Detail) and for one who may not', 'Customer, untuk viewer yang boleh membuka customer (baris dan Lihat Detail) dan yang tidak') + ' · ProfileCardBody preview'}>
        <div style={sty('display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start')}><ProfileCardBody data={CUSTOMER} preview /><ProfileCardBody data={CUSTOMER_LIMITED} preview /></div>
      </DsDemo>
      <DsDemo label={B('Product: the logo of the issuer, the name, the category and only the most important facts (rule UN-03)', 'Produk: logo penerbit, nama, kategori, dan hanya fakta terpenting (aturan UN-03)') + ' · ProfileCardBody preview'}>
        <div style={sty('display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start')}><ProfileCardBody data={PRODUCT} preview /></div>
      </DsDemo>
      <DsDemo label={B('Live triggers (hover or focus on a desktop, tap on a phone)', 'Pemicu aktif (hover atau fokus di desktop, ketuk di ponsel)') + ' · ProfileCard'}>
        <div style={sty('display:flex;align-items:center;gap:12px')}><ProfileCard data={STAFF_ADMIN} trigger="avatar" /><ProfileCard data={STAFF_ADMIN} /><ProfileCard data={CUSTOMER} /></div>
      </DsDemo>
      <p className="mut">{B('The card shows only what exists in the data and what the viewer may see. Internal user: position, NIK (administrators and the own card), role, branch and team (team viewers, administrators and the own card), status (administrators). Customer: segment, then NIK (masked), ID, status, AUM, risk profile and RM, and the button View Detail, for a viewer who may open the customer; otherwise only the name and the segment. The values of the demo directory are invented demonstration data. It is a non-modal popover (role="dialog"), not a tooltip: the trigger is a button, Enter or Space opens it, Tab moves into the button, Escape closes it.', 'Kartu hanya menampilkan data yang ada dan yang boleh dilihat viewer. Internal user: posisi, NIK (administrator dan kartu sendiri), peran, cabang dan tim (viewer tim, administrator, dan kartu sendiri), status (administrator). Customer: segmen, lalu NIK (disamarkan), ID, status, AUM, profil risiko, dan RM, serta tombol Lihat Detail, untuk viewer yang boleh membuka customer; selain itu hanya nama dan segmen. Nilai direktori demo adalah data demonstrasi karangan. Ini popover non-modal (role="dialog"), bukan tooltip: pemicunya tombol, Enter atau Space membukanya, Tab masuk ke tombol, Escape menutup.')}</p>
      <DsH>{B('Names that open a card: user, customer, company and product (rules UN-01, UN-02 and UN-03)', 'Nama yang membuka kartu: user, customer, company, dan produk (aturan UN-01, UN-02, dan UN-03)')}</DsH>
      <DsDemo label={B('Names in a cell and in a sentence; hover, focus or tap, no underline', 'Nama di sel dan di kalimat; hover, fokus, atau ketuk, tanpa garis bawah') + ' · UserName · CustomerName'}>
        <div style={sty('display:flex;flex-direction:column;gap:12px;align-items:flex-start')}>
          <span><DotText><UserName name="Andi Wijaya" /> · <UserName name="Yohanes Setiawan" /> · <CustomerName name="Budi Santoso" /></DotText></span>
          <span>{fillUsers(B('Last edited by {n} on {d}.', 'Terakhir diubah oleh {n} pada {d}.'), { n: <UserName name="Yohanes Setiawan" />, d: '03 Oct 2026' })}</span>
        </div>
      </DsDemo>
      <DsDemo label={B('Product names in a cell and in a sentence: the same quick view on hover (rule UN-03)', 'Nama produk di sel dan di kalimat: quick view yang sama saat hover (aturan UN-03)') + ' · ProductName'}>
        <div style={sty('display:flex;flex-direction:column;gap:12px;align-items:flex-start')}>
          <span><DotText><ProductName code="RDPT-D02" /> · <ProductName code="RDPU-D01" /></DotText></span>
          <span>{fillUsers(B('Recommended: {p}.', 'Direkomendasikan: {p}.'), { p: <ProductName code="SBR-D25" /> })}</span>
        </div>
      </DsDemo>
      <p className="mut">{B('Wherever the name of a user (a staff member of the user directory), of a customer or of a company is shown it is a UserName or a CustomerName, and the name of a product is a ProductName (rule UN-03: its card shows only the most important facts); each of them: it opens the profile card on hover, focus or tap, takes the font of the text around it and never has a text decoration. Not covered: a name inside another interactive control (a row that is one button, a link, a menu item, an option), chart labels, and sentences made by the system (toasts, alerts, findings).', 'Di mana pun nama pengguna (staf dari direktori pengguna), customer, atau company ditampilkan memakai UserName atau CustomerName, dan nama produk memakai ProductName (aturan UN-03: kartunya hanya menampilkan fakta terpenting); masing-masing: membuka kartu profil saat hover, fokus, atau ketuk, mengikuti font teks di sekitarnya, dan tidak pernah memakai text decoration. Tidak termasuk: nama di dalam kontrol interaktif lain (baris yang satu tombol, tautan, item menu, option), label grafik, dan kalimat buatan sistem (toast, alert, temuan).')}</p>
      <DsApi rows={[
        ['ProfileCard({data, trigger, forceOpen, label})', 'trigger: name · avatar', 'name', B('Button trigger (aria-haspopup=dialog, aria-expanded) and a popover in a layer on the page; hover, focus, Enter / Space, tap; Esc, blur and tap outside close it; Tab goes into the card button; flips and stays inside the viewport.', 'Pemicu tombol (aria-haspopup=dialog, aria-expanded) dan popover di lapisan halaman; hover, fokus, Enter / Space, ketuk; Esc, blur, dan ketuk di luar menutup; Tab masuk ke tombol kartu; membalik dan tetap di dalam viewport.')],
        ['ProfileCardData', 'name · subtitle? · rows? · action? · system? · logo?', '—', B('The caller passes only the rows the viewer may see (domain/roles/profile.ts); action = { label, href }, system = "System" label only.', 'Pemanggil hanya mengirim baris yang boleh dilihat viewer (domain/roles/profile.ts); action = { label, href }, system = hanya label "System".')],
        ['ProfileCardBody({data})', 'data: ProfileCardData', '—', B('The card content alone (previews).', 'Isi kartu saja (pratinjau).')],
        ['UserName({name, role}) · CustomerName({name, id}) · ProductName({code, name, label})', 'name: string', '—', B('A user or customer name as a profile-card trigger (Features/shared). A name that is not in the directory or in the customer data stays plain text. fillUsers(template, {n: <UserName/>}) fills a dictionary sentence.', 'Nama pengguna atau customer sebagai pemicu kartu profil (Features/shared). Nama yang tidak ada di direktori atau data customer tetap teks biasa. fillUsers(template, {n: <UserName/>}) mengisi kalimat kamus.')],
      ]} />
    </>
  );
}
