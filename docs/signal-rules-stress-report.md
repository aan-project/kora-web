# Uji stres kemampuan Signal Rules Kora

Tanggal ukur: 2026-10-29 (tanggal demo evaluator: TODAY 2026-10-03). Jenis kerja: **pengukuran**. Tidak ada perubahan pada `src/`, UI, CSS, seed, golden, snapshot, register, atau store `kora.react.*`.

Tujuan: menetapkan secara jujur apa yang bisa dan tidak bisa dilakukan mesin Signal Rules saat ini, bukan membuat 15 rule lulus. Ambang pada skenario bersifat sintetis (menguji kemampuan, bukan kebijakan). Rekaman sintetis; tidak ada kesimpulan kesulitan keuangan, risiko kredit, atau fraud.

Metode: kode adalah sumber kebenaran. Untuk tiap skenario, kondisi bisnis diterjemahkan ke kondisi logis, lalu dicek apakah skema dapat memuatnya. Rule dibangun hanya dengan mekanisme yang ada (`srEval` asli, `srFacts`, `srErr`, `runDaily`). Hasil yang diharapkan ditetapkan lebih dulu dari vektor kebenaran per kasus dan rumus (logika tiga nilai), tidak pernah dari engine. Detail per kondisi dan per kasus: [signal-rules-stress-cases.md](signal-rules-stress-cases.md) (Lampiran, dibangkitkan dari tes).

## Ringkasan

| Ukuran | Hasil |
|---|---|
| Skenario yang dapat dinyatakan penuh | **0 dari 15** |
| Skenario yang dapat dinyatakan sebagian (pra-penyaring kondisi perlu) | **6 dari 15**: SR-01, SR-05, SR-06, SR-08, SR-12, SR-15 |
| Skenario yang sama sekali tidak dapat dinyatakan | **9 dari 15**: SR-02, 03, 04, 07, 09, 10, 11, 13, 14 |
| Kondisi bisnis yang diuji | 72: **9 sebagian**, 63 tidak dapat dinyatakan |
| Skenario lulus semua kasus | **0** |
| Kasus (99 total) | 21 Lulus, 21 Gagal, 57 Terblokir |
| Kondisi yang terblokir oleh data saja (engine sebenarnya cukup bila field ada) | 16 dari 63 |
| Skenario dengan NOT/pengecualian | 11 dari 15 (engine tidak punya NOT) |

> **Pembaruan P6a (2026-10-29):** cacat "operator tak dikenal = `=`" diperbaiki; "riwayat hilang dibaca sebagai tidak terjadi" ternyata bukan cacat evaluator melainkan batas representasi (lihat bagian B dan docs/rules-data-availability.md). Angka di bawah (kasus, kondisi) tidak berubah.

## Status setelah P6b (2026-10-29)

Fitur turunan tingkat customer (38), NOT pada grup, dan field-vs-field (aturan FT-01 sampai FT-09) membuka sebagian kondisi yang dulu tidak dapat dinyatakan. Status dihitung oleh tes `[STRESS-P6B-02]` dan `[STRESS-P6B-03]` (`tests/unit/rules/stress/p6b.stress.test.ts`) dari kondisi yang dapat ditulis dan lolos validasi, dan dari sebab kondisi yang belum bisa. **Sebelum P6b: 0 Penuh, 6 Sebagian, 9 Tidak. Sesudah: 1 Penuh, 11 Sebagian, 3 Tidak.** Fitur tingkat entitas (goal, portofolio, holding, instruksi, polis, kasus) tetap bukan field editor sampai tahap 2.

| Rule | Skenario | Status | Yang sudah dapat dinyatakan | Yang belum dan sebabnya |
|---|---|---|---|---|
| SR-01 | Dana menganggur dan investasi menurun | **Penuh** | A+B `cash_balance_min_45d >= 0.5`; C `invest_txn_change_pct_60d <= -50` (nilai, bukan jumlah); D `invest_txn_count_30d = 0` | - |
| SR-02 | Goal tertinggal dan portofolio di bawah benchmark | Tidak | - | A-D: fitur goal dan portofolio (entitas, tahap 2) |
| SR-03 | Konsentrasi portofolio | Sebagian | A `customer_equity_pct >= 70`; B `customer_equity_pct_change_pts_90d >= 15` | C, D, E: level risiko, profil risiko, batas kebijakan (portofolio, tahap 2) |
| SR-04 | Kegagalan transaksi berulang (di luar cakupan produk) | Sebagian | A `failed_txn_count_7d_net`; B `failed_distinct_days_7d`; D `failed_distinct_channels_7d`; E tertanam (neto dari pemeliharaan dan retry) | C: tidak ada hitungan kategori transaksi berbeda (data) |
| SR-05 | Dana masuk lalu keluar cepat (di luar cakupan produk) | Sebagian | A `largest_inflow_30d`; B `outflow_ratio_72h`; C `outflow_count_72h` | D counterparty, E pengecualian disetujui (data) |
| SR-06 | Jatuh tempo dan kebutuhan kas | Sebagian | A `maturity_days 0-14` (satu nilai per customer); C `obligations_change_pct_vs_3_period_avg >= 30` | B nilai jatuh tempo, D instruksi (holding, tahap 2) |
| SR-07 | Komitmen investasi berkala | Tidak | - | A-D: instruksi berkala (entitas, tahap 2) |
| SR-08 | Jatuh tempo dan kekurangan dana goal | Sebagian | A `maturity_days 0-30` (tanpa relasi ke goal) | B-E: goal, relasi produk-goal, instruksi (entitas, tahap 2) |
| SR-09 | Perubahan eksposur lintas produk | Sebagian | A, B, C `value_change_pct_30d_adj_*` (penyebut nol = tidak tersedia); D tertanam (neto penarikan dan hasil jatuh tempo) | E log penyesuaian valuasi (data) |
| SR-10 | Polis berakhir dan kasus belum selesai | Tidak | - | A-D: polis dan kasus (entitas, tahap 2) |
| SR-11 | Keluhan berulang lintas kanal | Sebagian | A `complaints_30d`; C `max_same_category_complaints_30d`; E cooldown | B kanal berbeda (data), D SLA (kasus, tahap 2; belum ada agregat customer) |
| SR-12 | Dorman dengan aktivitas baru bernilai tinggi | Sebagian | A `days_since_last_invest_purchase >= 120`; B, C, D dengan field kanonik | E reversal/duplikat/sistem (data) |
| SR-13 | Kecepatan transaksi (di luar cakupan produk) | Sebagian | A `txn_count_24h`; B `txn_velocity_ratio_24h`; C `txn_sum_24h`; D tertanam (baseline minimal 14 hari) | E kalender pengecualian batch (data) |
| SR-14 | Beberapa indikator peringatan | Sebagian | B `has_recurring_failure_30d`; D `warning_category_count`; E cooldown | A goal terlambat berdiri sendiri (entitas, tahap 2), C pembayaran kontraktual (data) |
| SR-15 | Komposit goal, portofolio, jatuh tempo | Sebagian | C `maturity_days 0-21` (tanpa relasi) | A, B, D, E, G entitas (tahap 2); F kewajiban terhadap kas (data) |

**Status awal R01 sampai R20** (aturan EN-10; fitur Blok A dan data demo tahap 1c): 8 Penuh (R01, R05, R07, R08, R10, R16, R17, R18), 3 Sebagian (R09, R11, R15), 9 Tidak (R02, R03, R04, R06, R12, R13, R14, R20 menunggu evaluasi per entitas tahap 2; R19 di luar cakupan: pemeriksaan rekonsiliasi). Untuk delapan yang Penuh, evaluator asli dijalankan atas anchor data demo (`[STRESS-P6B-05]`) dan memberi hasil kasus (cocok untuk M dan B, tidak cocok untuk N dan Bx, "tidak dapat dievaluasi" dengan sebab `history` atau `missing` untuk D). R07 dengan sumber CRM mati: semua customer tidak dapat dievaluasi (`[STRESS-P6B-06]`). Konfigurasi terdekat yang dapat ditulis kini: `tests/fixtures/stress/rules.p6b.json` (15 draft bertanda `stress-test`; `rules.json` tetap baseline 13 field).

Tes karakterisasi yang berubah dengan sengaja (id, perilaku lama, perilaku baru): `[STRESS-CAP-04]` grup tidak dapat dinegasikan, hanya and/or, menjadi grup dapat dinegasikan (tiga nilai; operator negasi pada kondisi numerik tetap tidak ada); `[STRESS-CAP-05]` nilai kondisi hanya konstanta dan field-vs-field tidak mungkin, menjadi nilai tetap konstanta dengan acuan field berpengali sebagai alternatif; `[STRESS-CAP-07]` katalog tetap 13 field tanpa fitur berjendela, menjadi 13 field kanonik ditambah 38 fitur turunan tingkat customer (fitur entitas tetap bukan field). Verdict 99 kasus di `scenarios.stress.test.ts` tidak berubah: itu baseline tiap skenario yang ditulis dengan 13 field saja.

## Status setelah P6c tahap 2 (2026-10-29)

Evaluasi per entitas (scope, blok relasi; PE-01 s.d. PE-13) membuka kondisi pada goal, portofolio, kepemilikan, instruksi, polis, dan kasus. Status dihitung oleh `[STRESS-P6C2-02]` dan `[STRESS-P6C2-03]` (`tests/unit/rules/stress/p6c2.stress.test.ts`); untuk skenario pada entitas, evaluator asli dijalankan atas anchor data demo (`[STRESS-P6C2-05]`) dan memberi hasil kasus. **SR-01..SR-15: sebelum P6b 0 Penuh / 6 Sebagian / 9 Tidak; sesudah P6b 1 / 11 / 3; sesudah tahap 2: 7 Penuh, 8 Sebagian, 0 Tidak.** **R01..R20: sesudah P6b 8 / 3 / 9; sesudah tahap 2: 17 Penuh, 2 Sebagian, 1 Tidak.** Tidak ada rule R yang dibuat di aplikasi.

| Rule | Sebelum (P6b) | Sekarang | Cara menulis, atau yang masih menghalangi |
|---|---|---|---|
| SR-01 | Penuh | Penuh | - |
| SR-02 | Tidak | **Penuh** | scope goal (aktif, terlambat, selisih progres) + blok `portfolios` (return vs benchmark) |
| SR-03 | Sebagian | **Penuh** | scope portofolio (ekuitas, perubahan, level risiko, profil kedaluwarsa ATAU melampaui batas) |
| SR-04 | Sebagian | Sebagian | C: tidak ada hitungan kategori transaksi berbeda (data) |
| SR-05 | Sebagian | Sebagian | D counterparty, E pengecualian disetujui (data) |
| SR-06 | Sebagian | **Penuh** | kondisi customer (kewajiban) + scope kepemilikan (jatuh tempo, nilai, instruksi) |
| SR-07 | Tidak | **Penuh** | scope instruksi (aktif, gagal berturut, kas di bawah cicilan) |
| SR-08 | Sebagian | **Penuh** | scope goal + blok `holdings` pada satu kepemilikan (jatuh tempo, cakupan, tanpa instruksi) |
| SR-09 | Sebagian | Sebagian | E log penyesuaian valuasi (data) |
| SR-10 | Tidak | **Penuh** | scope polis + blok `cases` pada satu kasus (umur, belum selesai) |
| SR-11 | Sebagian | Sebagian | B kanal berbeda (data); D (SLA terlampaui) kini ditulis sebagai scope kasus keluhan |
| SR-12 | Sebagian | Sebagian | E reversal/duplikat/sistem (data) |
| SR-13 | Sebagian | Sebagian | E kalender pengecualian batch (data) |
| SR-14 | Sebagian | Sebagian | C pembayaran kontraktual (data); A kini scope goal |
| SR-15 | Sebagian | Sebagian | "(E ATAU F)": cadangan kas portofolio ATAU kewajiban > kas customer; model tidak punya OR lintas level (skema) |

| Rule | Sebelum (P6b) | Sekarang | Catatan |
|---|---|---|---|
| R01, R05, R07, R08, R10, R16, R17, R18 | Penuh | Penuh | tidak berubah |
| R02, R03, R04, R06, R12, R13, R14 | Tidak | **Penuh** | scope + blok; anchor M/B cocok, N/Bx tidak cocok, D tidak dapat dievaluasi |
| R09, R15 | Sebagian | **Penuh** | R09 scope portofolio; R15 scope goal + kondisi customer (ATAU di tingkat customer) |
| R11 | Sebagian | Sebagian | ditulis (scope kepemilikan + kewajiban customer), tetapi kepemilikan R11 ada di generator aktivitas, bukan repositori entitas: tidak ada data demo untuk dijalankan (data) |
| R19 | Tidak | Tidak | pemeriksaan rekonsiliasi, di luar rule opportunity |
| R20 | Tidak | Sebagian | goal + `holdings` + `portfolios` ditulis dan anchor-nya cocok; "(kas rendah ATAU kewajiban > kas)" lintas level tidak dapat ditulis; bentuk hanya-E memberi hasil yang sama pada semua anchor demo |

Tes karakterisasi yang berubah dengan sengaja (id, perilaku lama, perilaku baru):

- `[STRESS-CAP-07]` (`capabilities.stress.test.ts`): "fitur entitas bukan field" tetap benar untuk kondisi customer; ditambah asersi bahwa fitur entitas kini dapat ditulis sebagai kondisi scope atau blok (PE-04) dan ditolak di kondisi customer dengan kode `sr.v.sc.entfld`. Judul tes diubah.
- `[STRESS-CAP-11]`: hanya judul (kunci cooldown rule bercakupan punya instans sebagai komponen ketiga, PE-07); asersi tidak berubah.
- `[FT-06]` (`features.rules.test.tsx`): skema tersimpan 3 menjadi 4 (`SR_SCHEMA`, nilai tersimpan '4'). Register FT-06 dan RC-07 diamandemen lebih dulu.
- `[FT-09]` (`features.rules.test.tsx`): kode galat kondisi customer yang menamai fitur entitas, `sr.v.cv` menjadi `sr.v.sc.entfld` (pesan lebih jelas). Register FT-09 diamandemen.
- `features.spec.ts` (e2e, FT-04/05/07) dan `recommendation.spec.ts` (e2e, RC-07): nilai tersimpan `kora.react.srschema` '3' menjadi '4'.
- `tests/unit/i18n.test.ts`: jumlah kunci 4356 menjadi 4383 (27 kunci baru: lingkup, blok relasi, galat).
- `p6b.stress.test.ts`: hanya komentar kepala (status P6b = tingkat customer saja); asersinya tidak berubah dan tetap benar.
- Baru: `p6c2.stress.test.ts` (18 tes) dan `tests/fixtures/stress/rules.p6c2.json` (15 draft bertanda `stress-test`; `rules.json` dan `rules.p6b.json` tidak berubah). Verdict 99 kasus `scenarios.stress.test.ts` tidak berubah.

## Status setelah P6c tahap 2b (2026-10-29)

Dua tambahan: OR lintas level (`anyOf`, PE-14..PE-17) dan data R11 di repositori entitas (PE-18). Status dihitung oleh `[STRESS-P6C2-02]` dan `[STRESS-P6C2-03]`; SR-15 dan R20 dievaluasi pada anchor demo dan pada kasus yang ditulis dari spek (`[STRESS-P6C2-06]`, `[STRESS-P6C2-08]`), R11 pada 11 anchor (`[STRESS-P6C2-09]`). **SR-01..SR-15: tahap 2 7 Penuh / 8 Sebagian / 0 Tidak; sekarang 8 Penuh, 7 Sebagian, 0 Tidak** (SR-15 menjadi Penuh; yang lain tidak berubah, hambatan semuanya data). **R01..R20: tahap 2 17 / 2 / 1; sekarang 19 Penuh, 0 Sebagian, 1 Tidak** (R11 dan R20 menjadi Penuh; R19 di luar rule opportunity).

| Rule | Sebelumnya | Sekarang | Yang berubah |
|---|---|---|---|
| SR-15 | Sebagian (skema: OR lintas level) | **Penuh** | "(E ATAU F)" = cabang blok portofolio (kas di bawah minimum) ATAU cabang customer (`obligations_due_30d` > `cash_available`). Kasus dari spek: E saja (GM), F saja (GM2), keduanya salah (GN3), tanpa produk, portofolio di atas benchmark, instruksi ada, batas 45 hari dan 21 hari, batas 44 hari, kekurangan 0,28 B (di bawah 0,3), benchmark tidak tersedia = tidak dapat dievaluasi |
| R20 | Sebagian | **Penuh** | sama; anchor demo M, M2, B cocok, N1..N4 dan N6 tidak cocok, D tidak dapat dievaluasi; cooldown 14 hari (N5) |
| R11 | Sebagian (data) | **Penuh** | scope kepemilikan + kewajiban customer; anchor M, M2, B cocok; N1..N4, Bx..Bx3 tidak cocok; D tidak dapat dievaluasi |

Tes karakterisasi yang berubah dengan sengaja (id, perilaku lama, perilaku baru):

- `[STRESS-P6C2-02]` (`p6c2.stress.test.ts`): SR-15 'Sebagian' menjadi 'Penuh'; jumlah [7, 8, 0] menjadi [8, 7, 0]; hambatan SR-15 `['schema']` menjadi kosong.
- `[STRESS-P6C2-03]`: R11 dan R20 'Sebagian' menjadi 'Penuh'; jumlah [17, 2, 1] menjadi [19, 0, 1]; asersi hambatan R11 (data) dan R20 (skema) dihapus karena hambatannya tiada.
- `[STRESS-P6C2-05]`: R20 keluar dari daftar anchor umum (butuh data aktivitas untuk F) dan dites sendiri di `[STRESS-P6C2-06]`; sebelumnya diuji dalam bentuk "hanya E", kini bentuk penuh dengan OR.
- Baru: `[STRESS-P6C2-08]` (SR-15 dan R20 pada kasus dari spek), `[STRESS-P6C2-09]` (R11). Dua tes lama diberi nomor baru: fixture menjadi `[STRESS-P6C2-10]`, pernyataan baseline `[STRESS-P6C2-11]`. Fixture `rules.p6c2.json` dibangkitkan ulang (SR-15 memuat `anyOf`); daftar rule Penuh menambah SR-15.
- `[FT-06]` (`features.rules.test.tsx`) skema 4 menjadi 5; `features.spec.ts` dan `recommendation.spec.ts` (e2e) nilai tersimpan '4' menjadi '5'; `[PE-01]` (`scope.rules.test.tsx`) `SR_SCHEMA` 4 menjadi 5; `i18n.test.ts` 4383 menjadi 4390 (7 kunci). Register FT-06, RC-07, dan PE-01 diamandemen lebih dulu.
- Tidak berubah: `capabilities.stress.test.ts`, `scenarios.stress.test.ts` (99 kasus), `p6b.stress.test.ts`.

## Status akhir setelah P6c tahap 3, uji stres ulang P6d (2026-10-29)

Antarmuka tidak mengubah status (model sudah mampu sejak tahap 2b); yang dibuktikan P6d: setiap skenario yang punya scope, blok relasi, atau grup "Salah satu dari" (SR: 9 skenario, R: 11) dapat **disusun hanya dengan operasi editor**, lolos validasi, dan memberi hasil yang sama dengan rule pada model di data demo (`[STRESS-P6D-01]`); OR di dalam kondisi scope (SR-03, R09) ditulis sebagai cabang level instans. **SR-01..SR-15: 8 Penuh, 7 Sebagian, 0 Tidak. R01..R20: 19 Penuh, 0 Sebagian, 1 Tidak.**

| Yang masih tidak dapat dinyatakan | Sebab |
|---|---|
| SR-04 C (hitungan kategori transaksi berbeda) | data |
| SR-05 D (counterparty), E (pengecualian disetujui) | data |
| SR-09 E (log penyesuaian valuasi) | data |
| SR-11 B (kanal berbeda pada keluhan) | data |
| SR-12 E (reversal, duplikat, sistem) | data |
| SR-13 E (kalender pengecualian batch) | data |
| SR-14 C (pembayaran kontraktual) | data |
| R19 (selisih saldo antar-sumber) | di luar cakupan (pemeriksaan rekonsiliasi) |

Tidak ada kondisi yang tertahan evaluator atau skema. Tes karakterisasi yang berubah dengan sengaja (id, perilaku lama, perilaku baru):

- `[EN-05]` `entities.rules.test.ts`: `ENT_SOURCE.policies` null (polis tanpa sumber) menjadi `'Insurance System'`; ditambah asersi polis tidak tersedia dengan sebab `source` dan `stale` bila sumber itu putus atau lewat batas, dan jenis lain tetap tersedia. Register EN-05 diamandemen lebih dulu.
- `[PE-11]` `scope.rules.test.tsx`: teks diff ID `Goal: Status goal = active` menjadi `= aktif` (nilai enum kini diterjemahkan, UI-06).
- `i18n.test.ts`: 4390 menjadi 4532 (142 kunci).
- Baru: `[STRESS-P6D-01]` dan `[STRESS-P6D-02]` di `p6c2.stress.test.ts`; `scopeui.rules.test.tsx` (UI-01..UI-11 unit), `scopeui.spec.ts` (e2e). Tes stres lain (CAP, scenarios, P6b) tidak berubah.

## Paket rule R01-R20 (2026-10-29)

Sembilan belas definisi (R01-R18 dan R20) dimuat sebagai draft dari `src/domain/rules/pack/defs.ts` dan dibuktikan dengan evaluator asli pada anchor data demo terhadap oracle dari teks skenario (`tests/unit/rules/pack.rules.test.tsx`, `[PK-07]`): M, M2, B cocok; N, Bx tidak cocok (sebab berbeda); D tidak dapat dievaluasi; cooldown R07 (30 hari) dan R20 (14 hari). Tiga contoh dipublikasikan dan dijalankan pada data demo (`[PK-08]`): R07 (customer), R04 (entitas), R09 (grup "Salah satu dari"). Status R01..R20 tidak berubah dari P6d: **19 Penuh, 0 Sebagian, 1 Tidak (R19, di luar cakupan)**; tidak ada skenario yang tertahan, tidak ada kemampuan evaluator atau model yang ditambah. Tidak ada tes karakterisasi stres yang berubah; `i18n.test.ts` 4532 menjadi 4558 (26 kunci).

Kesimpulan jujur: engine saat ini adalah penyaring **satu customer, satu titik waktu, 13 field kanonik, perbandingan terhadap konstanta, AND/OR**. Ia tidak mampu menyatakan agregasi berjendela, perbandingan antarperiode, baseline historis, NOT, perbandingan field-ke-field, urutan, atau relasi antar entitas, dan modelnya tidak memiliki entitas goal, portofolio-benchmark, polis, keluhan, instruksi berkala, atau counterparty. Sebagian besar hambatan (57 dari 63 kondisi) adalah **data/entitas yang tidak ada**, bukan hanya keterbatasan evaluator.

"Lulus" pada 21 kasus tidak berarti rule benar: pada rule pra-penyaring, kasus "semua terpenuhi" otomatis lulus, dan kasus tidak cocok lulus bila yang salah kebetulan kondisi yang dapat dinyatakan. Setiap kasus yang bergantung pada kondisi yang tidak dapat dinyatakan menghasilkan **Gagal** (engine melaporkan sinyal padahal seharusnya tidak, atau melaporkan sinyal padahal data tidak tersedia).

## A. Inventaris kemampuan engine

Status: Supported / Partially supported / Unsupported / Unverified. Bukti: berkas, fungsi, dan tes `[STRESS-CAP-xx]` di `tests/unit/rules/stress/capabilities.stress.test.ts`.

| Kemampuan | Status | Bukti |
|---|---|---|
| Kondisi dasar `field operator konstanta` (angka: gt, gte, lt, lte, eq, btw; batas inklusif) | Supported | `eval.ts` `srLeaf`; CAP-01 |
| Enum (is, isnot, in), bool, tanggal (lt, lte, gt, gte, btw) | Supported | `srLeaf`; `SR_OPS` di `model.ts` |
| Tanggal relatif ("hari ini + N"), jendela waktu | Unsupported: hanya tanggal ISO absolut; hanya satu field tanggal (`kyc_valid_until`) | `validate.ts` `srErr` (`sr.v.dt`); CAP-06 |
| Grup AND/OR dengan logika tiga nilai (lulus / gagal / tidak dapat dievaluasi) | Supported | `srNode`; CAP-02 |
| Nesting | Partially supported: kedalaman maks 3, kondisi maks 12 | `SR_DEPTH`, `SR_MAXC`, `srErr` (`sr.v.depth`, `sr.v.maxc`); CAP-03 |
| NOT / pengecualian | **Unsupported**. Grup hanya `and`/`or`; hanya enum yang punya `isnot`. Catatan keselamatan: operator tak dikenal di evaluator dulu **diperlakukan sebagai `=`**; **diperbaiki di P6a (DQ-03)**: kini "tidak dapat dievaluasi" dengan sebab operator tidak dikenal, dicatat per rule di run | `SrGroup`, `SR_OPS`, cabang terakhir `srLeaf`; CAP-04 |
| Perbandingan antarperiode (naik/turun X% dibanding periode lalu) | Unsupported | tidak ada field/operator; CAP-07 |
| Agregasi berjendela (count, sum, avg, distinct-count, group-by) | Unsupported | katalog `SR_FIELDS` tanpa agregat; CAP-07 |
| Data historis (saldo harian, snapshot alokasi/AUM, riwayat risiko) | Unsupported pada rule; sebagian ada sebagai data: `TXN` bertanggal, tetapi tidak terbaca oleh field mana pun kecuali "umur transaksi terakhir" | `srFacts` |
| Baseline / rata-rata historis | Unsupported | CAP-07 |
| Relasi antar entitas (produk ke goal, polis ke kasus, transaksi ke counterparty, portofolio ke goal) | Unsupported: tidak ada entitas dan tidak ada operator relasi/"exists" | `types.ts`, `SR_FIELDS` |
| Urutan / konsekutif ("2 kali berturut-turut") | Unsupported | tidak ada operator |
| Perbandingan field-ke-field, rasio, kali-lipat | Unsupported: nilai kondisi hanya konstanta | `srLeaf` (`invalid`), `srErr` (`sr.v.num`); CAP-05 |
| Ambang khusus per customer | Unsupported: konstanta sama untuk semua customer | CAP-05 |
| Angka negatif sebagai ambang | Unsupported (ditolak validasi) | `srErr`; CAP-05 |
| Data hilang | Supported dengan semantik yang harus diketahui: field **peristiwa** kosong = **gagal** ("tidak terjadi"); field **keadaan** kosong = "tidak dapat dievaluasi"; opsi rule `miss=nm` mengubahnya menjadi tidak cocok. Tidak pernah dianggap nol. Engine **tidak dapat membedakan** "tidak ada transaksi" dari "riwayat tidak tersedia" | `srLeaf`, `srNode`; CAP-08; kasus SR-01 C6 |
| Data basi (umur sumber melebihi batas rule) | Supported, per customer (bukan per field) | `srEval` (`neStale`), `intView`; CAP-09 |
| Dedupe (opportunity aktif sejenis), cooldown (opportunity sejenis < N hari), batas per RM | Supported, tetapi berdasarkan **tipe opportunity**, bukan "sinyal setara"; berupa penekan keluaran, bukan operator NOT | `srEval` (`ex`, `cool`, `def`); CAP-10 |
| Cooldown berdasarkan sinyal run sebelumnya | Supported | `runDaily`; CAP-11 |
| Pembuatan signal dan opportunity dari run harian | Supported | `run.ts` `runDaily`; CAP-11 |
| Persistensi hasil run ke store | Unverified di uji ini (sengaja tidak menulis `kora.react.*`); dikerjakan `runStore.ts` dan dijaga tes `dailyrun.rules` | `runStore.ts` |
| Determinisme (input sama, hasil sama) | Supported | CAP-12 |
| Jalur impor konfigurasi rule | Unsupported: tidak ada input berkas / pembacaan JSON di aplikasi | CAP-14 |
| Fakta turunan dari sistem klien | Partially supported lewat sinyal eksternal: satu kode event menjadi satu signal dengan paling banyak **satu angka** (`n`) | `external.ts` `xsFactKey`; `docs/external-signals.md`; CAP-13 |
| Kesiapan data / validasi publish | Supported untuk 13 field yang ada | `srReady`, `srErr`, `srFindings` |

## B. Hasil 15 skenario

"Dapat direpresentasikan": Ya = semua kondisi; Sebagian = hanya kondisi yang dicantumkan, sebagai pra-penyaring syarat-perlu (rule berlebih-cocok secara sengaja); Tidak = tidak ada kondisi yang bisa dinyatakan, rule tidak dibangun. "Terblokir" = evaluator tidak dapat dijalankan karena tidak ada rule yang bisa dibangun.

| Rule ID | Skenario | Dapat direpresentasikan? | Dievaluasi? | Hasil | Keterbatasan utama |
|---|---|---|---|---|---|
| SR-01 | Dana menganggur dan investasi menurun | Sebagian (A: `cash_balance ≥ 0.5`, B: `idle_days ≥ 45`) | Ya | **Gagal** (3 Lulus, 3 Gagal) | C dan D (perbandingan 60/60 hari, tidak ada pembelian 30 hari) tidak ada; B hanya proxy; riwayat hilang dibaca sebagai sinyal |
| SR-02 | Goal tertinggal dan portofolio di bawah benchmark | Tidak | Tidak | **Terblokir** (7) | Tidak ada goal, benchmark, relasi goal-portofolio; data + field-ke-field |
| SR-03 | Konsentrasi portofolio dan risiko | Tidak | Tidak | **Terblokir** (6) | Tidak ada eksposur %, snapshot historis, indikator risiko portofolio, batas kebijakan |
| SR-04 | Kegagalan transaksi berulang | Tidak | Tidak | **Terblokir** (6); **di luar cakupan produk** | Tidak ada count/distinct berjendela, kanal, kalender insiden |
| SR-05 | Dana masuk lalu keluar cepat | Sebagian (A: `last_cashin ≥ 0.2`) | Ya | **Gagal** (3 Lulus, 5 Gagal); **di luar cakupan produk** | B, C, D, E tidak ada: tidak ada agregat 72 jam, count, counterparty, pengecualian |
| SR-06 | Jatuh tempo mendekat dan kebutuhan kas | Sebagian (A: `maturity_days 0–14`) | Ya | **Gagal** (4 Lulus, 3 Gagal) | Hanya satu `maturity_days` per customer; nilai jatuh tempo tidak menjadi field; kewajiban berulang dan instruksi tidak ada |
| SR-07 | Komitmen investasi berkala | Tidak | Tidak | **Terblokir** (6) | Tidak ada instruksi berkala dan eksekusinya; saldo vs cicilan butuh field-ke-field; urutan |
| SR-08 | Jatuh tempo dan kekurangan dana goal | Sebagian (A: `maturity_days 0–30`) | Ya | **Gagal** (3 Lulus, 3 Gagal) | Tidak ada goal dan relasi produk-ke-goal; field-ke-field (hasil vs kekurangan) |
| SR-09 | Perubahan eksposur lintas produk | Tidak | Tidak | **Terblokir** (7) | Tidak ada snapshot historis; perubahan relatif; penyebut nol tidak dapat diekspresikan |
| SR-10 | Polis akan berakhir dan kasus layanan | Tidak | Tidak | **Terblokir** (6) | Tidak ada entitas polis dan kasus layanan. Bila field tersedia, A, C, D dapat dinyatakan |
| SR-11 | Keluhan berulang lintas kanal | Tidak | Tidak | **Terblokir** (6) | Tidak ada keluhan; count, distinct-count, group-by; cooldown ada tetapi bukan NOT |
| SR-12 | Dorman dengan aktivitas bernilai tinggi baru | Sebagian (B: `aum > 0`, C: `idle_days ≤ 7`, D: `last_cashin ≥ 0.1`) | Ya | **Gagal** (5 Lulus, 2 Gagal) | A (tidak ada aktivitas investasi 120 hari) tidak dapat dinyatakan karena `days_since_txn` bertentangan dengan C; E (reversal/duplikat) tidak ada; "aktivitas baru" terbatas pada cash_in |
| SR-13 | Kecepatan transaksi vs baseline | Tidak | Tidak | **Terblokir** (6); **di luar cakupan produk** | Tidak ada count 24 jam, baseline, kali-lipat, kalender batch |
| SR-14 | Beberapa indikator peringatan independen | Tidak | Tidak | **Terblokir** (7) | Tidak ada goal, eksekusi berkala, pembayaran kontraktual; "≥ 2 kategori" butuh distinct-count atas kondisi lain |
| SR-15 | Komposit goal, portofolio, jatuh tempo | Sebagian (C: `maturity_days 0–21`) | Ya | **Gagal** (3 Lulus, 5 Gagal) | Hampir semuanya (goal, kekurangan, benchmark, kas, instruksi, relasi eksplisit) tidak ada |

Temuan penting yang terlihat hanya karena evaluator dijalankan:
- **Riwayat hilang tetap menghasilkan sinyal pada rule pra-penyaring** (SR-01 C6, SR-05 C8, SR-06 C6, SR-15 C6). **Koreksi setelah audit P6a (docs/rules-data-availability.md):** ini bukan cacat evaluator. Rule pra-penyaring tidak memuat kondisi C/D sama sekali (tidak dapat dinyatakan), jadi evaluator tidak pernah membaca data yang hilang itu; ia hanya mengevaluasi A dan B yang datanya ada. Tidak ada yang "dibaca sebagai nol". Batas ini adalah keterbatasan representasi (kondisi tidak dapat dinyatakan) dan tetap berlaku; tes karakterisasi keempat kasus itu tidak berubah. Prinsip "data tidak tersedia tidak pernah nol/false" kini tertulis di register (DQ-01) dan dijaga tes.
- **Cooldown dapat menggantikan pengecualian "sudah diproses"** (SR-12 C5 lulus lewat `cool`), tetapi bukan untuk pengecualian lain (reversal, pengecualian disetujui, instruksi valid: semua Gagal).
- **Data basi bekerja** (SR-08 C6 lulus: customer menjadi "tidak dievaluasi" dengan sebab stale).
- **Relasi** (SR-06 C4, SR-08 C2, SR-15 C2): kondisi yang dapat dinyatakan (`maturity_days`) benar secara angka tetapi salah secara relasi (produk milik goal lain / nilai di bawah ambang); engine melaporkan sinyal.

## C. Gap penting

Kondisi bisa memiliki lebih dari satu penyebab (total tag: data 57, evaluator 36, skema 18, cakupan 8, dari 63 kondisi yang tidak dapat dinyatakan).

**(a) Batasan evaluator** (operator, agregasi, jendela, antarperiode, relasi, NOT, urutan):
- Tidak ada NOT/pengecualian (11 dari 15 skenario memakainya).
- Tidak ada perbandingan antarperiode, agregasi berjendela (count, sum, avg, distinct-count), baseline, urutan/konsekutif.
- Tidak ada perbandingan field-ke-field, rasio, kali-lipat, ambang per customer.
- Tidak ada cakupan "exists dalam rekaman anak yang sama" (goal yang sama dengan portofolio yang sama), sehingga "jangan menggabungkan goal dan portofolio yang tidak terkait" tidak dapat dijamin walaupun datanya ada.
- ~~Operator tak dikenal diperlakukan sebagai `=` oleh evaluator.~~ **Diperbaiki di P6a (DQ-03 sampai DQ-06):** evaluator menghasilkan "tidak dapat dievaluasi (operator tidak dikenal)".

**(b) Batasan skema/UI** (rule tidak dapat disimpan/diedit di editor):
- Katalog tetap 13 field (`SR_FIELDS`); editor hanya menawarkan field itu.
- Kedalaman 3, 12 kondisi; ambang tidak boleh negatif; tanggal hanya ISO absolut.
- Grup kosong membuat draft tidak sah (`grp`), jadi draft "kosong" tidak dapat disimpan.
- Tidak ada jalur impor konfigurasi rule.
- ~~Evaluator tidak memeriksa operator sendiri.~~ **Diperbaiki di P6a:** evaluator memeriksa operator terhadap tipe field; validasi editor tetap menolaknya.

**(c) Data / field / entitas tidak tersedia** (jangan disimpulkan sebagai "engine tidak mampu"):
- *Data uji hilang / entitas tidak ada di model canonical atau demo*: goal, progres goal, portofolio-benchmark, indikator risiko portofolio, polis, kasus layanan/klaim, keluhan, instruksi berkala dan eksekusinya, pembayaran kontraktual, instruksi reinvestasi/jatuh tempo, counterparty, kanal transaksi, penanda reversal/duplikat/sistem, kalender insiden/pemeliharaan/batch.
- *Data historis hilang*: saldo harian, snapshot alokasi dan nilai portofolio, riwayat risiko, baseline transaksi, riwayat kewajiban. `TXN` bertanggal ada (jenis, produk, jumlah, status), tetapi tidak ada field turunan yang membacanya selain umur transaksi terakhir dan cash_in terakhir.
- *Data relasi hilang*: produk-ke-goal, portofolio-ke-goal, polis-ke-kasus, transaksi-ke-counterparty. `maturity_days` hanya satu nilai per customer (opportunity bertipe maturity-nya).
- *Dapat dinyatakan dengan operator yang ada bila field disediakan* (16 kondisi terblokir oleh data saja): SR-02 D; SR-03 D; SR-05 E; SR-06 D; SR-07 D; SR-08 B, D; SR-09 D, E; SR-10 C, D; SR-11 D; SR-12 E; SR-15 B, E, G. Banyak lainnya akan dapat dinyatakan jika sebuah fitur turunan (angka atau boolean) tersedia.
- *Perilaku belum terverifikasi*: persistensi ke store (sengaja tidak ditulis), perilaku `INT` (status sumber) pada semua kombinasi sumber, dan rule dengan field `rc`/bobot pada skenario ini (di luar lingkup).

**Di luar cakupan produk** (SR-04, SR-05, SR-13): pola operasional/fraud. Mereka diuji seperti skenario lain dan ternyata tidak didukung. Posisi Kora: mengonsumsi hasil sistem kepatuhan klien sebagai sinyal eksternal (`docs/external-signals.md`), bukan menjadi mesin fraud/AML. Tidak direkomendasikan membangun kemampuan ini di Kora.

## D. Rekomendasi langkah berikut

Diurutkan menurut dampak bisnis, kompleksitas teknis, dan keberlakuan ulang lintas rule. Berbasis temuan di atas; ini keputusan pemilik, bukan perubahan yang sudah dikerjakan.

1. **Fitur turunan di lapisan canonical/ETL (angka dan boolean per customer)**: dampak tinggi, kompleksitas sedang, keberlakuan ulang tertinggi. Menambah field katalog (mekanisme yang sudah ada: `SR_FIELDS`, `SR_MAPF`, status sumber DI) untuk hal yang kini tidak ada: perubahan aktivitas investasi 60/60 hari, ada/tidaknya pembelian dalam 30 hari, eksposur ekuitas %, perubahan alokasi 90 hari, nilai jatuh tempo, hari menuju berakhir polis, umur kasus layanan, jumlah keluhan 30 hari. Tanpa mengubah evaluator, ini membuka SR-01, 03 (sebagian), 06, 09, 10, 12 dan sebagian SR-08, 11, 15. Syarat: aturan nilai hilang harus dijaga (jangan nol).
2. **Entitas dan relasi canonical yang dibutuhkan (goal, portofolio-benchmark, polis, kasus, instruksi)**: dampak tinggi untuk bidang wealth (SR-02, 07, 08, 10, 14, 15), kompleksitas tinggi (data dan pemilik sumber). Ini murni pekerjaan data; tanpanya tidak ada perubahan evaluator yang membantu. Jika relasi "goal yang sama" penting, fitur turunan per goal (satu rekaman per customer-goal) lebih aman daripada operator relasi.
3. **Operator evaluator yang reusable dan kecil**: (i) NOT pada grup/kondisi (dipakai 11 dari 15 skenario; sekarang bisa ditiru dengan boolean turunan, jadi bukan blocker pertama); (ii) perbandingan field-ke-field (SR-07, 08, 15); (iii) ~~tolak operator tak dikenal di evaluator~~ sudah diperbaiki di P6a. Tidak merekomendasikan agregasi berjendela di evaluator: lebih tepat sebagai fitur turunan (butir 1).
4. **Sinyal eksternal untuk hasil yang dihitung sistem klien**: murah (jalur sudah ada), cocok untuk pola kepatuhan/operasional (SR-04, 05, 13) dan hasil yang dihitung di sumbernya. Batas: satu angka per event; tidak ada kondisi gabungan. Layak untuk pola yang sudah punya kode event.
5. **Tidak mengerjakan di Kora**: deteksi fraud/AML (SR-04, 05, 13). Posisi produk adalah konsumsi hasilnya.
6. **Sebelum apa pun**: putuskan bagaimana "riwayat tidak tersedia" dinyatakan (saat ini sama dengan "tidak terjadi" untuk field peristiwa). Itu menentukan kebenaran semua kondisi turunan.

## E. Berkas yang ditambah / diubah

Hanya fixture, tes karakterisasi, dan dokumen. Nol perubahan pada `src/`, UI, CSS, seed, golden, snapshot, register.

| Berkas | Alasan |
|---|---|
| `tests/fixtures/stress/scenarios.ts` | Fixture 15 skenario: kondisi, rule terdekat, vektor kebenaran, kasus |
| `tests/fixtures/stress/rules.json` | 15 konfigurasi (6 draft sah + 9 draft kosong bertanda `stress.blocked`), `status: "draft"`, tag `stress-test` |
| `tests/unit/rules/stress/harness.ts` | Membangun data sintetis, menjalankan `srEval` asli, merender lampiran; tanpa logika evaluasi sendiri |
| `tests/unit/rules/stress/scenarios.stress.test.ts` | Tes karakterisasi `[STRESS-SRxx-yy]`, `[STRESS-FX-xx]`, `[STRESS-SR-SUM]` |
| `tests/unit/rules/stress/capabilities.stress.test.ts` | Tes karakterisasi `[STRESS-CAP-xx]` untuk bagian A |
| `docs/signal-rules-stress-report.md` | Laporan ini |
| `docs/signal-rules-stress-cases.md` | Lampiran dibangkitkan dari tes (kondisi dan kasus) |
| `docs/M14_Audit.md`, `docs/migration-log.md` | Satu bagian audit dan satu entri (tanpa perubahan perilaku) |

Tes bukan aturan register dan tidak memakai `[ID-xx]` register; tes meta register tidak terpengaruh. Tes menjaga lampiran dan `rules.json` tetap sinkron dengan harness.

## F. Instruksi uji manual

```
npx vitest run tests/unit/rules/stress                   # 134 tes karakterisasi
STRESS_WRITE=1 npx vitest run tests/unit/rules/stress    # membangkitkan ulang rules.json dan lampiran
npm run typecheck
npm test
```

- Semua skenario diuji lewat harness otomatis (`srEval` asli di atas data sintetis, satu customer per kasus); tidak ada skenario yang dapat diuji lewat UI karena editor hanya memuat 13 field dan tidak menyimpan data uji.
- `rules.json` dapat dibuka sebagai referensi konfigurasi. Aplikasi **tidak punya jalur impor**, jadi tidak diimpor otomatis. Menempelkannya ke `kora.react.srules` secara manual akan **menggantikan** seed (pemuat memakai isi store bila tidak kosong) dan tidak dianjurkan; sembilan entri `stress.blocked` ditolak validasi (grup kosong).
