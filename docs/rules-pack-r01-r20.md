# Paket rule demo R01-R20 (draft)

Keputusan owner 2026-10-29, paket rule R01-R20 (register PK-01 sampai PK-10). Definisi ada di `src/domain/rules/pack/defs.ts` (data, bukan kode evaluator); perintah muat dan hapus di `src/domain/rules/pack.ts`; saklar dan perintah di kartu "Entitas goal dan asuransi" pada Data & Integration (hanya admin). Spesifikasi sumber: [rules-scenarios-R01-R20.md](rules-scenarios-R01-R20.md). Tes: `tests/unit/rules/pack.rules.test.tsx`, `tests/e2e/rules/pack.spec.ts`.

## Cara memakai

1. Masuk sebagai admin, buka Data & Integration, kartu **Entitas goal dan asuransi**. Saklar mati secara default (seed dan rule lain tidak berubah).
2. **Muat paket demo R01-R20**. Bila entitas mati, dialog konfirmasi terpusat meminta menyalakannya lebih dulu ("Aktifkan dan muat"). Hasil: 19 rule **draft** bertanda paket (nama `R01 · ...`, tag `demo-pack`, `activity-review` untuk R05/R10/R16/R18). Memuat dua kali tidak menggandakan (rule yang sudah ada dilewati); satu entri event log `srpackload`; tiap rule punya event `created`.
3. Draft tidak ikut run harian. Untuk mencobanya: buka rule, **View result** (drawer hasil per instans), publish bila diinginkan (Admin menerbitkan langsung), lalu jalankan run di Monitoring.
4. **Hapus paket demo** (dialog konfirmasi) menghapus hanya rule bertanda paket (termasuk yang sudah dipublikasikan; salinan buatan pengguna tidak ikut karena tidak membawa tanda). Satu entri event log `srpackdel`. Entitas tetap menyala; bila tidak ada rule bercakupan, saklar dapat dimatikan langsung, bila ada dialog konfirmasi muncul.
5. Nama, deskripsi, Why?, dan catatan dibuat dalam bahasa admin saat memuat (EN atau ID); isi rule tidak berubah bila bahasa antarmuka diganti sesudahnya.

## Pemetaan jenis opportunity dan keparahan (usulan untuk persetujuan owner)

Jenis mengikuti spesifikasi (jenis terdekat, sisanya Retention). **Keparahan adalah usulan saya**, spesifikasi tidak menyebutnya; mohon disetujui atau diubah.

| Jenis | Rule | Jumlah |
|---|---|---|
| Investment | R01, R04, R08, R13 | 4 |
| Maturity | R03, R11, R12, R20 | 4 |
| Retention | R02, R05, R06, R07, R09, R10, R14, R15, R16, R17, R18 | 11 |

| Keparahan | Rule | Alasan |
|---|---|---|
| High | R03, R06, R07, R09, R10, R11, R12, R17, R20 | tenggat dekat, kegagalan pembayaran, atau dampak pada customer yang cepat |
| Medium | R01, R02, R04, R05, R08, R13, R14, R15, R16, R18 | peluang atau tinjauan tanpa tenggat dekat |
| Low | (tidak ada) | |

## Daftar rule

| Rule | Nama (EN) | Cakupan | Kondisi ringkas | Jenis | Keparahan | Cooldown | Bukti (kasus pada data demo) |
|---|---|---|---|---|---|---|---|
| R01 | Idle funds for 90 days | Customer | saldo kas terendah 90 hari ≥ Rp50 jt dan pembelian investasi 90 hari = 0 | Investment | Medium | 30 | M, B, Bx, N1, N2, D |
| R02 | Equity fund return of -2% or less | Kepemilikan | kelas aset reksa dana saham dan return 30 hari ≤ -2% | Retention | Medium | 30 | M, B, N1, N2, N3, D |
| R03 | Gadget insurance ends within 30 days | Polis | jenis gadget, aktif, berakhir ≤ 30 hari, perpanjangan belum | Maturity | High | 30 | M, B, Bx, N1, N2, N3, D |
| R04 | Investment goal 60 days or more behind | Goal | goal aktif dan terlambat ≥ 60 hari | Investment | Medium | 30 | M, B, Bx, N1, N2, D |
| R05 | Activity review: more than 10 transactions in 24 hours | Customer | transaksi 24 jam > 10 dan total > Rp100 jt | Retention | Medium | 30 | M, B, Bx, Bx2, N1, N2, D |
| R06 | Recurring investment failed twice for insufficient funds | Instruksi | aktif dan gagal berturut-turut karena saldo kurang ≥ 2 | Retention | High | 30 | M, B, Bx, N1, N2, N3, D |
| R07 | Repeated complaints in 30 days | Customer | ≥ 3 keluhan/30 hari dan ≥ 2 sekategori | Retention | High | 30 | M, B, Bx, N1, N2, N3, D@CRM |
| R08 | Idle cash for 45 days and investment activity down 50% | Customer | saldo terendah 45 hari ≥ Rp500 jt dan aktivitas investasi ≤ -50% | Investment | Medium | 30 | M, B, Bx, Bx2, N1, N2, D |
| R09 | High and rising equity share with a risk-profile gap | Portofolio + grup "Salah satu dari" | ekuitas ≥ 70%, naik ≥ 15 poin/90 hari, (profil kedaluwarsa ATAU melampaui batas) | Retention | High | 30 | M, M2, B, Bx, N1, N2, D |
| R10 | Activity review: a large inflow then a fast outflow | Customer | dana masuk ≥ Rp200 jt, ≥ 80% keluar 72 jam, ≥ 3 transaksi | Retention | High | 30 | M, B, Bx, N1, N2, N3, D |
| R11 | Large maturity and rising obligations | Kepemilikan + kondisi customer | jatuh tempo ≤ 14 hari, ≥ Rp250 jt, kewajiban ≥ +30% | Maturity | High | 30 | M, M2, B, Bx, Bx2, Bx3, N1-N4, D |
| R12 | Open claim and a policy about to end | Polis + blok kasus | berakhir ≤ 30 hari, belum diperpanjang, klaim belum selesai ≥ 7 hari (satu kasus) | Maturity | High | 30 | M, B, Bx, N1-N4, D |
| R13 | Goal shortfall and a linked maturity | Goal + blok kepemilikan | kekurangan ≥ Rp300 jt, produk tertaut ≤ 21 hari menutup ≥ 30% (satu produk) | Investment | Medium | 30 | M, B, N1-N4, D |
| R14 | Portfolio behind benchmark, goal behind, low cash | Goal + blok portofolio | selisih progres ≤ -15 poin; portofolio tertaut ≤ -3 poin vs benchmark dan kas di bawah minimum (satu portofolio) | Retention | Medium | 30 | M, B, N1-N4, D |
| R15 | Goal late with other warning signs | Goal + kondisi customer | terlambat ≥ 30 hari, (investasi berkala gagal ATAU keluhan belum selesai), ≥ 2 kategori peringatan | Retention | Medium | 30 | M, M2, B, Bx, N1-N3, D@CRM |
| R16 | Activity review: a burst against the usual pattern | Customer | ≥ 10 transaksi/24 jam, ≥ 3x rata-rata 30 hari sebelumnya, total > Rp100 jt (baseline ≥ 14 hari dijaga fitur) | Retention | Medium | 30 | M, B, B2, Bx, Bx2, N1, N2, D |
| R17 | Change in the composition of the portfolio | Customer | nilai ≤ -20%, saham ≤ -30%, kas ≥ +50% (30 hari, terkoreksi arus keluar) | Retention | High | 30 | M, B, Bx, N1-N3, D, Dz |
| R18 | Activity review: failed transactions across days and channels | Customer | ≥ 5 gagal/7 hari, ≥ 3 hari, ≥ 2 kanal (tanpa pemeliharaan dan retry duplikat) | Retention | Medium | 30 | M, B, Bx, Bx2, N1-N4, D |
| R20 | Goal, maturity, benchmark and liquidity together | Goal + 2 blok + grup "Salah satu dari" | terlambat ≥ 45 hari; produk ≤ 21 hari tanpa instruksi; portofolio < benchmark; (kas portofolio rendah ATAU kewajiban > kas) | Maturity | High | **14** | M, M2, B, N1-N4, N6, D, cooldown (N5) |

Label kasus: M cocok, M2 cocok (varian), B batas yang cocok, Bx batas yang tidak cocok, N tidak cocok (sebab berbeda: tiap N melanggar syarat yang berbeda), D data hilang (tidak dapat dievaluasi, bukan nol atau false), `D@CRM` sumber CRM mati, Dz penyebut nol.

## Skenario yang tidak dibuat atau tidak dapat dinyatakan

- **R19** (selisih saldo antar-sumber): pemeriksaan rekonsiliasi, bukan rule opportunity; tidak dibuat.
- Tidak ada skenario lain yang tertahan: kesembilan belas rule memakai kemampuan yang sudah ada (tanpa tambahan evaluator atau model).

## Catatan

- **Tinjauan aktivitas.** R05, R10, R16, R18 berlabel "tinjauan aktivitas" pada nama, Why?, dan deskripsi (deskripsi menyebut bukan pernyataan fraud; nama dan Why? tidak memakai kata fraud).
- **Sumber asuransi menua.** Polis membaca sumber opsional "Sistem asuransi" (Data & Integration, baris keenam). Seperti lima sumber lain defaultnya dimuat sehari sebelum tanggal demo pertama dengan ambang 2 hari: setelah demo maju 3 hari tanpa "Muat sekarang", R03 dan R12 menjadi "tidak dapat dievaluasi: kedaluwarsa".
- **Data demo.** R11 memakai kepemilikan HX-0201..HX-0211 (customer CUS-0141..CUS-0150) dan R01/R05/R08/R10/R16/R17/R18 memakai customer aktivitas CUS-0101 dan sesudahnya; customer-customer itu tidak ada di 19 customer seed, jadi di aplikasi (19 customer) paket ini mencerminkan data demo entitas pada customer seed saja. Bukti per rule memakai anchor lengkap di tes.
- **Rule dimuat sebagai draft** dan mengikuti versi, diff, dan event log seperti rule biasa; tidak ada publish dan tidak ada run otomatis.
