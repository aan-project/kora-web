# Langkah 0: avatar dan titik pemisah (belum ada yang diubah)

Dibuat 2026-12-14 dari branch ds/handover (termasuk PR #22). Menunggu persetujuan owner (RG-02).

## A. Avatar

| Tempat (file di src/) | Layar | Siapa | Sekarang | Baru |
|---|---|---|---|---|
| app/shell/UserMenu.tsx (tombol sidebar, topbar HP, kepala menu) | Menu pengguna | orang internal | inisial 32px | gambar 32px |
| features/profile/MyProfileDrawer.tsx | My profile | orang internal | inisial 80px | gambar 80px |
| features/analytics/RmDetailPage.tsx | Detail RM | RM | inisial 80px | gambar 80px |
| design-system/components/ProfileCard.tsx (xl) | Kartu profil (UN-01) | orang internal | inisial 64px | gambar 64px |
| sama, tombol avatar (sm) lewat features/rules/RuleDetailView.tsx | Activity log rule | orang internal | inisial 24px | gambar 24px |
| features/home/SupHome.tsx | Home Branch Manager, beban tim | RM | inisial 36px | gambar 36px |
| features/log/LogList.tsx (dipakai Home, Log aktivitas, drawer form) | Activity log tim | orang internal | inisial 32px | gambar 32px |
| features/auth/LoginView.tsx | Sign in, "remember me" | orang internal | inisial 36px | gambar 36px |
| design-system/components/Controls.tsx (TagInput), dipakai features/export/ExportDrawer.tsx | Saran penerima (EX-06) | kolega / customer / email luar | inisial | kolega gambar, lainnya inisial |
| sama, dipakai features/briefing/BriefDrawer.tsx | Penerima briefing | kolega | inisial | gambar |
| features/admin/BrandingView.tsx | Pratinjau Branding ("AW") | contoh orang internal | inisial | gambar Andi Wijaya |
| features/design/* | Halaman Design | contoh | inisial | dua varian |
| features/customers/CustPanel.tsx | Customer 360 | customer | inisial 80px + titik status | tetap |
| ProductLogo, ikon rule / opportunity / issue (.odav), sistem (.pcx-sys) | berbagai | bukan orang | logo / ikon | tetap |

Catatan:
- Pemilik di daftar dan kartu (nama RM di tabel, Kanban, detail) sekarang teks saja, tanpa avatar. Usul: tidak menambah avatar baru, agar layout tidak berubah.
- features/home/HomeParts.tsx punya salinan komponen Avatar; akan disatukan.
- Ukuran 36px (tidak disebut di prompt) dipertahankan.
- Menu pengguna memberi warna kuning pada avatar saat skenario demo aktif (.user.warn .av). Gambar menutupi tanda ini. Usul: cincin kuning 2px di sekeliling gambar.
- 12 warna latar sudah ada persis sebagai token --color-surface-{brand,info,success,warning,purple,cyan}-subtle-1 (light dan dark). Tidak perlu token baru. Latar brand ikut warna Branding.
- Gender: enam nama demo sesuai prompt; empat orang Depok sudah tepat dari rumus (Teguh m, Dina f, Eko m, Fitri f). Usul: tidak menambah field di form pengguna.
- Kredit CC BY 4.0: usul artikel Help Center "Kredit" (EN dan ID) dan halaman Design > Avatar.
- Acuan enam nama (dihitung dari rumus TS; akan dicocokkan dengan Dart saat tes): Andi m13 warning, Rizky m11 warning, Maya f34 success, Dewi f37 success, Yohanes m29 purple, Fikri m37 warning.

## B. Titik pemisah

Baris kode di luar halaman Design: 159 (Tidak 43, Ya 104, Ya (daftar Kora) 4, Ya, saat tampil 8). Teks i18n: 84 kunci per bahasa. Halaman Design (sekitar 250 baris contoh) mengikuti aturan yang sama. Artikel Help tidak memuat " · ".

### Cara kerja yang diusulkan
Satu komponen DotText, dipakai di dalam komponen design system (Button, Badge, Alert, Chip, DetailRow, Card / PageHeader / Drawer title, Notification, GlobalSearch, Select, Toast, PlanCard, List). Banyak baris ditulis langsung di halaman (class .mut / .t), jadi tetap harus dibungkus DotText satu per satu.

### Kode
| File (src/) | Baris | Layar | Diganti | Alasan |
|---|---|---|---|---|
| demo/adapters/AdaptersDemo.tsx | 15 | Demo adapter (internal) | Tidak | halaman uji internal |
| app/shell/UserMenu.tsx | 62 | Menu pengguna | Tidak | hanya title / aria-label |
| app/pages/PlaceholderPages.tsx | 32 | Halaman placeholder | Ya | pemisah dalam satu baris di layar |
| features/customers/Cust360Parts.tsx | 26, 46 | Customer 360 | Ya | pemisah dalam satu baris di layar |
| features/home/HomeCards.tsx | 39 | Home (kartu) | Ya | pemisah dalam satu baris di layar |
| features/customers/CustPanel.tsx | 38, 39, 104 | Customer 360, panel kiri | Ya | pemisah dalam satu baris di layar |
| features/customers/CustPanel.tsx | 50 | Customer 360, panel kiri | Tidak | hanya title / aria-label |
| features/customers/Cust360Tabs.tsx | 129, 248 | Customer 360 | Ya | pemisah dalam satu baris di layar |
| features/home/HomeParts.tsx | 97, 108, 109 | Home | Tidak | hanya title / aria-label |
| features/home/HomeParts.tsx | 134 | Home | Ya | pemisah dalam satu baris di layar |
| features/home/SupHome.tsx | 71, 76 | Home Branch Manager | Ya | pemisah dalam satu baris di layar |
| features/home/AdmHome.tsx | 72 | Home Admin | Ya | pemisah dalam satu baris di layar |
| features/home/RmHome.tsx | 33 | Home RM | Ya | pemisah dalam satu baris di layar |
| features/products/ProductDetailView.tsx | 72, 152 | Detail produk | Ya | pemisah dalam satu baris di layar |
| features/opportunities/TakeDrawer.tsx | 48, 58, 71, 102 | Drawer Ambil tindakan | Ya | pemisah dalam satu baris di layar |
| features/opportunities/useTakeFlow.tsx | 126 | Drawer Ambil tindakan | Ya | pemisah dalam satu baris di layar |
| features/opportunities/OppKanbanView.tsx | 21 | Kanban peluang | Ya | pemisah dalam satu baris di layar |
| features/integration/ExternalView.tsx | 30 | Sinyal eksternal | Ya | pemisah dalam satu baris di layar |
| features/opportunities/OppDetailParts.tsx | 53, 60, 61, 82, 83, 111, 117 | Detail peluang | Ya | pemisah dalam satu baris di layar |
| features/integration/IntegrationView.tsx | 72 | Sistem sumber / skala risiko | Ya (daftar Kora) | pilihan dropdown; <option> bawaan di HP tetap teks |
| features/integration/ExternalBody.tsx | 53, 100, 127 | Sinyal eksternal, drawer | Ya | pemisah dalam satu baris di layar |
| features/integration/ExternalBody.tsx | 126 | Sinyal eksternal, drawer | Tidak | isi log yang disimpan |
| features/auth/LoginView.tsx | 161 | Sign in | Ya | pemisah dalam satu baris di layar |
| features/opportunities/XrRequestCard.tsx | 33, 34, 47 | Detail peluang, eksekusi | Ya | pemisah dalam satu baris di layar |
| features/admin/BrandingView.tsx | 117 | Branding | Ya | pemisah dalam satu baris di layar |
| features/activities/ActFlowDrawers.tsx | 42, 111 | Drawer aktivitas | Ya | pemisah dalam satu baris di layar |
| features/products/ProductDetailPage.tsx | 47 | Detail produk | Tidak | isi log yang disimpan |
| features/rules/RulesDrawers.tsx | 62, 81, 159, 169 | Signal rule, View result | Ya | pemisah dalam satu baris di layar |
| features/log/LogViews.tsx | 27 | Log aktivitas | Ya | pemisah dalam satu baris di layar |
| features/integration/ExecRouting.tsx | 113 | Routing eksekusi | Ya | pemisah dalam satu baris di layar |
| features/analytics/RmDetailPage.tsx | 131 | Detail RM (Analytics) | Ya | pemisah dalam satu baris di layar |
| features/activities/ActListPage.tsx | 122 | Daftar aktivitas | Tidak | isi log yang disimpan |
| features/activities/ActListPage.tsx | 124 | Daftar aktivitas | Ya | pemisah dalam satu baris di layar |
| features/rules/RulesLogic.tsx | 20 | Signal rule, kondisi | Ya | pemisah dalam satu baris di layar |
| features/rules/PerfCard.tsx | 99, 152 | Signal rule, performa | Ya | pemisah dalam satu baris di layar |
| features/rules/RuleDetailView.tsx | 72, 81, 111, 176, 211, 212, 236, 242, 288 | Detail Signal rule | Ya | pemisah dalam satu baris di layar |
| features/analytics/AnParts.tsx | 75, 113, 125 | Analytics | Ya | pemisah dalam satu baris di layar |
| features/rules/RulesKitTable.tsx | 67 | Daftar rule | Ya | pemisah dalam satu baris di layar |
| features/shared/SchedulePanel.tsx | 23 | Panel jadwal | Ya (daftar Kora) | pilihan dropdown; <option> bawaan di HP tetap teks |
| features/analytics/AnalyticsView.tsx | 32 | Analytics | Ya | pemisah dalam satu baris di layar |
| features/rules/RulesListView.tsx | 54, 77 | Daftar Signal rule | Ya | pemisah dalam satu baris di layar |
| features/activities/ActListView.tsx | 126, 133 | Daftar aktivitas | Ya | pemisah dalam satu baris di layar |
| features/rules/RulesProvider.tsx | 372 | Toast / log rule | Tidak | isi log yang disimpan |
| features/rules/RulesProvider.tsx | 373 | Toast / log rule | Ya | pemisah dalam satu baris di layar |
| features/rules/ScopeSection.tsx | 57, 124 | Editor rule | Ya (daftar Kora) | pilihan dropdown; <option> bawaan di HP tetap teks |
| scenarios/QaPanel.tsx | 24 | Panel skenario (QA) | Ya | pemisah dalam satu baris di layar |
| features/rules/RuleEditorView.tsx | 59, 105, 145, 317 | Editor rule | Ya | pemisah dalam satu baris di layar |
| features/activities/XrFields.tsx | 41, 73 | Form eksekusi | Ya | pemisah dalam satu baris di layar |
| features/rules/EntEvidence.tsx | 20, 27 | Bukti entitas | Ya | pemisah dalam satu baris di layar |
| features/help/HelpPage.tsx | 52 | Help Center, hasil cari | Tidak | hasil cari Help dengan kata ditandai |
| features/rx/RxPanel.tsx | 56, 124, 149, 203 | Rekomendasi (Detail peluang) | Ya | pemisah dalam satu baris di layar |
| features/reports/ReportsView.tsx | 32 | Laporan | Ya | pemisah dalam satu baris di layar |
| features/activities/HandoverDrawers.tsx | 27, 41, 45 | Drawer pengalihan | Ya | pemisah dalam satu baris di layar |
| features/reports/RepDrawers.tsx | 84, 93 | Drawer laporan | Ya | pemisah dalam satu baris di layar |
| features/export/ExportDrawer.tsx | 56, 70, 96 | Drawer Export | Ya | pemisah dalam satu baris di layar |
| domain/home/schedule.ts | 58 | Home, jadwal | Ya | pemisah dalam satu baris di layar |
| domain/products/docs.ts | 9 | PDF produk | Tidak | teks file export / PDF |
| domain/products/directory.ts | 135 | Detail produk, dokumen | Ya | pemisah dalam satu baris di layar |
| domain/integration/external.ts | 32 | Label sinyal eksternal | Ya | pemisah dalam satu baris di layar |
| domain/briefing/index.ts | 55 | Briefing (PDF/email) | Tidak | isi dokumen briefing (PDF/email), juga di pratinjaunya |
| domain/rules/editor.ts | 26 | Editor rule | Ya | pemisah dalam satu baris di layar |
| domain/rules/model.ts | 326 | ? | Ya | teks perbandingan versi rule di layar |
| domain/briefing/model.ts | 65, 66, 69, 72, 74, 80 | ? | Tidak | isi dokumen briefing (PDF/email), juga di pratinjaunya |
| domain/rules/pack.ts | 23 | Nama rule demo | Ya, saat tampil | nama rule tersimpan, digambar di layar |
| domain/log/seed.ts | 17, 26, 31, 39, 41, 51 | Log aktivitas | Tidak | nilai yang disimpan di log |
| domain/log/seed.ts | 79, 82, 83, 87, 107, 108, 115 | Log aktivitas | Ya, saat tampil | baris log di layar; data dan export tetap |
| domain/export/build.ts | 34, 47, 60, 66, 92, 101, 123, 129, 133 | File export | Tidak | teks file export / PDF |
| domain/log/store.ts | 21 | Log aktivitas | Ya | pemisah dalam satu baris di layar |
| domain/export/pdf.ts | 60 | PDF | Tidak | teks file export / PDF |
| domain/export/model.ts | 163, 165, 166, 198, 222, 224 | ? | Tidak | teks file export / PDF |
| domain/analytics/content.ts | 62, 89 | Analytics (teks ringkasan) | Ya | pemisah dalam satu baris di layar |
| domain/analytics/perf.ts | 191 | Signal rule, performa | Ya | pemisah dalam satu baris di layar |
| design-system/components/RecommendationPickDrawer.tsx | 30 | Drawer pilih rekomendasi | Ya | pemisah dalam satu baris di layar |
| design-system/components/DayTimeline.tsx | 17 | Timeline hari | Tidak | hanya title / aria-label |
| design-system/components/WeekTimeline.tsx | 30 | Timeline minggu | Tidak | hanya title / aria-label |
| design-system/components/Notification.tsx | 30 | Notifikasi | Ya | pemisah dalam satu baris di layar |
| design-system/components/GlobalSearch.tsx | 74 | Global search | Ya | pemisah dalam satu baris di layar |

### Teks i18n
| Kunci teks (en dan id) | Jumlah | Diganti | Alasan |
|---|---|---|---|
| ah.failed, ah.navN, c.odside, cal.on, ex.doneD, hm.ptTs, hm.ptTa, hr.adm.iaN, hr.adm.k2n, hr.adm.roleLine, hr.adm.txN, hr.mkt.drN, hr.mkt.idleN, hr.mkt.prog, hr.mkt.rjN, hr.wl.line, lg.foot, lg.m.rx, lg.p.guide, lg.p.legend, nt.assigned.d, nt.expiring.d, nt.expiring.d0, nt.proposal.d, pm.countsV, pm.team.rmV, pr.catSum, rx.mini, rx.mon.sum, rx.s.segrm, rx.s.srcV, sh.team, sr.ds.cnt, sr.gS, sr.k.runFail, sr.k.runOk, sr.rd.fresh, sr.rd.sum, sr.res.k2n, sr.res.k3n, sr.res.kUn, sr.res.sim2, rn.k.hitN, rn.k.skipN, pf.rd.n, xs.src.badge, sr.res.ent.sum, hm.sr.live.own, hm.sr.live.team, hm.sr.live.all, hm.sr.own.draft, hm.sr.own.proposed, hm.sr.own.rejected, hm.sr.src.ok, hm.sr.src.bad, ex.cols.ess, ex.cols.all, ex.sum.cols, ex.sum.secs, ex.cols.v.ess, ex.cols.v.all, ex.cols.v.custom, pd.h.scope, pd.h.adm, xr.sendWho, xr.risk.ok, xr.rt.ed.t, ir.d.sub, hm.sr.own.approved, nt.approved.d, sm.day | 71 | Ya | tampil di layar |
| lg.cfg.catalog, lg.cfg.rules, scr.customer-engagement, scr.customer-overview, scr.customer-portfolio, scr.customer-signals, scr.customer-transactions, scr.rules-monitoring, lg.cfg.rolemap | 9 | Ya, saat tampil | nama layar / objek di log dan panel skenario; data tetap |
| ex.h.subj0, bf.d.subj, bf.e.subj.export, bf.p.conf | 4 | Tidak | subjek email / cap dokumen |

## C. Aturan yang bentrok atau berubah

| Aturan | Bentrok | Usul |
|---|---|---|
| PC-04 | menulis avatar 64px "initials" | orang internal gambar, customer inisial |
| EX-06 | "each suggestion shows avatar initials" | kolega gambar, customer dan email luar inisial |
| LY-01 / LY-02 | titik 3x3px bukan kelipatan 4 dan tidak termasuk pengecualian | masuk tools/grid4_allowlist.json dengan alasan, seizin owner |
| PR-04 / PR-05 | varian gambar Avatar dan komponen DotText adalah komponen baru | butuh izin owner |
| AV-01, AV-02, AV-06, UN-01, AL-02, IC-02, DT-16, DT-17 | tidak bentrok: hanya isi avatar orang internal yang berubah; customer dan ikon tetap | tidak diubah |
| Aturan yang mengutip " · " (mis. EX-01) | teks tetap sama, hanya gambarnya | tidak diubah |

## D. Dampak ke tes
- Sekitar 45 berkas golden (baseline/golden) memuat " · "; yang membandingkan markup akan berubah dan harus diperbarui dengan sengaja.
- 37 berkas tes memuat " · "; teks tetap terbaca utuh, tetapi tes yang membandingkan HTML perlu disesuaikan.
- Banyak snapshot visual perlu direkam ulang.

## E. Keputusan yang dibutuhkan
1. Izin dua komponen baru: varian gambar pada Avatar, dan DotText.
2. Titik 3x3px masuk allowlist grid.
3. Tempat kredit: artikel Help "Kredit" dan halaman Design.
4. Gender: tanpa field baru.
5. Pemilik di daftar: tanpa avatar baru.
6. Tanda skenario demo pada avatar menu: cincin kuning.
7. Baris log: nilai tersimpan dan export tetap, titik hanya digambar saat tampil di layar.
8. Warna titik: warna teks sekitarnya 40% di semua tempat (teks web selalu punya warna).
9. Urutan: merge PR #22 dulu, baru buat branch baru dari main (main sekarang belum memuat 2.208.0 dan 2.209.0; nomor versi akan bentrok).
