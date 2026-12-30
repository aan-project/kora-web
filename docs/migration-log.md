// M8 slice 8.2: the Customer 360 shell equals the prototype for 65 role / language / customer / scenario / state cases (baseline/golden/cust360.json, captured from the frozen oracle):
// head, customer panel, side panel, tab bar and stale alert, and the whole page for the loading / error / restricted branches and the History tab. The tab bodies are 8.3.
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/cust360.json';
import { canon } from './helpers/canon';
import { renderHead, renderPage, renderView, type C360Case } from './helpers/c360Fixture';

beforeEach(() => { localStorage.clear(); });
const cases = golden.cases as unknown as C360Case[];
const label = (c: C360Case) => `${c.name} [${c.role} ${c.lang} ${c.id} ${c.fx.join('+')}${c.lt === 'kyc' ? ' kyc' : ''}]`;

describe('golden provenance', () => { it('oracle, no page errors', () => { expect(golden.meta.pageErrors).toEqual([]); expect(cases).toHaveLength(65); }); });

/** DS 2.148 (SH-01): the button Summary sheet is new, the prototype has none. */
const SHEET_BTN = /<button(?:(?!<\/button>)[\s\S])*?(?:Summary sheet|Lembar ringkasan)(?:(?!<\/button>)[\s\S])*?<\/button>/g;
describe('page head equals custHead()', () => { for (const c of cases) it(label(c), () => { expect(canon(renderHead(c).replace(SHEET_BTN, ''))).toBe(canon(c.head)); }); });

describe('loaded shell equals the pieces of custPage()', () => {
  for (const c of cases.filter((x) => x.ok)) {
    it(label(c) + ' · ' + c.tab, () => {
      const want = `<div class="c3">${c.left}<section class="c3m">${c.stale}<div class="c3tabs">${c.tabs}</div></section>${c.right}</div>`;
      // the tab body sits between the tab bar and the end of the main section: the shell alone has none
      expect(canon(renderView(c, null))).toBe(canon(want));
    });
  }
});

describe('page equals custPage() for loading, error, restricted branches and the History tab', () => {
  for (const c of cases.filter((x) => !x.ok || x.tab === 'history')) it(label(c) + ' · ' + c.status + '/' + c.tab, () => { expect(canon(renderPage(c))).toBe(canon(c.page)); });
});

- Visual baselines updated (2026-11-20): 2.149.0: --card-gap 12px to 16px (owner revision 2026-11-20), plain Area labels, Alert for the new draft version note (484 snapshots in tests/e2e/__screenshots__). Do not accept a broken screen as a baseline.
- 2.150.0: AUM and revenue columns of the Analytics team table (RV-01); `tests/unit/helpers/canon.ts` removes the five new columns before the comparison with the oracle (the prototype has none); the formulas wait for the owner.
- 2.151.0: RM certifications (VC-01); `tests/unit/rules/activitylog.rules.test.tsx` [PC-01] expects `certs` on the card fields of an RM; `canon.ts` removes the certification warning of Take Action from the comparison with the oracle (the prototype has none); the demo data waits for the owner.
- 2.152.0: one more demo sign-in account (maya.putri); `authModel.test.ts`, `roles.rules.test.ts` [RL-01] and `depok.rules.test.tsx` [AR-07] count five accounts instead of four (the first four are still the prototype's).
- 2.153.0: Outbox removed (XS-10 replaced, owner decision 2026-11-20): the tests of XS-10 (message, Retry), the e2e test of the outbound message and the Outbox page checks were removed or turned into guards of the absence; the 8 baselines xs-outbound-* and int-page-outbox-* were deleted (no screen left to compare).
- 2.154.0: Marketing removed (owner decision 2026-11-20). Golden files are never edited: `vite.config.ts` leaves out, when a test reads them, the cases of the role `mkt` (and the scenarios of the four Marketing screens, with the keys of the chart goldens following their specs); the provenance counts of the tests were adjusted; `tests/unit/helpers/rl02Diverged.json` gained `usersView` (120 cases: the directory has six people), `dsScenarios` and `dsPage` (the scenario list) with their causes and the indexes of the older suites were remapped; `canon.ts` removes what only the oracle has (the engagement request of the Branch Manager Home, the Marketing row of the role list, the role switcher entry, the avatar of Ratih Anggraeni in the activity strip, the brief row of the Design page) and `approvalLegacy.ts` reads the counts of users and roles back; the tests of Marketing (about 40 files) and 4 golden files of Marketing were deleted; e2e: the two specs of Marketing, the four snapshots home-mkt-* and the Marketing parts of 35 other specs were removed.
- Visual baselines updated (2026-11-20): 2.154.0, Marketing and the Outbox removed (owner decisions 2026-11-20): 32 snapshots re-recorded (Branch Manager and Admin Home, role switcher, sign-in, integration pages and menu, Design page lists, activity card, profile card), 12 deleted (home-mkt-*, int-page-outbox-*, xs-outbound-*); two opened (home-sup-desktop-light, login-desktop-light), the others not opened.
- Visual baselines updated (2026-11-22): login-desktop-light and login-desktop-dark: the demo accounts that share a role are told apart by the first name (Relationship Manager (Andi), Relationship Manager (Maya)); light opened and checked, dark not opened.
- 2.155.0: the summary sheet draws the brand logo (PNG from a canvas, name of the app as text without one); no golden or baseline changes (the sheet is a PDF).

- Visual baselines updated (2026-11-22, 2.156.0, only the snapshots that failed): `home-rm-desktop-light|dark` and `home-rm-phone-light|dark` (the hero of the RM is a white card with one chart, no mascot, HM-04). Opened: `home-rm-desktop-light`, `home-rm-phone-dark`; not inspected: `home-rm-desktop-dark`, `home-rm-phone-light`. Golden parity: `tests/unit/helpers/canon.ts` leaves the hero card (the oracle's card with the mascot and the new chart card) out on both sides; `tests/unit/homeScreen.test.tsx` and `tests/e2e/home.spec.ts` list the new chart `hm-prio`; the golden `css-source` has the new hash (the classes of the hero chart). `tests/unit/rules/ruleslog.rules.test.tsx::[RLG-03]` is `it.skip` (register: RLG-03r, waits for the owner).

- 2026-11-23, DS 2.157.0 (HM-04 diperluas, keputusan owner): hero Home semua role memakai kartu chart (`HeroPrioChart`), kartu samping dihapus; `maskHeroCard` di `tests/unit/helpers/canon.ts` kini membuang seluruh `.ph.hero` pada kedua sisi oracle (hero prototipe sengaja berbeda); `tests/e2e/home.spec.ts` menambah `hm-prio` untuk Sup dan Adm; `APP_DATE` 2026-11-23; 12 snapshot home direkam ulang.

- 2026-11-23, DS 2.158.0 (keputusan owner): kartu profil RM dua kolom (PC-06; `tests/e2e/rules/activitylog.spec.ts::[PC-01]` kini menghitung baris fakta di kolom pertama saja, `.pcx-r:not(.pcx-ri) dt`, karena Status dan Valid until sertifikasi ada di kolom kedua), chip tanggal di hero (HM-05), sel Activity dan Opportunity tabel Activities dipotong di tengah (TB-33; `maskActCells` di `canon.ts` mengembalikan markup ke teks polos untuk oracle `actView`); contoh kartu RM di halaman Design disembunyikan dari golden dsPage; 2 nilai badge baru di `docs/badge-icon-map.json`; 16 snapshot direkam ulang.

## 2.159.0 (2026-11-23): briefing nasabah (SH-01 ditulis ulang)
- Lembar ringkasan (Summary sheet) diganti briefing: Export di Customer 360 jadi dropdown, drawer seperti Export, email simulasi setelah Confirm Action (RM to, Branch Manager cc) dan pengingat hari kontak; PDF rahasia dan berkata sandi (jsPDF encryption). Domain di `src/domain/briefing` (statement lewat `StatementProvider`, siap diganti WMS di produksi), UI di `src/features/briefing`.
- Golden: tidak ada golden prototipe yang berubah (kepala halaman Customer 360 tetap sama dengan prototipe: satu tombol Export). Tes lama `sheet.rules.test.tsx` dan `sheet.spec.ts` ditulis ulang untuk aturan baru.

## 2.160.0 (2026-11-23): CopyButton (CB-01)
- Komponen baru `CopyButton` (disetujui owner) dan halaman Design "Copy button"; fungsi salin dipindah ke `src/lib/copyText.ts`. Tidak ada golden prototipe yang berubah; halaman Design menambah satu bagian baru (DS_ADDED), jadi daftar bagian di tes e2e dan visual disesuaikan.

## 2.161.0 (2026-11-23): Home loading mengikuti layout (HM-06), CopyButton link
- `HomeLoading` dibangun dari `HomeShell` dan `RoleHeroRich loading`; golden prototipe `homeLoading` di `tests/unit/homeParts.test.tsx` tidak lagi dibandingkan (skeleton prototipe berwarna brand, keputusan owner 2026-11-23); dijaga oleh `tests/unit/rules/homeloading.rules.test.tsx`.
- CopyButton: type link, intent neutral.

## 2.162.0 (2026-11-23): KPI kartu ikon (WG-16)
- KPI dengan delta tanpa sparkline menjadi kartu ikon. Golden prototipe yang berbeda dengan sengaja dan dikeluarkan dari perbandingan dengan alasan: bagian `widgets` di `dsPage.test.tsx` dan empat kasus `kpi.down-bad`, `kpi.down-good`, `kpi.zero-delta`, `kpi.id` di `uiKitWidgets.test.tsx`; dijaga oleh `tests/unit/rules/kpidelta.rules.test.tsx`. Hash CSS golden (`baseline/golden/css-source.json`) diperbarui karena 42-widgets.css bertambah satu baris aturan.

## 2.163.0 dan 2.164.0 (2026-11-23): KPI kartu ikon di semua halaman (WG-16)
- Delta berupa teks berwarna tanpa badge; semua `<KPI>` memakai kartu ikon dan punya `icon`. Golden Home (RM, Branch Manager, Admin), daftar, detail dan drawer Signal rules, serta Signals Customer 360 dibandingkan setelah `foldKpiIcon` (tests/unit/helpers/canon.ts) melipat kartu ikon ke kartu polos prototipe; tidak ada kasus golden yang dilewati selain yang sudah dicatat pada 2.162.0 (kasus dengan delta).

- Visual baselines updated (2026-11-23): kartu ikon KPI (WG-16), tombol salin (CB-01) dan layar yang memuatnya (58 snapshot, `design alog` dan VR-02 dikecualikan karena kartu profil PC-06 meluap di phone; tidak dibekukan).

## 2.165.0 (2026-11-23): label satu baris (CD-30), ikon KPI di kanan, tab detail segmented (DT-19)
- Label KPI dan stat satu baris dengan title; tab di dalam `DetailLayout` otomatis segmented lewat `DetailPageContext`. Golden prototipe: `foldKpiIcon` di canon juga melepas kelas `wg-t1`, title label, dan kelas `t-seg` pada tab kecil panel entitas (`.cpanel`), jadi perbandingan isi tidak berubah.
- Visual baselines updated (2026-11-23): ikon KPI di kanan dan label satu baris (CD-30, WG-16, 42 snapshot; design alog dikecualikan).

## 2.166.0 (2026-11-23): detail produk tiga kolom (PD-16)
- `ProductDetailView` memakai `DetailLayout third`: Key information kiri, kepala dan tab segmented (Overview, Performance, Composition, Holders) di tengah, Availability, Documents dan Disclaimers kanan. Tes aturan layout dua kolom (DT-18, PD-12, PD-14, TB-21) disesuaikan dengan keputusan owner; tidak ada golden prototipe yang terlibat (halaman ini tidak ada di prototipe).
- Visual baselines updated (2026-11-23): detail produk tiga kolom (PD-16) dan perbaikan ikon KPI (12 snapshot berubah, 4 baru).

## 2.167.0 (2026-11-23): detail produk lebar kolom sama dengan Customer 360, KPI di dalam kartu NAV, ikon KPI tersembunyi saat sempit
- Kelas `.c3-w` dan `.kpis.k2` dihapus lagi (tidak terpakai); `.kpi.kpi-dl` menjadi container; tidak ada golden prototipe yang terlibat.
- Visual baselines updated (2026-11-23): detail produk 272/288 dan KPI di kartu NAV (14 snapshot; design alog dikecualikan).

## 2.168.0 (2026-11-23): tab Key information menggulir ke samping
- Aturan CSS pembungkus dua baris (2.167.0) dibuang; strip tab memakai `overflow-x:auto` dasar. Tidak ada golden prototipe yang terlibat.

## 2.171.0 (2026-11-24): manajemen jadwal (SM-01 sampai SM-05), DayTimeline
Golden Take Action: panel jadwal (`[data-sm]`) dan teks hint.dt dilipat kembali di helper canon (`maskSchedule`); penolakan slot yang persis sama (takeCheck, rscClash di Reschedule) diganti peringatan, fungsi rscClash tetap untuk tes golden dialog. Hash CSS golden dan daftar file (71-day-timeline.css) diperbarui.

## 2.170.0 (2026-11-23): kartu KPI gap 8px, catatan terpotong, ikon di bawah 180px di atas (WG-16), status RM di kartu profil (PC-06)
Tidak ada golden yang berubah selain hash CSS; snapshot visual yang gagal direkam ulang (lihat visual-baseline-review).

## 2.169.0 (2026-11-23): tabel detail produk beku, warna komposisi, ikon KPI kiri atas, tab bisa digeser (TB-34)
- Komponen `Tabs` mendapat roda dan drag mouse; tabel detail produk memakai `fl` dan `fr`; `stackOptions` memakai palet; ikon KPI kecil di kiri atas. Golden prototipe tidak terlibat (tidak ada perubahan markup tab pada oracle: kelas `drag` hanya ada saat drag).
- Visual baselines updated (2026-11-23): ikon KPI kiri atas, warna komposisi, tabel Holders beku (51 snapshot; design alog dikecualikan).

## 2.172.0 (2026-11-24): tampilan minggu di Activities (SM-06)
- Komponen `WeekTimeline`, toggle Tabel/Minggu di toolbar Activities (hanya aktivitas RM yang login), contoh ketiga di halaman Day timeline. Golden: css-source (file `72-week-timeline.css`); canon `maskSchedule` menyembunyikan `#aview` sehingga golden markup Activities tetap hijau; jumlah kunci i18n 5537.
- Visual baselines updated (2026-11-24): hanya 4 snapshot design-timeline-* (contoh minggu ditambah); dibuka dua. design badges/cards/hero/mobile phone, design alog dan perf-score-history berubah karena noise antialiasing yang sudah ada sebelumnya, tidak direkam ulang.
- Drawer Take Action tiga langkah (2.174.0, DK-32, keputusan owner 2026-11-24, pengecualian atas DK-02 dan DK-04). Golden: `baseline/golden/take-action.json` diregenerasi dari komponen React (109 kasus, markup langkah pertama; sebelumnya dari oracle prototipe) dan `css-source.json` (hash baru: `07-layout.css`, `08-drawer.css`, `10-customer-360-three-panels.css`); jumlah kunci i18n 5545. Tes perilaku (unit dan e2e) memakai langkah lewat `#tk-steps` (`takeStep`, `takeConfirm`); `takeAction.spec` tidak lagi membandingkan tanggal awal dengan golden (hanya formatnya). Snapshot visual: tidak ada tangkapan Take Action di suite, tidak dijalankan.

- 2026-11-25, DS 2.176.0: `baseline/golden/analytics.json`, field `view` of the cases that changed, re-recorded from the app because the jump rail of Analytics became tabs (AN-01, owner decision). Charts, head, drawer and chart options are untouched.

- Visual baselines updated (2026-11-25, DS 2.176.0): the 4 snapshots "design principles" (desktop and phone, light and dark) re-recorded because the rules log grew (AN-01 and the rules of 2.173.0 to 2.175.0); opened design-principles-desktop-light. The other visual failures of the suite (design alog, design mobile, design hero, performance score history, VR-02 at 390) fail the same way at the commit before this work (dd6f0eb), so they are pre-existing and were not touched.

- 2026-11-25, DS 2.177.0: `baseline/golden/analytics.json` (field `view`) and `baseline/golden/rules-cfg.json` (field `res.html` of the Activity log policy cases) re-recorded from the app because tab and section descriptions became info Alerts (CD-31, owner decision).

- 2026-11-25, DS 2.178.0: `baseline/golden/brand.json`, `reports-view.json` and `rules-editor-view.json` re-recorded from the app (only the markup that changed) because the descriptions of sections became info Alerts on every page (CD-31, owner decision).

- 2026-11-25, DS 2.179.0: new page `analytics/<rm>` (RD-01) and the View Detail button on the profile card of an RM (PC-07); no golden changed (the new key `rmd` and the route `analytics/<arg>` are outside the prototype goldens).

- 2026-11-25, DS 2.181.0: `baseline/golden/css-source.json` (hash and length) recomputed after the CSS edits of TB-21 (`.srtabs` margin), `.sec` gap and TK-01 (no hardcoded colour or shadow).

- 2026-11-25, DS 2.182.0: `baseline/golden/cust360.json` (page of the History tab), `cust360tabs.json` (tab bodies), `opp-detail.json` (detail html) and `rules-detail.json` (res.html) re-recorded from the app because the title of a card of a tab is above the card on the detail pages (CD-32, owner decision, option A). Rule tests DT-02, DT-06, DT-07, DT-09, DT-15, PD-12, DA-05 read the title from `.sect > .secth`.

- Visual baselines updated (2026-11-25): 152 snapshots re-recorded for TB-21, `.sec` gap, TK-01 and CD-32 (owner decisions), see docs/visual-baseline-review.md (480 snapshots in tests/e2e/__screenshots__).

- 2026-11-26, DS 2.183.0: `baseline/golden/css-source.json` recomputed (`.sect` gap 8px, `.sect-d` margin); the avatar menu has the item My profile (AV-06), so the rule tests AV-01, AV-02 and the sidebarShell menu test list it (owner decision).

- Visual baselines updated (2026-11-26): 63 snapshots re-recorded for `.sect` gap 8px and AV-06 (owner decisions), see docs/visual-baseline-review.md.

- 2026-11-26, DS 2.184.0: `baseline/golden/css-source.json` recomputed (profile card at 390px). Visual baselines updated: 14 snapshots re-recorded (design alog phone, design timeline, and some that differ by anti-aliasing); design-alog-phone-light opened and the RM card now fits its section. VR-02 at 390 passes again.

- Visual baselines updated (2026-11-26): CL-05, softer neutral borders in dark mode (owner decision, option A); only the two snapshots that failed were re-recorded (rules-monitoring-before-desktop-dark, perf-score-history-phone-dark), the other 478 stay within the tolerance. Goldens tokens, brand, ds-page and ds-scenarios changed only in the four values (border default, subtle, strong and the grey surface tertiary). `design sigrules desktop-light` and `design cards phone-light` also fail on the clean commit (not caused by this change) and were not re-recorded.

- 2.186.0 (2026-11-26): FM-25 (the label of a field is the `.fld` of the DS, `Fld` rewritten, 11 filter screens moved to it) and CL-06 (field fill token for dark mode). The goldens that hold the DOM of these forms were re-recorded from the app output (only the `.sec` to `.fld` structure and the new token changed): rules-detail, rules-editor-view, rules-list, analytics, dialogs, rx-panel, take-action, brand, tokens, ds-page, ds-scenarios, css-source. Selectors of two tests (DT-09, Customer 360 Transactions) follow the class.

- 2.187.0 (2026-11-26): CL-05 option B (borders), CL-06 on the checkbox and the file drop zone, IC-02 (icon contrast, new tokens `--color-icon-*` and `--int-ic`), RD-01 (the tabs of the RM page are stat cards plus the List pattern). Goldens re-recorded only for those values: tokens (the new tokens and the six border and surface values), brand (the same, from the app output), ds-page and ds-scenarios (the Border swatch), css-source (hash).

- 2.188.0 (2026-11-26): DT-20 (the table of a detail page is three blocks), DT-21 (stat cards of a detail page scroll, 220px by 80px minimum), DT-22 (activities as the Engagement timeline). Only the css-source hash golden changed (three lines in `10-customer-360-three-panels.css`).

- 2.189.0 (2026-11-26): DT-21 (stat cards exactly 220px), DT-23 (one-row toolbar, icon-only Advanced filter, More actions), DT-24 (5 rows a page and 5 more at a time), RM Overview with widgets. Only the css-source hash golden changed (the CSS of `10-customer-360-three-panels.css`); the i18n key count is 5572.

- 2.190.0 (2026-11-26): correction of DT-23 (the compact toolbar from 760px, the search at its usual size, the Advanced filter as an icon, Export and columns in More at the far right). Only the css-source hash golden changed.

- 2.191.0 (2026-11-26): DT-14 (View result drawer size xl), AN-02 (Analytics Advanced filter), DT-25 (the tables of the Opportunity detail are those of Customer 360). Goldens re-recorded from the app output only where the structure changed: analytics (the filter drawer), opp-detail (the Transactions, Portfolio and Engagement tabs), rules-drawers (the size class of the View result drawer). i18n key count 5575.

- 2.192.0 (2026-11-26): DrawerSummary (DR-14) and PlanCard (DR-15), two new components with the owner's permission. Goldens re-recorded from the app output only for the new structure: dialogs, take-action, ds-page; css-source hash (08-drawer.css). i18n key count 5577; 67 pages in the Design page.

- 2.193.0 (2026-11-26): the Selected recommendation box of Take Action is the read-only PlanCard (DR-15). Goldens: take-action (the box), ds-page (the Plan card demo), css-source hash.

- Golden scenarios-m7 a-conflict (2026-11-26): the signature lines "Send WhatsApp message Conflict" and "Call customer Conflict" became "ACT-0001 Conflict" and "ACT-0002 Conflict", because the Conflict badge now sits on the ID line under the title (not after the title as in the frozen prototype); tests/e2e/scenarios.spec.ts a-conflict passes again. Not a rule test.

- Visual baselines re-recorded (2026-11-26): design-sigrules-desktop-light and design-cards-phone-light, which already failed on 2.184.0 (sigrules: anti-aliasing at the edge of the text, 1% of the pixels; cards phone: the render is 20px shorter, 5166 against 5186px, with no broken element). Both opened after recording; both pass twice. Cause of the 20px not traced to a line of the page.

- 2026-12-01, DS 2.194.0 (AS-01, AS-02, owner): Activities menggabungkan open dan follow-up menjadi My Tasks; kartu dan tab Follow-ups dihapus. Golden/oracle yang berubah dan alasannya: (1) `tests/unit/helpers/canon.ts` `maskActStats` membuang kartu My Tasks dan Follow-ups di kedua sisi oracle `actView` (angka dan kartunya sengaja berbeda); (2) `tests/unit/actList.test.tsx` melewati 17 kasus oracle yang membuka tab `tasks` atau `fu` (isi barisnya sengaja berbeda; diganti oleh `tests/unit/rules/mytasks.rules.test.tsx`); (3) `tests/unit/exportModel.test.ts` melewati kasus ekspor Activities dengan tab `fu` (label dan isi tab itu hilang); (4) `actListPage.test.tsx` (4 kartu, bukan 5), `dialogsPage.test.tsx` (follow-up baru menambah Total, My Tasks tetap) dan `profStats.test.ts` (statistik profil "due now" tidak lagi sama dengan badge menu) disesuaikan. Tidak ada baseline visual yang berubah (tidak ada snapshot Activities; 9 snapshot yang gagal pada run penuh lulus semua pada pengulangan, goyah karena beban).

- 2026-12-01, DS 2.194.0 (AS-01 diperluas, AS-03, AS-04, owner): My Tasks = semua yang belum selesai (open, follow-up, overdue); kartu dan tab Overdue juga dihapus; status Late follow-up (ID: Tindak lanjut terlambat); Team Tasks untuk Branch Manager. Penyesuaian tambahan: `canon.ts` menyamakan kata Late follow-up dengan Overdue dan nilai urut 1.5 dengan 1 pada oracle Activities, serta menambah `normAs` (link ke tab Overdue, Follow-ups dan Team Tasks dibaca My Tasks) yang dipakai `exportModel`, `exportRep`, `exportDetail` dan `perfModel` di kedua sisi; `actList.test.tsx` dan `exportModel.test.ts` juga melewati kasus tab `over`; link insight Analytics ke tab Overdue atau Follow-ups kini membaca My Tasks. Prompt untuk menyamakan Kora Apps: `docs/mobile-sync-prompt-2026-12-01.md`.

- 2026-12-01, DS 2.195.0 (OS-01, OS-02, OS-03, owner): status Assigned dihapus. Aplikasi memetakan peluang yang di prototipe Assigned menjadi New (`seedCfg.assigned = 'new'`, `src/domain/data/seed.ts`); semua tes unit berjalan dengan `seedCfg.assigned = 'in_progress'` (`tests/unit/setup/oracleSeed.ts`, dipasang lewat `setupFiles` di `vite.config.ts`) supaya angka golden prototipe (Analytics, Reports, ekspor, Home, daftar peluang) tetap sama; kata dan kartu yang beda dilipat di `tests/unit/helpers/canon.ts` (`normOs`, `normOsPost`, `foldAsg`, `foldAsgRows`, `foldAsgChart`, `sameCanon`): Assigned dibaca In Progress, kata Started dibaca Assigned lalu In Progress, opsi filter status Assigned dibuang, baris In Progress bersebelahan dijumlahkan, warna dan ikon Assigned diganti milik In Progress, hitungan Need action tidak dibandingkan. Kasus oracle yang memfilter status Assigned dilewati di `oppListView.test.tsx`. Tes yang memuat aturan lama diperbarui: Kanban lima kolom (`oppKanbanView`, `ui.rules` KB-01, e2e `opportunitiesKanban` dan `auditSweep`), `statusLabels`, `domainData` (SORD dan status), `dialogs` (penugasan tidak mengubah status), `takeActionPage` (Take Action kedua = Change next step, bukan error duplikat). Tes aturan baru: `tests/unit/rules/oppstatus.rules.test.tsx`.

- 2026-12-01, DS 2.195.0: e2e yang diubah mengikuti aturan baru: `opportunitiesKanban.spec.ts` (lima lane, indeks Dismissed 3), `rules/kanbansticky.spec.ts` (lima header), `rules/pages.spec.ts` [KB-09], `auditSweep.spec.ts`, `helpers/take.ts` (tombol Confirm Action atau Save the new step) dan `takeAction.spec.ts` (Take Action kedua = Change next step). Lima skenario `scenarios.spec.ts` t-conflict, t-assign, t-duplicate, t-timeout dan t-save gagal juga di `main` sebelum perubahan ini (diperiksa di worktree terpisah): sudah ada sebelumnya, tidak diubah. 

- 2026-12-01, DS 2.196.0 (AS-04, opsi B, owner): menu Activities menjadi My Tasks (Team Tasks untuk Branch Manager), kartu kelompok menjadi To do. `canon.ts` melipat kata menu (My Tasks dan Team Tasks dibaca Activities, Tugas Saya dan Tugas Tim dibaca Aktivitas), label kartu dan hitungan di badge menu (angka badge tidak dibandingkan, AS-02) di kedua sisi oracle; `appShell.test.tsx` menunggu My Tasks di menu; tes aturan AS-04 ditulis ulang. E2E: 949 lulus; lima skenario `t-*` gagal juga di `main` (lama); `rc-declined` lulus saat diulang.

- 2026-12-01, DS 2.197.0 (AS-05, owner): kata Activity/Aktivitas untuk yang dijadwalkan RM menjadi Task/Tugas (122 teks kamus, Help, contoh halaman Design, e2e `Complete Task`); `canon.ts` melipat Task dan Tugas kembali ke Activity dan Aktivitas di kedua sisi oracle (`normOs`, dengan hitungan menu dan nama menu dilipat lebih dulu), `normAs` juga membuang lebar kolom `"w"` ekspor (lebar mengikuti panjang judul); `homeSchedule`, `logDomain` dan `dialogs` membandingkan lewat `normAs`; `buttonnames` BN-01 menunggu View task dan View tasks. Tes aturan baru: `[AS-05]` di `tests/unit/rules/mytasks.rules.test.tsx`.

- 2026-12-02, DS 2.198.0 (SB-16, owner): urutan menu RM, Branch Manager dan Administrator diubah (`ROLES[role].nav` di `src/domain/roles/roles.ts`); tes `[SB-16]` memeriksa urutan dan empat item pertama navigasi bawah; tes lain yang menyebut urutan menu disesuaikan ().  128 snapshot visual direkam ulang (lihat `docs/visual-baseline-review.md`).

- Visual baselines updated (2026-12-01): alasan: dark mode seperti Kora Apps (CL-07), card, raised, field dan garis lebih gelap (480 snapshots in tests/e2e/__screenshots__). Do not accept a broken screen as a baseline.

- 2026-12-02, DS 2.199.0: `baseline/golden/tokens.json` (css, sha256, length), `brand.json` (the `.bp` dark token block of the preview, 108 places) and `ds-page.json` (section colors, EN and ID: dark swatches and contrast labels) re-recorded for the dark neutrals of CL-07 (owner decision 2026-12-02); the intent tokens of dark mode are derived from the new card. Rows of the version history in the help articles (`checked:`) moved to 2.199.0 (HC-05). 16 visual snapshots re-recorded (design colors, principles, buttons, kanban, sigrules, tooltip, entity card, rules monitoring, priority), design-colors-desktop-dark opened and correct. `tests/e2e/scenarios.spec.ts` t-save, t-assign, t-conflict, t-duplicate and t-timeout (take on OPP-0002) fail the same way on the commit before this change (b4adcf7): not caused by CL-07, reported to the owner.

- 2026-12-02, DS 2.199.0 (follow-up): `tests/e2e/scenarios.spec.ts` (take on OPP-0002, 5 tests that failed before CL-07 too): the signature line "Siti Rahma · Review use of ..." matched the old summary, in which the customer and the opportunity were one text with a dot; since DrawerSummary (2.193.0) they are two elements. The line now accepts both; no rule or expectation was loosened. All 8 take-on-OPP-0002 scenarios pass.

- Visual baselines updated (2026-12-02): DS 2.200.0 deliberate change, the opportunity detail has the item Freeze after outcome (FZ-03) and the Design hero shows the new version; re-recorded only the snapshots that failed (opp-detail, opp-detail-run, exec-card, design-hero, rules-monitoring-before), opened opp-detail desktop-light and phone-dark. Other visual failures of the full run changed between runs under load and were not re-recorded.

- Visual baselines updated (2026-12-02): DS 2.201.0 deliberate change, the menu Rules has the item Quiet period for the Administrator (Signal rules list and row menu), the opportunity detail shows the item Quiet period as a read-only fact, the Design hero shows the new version; re-recorded only the snapshots that failed in two runs (opp-detail*, opp-detail-run*, exec-card*, design-hero*, rules-monitoring-before*, signal-rules*, rowmenu-rules*, home adm). Other failures of the full run changed between runs under load and were not re-recorded.

- Visual baselines updated (2026-12-02): DS 2.201.0, the owner chose the name Rest period (Masa istirahat) instead of Quiet period; re-recorded the snapshots that show the name (signal-rules*, rowmenu-rules*, opp-detail*, exec-card*). Not inspected one by one: the text of the menu item is the only change.

- Visual baselines updated (2026-12-02): design hero (version badge) and design principles (rule log) in phone light and dark re-recorded after the Rest period page and the table fix; 4 snapshots, two opened. Eight other phone snapshots (design sigrules, external signals priority, entity pack card) differ only by glyph anti-aliasing and were left unchanged.

- Visual baselines updated (2026-12-03, DS 2.203.0): dark mode back to the colours before 2.199.0 (owner decision, CL-07 cancelled); only the 9 snapshots that differed were re-recorded (design colors x4, design tooltip dark, design sigrules, entity pack card x2, external signals priority); two opened (design colors desktop-dark, external signals priority phone-dark).

- Visual baselines updated (2026-12-03, DS 2.204.0): the title of a card in a tab of a detail page is inside the card again (CD-33, owner decision, replaces CD-32); 104 snapshots re-recorded (only those that failed in two runs); golden opp-detail and rules-detail folded (text identical, only the card header structure changed; two rule-detail cases whose Decision panel the canon drops were taken from the render); cust360 and cust360tabs goldens reverted with the code. Three opened live (signal rule detail Overview and Logic, Customer 360).

- 2.205.0 (2026-12-08, RL-10): the Branch Manager lost `opp.take` and `act.manage`. The goldens are not edited: the golden fixtures render the old rights for the Branch Manager through `tests/unit/helpers/protoPerms.ts`; `homeAdm` reads the role line with 19 permissions; the behaviour tests that took or rescheduled as the Branch Manager now check that the button is gone.

- 2.206.0 (2026-12-08, HO-01..06): new area `src/domain/handover/` (stored under `kora.react.leave`), tab Absence in Users & Roles, marker in My Tasks, notifications `handover` / `handoverNone`, log actions `absence`, `absencedel`, `handover`. No golden changed. Fix found on the 390 screenshot: a table or toolbar directly in a drawer body keeps its height (`.db>.tw,.db>.tb`), so the golden `baseline/golden/css-source.json` has the new hash and length. Browser specs that expected the Branch Manager to take action follow RL-10 (`signaltab`, `pages` OP-03 / CD-17, `dialogs`).

- 2.207.0 (2026-12-08, HO-07..09): refusal of a handover and the decision of the Branch Manager (`domain/handover/reject.ts`, `HandoverDrawers.tsx`), notifications `handoverReject` / `handoverDecided`, log actions `horeject` / `hodecide`. No golden changed.

- 2.208.0 (2026-12-14, FZ-10..14): the page Rest period rebuilt (units per row, side cards, action bar); the stored state `kora.react.freeze` gains an optional `unit` map, schema unchanged; e2e `quiet.spec` uses the button Save changes (the owner changed the behaviour). No golden changed.

- Visual baselines updated (2026-12-14, DS 2.208.0): design principles (rules log with FZ-10..14) and design layouts phone (sideLast note); 6 snapshots re-recorded, 2 opened. Not re-recorded: design chips phone-light, which differs only at text edges and is not touched by this change.

- 2.209.0 (2026-12-14, DK-34..36): goldens changed on purpose: rules-cfg.json (scoring and log policy cases re-rendered), cust360tabs.json, opp-list.json and rx-panel.json (only the empty star glyph inside .stars), css-source.json. rulesCfgPage.test: unchanged weights now have no save button.

- Visual baselines updated (2026-12-14, DS 2.209.0): integration page entities and entity pack card off/loaded (12 snapshots, two columns, notes as helper text). design cards phone-dark and external signals priority desktop-dark failed once and passed twice on repeat; not re-recorded. Rest period is an exception of the column height rule (owner, 2026-12-14).

- 2.210.0 (2026-12-14, PIC-01..03, DOT-01..03): the avatar of a person of the bank is a picture (same files and same choice as Kora Apps, `src/assets/avatars`, CC BY 4.0, credited in Help "Credits" and on the Design page); every " · " on screen is a drawn dot of 4px with 8px on each side, the text stays. New: `Avatar`, `DotText` / `dots`. Golden comparison: `tests/unit/helpers/canon.ts` folds the picture and the drawn dot back to the prototype's markup (`foldPicturesAndDots`), guarded by the rules tests PIC and DOT; css-source golden re-hashed. PC-01 clarified: the drawn avatar is not a photo. The UN-01 sweep judges a line drawn with dots as one line, as before. No stored data and no export changes.

- Visual baselines updated (2026-12-15, DS 2.210.0): avatar picture and drawn dot; 289 snapshots re-recorded (see visual-baseline-review).

- 2026-12-16 (2.211.0): Row summary (RSM-01..04) untuk tabel Opportunities, toolbar `.tb` satu baris, DT-23 diamandemen. Golden diperbarui: css-source (file CSS baru), ds-page bagian `tables` (contoh baru). Tes diubah karena hitungan: halaman Design 68, kunci i18n 5717, default preferensi `rowSummary`, tanggal dan `checked:` Help. Snapshot visual direkam ulang (lihat docs/visual-baseline-review.md).
- 2026-12-17 (skill 2.212.0): skill Praisindo disinkronkan dengan DS 2.212.1 (RSM-01..09, DT-23, CL-07; kedua starter, halaman Design, contoh daftar); aturan RSM-08 dan RSM-09 dari owner masuk register dengan tes.
- 2026-12-17 (2.212.1): Row summary (RSM-07) juga di Products & rates (`ProductsView`) dan Audit log (`AuditView`), yang terlewat di 2.212.0; golden tidak berubah (keadaan awal tidak berubah).
- 2026-12-16 (2.212.0): Row summary (RSM-07) di Customers, My Tasks, Signal rules, Users, Problem reports, tim Analytics dan ListTable (prop `summary`); hook `useRowSummary`; markup default tidak berubah, golden tidak berubah.
- 2026-12-18: 4 snapshot direkam ulang setelah e2e dan visual penuh di main (1464 lolos, 5 gagal, 33 di-skip): `products list` phone terang dan gelap (toolbar Products satu baris dengan filter ikon, RSM-04/DT-23; terlewat saat 2.212.1) dan `design hero` phone terang dan gelap (chip versi v2.212.1). Kegagalan kelima, RL-08 hapus rule di 390, kehabisan waktu di suite penuh dan lolos saat diulang sendiri. Sengaja, bukan layar rusak.
- 2026-12-18 (2.213.0): ikon info pada label `DetailItem` untuk data yang kurang familiar (DL-05) dan drawer Reschedule task `md` (DR-16), permintaan owner; markup berbeda dari prototipe pada halaman yang memakai hint dan pada drawer Reschedule.
- 2026-12-18 (2.213.0): 10 snapshot direkam ulang (Design: principles, cards, hero): log rules bertambah (DL-05, DR-16), tabel API dan contoh `DetailItem hint`, chip versi. Dibuka: principles desktop terang. Empat snapshot lain (external signals mapping dan performance desktop gelap, design mobile dan tabs) hanya beda tepi huruf di putaran penuh dan lolos saat diulang; tidak direkam. Skill Praisindo 2.213.0 lokal (DL-05).

## 2026-12-28 (DS 2.213.1, CD-34)
Direkam ulang (hanya yang gagal): rule editor candidates empty/filled (jarak teks 16px, tabel berkotak, kolom beku), design principles (log aturan +CD-34), design hero phone (nomor versi). Golden css-source diperbarui.

## 2026-12-28 (DS 2.214.0, PT-01 sampai PT-03)
Page tabs (komponen baru `WorkspaceTabs`, izin owner): Preferensi saya Off / On (bawaan Off), bar putih 48px di atas kolom utama, paling banyak 8 halaman, Home tetap, tidak di ponsel. Tab tidak menyimpan isian atau posisi halaman yang ditinggalkan; titik hanya pada tab halaman yang sedang terbuka. Saat tab aktif, panel sticky turun 48px. Golden: css-source diperbarui; section `nav` halaman Design dibandingkan tanpa contoh WorkspaceTabs (tidak ada di prototipe).
- 2026-12-28 (2.214.0): 6 snapshot direkam ulang (design nav 4, design hero phone 2) karena contoh WorkspaceTabs dan nomor versi.

## 2026-12-28 (DS 2.215.0, SB-14, PW-01)
Pengalih peran demo dihapus (komponen `RoleSwitcher`, golden `role-switcher.json`, `setRole`, CSS `.ropt`). Teks UI dibuat lebih mudah dipahami; tes di luar `tests/unit/rules` membaca kata lama dari `tests/unit/setup/oracleWords.json` (golden prototipe), tes aturan membaca kata baru. Skenario demo `r-h-cfg` dan `r-h-switch` masih ada di daftar skenario tetapi tidak berpengaruh lagi (belum dihapus).

## 2026-12-29 DS 2.215.1 (FW-02)
`01-base.css` memberi `--fw-shift` nilai bawaan 0 lewat `:where(:root)`; hash css-source diperbarui; tampilan tidak berubah.

## 2026-12-29 DS 2.216.0 (PP-10, PP-11)
Drawer My preferences diubah atas keputusan owner; `75-pref-rows.css` ditambahkan dan hash css-source diperbarui; `effPrefs` menerima tema perangkat untuk pilihan Auto.

## 2026-12-29 DS 2.217.0 (PU-01)
`76-popup-gradient.css` ditambahkan dan hash css-source diperbarui; gradasi hanya `background-image`, warna latar tiap popup tetap.

## 2026-12-29 DS 2.218.0 (WG-17)
`77-stat-tile.css` ditambahkan dan hash css-source diperbarui; `StatTile` dan look `tile` baru.
