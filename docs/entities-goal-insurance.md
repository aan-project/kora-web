# Entitas goal dan asuransi (fondasi data, P6c tahap 1)

Keputusan owner 2026-10-29, "setuju default". Aturan di register: EN-01 sampai EN-08 (`docs/design-system/rules-register.md`). Kode: `src/domain/entities/`. Tes: `tests/unit/entities/entities.rules.test.ts`.

Tahap ini hanya fondasi data. **Tidak ada** perubahan pada evaluator (`srEval`, `srLeaf`, `srNode`), editor rule, validasi, run harian, rekomendasi, performa, sinyal eksternal, Monitoring, halaman Data & Integration, route, id/testid, seed, golden, atau snapshot. Evaluator, editor, dan layar dilanjutkan di tahap 2 dan 3.

## Asal data dan kerahasiaan (EN-01)

Rekaman datang dari sistem klien lewat adapter `EntSource` (`load(customers, today)`); Kora tidak punya fungsi yang membuat, mengubah, atau menghapus rekaman. Adapter yang ada hanya `demoSource` (generator sintetis). Asuransi hanya status dan tanggal: tidak ada detail medis atau rincian klaim. Benchmark dipasok sistem lain; Kora hanya membandingkan. Tidak ada NIK, telepon, email, alamat: hanya id sintetis, status, tanggal, dan nominal (tes memeriksa nama kunci dan isi). Segmen target wealth/private dan MI; untuk klien lain paket bersifat opsional.

## Entitas

Semua nominal dalam miliar rupiah (B), seperti engine: Rp500.000.000 = 0,5.

| Entitas | Atribut |
|---|---|
| Goal | `id`, `cid`, `name`, `kind` (retirement / education / home / other), `targetAmount`, `targetDate`, `startDate`, `status` (active / completed / cancelled / paused), `fundedAmount` (dilaporkan sumber). Tautan ke Portfolio dan Product holding disimpan di sisi mereka |
| Portfolio | `id`, `cid`, `goalLink`, `benchmarkLink`, `value`, `ret30`, `ret90` (%), `risk` (level 1-5), `alloc` (equity / fixedIncome / cash / other, %), `snaps` (riwayat: tanggal, level risiko, equity %), `policyLimitEquityPct` |
| Benchmark | `id`, `name`, `ret30`, `ret90` |
| Product holding (perluasan `HoldingX`, terpisah dari `holdings()` yang dipakai golden) | `id`, `cid`, `productCode`, `goalLink`, `maturityDate`, `maturityAmount`, `instruction` (reinvest / redeem / none / `null` = tidak dilaporkan) |
| Recurring instruction | `id`, `cid`, `productCode`, `holdingLink`, `installment`, `schedule`, `status` (active / paused / cancelled / replaced), `history` (tanggal, berhasil/gagal) |
| Insurance policy | `id`, `cid`, `kind`, `status`, `startDate`, `endDate`, `renewal` (none / processing / confirmed / `null`), `replacementPolicyId`, `caseSync` (kasus polis dilaporkan atau tidak) |
| Service case | `id`, `cid`, `policyLink`, `channel`, `category` (ternormalisasi), `status`, `opened`, `resolved`, `slaDays` (`null` = tidak ada SLA) |

## Relasi satu lompatan, tiga keadaan (EN-02)

`Rel<T>` = `established` (target ada), `none` (relasi memang tidak ada), `unavailable` (data relasi tidak tersedia, atau target yang disebut tidak ada). Di data, tautan bertipe `Link` = `{k:'id'}` / `{k:'none'}` / `{k:'unavailable'}`.

Fungsi: `holdingGoal`, `portfolioGoal`, `portfolioBenchmark`, `instructionHolding`, `policyCases` (`policyCases`: `established` bila ada kasus yang menyebut polis, `none` bila kasus dilaporkan dan tidak ada, `unavailable` bila `caseSync` salah).

## Fitur turunan (EN-03, EN-08)

Sejak tahap 1b nominal, persen, dan poin dibulatkan ke 6 desimal supaya batas tepat (mis. kekurangan 0,3 B). Fungsi murni dan deterministik atas entitas, relasinya, dan tanggal demo hidup (`TODAY`, tanpa `Date.now`). Cakupan data kurang berarti "tidak tersedia" dengan sebab (prinsip DQ-01 sampai DQ-08), bukan nol; nol sungguhan adalah nilai. Dikatalogkan di `ENT_FEATURES` (terpisah dari `SR_FIELDS`); tidak dapat dipilih di editor.

Sebab: `off` (paket nonaktif), `source` (sumber mati), `stale` (sumber lewat batas), `history` (riwayat kurang), `link` (relasi tidak tersedia), `none` (tidak ada: relasi, benchmark, batas, jatuh tempo), `missing` (nilai tidak dilaporkan), `invalid` (data tidak membentuk jadwal), `sla` (tanpa SLA), `zero` (penyebut nol), `inactive` (instruksi tidak aktif), `cash` (kas tidak dapat dibaca).

Jendela riwayat: snapshot "90 hari lalu" adalah yang terbaru bertanggal paling lambat hari itu dan tidak lebih tua dari 90 + 30 hari; di luar itu fitur tidak tersedia (`history`).

| Entitas | Fitur | Jendela | Syarat data | Contoh pada demo |
|---|---|---|---|---|
| Goal | `days_behind_schedule` | - | tanggal mulai dan target, nominal target dan terdanai | GL-0001 = 200 hari |
| Goal | `progress_gap_pts` (aktual minus harapan, dalam poin; negatif = tertinggal; tanda dibalik di tahap 1b, lihat EN-09) | - | sama | GL-0001 = -20; GL-0005 = -15 (batas) |
| Goal | `funding_gap_amount`, `funding_gap_pct` | - | nominal target dan terdanai | GL-0001 = 2,1 B (70%); GL-0003 = 0 (terdanai penuh) |
| Goal | `days_to_target`, `is_active` | - | tanggal target, status | GL-0004 `is_active` = false (dibatalkan) |
| Portfolio | `return_vs_benchmark_90d_pts` | 90 hari | return 90 hari portofolio dan benchmark, tautan benchmark | PF-0001 = -6; PF-0002 = +1; PF-0007 = tidak tersedia (`none`); PF-0004 (`link`); PF-0005 (`missing`) |
| Portfolio | `equity_pct` | - | alokasi per kelas aset | PF-0001 = 75 |
| Portfolio | `equity_pct_change_pts_90d` | 90 hari | alokasi kini dan snapshot 90 hari lalu | PF-0001 = +20; PF-0006 = +15 (batas); PF-0007 = tidak tersedia (`history`) |
| Portfolio | `risk_level_change_90d` | 90 hari | level kini dan snapshot | PF-0001 = +1; PF-0003 = 0 |
| Portfolio | `exceeds_policy_limit` (equity > batas) | - | alokasi, batas kebijakan | PF-0001 = true; PF-0006 = false (70 tidak melebihi 70); PF-0004 = tidak tersedia (`none`) |
| Holding | `days_to_maturity`, `maturity_amount` | - | tanggal dan nilai jatuh tempo | HX-0001 = 10 hari, 0,8 B; HX-0009 tidak tersedia (`none`) |
| Holding | `has_valid_instruction` | - | tanggal jatuh tempo, instruksi | HX-0004 = true; HX-0001 = false; HX-0006 = tidak tersedia (`missing`) |
| Holding | `coverage_of_goal_gap_pct` | - | nilai jatuh tempo, tautan goal, kekurangan goal | HX-0001 = 38,1; HX-0004 = 50; HX-0007 = tidak tersedia (`zero`); HX-0003 (`none`); HX-0008 (`link`) |
| Instruksi berkala | `consecutive_failed_executions` | riwayat | riwayat eksekusi | RI-0001 = 2; RI-0002 = 1; RI-0007 = 0; RI-0006 = tidak tersedia (`history`) |
| Instruksi berkala | `next_installment_amount` | - | nominal, status aktif | RI-0001 = 2,0 B; RI-0005 (dijeda) = tidak tersedia (`inactive`) |
| Instruksi berkala | `cash_below_next_installment` | - | kas customer (Core Banking), nominal | RI-0001 = true; RI-0004 = false |
| Polis | `days_to_expiry` | - | tanggal berakhir | PL-0001 = 20; PL-0004 = 30 (batas) |
| Polis | `renewal_confirmed` | - | status perpanjangan atau polis pengganti aktif | PL-0002 = true; PL-0005 = true (pengganti PL-0006); PL-0007 = tidak tersedia (`missing`) |
| Kasus | `age_days` | - | tanggal buka (dan selesai) | SC-0001 = 10; SC-0004 = 8 (lama penyelesaian) |
| Kasus | `is_unresolved` | - | status | SC-0004 = false |
| Kasus | `sla_breached` (umur > SLA) | - | tanggal, SLA | SC-0001 = true; SC-0008 = false (6 = 6); SC-0006 = tidak tersedia (`sla`) |

## Atribut dan fitur tambahan untuk R01-R20 (tahap 1b, EN-09)

Keputusan owner 2026-10-29, P6c tahap 1b. Spesifikasi skenario: [rules-scenarios-R01-R20.md](rules-scenarios-R01-R20.md).

| Entitas | Atribut baru |
|---|---|
| Product holding | `assetClass` (equity_fund / bond / deposit / money_market / other), `return30dPct` (null = tidak dipasok) |
| Instruksi berkala | `reason` pada eksekusi gagal (insufficient_funds / technical / other; tidak ada bila tidak dilaporkan) |
| Polis | `type` (gadget / life / health / vehicle / other; `kind` tetap sebagai kategori luas), `endDate` boleh kosong |
| Kasus | `type` (complaint / claim); `category` tetap kategori ternormalisasi |
| Portofolio | `cashReserveMinimum` (B), `riskProfileValidUntil` (tanggal; tambahan di luar daftar owner, diperlukan R09). Kas portofolio = `value` x `alloc.cash` / 100 |

| Fitur | Jendela | Syarat data | Contoh pada demo |
|---|---|---|---|
| `holding_return_30d_pct` | 30 hari (dipasok sumber) | `return30dPct` | HX-0101 = -3,5; HX-0106 = tidak tersedia (`missing`) |
| `consecutive_failed_insufficient_funds` | riwayat | riwayat eksekusi dengan alasan; sukses atau alasan lain memutus; kegagalan tanpa alasan = tidak tersedia | RI-0105 = 2; RI-0106 = 1 (gagal-berhasil-gagal); RI-0103 = 0 (teknis); RI-0107 = tidak tersedia (`history`) |
| `cash_reserve_below_minimum` | - | minimum dan alokasi kas portofolio | PF-0111 = true (kas 0,1 < 0,2); PF-0114 = false (minimum 0,05) |
| `risk_profile_expired` | - | tanggal berlaku profil | PF-0101 = true; PF-0102 = false |
| `complaints_30d` (customer) | 30 hari (hari ke-30 masuk, ke-31 tidak) | kasus customer bertipe complaint (CRM) | CUS-0009 = 4; CUS-0013 = 3; CUS-0014 = 2 |
| `max_same_category_complaints_30d` (customer) | 30 hari | kategori ternormalisasi keluhan | CUS-0009 = 2; CUS-0011 = 1 |
| `unresolved_complaints_count` (customer) | - | status kasus | CUS-0009 = 2; CUS-0014 = 0 |
| `has_recurring_failure_30d` (customer) | 30 hari | instruksi dan riwayatnya (WMS); instruksi aktif tanpa riwayat dan tanpa kegagalan = tidak tersedia | CUS-0015 = true; CUS-0016 = false (tidak punya instruksi) |
| `warning_category_count` (customer) | 30 hari | tiga kategori eksplisit, masing-masing bersumber: goal terlambat (WMS, >= 30 hari), investasi berkala gagal (WMS), keluhan belum selesai (CRM) | CUS-0015 = 2; CUS-0016 = 1; dengan CRM mati = tidak tersedia (`source`) |

`warning_category_count` mengembalikan jumlah kategori yang diketahui ada. Bila ada kategori yang tidak tersedia, hasilnya tidak tersedia hanya jika kategori itu mengubah apakah ambang (default 2, dapat diberikan penelpon) terpenuhi; selain itu hasilnya jumlah yang diketahui. `warningCategories()` membuka tiap kategori beserta sumber dan keadaannya (ada, tidak ada, tidak tersedia). Semua fitur terdaftar di `ENT_FEATURES` (32 fitur) dengan label EN/ID, tipe, jendela, dan syarat data; bukan field editor.

## Ketersediaan per entitas dan paket (EN-04, EN-05, EN-06)

- **Pemetaan sumber (status P4):** Goal, Portfolio, Benchmark, Product holding, Instruksi berkala membaca **WMS**; Kasus membaca **CRM**; kas untuk `cash_below_next_installment` membaca **Core Banking**. Sumber `missing` memberi `source`, sumber lewat batas memberi `stale`. Tanpa status sumber (tidak diberikan) entitas tersedia.
- **Polis belum punya status sumber:** sistem asuransi bukan salah satu dari lima sumber P4 dan tidak ada baris sumber baru yang ditambahkan di tahap ini; polis hanya mengikuti saklar paket. Ini butuh keputusan untuk tahap 3.
- **Paket default NONAKTIF.** Tanpa diaktifkan, semua fungsi akses mengembalikan "tidak tersedia" (sebab `off`) dan seluruh aplikasi, seed, golden, dan hasil `srEval`/run (10 rule x 19 customer x 3 preset x 3 keadaan sumber) identik; terbukti juga dengan paket AKTIF karena tidak ada kode aplikasi yang membaca entitas.
- **Aktivasi:** perintah domain `applyEntPack(want, { allowed, write, denied, who })` (tanpa UI). Izin administrator (`sig.publish`, sama dengan perintah sumber); tanpa izin ditolak (`denied`, tidak ada perubahan, tidak ada log). Bila berubah, satu entri audit ditulis (`cat: 'cfg'`, `a: 'srentpack'`, teks `lg.a.srentpack` EN/ID).
- **Persistensi:** kunci tersendiri `kora.react.integration.entities` = `{ v: 1, on }`, dengan migrasi (`entMigrate`: nilai rusak atau versi lain memberi NONAKTIF dan sinyal `recovered`). Reset demo data (`resetInt`) menghapusnya, jadi paket kembali nonaktif. Data demo tidak disimpan: dibangkitkan.
- **Mengapa bukan di dalam skema `integration`:** DI-08 mengunci skema store sumber di `v: 1` (tesnya menolak `v: 2`). Menaikkan versi akan melonggarkan DI-08 tanpa persetujuan owner. Bendera disimpan di modul store integrasi (reset yang sama) dengan kunci dan versi skema sendiri.

## Data demo (EN-07)

Generator `entDemo(customers, today)` (`src/domain/entities/demo.ts`): deterministik, sintetis 100%, customer yang sudah ada: CUS-0001 sampai CUS-0008 untuk rekaman SR dan CUS-0009 sampai CUS-0019 untuk rekaman R01-R20 (tahap 1b, EN-10), tanggal relatif terhadap tanggal demo (menua bersama "Advance 1 day"), tanpa acak dan tanpa jam. Tidak menyentuh data customer, produk, atau transaksi golden. Semua goal berjangka 1000 hari dengan hari ini di tengah (jadwal 50%), sehingga porsi terdanai langsung menentukan ketertinggalan. Metadata pengujian `ENT_DEMO_TAGS` memberi tiap rekaman tag skenario SR; tag bukan bagian rekaman.

Rekaman per skenario (data cocok dan tidak cocok sesuai rancangan; nilai fitur di tabel atas):

| Skenario | Rekaman |
|---|---|
| SR-02 | GL-0001, GL-0002, GL-0003, GL-0004, GL-0005, GL-0006, GL-0007, BM-0001, BM-0002, BM-0003, PF-0001, PF-0002, PF-0004, PF-0005 |
| SR-03 | BM-0001, BM-0002, PF-0001, PF-0002, PF-0003, PF-0005, PF-0006, PF-0007 |
| SR-06 | HX-0001, HX-0003, HX-0004, HX-0006, HX-0009, HX-0010 |
| SR-07 | HX-0011, HX-0012, RI-0001 sampai RI-0008 |
| SR-08 | GL-0001, GL-0003, GL-0005, GL-0007, HX-0001 sampai HX-0008 |
| SR-09 | PF-0007 (riwayat snapshot kurang) |
| SR-10 | PL-0001 sampai PL-0008, SC-0001, SC-0002, SC-0004, SC-0005, SC-0006, SC-0007 |
| SR-11 | PL-0001, SC-0001, SC-0002, SC-0003, SC-0005, SC-0006, SC-0008 |
| SR-14 | GL-0007, GL-0008, RI-0001 |
| SR-15 | GL-0001, GL-0002, GL-0007, BM-0001, PF-0001, PF-0004, HX-0001, HX-0002, HX-0004 |

Cakupan rancangan: goal tertinggal (GL-0001, -0007), sesuai jadwal (GL-0002), terdanai penuh (GL-0003), dibatalkan (GL-0004), dijeda (GL-0008), batas 15 poin (GL-0005) dan 60 hari (GL-0006); customer dengan dua goal dan satu yang memenuhi (CUS-0001: GL-0001 dan GL-0002); portofolio di bawah benchmark (PF-0001), di atasnya (PF-0002), benchmark tidak ada (PF-0007), relasi benchmark tidak tersedia (PF-0004), data benchmark kosong (PF-0005); produk jatuh tempo tertaut ke goal berbeda (HX-0001 ke GL-0001, HX-0002 ke GL-0002) dan tidak tertaut (HX-0003); instruksi berkala dengan 0 (RI-0007), 1 (RI-0002), 2 (RI-0001, -0003, -0004) kegagalan berturut-turut dan dijeda (RI-0005), tanpa riwayat (RI-0006); polis berakhir < 30 hari tanpa dan dengan perpanjangan (PL-0001, PL-0002), batas 30 hari (PL-0004), digantikan (PL-0005); kasus terbuka lama (SC-0001), selesai (SC-0004), tanpa polis (SC-0005), tanpa SLA (SC-0006); riwayat snapshot cukup (PF-0001) dan kurang (PF-0005, PF-0007).

Membangkitkan ulang: tidak ada berkas yang disimpan. Panggil `entDemo(customers, tanggalDemo)` (atau `makeEntityRepo({ on: true, cus, opps })`); hasilnya selalu sama untuk tanggal yang sama.

## R01-R20 pada data demo (tahap 1b, EN-10)

Tag skenario ada di `ENT_DEMO_TAGS` (R01..R20 di samping tag SR); kasus tiap rekaman jangkar ada di `ENT_DEMO_CASES` (`M` cocok, `N1..N6` tidak cocok dengan sebab berbeda, `B` batas yang cocok, `Bx` batas yang tidak cocok, `D` data hilang, `D@CRM` rekaman yang sama dibaca dengan sumber CRM mati). Hasil yang diharapkan tiap kasus diperiksa oleh oracle di `tests/unit/entities/entities.r.test.ts` yang ditulis dari teks skenario di atas fitur entitas, bukan dari generator. Rekaman R07 dan R15 berjangkar pada customer (R07) atau goal (R15) dan memakai customer CUS-0009 sampai CUS-0018 supaya fitur customer tidak saling mencampuri; rekaman R02, R03, R04, R06, R09, R12, R13, R14, R20 berada pada CUS-0011, CUS-0012, CUS-0013, dan CUS-0019.

| Skenario | Kasus = rekaman jangkar |
|---|---|
| R02 | M = HX-0101, B = HX-0102, N1 = HX-0103, N2 = HX-0104, N3 = HX-0105 (obligasi), D = HX-0106 |
| R03 | M = PL-0101, N1 = PL-0102, N2 = PL-0103, B = PL-0104 (30 hari), Bx = PL-0105 (31 hari), N3 = PL-0106 (polis jiwa), D = PL-0107 |
| R04 | M = GL-0101, N1 = GL-0102, N2 = GL-0103 (dibatalkan), B = GL-0104 (60 hari), Bx = GL-0105 (59), D = GL-0106 (jadwal tidak ada); satu customer dengan enam goal, dua yang memenuhi (75 dan 60 hari) |
| R06 | M = RI-0101, N1 = RI-0102, N2 = RI-0103 (teknis), N3 = RI-0104 (dijeda), B = RI-0105, Bx = RI-0106 (gagal-berhasil-gagal), D = RI-0107 |
| R07 | M = CUS-0009, N1 = CUS-0010, N2 = CUS-0011, N3 = CUS-0012 (dua keluhan dan dua klaim), B = CUS-0013 (keluhan hari ke-30), Bx = CUS-0014 (hari ke-31), D@CRM = CUS-0009 |
| R09 | M = PF-0101, M2 = PF-0102, N1 = PF-0103, N2 = PF-0104, B = PF-0105 (70,0 dan +15,0), Bx = PF-0106 (69,9), D = PF-0107 |
| R12 | M = PL-0111, N1 = PL-0112, N2 = PL-0113, N3 = PL-0114, N4 = PL-0115 (klaim tidak tertaut), B = PL-0116 (klaim 7 hari, polis 30 hari), Bx = PL-0117 (6 hari), D = PL-0118 (kasus tidak dilaporkan) |
| R13 | M = GL-0111, N1 = GL-0112 (produk milik goal lain), N2 = GL-0114 (20%), N3 = GL-0115 (terdanai penuh), N4 = GL-0116 (40 hari), B = GL-0117 (0,3 B, 21 hari, 30%), D = GL-0118 (relasi tidak tersedia) |
| R14 | M = GL-0121, N1 = GL-0122, N2 = GL-0123, N3 = GL-0124, N4 = GL-0125 (portofolio bukan tertaut), B = GL-0126 (-3,0 dan -15,0), D = GL-0127 (benchmark tidak tersedia) |
| R15 | M = GL-0134, M2 = GL-0131, N1 = GL-0135, N2 = GL-0132 (20 hari), N3 = GL-0133, B = GL-0136 (30 hari), Bx = GL-0137 (29), D@CRM = GL-0135 |
| R20 | M = GL-0141, M2 = GL-0146, N1 = GL-0142, N2 = GL-0143, N3 = GL-0144 (E dan F sama-sama salah; hasil nyata sejak tahap 1c), N4 = GL-0145, N6 = GL-0147, B = GL-0148 (45 dan 21 hari), D = GL-0149 |

### Skenario P: data aktivitas sintetis (tahap 1c, EN-11 dan EN-12)

Keputusan owner 2026-10-29. Skenario berstatus P (R01, R05, R08, R10, R11, R16, R17, R18) kini punya data demo dari generator terpisah `actDemo(today)` (`src/domain/entities/activityDemo.ts`): customer sintetis **CUS-0101 dan seterusnya, di luar seed** (bukan 19 customer seed; tidak menyentuh transaksi, saldo, atau AUM aplikasi, golden, atau snapshot). Fitur Blok A: `src/domain/entities/activity.ts`, katalog `ACT_FEATURES`; definisinya di [rules-derived-features.md](rules-derived-features.md). Tag di `ACT_DEMO_TAGS`, kasus di `ACT_DEMO_CASES` (label sama dengan EN-10). Setiap skenario punya satu cocok, dua atau lebih tidak cocok dengan sebab berbeda, batas yang cocok (B), tepat di bawahnya (Bx), dan data hilang (D). Hasil yang diharapkan tiap kasus diperiksa oleh oracle di `tests/unit/entities/entities.p.test.ts` yang ditulis dari teks skenario, dan oleh tabel nilai yang ditetapkan rancangan kasus, bukan dari generator atau fungsi fitur.

| Skenario | Kasus = jangkar (customer; R11: holding) | Nilai kunci |
|---|---|---|
| R01 | M = CUS-0101, N1 = CUS-0102 (saldo turun ke 0,03), N2 = CUS-0103 (pembelian hari ke-20), B = CUS-0104, Bx = CUS-0105, D = CUS-0106 (riwayat saldo 60 hari) | saldo minimum 0,08 / 0,03 / 0,08 / 0,05 / 0,049999999 / tidak tersedia (`history`) |
| R05 | M = CUS-0111, N1 = CUS-0112 (Rp40 jt), N2 = CUS-0113 (6 transaksi), B = CUS-0114 (11 transaksi, Rp100.000.001), Bx = CUS-0115 (tepat 10), Bx2 = CUS-0116 (jumlah tepat Rp100 jt), D = CUS-0117 (tanpa data transaksi) | 14 dan 0,15; 14 dan 0,04; 6 dan 0,3; 11 dan 0,100000001; 10; 0,1 |
| R08 | M = CUS-0121, N1 = CUS-0122 (saldo 0,45 hari ke-20), N2 = CUS-0123 (aktivitas naik), B = CUS-0124 (0,5 dan -50,0), Bx = CUS-0125 (-49,9), Bx2 = CUS-0127 (saldo 0,499999999), D = CUS-0126 (60 hari sebelumnya tidak dilaporkan) | perubahan nilai investasi -70 / +100 / -50 / -49,9 / tidak tersedia (`history`) |
| R10 | M = CUS-0131 (0,3 masuk, 0,26 keluar dalam 3), N1 = CUS-0132 (40%), N2 = CUS-0133 (90% dalam satu transaksi), N3 = CUS-0137 (2 transaksi), B = CUS-0134 (0,2; rasio 0,80; 3 transaksi), Bx = CUS-0135 (0,799999995), D = CUS-0136 (data tidak lengkap) | rasio 0,866666667 / 0,4 / 0,9 / 0,9 / 0,8 / 0,799999995 / tidak tersedia |
| R11 | M = HX-0201 (10 hari, 0,3, +40%), N1 = HX-0202 (30 hari), N2 = HX-0203 (0,1), N3 = HX-0204 (+10%), B = HX-0205 (14 hari, 0,25, +30%), Bx = HX-0206 (15 hari), Bx2 = HX-0207 (0,249999999), Bx3 = HX-0208 (+29,9%), D = HX-0209 (riwayat kewajiban 60 hari), M2 = HX-0210 dan N4 = HX-0211 (satu customer, dua produk berbeda tanggal: hanya yang 10 hari menjadi sinyal) | perubahan kewajiban 40 / 10 / 30 / 29,9 / tidak tersedia |
| R16 | M = CUS-0151 (15 transaksi, rata-rata 4, Rp200 jt), N1 = CUS-0152 (12 vs rata-rata 10), N2 = CUS-0153 (3x tetapi Rp30 jt), B = CUS-0154 (tepat 10 dan 3,0x), B2 = CUS-0158 (baseline tepat 14 hari), Bx = CUS-0155 (9 transaksi, 3,0x), Bx2 = CUS-0156 (2,97x), D = CUS-0157 (baseline 8 hari) | rasio 3,75 / 1,2 / 3 / 3 / 3 / 3 / 2,97029703 / tidak tersedia |
| R17 | M = CUS-0161 (-25 / -40 / +60), N1 = CUS-0162 (kas +40%), N2 = CUS-0163 (penarikan saham 0,2 menjelaskan penurunan: total -5, saham 0), N3 = CUS-0164 (saham -10), B = CUS-0165 (-20,0 / -30,0 / +50,0), Bx = CUS-0166 (total -19,9), D = CUS-0167 (tanpa snapshot 30 hari), Dz = CUS-0168 (kas awal nol) | seperti di kolom kasus; D dan Dz tidak tersedia (`history`, `zero`) |
| R18 | M = CUS-0171 (6 gagal, 4 hari, 2 kanal), N1 = CUS-0172 (satu hari), N2 = CUS-0173 (satu kanal), N3 = CUS-0174 (semua di jendela pemeliharaan: neto 0), N4 = CUS-0175 (5 percobaan, 3 retry duplikat: neto 2), B = CUS-0176 (5, 3 hari, 2 kanal), Bx = CUS-0177 (4), Bx2 = CUS-0179 (5 tetapi 2 hari), D = CUS-0178 (riwayat transaksi 3 hari) | neto 6 / 6 / 6 / 0 / 2 / 5 / 4 / 5 / tidak tersedia |
| R20 N3 | CUS-0019 (customer seed; hanya kewajiban dan kas sintetis yang baru) | `obligations_due_30d` = 0,1; `cash_available` = 0,5; F = kewajiban > kas = salah |

R20 N3: sebelumnya "tidak dapat diputuskan" (menunggu P6b); kini E salah (kas portofolio 0,1 di atas minimum 0,05) dan F salah (0,1 tidak melebihi 0,5), jadi hasil nyatanya **tidak cocok**. Perubahan pada tes: `[EN-10]` oracle R20 memakai F nyata dan N3 diharapkan tidak cocok (sebelumnya `WAITING` dan null), dan `ENT_R_SPEC` R20 hanya tinggal satu kebutuhan (N5, cooldown 14 hari) alih-alih dua. Cabang F benar dengan E salah diuji di tingkat fungsi, bukan pada rekaman (F per customer sama untuk semua goal R20).

### Kebutuhan data yang masih kurang

- **R19** (selisih saldo antar-sumber): tidak dibuat; pemeriksaan rekonsiliasi terpisah. Butuh saldo akun yang sama per sumber dan tanggal pembaruan tiap sumber.
- **R20 N5** (sinyal sama dalam 14 hari): konsep run (cooldown), bukan data; diuji bersama evaluator di tahap 2.
- Fitur Blok A belum dapat dipilih di editor dan belum dibaca evaluator (tahap 2 dan 3). Data aktivitas belum dipasok ke aplikasi dan paket entitas tidak mengaktifkannya.
- Pilihan saya yang perlu konfirmasi (lihat [rules-derived-features.md](rules-derived-features.md)): 24 jam = hari kalender tanggal demo; `invest_txn_change_pct_60d` memakai nilai (bukan jumlah) pembelian karena batas -49,9 butuh nilai; transaksi "layak" = selesai dan bukan reversal.

Catatan: butir 4 perintah tahap 1b menyebut skenario 1-4 dan 8-9 terwakili entitas, sedangkan tabel dokumen spesifikasi menandai R01 dan R08 sebagai P (membutuhkan saldo minimum dan riwayat transaksi); yang dipakai adalah dokumen spesifikasi, dan keduanya dilayani oleh data aktivitas tahap 1c.

## Yang belum dikerjakan (tahap 2 dan 3)

- Tahap 2 **selesai** (2026-10-29, PE-01 s.d. PE-13): evaluator membaca fitur dan atribut entitas di scope dan blok relasi rule, "ada rekaman terkait yang memenuhi semuanya" pada rekaman yang sama; NOT dan field-vs-field sudah ada sejak P6b. Lihat [rules-derived-features.md](rules-derived-features.md), bagian "P6c tahap 2".
- Tahap 3: editor (fitur dapat dipilih), layar aktivasi paket, baris sumber asuransi pada Data & Integration, entri `lg.a.srentpack` di halaman audit bila perlu.

## Tahap 2: entitas dibaca evaluator (PE-01 s.d. PE-13)

Perubahan dari tahap 1: modul `src/domain/features/scope.ts` membaca rekaman lewat `EntRepo` (paket, status sumber P4) untuk rule yang punya `scope`. Kalimat di awal dokumen ("tidak ada perubahan pada evaluator") berlaku untuk tahap 1. Yang tetap: paket entitas default nonaktif; dengan paket mati maupun menyala, `srEval` dan run harian 10 rule seed x 19 customer x 3 preset x 3 keadaan sumber sama dengan `tests/fixtures/dq/seed-eval-before.json` (PE-12, EN-04, FT-08); tidak ada layar, route, id, atau seed yang berubah. Rule bercakupan hanya ada di model, evaluator, run, versi, dan tes.

Tahap 2b (PE-18): kepemilikan skenario R11 tetap dibangkitkan oleh generator aktivitas (`actDemo`), tetapi sumber demo fitur `ftSource` menyalinnya ke repositori entitas untuk customer yang diminta (CUS-0141..CUS-0150 saja). `entDemo` tidak berubah.

Tahap 3 (UI-01..UI-12): editor, drawer hasil, Opportunity Detail, dan Data & Integration kini menampilkan evaluasi per entitas saat paket aktif; sumber opsional "Insurance System" menjadi sumber polis (EN-05 diamandemen). Layar aktivasi paket belum dibuat (butuh keputusan owner, lihat `rules-derived-features.md`).

Paket rule R01-R20 (PK-01..PK-10): saklar pack entitas kini ada di Data & Integration (kartu "Entitas goal dan asuransi", admin saja) dan memanggil `applyEntPack`; dari kartu yang sama paket demo 19 rule draft dimuat atau dihapus. Lihat [rules-pack-r01-r20.md](rules-pack-r01-r20.md).

