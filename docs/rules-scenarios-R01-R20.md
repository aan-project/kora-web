# Spesifikasi R01–R20 (kondisi, ambang, kasus uji)

Sumber: berkas `Kora_R01_R20_Scenario_Spec.md` dari owner (2026-10-29), disalin apa adanya sebagai acuan. Dipakai oleh: tahap 1b (data demo bertag R01..R20), P6b (fitur customer/transaksi), tahap 2-3 dan Rule pack. Ambang berasal dari daftar owner; nilai yang diisi (default yang disetujui) ditandai ◇. Semua tanggal relatif terhadap TODAY demo (2026-10-03). Semua data sintetis.

Keterangan kolom **Data**: **E** = dapat dibuat dari entitas P6c (tahap 1b), **P** = menunggu fitur/data transaksi P6b, **X** = di luar rule opportunity.
Setiap skenario diuji dengan: **M** cocok, **N1/N2** tidak cocok dengan sebab berbeda, **B** batas, **D** data hilang (bila relevan). Untuk skenario berstatus P, tahap 1b hanya mendaftar kebutuhan data (tidak membuat data transaksi baru).

Konvensi: cooldown 30 hari kecuali R20 = 14 hari ◇. Jenis opportunity: Investment, Inactivity, Maturity, Retention, Campaign (dipetakan ke yang paling dekat, sisanya Retention ◇).

Catatan implementasi tahap 1b: butir 4 perintah tahap 1b menyebut skenario 1-4 dan 8-9 sebagai terwakili entitas, sedangkan tabel di bawah menandai R01 dan R08 sebagai P (butuh saldo minimum dan riwayat transaksi). Yang dipakai adalah tabel ini. Label kasus pada data demo: M, N1..N6, B (batas yang cocok), Bx (batas yang tidak cocok), D (data hilang), `D@CRM` (rekaman yang sama dibaca dengan sumber CRM mati).

---

| ID | Judul | Cakupan | Data |
|---|---|---|---|
| R01 | Idle funds ≥ Rp50 jt selama 90 hari | Customer | P |
| R02 | Return reksa dana saham ≤ -2% (30 hari) | Product holding | E |
| R03 | Asuransi gadget berakhir ≤ 30 hari, belum diperpanjang | Policy | E |
| R04 | Target investasi terlambat ≥ 60 hari | Goal | E |
| R05 | >10 transaksi dalam 24 jam, total > Rp100 jt | Customer | P |
| R06 | Investasi berkala gagal 2x berturut-turut karena saldo kurang | Recurring instruction | E |
| R07 | ≥3 keluhan/30 hari, ≥2 kategori sama | Customer | E |
| R08 | Idle ≥ Rp500 jt 45 hari + aktivitas investasi turun ≥ 50% | Customer | P |
| R09 | Ekuitas ≥ 70%, naik ≥ 15 poin/90 hari, dan (profil risiko kedaluwarsa ATAU melampaui batas) | Portfolio | E |
| R10 | Dana masuk ≥ Rp200 jt lalu ≥ 80% keluar dalam 72 jam, ≥ 3 transaksi | Customer | P |
| R11 | Jatuh tempo ≥ Rp250 jt dalam 14 hari + kewajiban naik ≥ 30% | Product holding | P |
| R12 | Klaim belum selesai ≥ 7 hari + polis berakhir ≤ 30 hari + belum diperpanjang | Policy (+ Case) | E |
| R13 | Kekurangan dana goal ≥ Rp300 jt + produk tertaut jatuh tempo ≤ 21 hari + pencairan menutup ≥ 30% | Goal (+ Holding) | E |
| R14 | Portofolio < benchmark ≥ 3 poin/90 hari + goal tertinggal ≥ 15 poin + kas di bawah minimum | Goal (+ Portfolio) | E |
| R15 | Goal terlambat ≥ 30 hari + (investasi berkala gagal ATAU keluhan belum selesai) + ≥ 2 kategori peringatan | Goal + fitur customer | E |
| R16 | ≥10 transaksi/24 jam, ≥ 3x rata-rata harian 30 hari sebelumnya, nilai > Rp100 jt ◇ | Customer | P |
| R17 | Portofolio -20%, saham -30%, kas +50% (30 hari, terkoreksi arus keluar) | Portfolio | P |
| R18 | ≥5 transaksi gagal/7 hari, ≥3 hari berbeda, ≥2 kanal, tanpa pemeliharaan dan duplikat retry | Customer | P |
| R19 | Selisih saldo > 5% antar-sumber | (kualitas data) | X |
| R20 | Komposit goal terlambat ≥45 hari, produk tertaut jatuh tempo ≤21 hari, portofolio < benchmark 90 hari, (kas rendah ATAU kewajiban > kas), bukan bila ada instruksi penyelesaian; cooldown 14 hari | Goal (+ Holding + Portfolio) | E |

---

## Detail per skenario

### R01 — Idle funds ≥ Rp50 jt selama 90 hari (Customer, P)
- Kondisi: `cash_balance_min_90d ≥ 50.000.000` DAN `invest_txn_count_90d = 0` (tidak ada aktivitas investasi/pembelian produk dalam 90 hari). Opportunity: Investment.
- M: min saldo 90 hari Rp80 jt, tanpa pembelian. N1: saldo turun ke Rp30 jt di hari ke-40. N2: ada pembelian reksa dana hari ke-20. B: min saldo tepat Rp50.000.000 (cocok), Rp49.999.999 (tidak). D: riwayat saldo < 90 hari => tidak dapat dievaluasi.

### R02 — Return reksa dana saham ≤ -2% (Product holding, E) ◇ definisi
- Kondisi: `asset_class = reksa dana saham` DAN `holding_return_30d_pct ≤ -2,0`. Opportunity: Retention.
- M: -3,5%. N1: -1,9%. N2: return +1% atau aset obligasi -5% (kelas aset salah). B: tepat -2,0% (cocok). D: return tidak dipasok => tidak dapat dievaluasi.

### R03 — Asuransi gadget berakhir ≤ 30 hari (Policy, E)
- Kondisi: `type = gadget` DAN `status = aktif` DAN `days_to_expiry ≤ 30` DAN `renewal_confirmed = false`. Opportunity: Maturity.
- M: berakhir 20 hari, belum diperpanjang. N1: berakhir 45 hari. N2: berakhir 20 hari tapi perpanjangan dikonfirmasi. B: tepat 30 hari (cocok), 31 hari (tidak). N3: jenis polis jiwa (tidak cocok jenis). D: tanggal berakhir hilang => tidak dapat dievaluasi.

### R04 — Target investasi terlambat ≥ 60 hari (Goal, E)
- Kondisi: `is_active = true` DAN `days_behind_schedule ≥ 60`. Opportunity: Investment.
- M: 75 hari. N1: 40 hari. N2: terlambat 90 hari tapi goal dibatalkan. B: 60 hari (cocok), 59 (tidak). D: jadwal/target tidak ada => tidak dapat dievaluasi. Customer dengan dua goal, hanya satu memenuhi => satu sinyal.

### R05 — >10 transaksi dalam 24 jam, total > Rp100 jt (Customer, P) — label "tinjauan aktivitas"
- Kondisi: `txn_count_24h > 10` DAN `txn_sum_24h > 100.000.000`. Opportunity: Retention.
- M: 14 transaksi, Rp150 jt. N1: 14 transaksi, Rp40 jt. N2: 6 transaksi, Rp300 jt. B: tepat 10 transaksi (tidak, karena ">"), 11 (cocok); jumlah tepat Rp100 jt (tidak). D: data transaksi 24 jam tidak tersedia => tidak dapat dievaluasi.

### R06 — Investasi berkala gagal 2x berturut-turut karena saldo kurang (Recurring instruction, E)
- Kondisi: `status = aktif` DAN `consecutive_failed_insufficient_funds ≥ 2`. Opportunity: Retention.
- M: dua kegagalan berurutan, alasan saldo kurang. N1: satu kegagalan. N2: dua kegagalan alasan teknis. N3: instruksi dijeda. B: tepat 2 berturut-turut (cocok); gagal-berhasil-gagal (tidak). D: riwayat eksekusi tidak tersedia => tidak dapat dievaluasi.

### R07 — ≥3 keluhan/30 hari, ≥2 kategori sama (Customer, E)
- Kondisi: `complaints_30d ≥ 3` DAN `max_same_category_complaints_30d ≥ 2`. Opportunity: Retention.
- M: 4 keluhan, 2 kategori sama. N1: 2 keluhan. N2: 3 keluhan, semua kategori berbeda. N3: kasus bertipe klaim tidak dihitung. B: tepat 3 keluhan dengan 2 kategori sama (cocok); keluhan hari ke-30 vs 31. D: data kasus tidak tersedia (sumber CRM) => tidak dapat dievaluasi.

### R08 — Idle ≥ Rp500 jt 45 hari + aktivitas investasi turun ≥ 50% (Customer, P)
- Kondisi: `cash_balance_min_45d ≥ 500.000.000` DAN `invest_txn_change_pct_60d ≤ -50`. Opportunity: Investment.
- M: min saldo Rp700 jt, aktivitas turun 70%. N1: saldo turun di bawah Rp500 jt hari ke-20. N2: aktivitas naik. B: -50,0% (cocok), -49,9% (tidak). D: transaksi periode pembanding tidak ada => tidak dapat dievaluasi (bukan nol).

### R09 — Ekuitas tinggi dan meningkat, profil risiko kedaluwarsa atau melampaui batas (Portfolio, E)
- Kondisi: `equity_pct ≥ 70` DAN `equity_pct_change_pts_90d ≥ 15` DAN (`risk_profile_expired = true` ATAU `exceeds_policy_limit = true`). Opportunity: Retention.
- M: 75%, +20 poin, profil kedaluwarsa. M2: sama tetapi profil berlaku dan melampaui batas. N1: 75% tetapi naik 5 poin. N2: kedua kondisi D/E salah. B: 70,0% dan +15,0 poin (cocok); 69,9% (tidak). D: snapshot 90 hari tidak ada => tidak dapat dievaluasi.

### R10 — Dana masuk besar lalu keluar cepat (Customer, P) — label "tinjauan aktivitas"
- Kondisi: transfer masuk terbesar 30 hari ≥ Rp200 jt DAN `outflow_ratio_72h ≥ 0,8` DAN `outflow_count_72h ≥ 3`. Opportunity: Retention.
- M: masuk Rp300 jt, keluar Rp260 jt dalam 3 transaksi. N1: keluar hanya 40%. N2: keluar 90% dalam satu transaksi. B: rasio tepat 0,80 dan 3 transaksi (cocok). D: data transfer tidak lengkap => tidak dapat dievaluasi.

### R11 — Jatuh tempo besar dan kewajiban naik (Product holding, P)
- Kondisi: `days_to_maturity ≤ 14` DAN `maturity_amount ≥ 250.000.000` DAN `obligations_change_pct_vs_3_period_avg ≥ 30`. Opportunity: Maturity.
- M: jatuh tempo 10 hari, Rp300 jt, kewajiban +40%. N1: jatuh tempo 30 hari. N2: Rp100 jt. N3: kewajiban +10%. B: tepat 14 hari dan Rp250 jt dan +30% (cocok). D: riwayat kewajiban tidak tersedia => tidak dapat dievaluasi. Beberapa produk berbeda tanggal: hanya yang memenuhi menjadi sinyal.

### R12 — Klaim belum selesai + polis segera berakhir (Policy + Case, E)
- Kondisi: polis `days_to_expiry ≤ 30` DAN `renewal_confirmed = false` DAN ada kasus tertaut `type = claim` dengan `is_unresolved = true` DAN `age_days ≥ 7` (kondisi kasus harus benar pada SATU kasus yang sama). Opportunity: Maturity.
- M: polis 15 hari, klaim terbuka 10 hari. N1: klaim terbuka 3 hari. N2: klaim selesai. N3: perpanjangan dikonfirmasi. N4: kasus tidak tertaut polis (relasi none). B: umur 7 hari (cocok), 6 (tidak); polis 30 hari (cocok). D: data kasus tidak tersedia => tidak dapat dievaluasi (bukan "tidak ada klaim").

### R13 — Kekurangan dana goal + produk tertaut jatuh tempo (Goal + Holding, E)
- Kondisi: `funding_gap_amount ≥ 300.000.000` DAN ada produk tertaut ke goal itu dengan `days_to_maturity ≤ 21` DAN `coverage_of_goal_gap_pct ≥ 30` (kondisi produk pada SATU produk yang sama). Opportunity: Investment.
- M: gap Rp400 jt, produk tertaut jatuh tempo 15 hari, pencairan Rp150 jt (37,5%). N1: produk jatuh tempo milik goal lain. N2: pencairan Rp80 jt (20%). N3: goal terdanai penuh. N4: produk jatuh tempo 40 hari. B: gap tepat Rp300 jt, tepat 21 hari, tepat 30% (cocok). D: relasi produk-goal tidak tersedia => tidak dapat dievaluasi.

### R14 — Portofolio tertinggal benchmark + goal tertinggal + kas di bawah minimum (Goal + Portfolio, E)
- Kondisi: `return_vs_benchmark_90d_pts ≤ -3` (portofolio tertaut) DAN `progress_gap_pts ≤ -15` (goal) DAN `cash_reserve_below_minimum = true`. Opportunity: Retention.
- M: -4 poin, -20 poin, kas di bawah minimum. N1: portofolio di atas benchmark. N2: goal sesuai jadwal. N3: kas cukup. N4: goal A tertinggal tetapi portofolio B (bukan tertaut) tertinggal benchmark. B: -3,0 dan -15,0 (cocok). D: benchmark hilang => tidak dapat dievaluasi.

### R15 — Goal terlambat + masalah tambahan + ≥2 kategori (Goal + fitur customer, E)
- Kondisi: `days_behind_schedule ≥ 30` DAN (`has_recurring_failure_30d = true` ATAU `unresolved_complaints_count ≥ 1`) DAN `warning_category_count ≥ 2` (kategori eksplisit: goal terlambat, investasi berkala gagal, keluhan belum selesai). Opportunity: Retention. Bukan kesimpulan kesulitan keuangan.
- M: goal terlambat 40 hari + investasi berkala gagal. M2: goal terlambat + keluhan terbuka. N1: hanya goal terlambat. N2: goal terlambat 20 hari + keluhan. N3: tidak ada masalah tambahan. B: 30 hari (cocok), 29 (tidak). D: sumber salah satu kategori tidak tersedia dan itu menentukan apakah ambang terpenuhi => tidak dapat dievaluasi.

### R16 — Lonjakan transaksi vs pola historis (Customer, P) — label "tinjauan aktivitas"
- Kondisi: `txn_count_24h ≥ 10` DAN `txn_count_24h ≥ 3 x txn_avg_daily_30d_prior` DAN `txn_sum_24h > 100.000.000` ◇ DAN baseline memiliki ≥ 14 dari 30 hari data. Opportunity: Retention.
- M: 15 transaksi, rata-rata 4, Rp200 jt. N1: 12 transaksi, rata-rata 10. N2: 3x baseline tetapi nilai Rp30 jt. N3: baseline hanya 8 hari. B: tepat 3,0x dan tepat 10 (cocok). D: baseline kurang => tidak dapat dievaluasi.

### R17 — Perubahan komposisi portofolio (Portfolio, P)
- Kondisi: `value_change_pct_30d_adj(total) ≤ -20` DAN `value_change_pct_30d_adj(saham) ≤ -30` DAN `value_change_pct_30d_adj(kas) ≥ 50`, terkoreksi arus keluar bersih (penarikan dan hasil jatuh tempo). Opportunity: Retention.
- M: total -25%, saham -40%, kas +60%, tanpa arus keluar. N1: kas naik dalam nilai tetapi persen < 50. N2: penurunan seluruhnya karena penarikan (setelah koreksi tidak cocok). N3: saham -10%. B: tepat -20,0 / -30,0 / +50,0 (cocok). D: snapshot 30 hari tidak ada; kas awal 0 => penyebut nol tidak dihitung (tidak dapat dievaluasi).

### R18 — Kegagalan transaksi berulang di berbagai kanal (Customer, P) — label "tinjauan aktivitas"
- Kondisi: `failed_txn_count_7d_net ≥ 5` DAN `failed_distinct_days_7d ≥ 3` DAN `failed_distinct_channels_7d ≥ 2` (net = tanpa duplikat retry dan jendela pemeliharaan/insiden). Opportunity: Retention.
- M: 6 gagal, 4 hari, 2 kanal. N1: 6 gagal satu hari. N2: 6 gagal satu kanal. N3: seluruhnya dalam jendela pemeliharaan. N4: 5 gagal tetapi 3 adalah retry duplikat (net 2). B: tepat 5, 3 hari, 2 kanal (cocok). D: riwayat transaksi tidak lengkap => tidak dapat dievaluasi.

### R19 — Selisih saldo antar-sumber > 5% (kualitas data, X)
- Tidak dibuat sebagai rule opportunity. Dikerjakan terpisah sebagai pemeriksaan rekonsiliasi di Data & Integration (temuan untuk Admin). Tahap 1b: hanya catat kebutuhan data (saldo per sumber, tanggal pembaruan).

### R20 — Komposit goal, jatuh tempo, benchmark, likuiditas (Goal + Holding + Portfolio, E)
- Kondisi: `days_behind_schedule ≥ 45` DAN ada produk tertaut dengan `days_to_maturity ≤ 21` DAN portofolio tertaut `return_vs_benchmark_90d_pts < 0` DAN (`cash_reserve_below_minimum = true` ATAU `obligations_due_30d > cash_available`) DAN TIDAK `has_valid_instruction`; cooldown 14 hari. Opportunity: Maturity.
- M: semua terpenuhi pada goal, produk, portofolio tertaut yang sama. N1: produk jatuh tempo milik goal lain. N2: portofolio di atas benchmark. N3: E dan F sama-sama salah. N4: instruksi penyelesaian sudah ada. N5: sinyal sama dalam 14 hari terakhir (cooldown). N6: beberapa goal dan produk, hanya satu kombinasi tertaut yang memenuhi. B: tepat 45 hari dan 21 hari (cocok). D: satu entitas tertaut hilang datanya => tidak dapat dievaluasi.
  (`obligations_due_30d` dan `cash_available`: bila belum ada di entitas, dicatat sebagai kebutuhan data menunggu P6b.)
