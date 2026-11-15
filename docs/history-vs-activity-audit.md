# Audit: History vs Activity di Kora (Signal rule detail sebagai fokus)

Tanggal: 2026-10-25. Jenis: audit dan laporan saja. Tidak ada kode, CSS, test, snapshot, i18n, atau register yang diubah. Satu-satunya file yang dibuat adalah dokumen ini.
Sumber: `src/features/rules/RuleDetailView.tsx`, `src/domain/rules/{workflow,seed,model}.ts`, `src/features/log/*`, `src/domain/log/*`, `src/features/customers/*`, `src/features/opportunities/*`, `src/features/activities/*`, `src/domain/roles/*`, `src/i18n/{en,id}.json`, `docs/design-system/{rules-register,changelog}.md`, `docs/signal-rule-detail-redesign.md`, `baseline/oracle/the first prototype`.

## Ringkasan (10 baris)

1. Di Signal rule detail **tidak ada tab bernama History**. Tab-nya: Overview, Logic, Review (hanya bila ada versi kerja), **Versions**, **Activity** (DT-02). "History" muncul sebagai judul kartu di tab Versions ("Version history" / "Riwayat versi", `sr.hist`).
2. **Activity** di rule detail bukan "Activity" dalam arti pekerjaan (task/follow-up di halaman Activities). Isinya log peristiwa rule (`rule.ev`: dibuat, disimpan, diajukan, disetujui, diterbitkan, dijeda, dipulihkan, dst.), hanya baca, tanpa due date, status, atau hasil. Namanya sama, konsepnya beda.
3. **Versions/History** adalah tabel versi terbit (`rule.hist`: v, tanggal, penulis, approver, aksi, perubahan) dengan snapshot isi, perbandingan dua versi, dan tombol Pulihkan. Ini alat kerja (diff + restore), bukan sekadar daftar peristiwa.
4. **Tumpang tindih data Versions vs Activity**: 4 dari 7 atribut baris Versions (v, tanggal, oleh, aksi) juga ada di baris Activity (57%; Jaccard 40%). **Semua 7 dari 7 baris Versions di data seed punya padanan peristiwa di Activity (100%)**; sebaliknya hanya 7 dari 25 peristiwa seed (28%) punya baris Versions.
5. Yang hanya ada di Versions: snapshot isi rule, penulis (`au`), approver (`ap`), aksi Pulihkan. Yang hanya ada di Activity: peristiwa siklus draft (dibuat, disimpan, diajukan, disetujui/ditolak, ditarik, dibuang, penunjukan reviewer), catatan, peran aktor, penanda draft/audit.
6. Activity juga hampir duplikat dengan **Audit log global**: setiap fungsi workflow yang menulis peristiwa rule juga menulis satu entri `LogEntry` (aktor, peran, waktu, aksi, objek = id rule; 5 dari 7 atribut peristiwa ada di entri log, 71%), tetapi entri log lebih kaya (hasil, diff, perangkat, IP) dan hanya terlihat untuk role dengan izin log.
7. Pemisahan ini **diwarisi dari prototipe beku** (`srTabVr` baris 5835, `srTabAc` baris 5850; `sr.hist`, `sr.dt.ac`) dan dikukuhkan owner pada 2026-10-24 (DT-02: urutan tab, "Review, Versions, Activity: as before"). Tidak ada aturan register yang memutuskan khusus bahwa History dan Activity harus terpisah; keputusan eksplisit hanya soal urutan dan label tab.
8. Catatan koreksi: kelas `alog-*` **tidak dipakai di rule detail**. Rule detail memakai `ul.sbevs > li.sbev` (`SrEvList`). `alog-*` (`LogList`) dipakai di My log (`/mylog`), Audit log, kartu log di Home, tab History di Opportunity detail dan Customer 360, dan contoh Design page. `LogList` **sudah** mengelompokkan per tanggal (`.alog-d`) dan memakai avatar `Av` untuk entri berpelaku; `SrEvList` belum.
9. **Rekomendasi: B** (pertahankan dua konsep, satu komponen tampilan bersama). Activity di rule detail menjadi daftar yang sama dengan `LogList` (grup tanggal, avatar, hover card) dan memuat juga peristiwa publish/pause/restore dengan tautan ke versinya; Versions tetap sebagai tabel + bandingkan + pulihkan. Tidak A (Versions membawa snapshot/diff/restore yang bukan log), tidak C (100% baris Versions sudah duplikat Activity dan komponen daftar ada dua).
10. Perlu keputusan owner: nama tab (pertahankan "Activity" atau ganti agar tidak bentrok dengan halaman Activities), apakah peristiwa versi tampil di Activity, dan field profil mana yang boleh tampil di hover card (hanya nama, peran, tim yang benar-benar ada di data). Lihat bagian 9.

---

## 1. Inventaris history / activity / log

Legenda aksi: **Tindak** = bisa dibuat/diselesaikan/diubah; **Baca** = hanya baca. Peran: rm = Relationship Manager, sup = RM Supervisor, mkt = Marketing, adm = Admin, apr = Approver, aud = Auditor.

| # | Nama (EN / ID) | Route / komponen | Data yang tampil | Sumber data | Siapa melihat | Aksi | Urutan / grup waktu |
|---|---|---|---|---|---|---|---|
| 1 | Activities / Aktivitas (tab Tasks, Follow-ups, Completed, Overdue) | `#/activities`; `ActListPage`, `ActListView` (tabel) | `Activity`: id, opp, kanal (phone/whatsapp/email/meeting), due, status (open/followup/done), RM, judul, catatan, hasil | `domain/activities`, `data/types.Activity`, seed `ACTS`, tulis via Take Action / Outcome | rm, sup (`act.view`); adm, apr, aud, mkt tidak punya menu | **Tindak**: selesaikan (Outcome), jadwalkan ulang, batalkan | Tabel, urut kolom; tab per status; bukan grup tanggal |
| 2 | Activity Outcome / Hasil Aktivitas | Drawer dari Activities / Take Action; `ActFlowDrawers` | `Outcome`: kunci hasil, remarks, tindak lanjut berikutnya, produk, nominal | `data/types.Outcome` | rm (`act.complete`), sup lewat `act.manage` | **Tindak** (membuat Outcome, menandai aktivitas selesai) | Satu kali per aktivitas |
| 3 | Activity history / Riwayat aktivitas (My activity, Team activity) | `#/mylog` dari menu avatar (AV-01/04/05); `MyLogPage`, `LogViews`, `LogList` | `LogEntry`: waktu, aktor, peran, kategori, aksi, objek, meta, diff, hasil | `domain/log` (seed + yang ditulis `LogProvider`) | semua role dengan `log.view.own`; sup juga tim (`log.view.team`) | **Baca** (buka drawer detail, ekspor bila izin) | Terbaru dulu, **dikelompokkan per tanggal** (`.alog-d`) |
| 4 | Audit log / Log audit | `#/audit` (Users & Roles › Audit log); `AuditPage`, `LogViews` | `LogEntry` semua pengguna, filter periode/kategori/pengguna, diff, hasil | `domain/log` | adm, aud (`log.view.all`); ekspor: adm (`log.export`) | **Baca** | Tabel + pagination, terbaru dulu |
| 5 | Activity log policy / Kebijakan log aktivitas | `#/logpolicy` (Rules › level 2, SG-01); `RulesCfgView` | Matriks kategori log per lapisan dan peran | konfigurasi admin | adm | Baca / konfigurasi | Matriks |
| 6 | Latest activity / Aktivitas terbaru (kartu Home) | `HomeLogCard` di Home | 5 `LogEntry` terbaru (milik sendiri; tim untuk sup) | `domain/log` | role dengan Home + `log.view.*` | **Baca** (tautan "lihat semua" ke My log) | Terbaru dulu, per tanggal |
| 7 | History / Riwayat (tab Opportunity detail) | `OppDetailView`, `HistCard` -> `LogList` | `LogEntry` objek itu (kategori `biz`, `chg`, `sys`: `LG_OBJ`) | `domain/log` (`lgHistFor`) | role yang boleh melihat opportunity itu | **Baca** | Per tanggal |
| 8 | History / Riwayat (tab Customer 360) | `Cust360Page` tab `history`, `HistCard` | `LogEntry` customer + opportunity + aktivitasnya | `domain/log` (`lgHistFor('cus')`) | role dengan `cust.view` | **Baca** | Per tanggal |
| 9 | Engagement timeline / Timeline engagement (tab Customer 360); "Engagement history" di Opportunity detail | `EngagementTab` (`.tl > .ti`); tab `en` di Opp detail | `Engagement`: tanggal, kanal, aksi, subjek, hasil, follow-up; dibangun dari Activities + Outcomes (`engOf`) | `domain/cust360`, `ACTS`, `OUTS` | role dengan `cust.view` / `opp.view` | **Baca** (jadwal ditandai badge status aktivitas) | Kronologis, tanpa grup tanggal |
| 10 | Upcoming activities / Aktivitas mendatang (panel customer, band "next activity" Opp detail) | `c3.acts`, `od.next`, `rem.*` | Aktivitas terbuka berikutnya + overdue | `ACTS` | rm, sup | **Tindak** (Take Action) | Terdekat dulu |
| 11 | **Signal rule detail › Activity / Aktivitas** | `#/rules/:id` tab `ac`; `TabAc` -> `SrEvList` (`ul.sbevs > li.sbev`) | `SrEvent`: waktu, oleh, peran, aksi (23 jenis `sr.ev.*`), versi, catatan, penanda `draft`/`audit` | `rule.ev` + `rule.rev.ev` (`domain/rules/model.ts`, ditulis fungsi `ev()` di `workflow.ts`) | semua role yang melihat rule itu (tanpa izin khusus per tab) | **Baca** | Terbaru dulu, **tanpa grup tanggal**, ikon bulat, tanpa avatar |
| 12 | **Signal rule detail › Versions / Versi** (kartu "Version history" / "Riwayat versi") | tab `vr`; `TabVr` (tabel + kartu "Compare versions") | `SrHist`: versi, aksi (publish/pause/resume/restore), penulis, approver, oleh + tanggal, **diff** terhadap versi sebelumnya | `rule.hist` (ditulis `workflow.ts` baris 84, 142, 186) | semua role yang melihat rule itu | **Tindak**: Pulihkan versi (butuh `sig.publish`, rule aktif/dijeda, tanpa versi kerja); Bandingkan (baca) | Terbaru dulu; tabel |
| 13 | Signal rule detail › Review / Review | tab `rv` (hanya bila ada versi kerja); `TabRv` | Alur draft -> diajukan -> disetujui -> aktif, penulis, reviewer, "Last decision", approver, diff, hasil simulasi | `rule.rev` (`w.dec`, `w.appr`) | maker, reviewer, approver, admin | **Tindak** (setujui, minta revisi, tolak, terbitkan, tarik) | Satu keputusan terakhir, bukan daftar |
| 14 | Activity (drawer di editor rule) | `RuleEditorDrawers` baris 78 -> `SrEvList` | sama dengan #11 untuk rule yang diedit | `rule.ev` | pengguna editor rule | **Baca** | sama dengan #11 |
| 15 | Latest audit events (Home Approver/Auditor) | `SrRoleHome` (`ul.sbevs`) | Peristiwa rule terbaru lintas rule | `rule.ev` seluruh rule | apr, aud | **Baca** | Terbaru dulu |
| 16 | Activity log / Log aktivitas (tab di drawer pengguna) | `UsersView` drawer tab `log` | Log aktivitas satu pengguna | `domain/log` | adm | **Baca** | Per tanggal |
| 17 | Activities created from this request (Marketing) | halaman Marketing, `rq.acts` | Aktivitas RM hasil konversi request | `domain/marketing`, `ACTS` | mkt, adm | **Tindak** (buat aktivitas RM) | Daftar |
| 18 | Engagement history / Riwayat engagement (sumber analitik "Performance") | Analytics, `pm.src.eng` | Agregasi engagement | `domain/analytics` | role dengan Analytics (rm, sup, mkt, adm) | Baca | Periode |
| 19 | Design page › "Activity log" dan "List rows" | `ListSections.tsx` (`AlogSection`) | Contoh `LogList` | data contoh | Design page | Baca | Per tanggal |
| 20 | Notifikasi | tidak ada halaman atau komponen notifikasi di `src` (hanya badge hitungan `navCount` di menu Opportunities/Activities) | - | - | - | - | - |

Catatan penamaan: `nav.mylog` = "Activity history" / "Riwayat aktivitas", tetapi isinya log peristiwa pengguna (kolom 3), bukan Activities (kolom 1). Di aplikasi, **"History", "Activity history", "Activity log", "Audit log", "Activity" dan "Version history" dipakai untuk tiga hal berbeda**: pekerjaan (#1, #2, #10, #17), log peristiwa (#3, #4, #6, #7, #8, #11, #14, #15, #16), dan versi isi rule (#12).

## 2. Dua konsep, dan tumpang tindih

Definisi yang dipakai (sesuai prompt): ACTIVITY = item kerja yang direncanakan/dijalankan, bisa ditindak (due, status, hasil). HISTORY = catatan peristiwa yang sudah terjadi, hanya baca.

Pengelompokan nyata di aplikasi:
- **ACTIVITY (sejati)**: #1, #2, #10, #17.
- **HISTORY (peristiwa)**: #3, #4, #6, #7, #8, #9, #11, #14, #15, #16 (semua log peristiwa, termasuk yang berlabel "Activity").
- **Versi isi (bukan peristiwa murni)**: #12.

Cara hitung: atribut = field di data; "sama" = field yang memuat informasi yang sama (mis. `at` = `date`). Persentase dua cara: **terhadap sisi kiri** (berapa persen atribut A ada di B) dan **Jaccard** (sama / gabungan).

| Pasangan | Atribut A | Atribut B | Sama | % terhadap A | Jaccard | Sumber data sama? | Bukti |
|---|---|---|---|---|---|---|---|
| P1. Rule **Versions** (hist) vs rule **Activity** (ev) | `v, date, by, au, act, snap, ap` (7) | `at, by, role, act, v, note, k` (7) | `v`, `date`~`at`, `by`, `act` (4) | 57% | 40% | Beda larik (`rule.hist` vs `rule.ev`) tetapi **ditulis oleh fungsi yang sama dalam satu aksi** (`workflow.ts` 84+87 publish, 142+143 pause/resume, 186+187 restore) | Seed: SRL-001 hist `{v1 -40d publish, v2 -12d publish}` vs ev `{published v1 -40d, published v2 -12d}` |
| P1b. Cakupan baris | 7 baris hist seed | 25 peristiwa seed | 7 baris hist punya padanan ev | **100% dari hist** | - | - | 10 rule seed; hist: SRL-001 (2), SRL-002..005 dan SRL-010 (1 each) = 7; ev total 25 (SRL-001 3, 002-003 2 each, 004 4 termasuk 2 revisi, 005 3, 006 2, 007 1, 008 3, 009 3, 010 2). Hanya 7 dari 25 ev (28%) punya hist. Satu ketidaksesuaian seed: SRL-005 punya ev `paused` (-9d) tanpa baris hist `pause`; pada runtime keduanya ditulis bersamaan |
| P2. Rule **Activity** (ev) vs **Audit log** (`LogEntry`) untuk objek rule | `at, by, role, act, v, note, k` (7) | `id, ts, u, r, cat, a, o, m, d, ok, scr, dev, ip` (13) | `at`~`ts`, `by`~`u`, `role`~`r`, `act`~`a`, `note`/`v`~`m` (5) | 71% | 33% | Beda penyimpanan; ditulis berpasangan: setiap `ev(...)` di workflow diikuti `log(...)` (baris 89, 126, 131, 144, 150, 156, 162, 169, 176, 188, 235, 238) | Kecuali `created` dan `rev_started` yang tidak punya `log()` sendiri |
| P3. **Activities** (Activity) vs rule **Activity** (ev) | `id, oi, ch, due, at, state, rm, created, outcome, title, notes, kind, recIds, done, reqId` | `at, by, role, act, v, note, k` | `at`~waktu, `rm`~`by`, `notes`~`note` (3, lemah) | ~20% | ~13% | **Beda total** (`ACTS` vs `rule.ev`) | Semantik beda: Activity punya `due`, `state`, `outcome`, bisa ditindak; ev tidak |
| P4. **My log / Audit log** vs tab **History** Opp & Customer | `LogEntry` | `LogEntry` difilter objek (`LG_OBJ` = biz, chg, sys) | seluruh field | **100%** | 100% | **Sama** (`domain/log`, `lgHistFor`) | Komponen sama (`LogList`); History = sub-himpunan |
| P5. **Engagement** (Cust360) vs **History** (Cust360) | `cid, date, ch, act, subj, out, fu` | `LogEntry` | `date`~`ts`, `act`~`a` (2) | 29% | ~11% | **Beda**: Engagement dari `ACTS`+`OUTS`; History dari log | Engagement = kontak dan jadwal ke customer; History = jejak perubahan data/bisnis |

Kesimpulan angka: hipotesis owner (~60% mirip) **benar hanya untuk P1** (Versions vs Activity di rule detail: 57% atribut, 100% cakupan baris) dan **P2** (71%); **tidak benar untuk Activities vs "history"** (P3 ~20%, P5 ~29%): itu memang dua konsep berbeda.

## 3. Sumber keputusan (blueprint, register, changelog)

| Fakta | Sumber |
|---|---|
| Tab rule detail `ov, lg, rv, vr, ac` dan judul kartu `sr.hist` ada di prototipe beku | `baseline/oracle/the first prototype` baris 5758 (`tabs.push(['vr',...],['ac',...])`), 5835 `srTabVr` (`Card({title:t('sr.hist')...})`), 5850 `srTabAc` (`sr.dt.ac`, `sr.ac.note`, `ul.sbevs`) |
| Prototipe juga memakai satu `LogList` bergrup tanggal untuk Activity log, History Opp/Customer | prototipe changelog 1.30 (baris 7066): "LogList timeline ... grouped by day ... Activity history from the user menu ... History tab on Opportunity detail and Customer 360 ... Activity log tab in the user drawer" |
| Menu avatar "Activity history" | prototipe changelog 1.52; React: AV-01, AV-04, AV-05 (rules-register), changelog 1.60/1.62/1.65 |
| Urutan tab rule detail `Overview, Logic, Review, Versions, Activity` | rules-register **DT-02** (keputusan owner 2026-10-24); `docs/signal-rule-detail-redesign.md` baris 23 dan 26: "Review, Versions, Activity: as before (secondary content in tabs with clear names)"; baris 30 "Review tab and the Versions table keep their current layout ... not criticised" |
| Tidak ada aturan register yang memutuskan "History dan Activity harus terpisah" atau "harus digabung" | pencarian `history`, `activity` di `rules-register.md`: hanya AV-01/04/05, SG-01 (Activity log policy), IC-01 (chevron `.alog-chev`), DT-02 |
| `Activity log` adalah section Design page (komponen `LogList`/`alog`) | prototipe `dsSections` ('alog'); changelog 1.59 |

Kesimpulan: pemisahan **tumbuh dari blueprint prototipe** (tiga fungsi tab terpisah, dua struktur data `hist` dan `ev`), dipertahankan oleh React karena paritas, dan baru urutan/label tab yang diputuskan owner. Bukan keputusan desain eksplisit tentang batas History vs Activity.

## 4. Rekomendasi: B (satu komponen tampilan bersama), tahap bertahap

Pilihan:
- **A. Gabung History menjadi Activity (satu konsep, satu list, filter tipe)**: menghapus tab Versions. Tidak disarankan: Versions membawa snapshot isi, perbandingan dua versi, dan Pulihkan. Itu fitur maker-checker (DT-02, "Versions ... keep current layout"), bukan log. Menggabung berarti memindahkan diff dan restore ke dalam list log, melanggar kesederhanaan list.
- **B. Dua konsep, satu komponen daftar** (**direkomendasikan**): 
  - Activity di rule detail memakai daftar yang sama dengan `LogList` (grup tanggal, avatar atau ikon, hover card aktor, chevron subtle-3 IC-01). Daftar ini sekarang `SrEvList` (`sbev`), bukan `alog`.
  - Peristiwa `published/scheduled/paused/resumed/rolledback` di Activity mendapat tautan "Lihat versi vN" yang membuka tab Versions di baris itu. Dengan begitu tidak ada informasi baru yang hilang dan duplikasi 100% di P1 menjadi satu jalur navigasi.
  - Versions tetap tabel + Bandingkan + Pulihkan.
- **C. Pisah sepenuhnya**: tidak disarankan: 100% baris Versions sudah muncul di Activity, dan ada dua komponen daftar untuk hal yang sama.

Satu rekomendasi penamaan (perlu keputusan owner, bagian 9): "Activity" di rule detail dan "Activities" di menu memakai kata yang sama untuk hal berbeda (P3). Opsi: tetap "Activity" (paritas prototipe), atau ganti label tab menjadi "Log" / "Riwayat" (hanya label i18n `sr.dt.ac`; tab id `ac` tetap). Saya tidak mengubah apa pun.

### Tindakan per tempat

| # | Tempat | Tindakan |
|---|---|---|
| 1, 2, 10, 17 | Activities, Outcome, upcoming, request | **Tetap** (Activity sejati) |
| 3, 4, 5, 6, 16 | My log, Audit log, policy, kartu Home, tab user | **Tetap**; My log dan kartu Home bisa memakai hover card yang sama kemudian |
| 7, 8 | History Opp / Customer | **Tetap** (sudah `LogList`); label "History" tetap |
| 9 | Engagement | **Tetap** (konsep berbeda: kontak ke customer) |
| 11 | Rule › Activity | **Ganti komponen** ke daftar `LogList`-style; **ganti nama** hanya bila owner setuju; tambahkan peristiwa versi dengan tautan |
| 12 | Rule › Versions (+ kartu "Version history") | **Tetap** (tabel, diff, restore); judul kartu "Version history" boleh dipertahankan |
| 13 | Rule › Review | **Tetap** |
| 14, 15 | Drawer editor, Home Approver/Auditor | **Ikut** komponen baru (pemakai `SrEvList`) |
| 18, 19 | Analitik, Design page | Tetap; Design page perlu contoh hover card dan list item baru |

### Dampak

| Area | Dampak |
|---|---|
| Route | Tidak ada perubahan route (`rules/:id` dengan sub `ac`/`vr` tetap) |
| Nav | Tidak ada perubahan |
| i18n | Tidak perlu key baru untuk opsi B kecuali tautan versi dan label tooltip; `sr.dt.ac` hanya berubah bila diganti nama (key lama jangan dihapus, aturan proyek) |
| Hak akses | Tab Activity dan Versions tidak punya izin per tab (semua role yang melihat rule melihat keduanya). Hover card menambah data aktor ke tampilan: lihat bagian 6 |
| Golden | `baseline/golden/rules-detail.json`, `rules-editor-drawers.json` (markup `sbev`), `i18n.*.json` bila label berubah, `ds-page.json` bagian `alog`/`lists` bila komponen berubah |
| Test | `tests/unit/rulesDetailPage.test.tsx`, `rulesEditorPage.test.tsx`, `ruledetail.rules.test.tsx` (DT-02), `tests/e2e/rules/ruleDetail.spec.ts`, `home.spec.ts`; `logView.test.tsx` bila `LogList` berubah; snapshot visual `design-alog-*`, `design-lists-*`, bagian rule detail |
| Design page | `ListSections.tsx` (section Activity log dan List rows): contoh list item dengan grup tanggal + hover card; dsCoverage mengharuskan setiap komponen baru punya contoh |
| Register | Aturan baru (id baru) untuk list item Activity rule detail; DT-02 tidak berubah selama urutan tab sama |

### Risiko

1. `SrEvList` dipakai tiga tempat (tab, drawer editor, Home Approver/Auditor) dengan markup `sbev` yang dijaga golden; mengubah komponen berarti memperbarui golden dengan alasan tertulis (CLAUDE.md).
2. `LogList` bergantung pada `LogEntry` (`ts` ISO penuh, objek, kategori), sedangkan `SrEvent` hanya punya tanggal (`at` YYYY-MM-DD) tanpa jam: item daftar tidak bisa menampilkan jam (kolom `.alog-tm`) tanpa data baru, dan tidak boleh dikarang.
3. Hover card di perangkat sentuh/390: tidak ada hover; harus ada jalur alternatif (tap atau drawer).
4. Privasi: lihat bagian 6.
5. Seed tidak konsisten: SRL-005 punya event `paused` tanpa baris hist; perlu diperbaiki di data (bukan di tampilan) bila tautan peristiwa -> versi dibuat.

### Urutan kerja aman

1. Keputusan owner (bagian 9). 2. Tulis aturan register + test. 3. Buat komponen daftar bersama dan contoh di Design page (persetujuan komponen baru, CLAUDE.md butir 3). 4. Ganti `SrEvList` di tab Activity saja; jalankan golden/test aturan. 5. Pindahkan drawer editor dan Home Approver/Auditor. 6. Tambahkan tautan peristiwa -> versi. 7. Hover card (setelah data profil disepakati). 8. Visual baseline dengan alasan.

## 5. Aktor yang muncul dan data profil yang ada

Aktor di daftar activity/log (rule detail: `SrEvent.by` + `role`; `LogEntry.u` + `r`; Activities: `rm`):

| Jenis aktor | Muncul di | Field profil yang **benar-benar ada** di data | Field yang **tidak ada** (jangan dikarang) |
|---|---|---|---|
| RM (rm) | Activities, log, rule events (mengusulkan) | Nama (`DEMO_USERS`), peran (`role.rm.name`/`.short`), tim (`TEAM-JKT-01` untuk 4 RM), status aktif/nonaktif (`DemoUser[3]`), inisial untuk avatar (`Av`) | Foto, NIK/ID pegawai, jabatan selain peran, cabang/unit, telepon, email (tidak tersimpan di direktori pengguna) |
| Supervisor (sup) | log, rule events | Nama, peran, tim (`TEAM-JKT-01`, `lead` = Yohanes Setiawan), jumlah anggota tim (`TEAM.members`, 4) | sama seperti RM |
| Marketing (mkt) | log, rule events, request | Nama, peran, tim kosong | sama |
| Admin (adm) | log, rule events (menerbitkan, menjeda) | Nama, peran | sama |
| Approver (apr) | rule events (menyetujui, minta revisi) | Nama, peran | sama |
| Auditor (aud) | log (membaca) | Nama, peran | sama |
| Sistem | `LogEntry.u=''`, `r='sys'` (mis. `created`, `rxshow`); `LogList` menampilkan "System" | Hanya label "Sistem" (`lg.system`) dan ikon kategori | Semua field profil manusia |
| Customer | **bukan aktor** di log atau rule events; hanya **objek** (`o.t='cus'`) | Nama, segmen (Priority/Affluent/Mass), risiko, AUM, tenor, RM, last contact, stage, status, since (`Customer`) | NIK, telepon, email, alamat |

Catatan profil: `profStats` (statistik tiga kartu per role) hanya dihitung untuk **pengguna yang sedang masuk** (menu avatar); tidak ada data statistik per aktor lain. Email hanya ada di sesi (`Sess.email`) dan turunan `username@kora-demo.id` dari `LG_ACCTS` (akun demo); direktori `demoUsers` tidak menyimpan email.

### Pertimbangan privasi (berdasarkan aturan hak akses yang ada)

- Hak lihat log: `log.view.own` (semua role), `log.view.team` (sup), `log.view.all` (adm, aud); ekspor `log.export` (adm). `lgCanSee` menyaring entri per kategori (`LG_OWN`, `LG_TEAM`, `LG_OBJ`).
- Nama aktor sudah tampil di daftar log bagi yang berhak. Hover card sebaiknya **tidak menambah** data di luar yang sudah dibolehkan: nama, peran, tim.
- Tim: tampilkan hanya bila viewer punya `log.view.team` atau `log.view.all` (rm tidak punya).
- Email/telepon/NIK/cabang tidak ada di data, jadi tidak boleh ditampilkan; bila nanti ditambahkan, NIK sebaiknya hanya untuk admin, dan email/telepon tidak untuk role tanpa kebutuhan.
- Customer: hover card customer mengikuti aturan scope data (`inScope`); jangan menampilkan AUM/segmen untuk role di luar scope.
- Aktor "Sistem": tanpa kartu profil.
- Sentuh/390: tanpa hover; kartu harus bisa dibuka dengan tap atau fokus keyboard (CD-10 untuk Tooltip).

## 6. Komponen DS yang bisa dipakai ulang (tanpa membuat apa pun)

| Kebutuhan | Yang sudah ada | Yang kurang |
|---|---|---|
| Item daftar activity dengan grup tanggal | `LogList` (`src/features/log/LogList.tsx`, CSS `40-activity-log.css`: `.alog`, `.alog-d`, `.alog-i` grid `52px 32px 1fr 20px`, `.alog-tm`, `.alog-chev`), `GroupT` (`Card.tsx`), `LiIc` (ikon bulat intent), `Av` (avatar inisial `.hav` 32px), `.ti`/`.tl` (timeline di `09-profile-drawer.css`) | `LogList` butuh `LogEntry` dengan jam; `SrEvList` (`.sbev`, `.sbd`) tidak punya grup tanggal atau avatar. Perlu adaptor `SrEvent` -> item daftar (tanpa jam) atau data jam baru |
| Chevron | IC-01: `.li>.ic, .rem>.ic, .alog-chev>.ic` neutral subtle-3, satu aturan bersama | - |
| Grid 4px | LY-01..04 (`tools/grid4_allowlist.json`); padding `.alog-i` 12/16, gap 12 | - |
| Hover card | `Tooltip` (`Tooltip.tsx`): hover **dan** fokus keyboard, Escape menutup, tap membuka di sentuh, `role=tooltip`, penempatan membalik di tepi viewport, trigger custom (`trigger` prop), varian `title`/`action`, maks 280px (CD-07/CD-10); `.pop`/`.upop` (popover menu avatar, `07-layout.css`); `popoverHost` (satu popover form terbuka) | Tooltip adalah gelembung gelap teks; belum ada **kartu profil** (avatar + nama + peran + tim) sebagai varian atau komponen. Menurut CLAUDE.md butir 3, ini komponen baru: usulan (nama, props, state, token) dan persetujuan owner dulu |
| Badge peran | `Badge`, `DotBadge`, `role.*.short` | - |
| Mobile 390 tanpa hover | Tooltip: tap membuka, tap di luar menutup | Perlu keputusan: tap pada avatar membuka kartu, atau tidak ada kartu di 390 |
| Empty state / error | `EmptyState`, `ErrState` | - |
| Alert | hanya kondisi nyata (CLAUDE.md butir 5) | - |

## 7. Daftar keputusan untuk owner

1. **Nama tab**: tetap "Activity" (paritas prototipe; bentrok nama dengan halaman Activities) atau ganti label menjadi "Log"/"Riwayat" (hanya label i18n; key lama dipertahankan).
2. **Opsi B**: setuju peristiwa publish/pause/resume/restore tampil di Activity dengan tautan ke versi, dan Versions tetap tabel + bandingkan + pulihkan? (Atau pilih A atau C.)
3. **Waktu**: `SrEvent` hanya punya tanggal (tanpa jam). Daftar tanpa kolom jam, atau tambahkan jam ke peristiwa baru (perubahan data)?
4. **Hover card**: setujui komponen baru "kartu profil" (nama, props, state, token) di Design page sebelum dipakai? Field yang boleh: nama, peran, tim (bila berhak). Tambah data profil lain (jabatan, cabang, telepon, email) hanya bila ada sumber data nyata.
5. **Sentuh/390**: tap pada avatar membuka kartu, atau kartu tidak tampil di 390.
6. **Cakupan**: perubahan list item (grup tanggal, hover card) hanya untuk Activity di rule detail (sesuai koreksi scope), atau juga My log / Home / History Opp-Customer yang sudah memakai `LogList`.
7. **Seed**: perbaiki ketidakkonsistenan SRL-005 (`paused` tanpa baris hist) bila tautan peristiwa -> versi dibuat.

## 8. Batasan audit

- Hanya membaca kode dan data; tidak menjalankan aplikasi. Angka tumpang tindih dihitung dari definisi tipe (`SrHist`, `SrEvent`, `LogEntry`, `Activity`) dan data seed (`domain/rules/seed.ts`); persentase adalah perkiraan kasar sesuai permintaan, bukan pengukuran dengan alat.
- Tidak ada halaman notifikasi di kode; tidak ada tab bernama "History" di rule detail.
- Perubahan Design page terkait halaman ini (hero, pencarian 1.83) tidak memengaruhi temuan.

## 9. Keputusan yang dieksekusi (DS 1.84, 2026-10-25)

| # | Keputusan owner | Status |
|---|---|---|
| 1 | Tab "Activity" -> "Activity log" / "Log aktivitas" (key baru `sr.dt.acl`) | Dikerjakan; DT-02 diubah; id tab dan route tetap |
| 2 | Opsi B: Activity memakai list ala LogList, Versions tetap tabel | Dikerjakan dengan komponen baru `ActivityLog` (bukan memakai ulang `LogList` karena tata letaknya berbeda; `LogList` tidak diubah) |
| 3 | Field jam opsional pada `SrEvent` | Dikerjakan (`tm`, diisi workflow lewat `SrCtx.tm`; seed tanpa jam) |
| 4 | Komponen kartu profil | Dikerjakan: `ProfileCard`, aturan PC-01 sampai PC-03 |
| 5 | Hover/fokus (desktop), tap (390) | Dikerjakan, diuji e2e |
| 6 | Cakupan hanya Activity log di rule detail | Dikerjakan (AL-05 menjaganya) |
| 7 | Seed SRL-005 | Tidak diubah: tautan hanya muncul bila baris Versions ada; seed sama dengan prototipe (golden) |

### Keputusan lanjutan (DS 1.86)
Tampilan list Activity log diganti menjadi list History yang sudah ada (`LogList`, baris statis); komponen `ActivityLog` dari 1.84 dihapus. Kartu profil punya dua tampilan (internal user dan customer) sesuai referensi owner; data posisi, NIK, dan cabang user demo adalah data demonstrasi karangan (`DEMO_PROFILE`).

