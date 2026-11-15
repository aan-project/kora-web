# Fitur turunan: katalog terpadu, NOT, field-vs-field (P6b) dan fitur Blok A

## Katalog terpadu (P6b, aturan FT-01 sampai FT-09)

Keputusan owner 2026-10-29, P6b. Satu daftar tetap, `src/domain/features/catalog.ts` (`FEATURES`), yang **mereferensikan** fungsi yang sudah ada (`ENT_FEATURES` dari tahap 1 dan 1b, `ACT_FEATURES` dari tahap 1c) dan menambah fitur dasar (`base.ts`) hanya bila belum ada padanannya. Tidak ada rumus bebas dan tidak ada parameter: durasi atau streak dinyatakan sebagai minimum atau maksimum atas jendela (mis. `cash_balance_min_45d`). Setiap fitur memuat: `id`, label EN/ID, tipe (`num`, `pct`, `pts`, `days`, `count`, `bool`, `amount`, `ratio`), fungsi dasar (`count`, `sum`, `avg`, `min`, `max`, `pct_change`, `pt_change`, `distinct_days`, `days_since`, `flag`, `ratio`, `value`), jendela, syarat data (cakupan riwayat), tingkat (`customer` atau `entity`), sumber status P4 yang mengontrol, dan kategori. Tes meta memastikan setiap fitur `ENT_FEATURES` dan `ACT_FEATURES` terdaftar tepat sekali dan tidak ada id ganda (`[FT-01]`).

Fitur dasar yang ditambah (13), dan yang **tidak** ditambah karena padanannya sudah ada: min saldo 45 hari (`cash_balance_min_45d`), pembelian investasi 90 hari (`invest_txn_count_90d`), transaksi gagal 7 hari (`failed_txn_count_7d_net`, neto dari retry dan pemeliharaan).

| Fitur dasar baru | Aturan |
|---|---|
| `txn_count_30d`, `txn_count_60d`, `txn_count_prev_60d` | transaksi selesai dan bukan reversal pada jendela (30 / 60 hari, dan 60 hari sebelumnya); transaksi harus dilaporkan sejak awal jendela (kurang = `history`) |
| `txn_count_change_pct_60d` | (60 hari - 60 hari sebelumnya) / sebelumnya x 100; sebelumnya nol = `zero` |
| `invest_txn_count_30d` | pembelian investasi 30 hari |
| `days_since_last_invest_purchase` | hari sejak pembelian terakhir; tanpa pembelian dalam riwayat = `none` (bukan angka) |
| `cash_balance_min_30d`, `cash_balance_avg_30d`, `cash_balance_avg_45d` | minimum atau rata-rata saldo harian; harus ada saldo untuk tiap hari jendela |
| `aum_change_pct_30d`, `aum_change_pct_90d` | perubahan nilai customer (jumlah kelas aset) terhadap snapshot terbaru bertanggal paling lambat N hari lalu dan tidak lebih tua dari 30 hari lagi; snapshot hari ini wajib |
| `customer_equity_pct`, `customer_equity_pct_change_pts_90d` | porsi ekuitas dari snapshot hari ini, dan perubahannya dalam poin terhadap snapshot 90 hari lalu |

### Fitur tingkat customer: tersedia di editor (38)

Satu nilai per customer (FT-09). Tampil di editor sebagai field dalam grup "Derived" dengan Badge kategori, hanya bila paket entitas aktif (FT-03).

| id | EN | ID | tipe | fungsi | jendela | syarat data | tingkat | sumber P4 | asal |
|---|---|---|---|---|---|---|---|---|---|
| `complaints_30d` | Complaints in the last 30 days | Keluhan dalam 30 hari terakhir | count | count | 30 days | the cases of the customer (CRM) | customer | CRM | ent |
| `max_same_category_complaints_30d` | Most complaints of one category, 30 days | Keluhan terbanyak dalam satu kategori, 30 hari | count | max | 30 days | the complaints of the customer with their normalised category (CRM) | customer | CRM | ent |
| `unresolved_complaints_count` | Unresolved complaints | Keluhan belum selesai | count | count | - | the cases of the customer (CRM) | customer | CRM | ent |
| `has_recurring_failure_30d` | A recurring instruction failed in the last 30 days | Investasi berkala gagal dalam 30 hari terakhir | bool | flag | 30 days | the recurring instructions of the customer and their history (WMS) | customer | WMS | ent |
| `warning_category_count` | Warning categories present | Jumlah kategori peringatan | count | count | 30 days | the goals (WMS), the recurring instructions (WMS) and the cases (CRM) of the customer; each category names its source | customer | WMS | ent |
| `cash_balance_min_90d` | Lowest cash balance, 90 days | Saldo kas terendah, 90 hari | amount | min | 90 days | a balance for every one of the 90 days | customer | Core Banking | act |
| `cash_balance_min_45d` | Lowest cash balance, 45 days | Saldo kas terendah, 45 hari | amount | min | 45 days | a balance for every one of the 45 days | customer | Core Banking | act |
| `cash_available` | Cash available today | Kas tersedia hari ini | amount | value | - | the balance of the demo date | customer | Core Banking | act |
| `invest_txn_count_90d` | Investment purchases, 90 days | Pembelian investasi, 90 hari | count | count | 90 days | transactions reported for the 90 days | customer | Transaction System | act |
| `invest_txn_change_pct_60d` | Change of the amount invested, 60 days against the 60 before (%) | Perubahan nilai investasi, 60 hari terhadap 60 hari sebelumnya (%) | pct | pct_change | 120 days | transactions reported for 120 days; the earlier 60 days must have an amount | customer | Transaction System | act |
| `txn_count_24h` | Transactions in the last 24 hours | Transaksi dalam 24 jam terakhir | count | count | 24 hours | transactions reported for the demo date | customer | Transaction System | act |
| `txn_sum_24h` | Transaction value in the last 24 hours | Nilai transaksi dalam 24 jam terakhir | amount | sum | 24 hours | transactions reported for the demo date | customer | Transaction System | act |
| `txn_avg_daily_30d_prior` | Average transactions per day, the 30 days before | Rata-rata transaksi per hari, 30 hari sebelumnya | count | avg | 30 days | at least 14 of the 30 days reported | customer | Transaction System | act |
| `txn_velocity_ratio_24h` | Transactions in 24 hours against the daily average (times) | Transaksi 24 jam terhadap rata-rata harian (kali) | ratio | ratio | 30 days | the 24-hour count and a baseline of at least 14 days | customer | Transaction System | act |
| `largest_inflow_30d` | Largest transfer in, 30 days | Transfer masuk terbesar, 30 hari | amount | max | 30 days | transactions reported for 30 days | customer | Transaction System | act |
| `outflow_ratio_72h` | Transfers out in 72 hours as a share of the largest inflow | Transfer keluar 72 jam terhadap transfer masuk terbesar | ratio | ratio | 72 hours | transactions reported for 30 days and an inflow in them | customer | Transaction System | act |
| `outflow_count_72h` | Transfers out in the 72 hours after the largest inflow | Transfer keluar dalam 72 jam setelah transfer masuk terbesar | count | count | 72 hours | transactions reported for 30 days and an inflow in them | customer | Transaction System | act |
| `obligations_change_pct_vs_3_period_avg` | Obligations paid, 30 days against the average of 3 earlier periods (%) | Kewajiban dibayar, 30 hari terhadap rata-rata 3 periode sebelumnya (%) | pct | pct_change | 120 days | the obligations history of 120 days | customer | Core Banking | act |
| `obligations_due_30d` | Obligations due in the next 30 days | Kewajiban jatuh tempo 30 hari ke depan | amount | sum | 30 days | the schedule of the obligations | customer | Core Banking | act |
| `value_change_pct_30d_adj_total` | Portfolio value change, 30 days, net of outflows (%) | Perubahan nilai portofolio, 30 hari, terkoreksi arus keluar (%) | pct | pct_change | 30 days | a snapshot of 30 days ago and of today, and the outflows between them | customer | WMS | act |
| `value_change_pct_30d_adj_equity` | Equity value change, 30 days, net of outflows (%) | Perubahan nilai saham, 30 hari, terkoreksi arus keluar (%) | pct | pct_change | 30 days | a snapshot of 30 days ago and of today, and the outflows between them | customer | WMS | act |
| `value_change_pct_30d_adj_cash` | Cash value change, 30 days, net of outflows (%) | Perubahan nilai kas, 30 hari, terkoreksi arus keluar (%) | pct | pct_change | 30 days | a snapshot of 30 days ago and of today, and the outflows between them | customer | WMS | act |
| `failed_txn_count_7d_net` | Failed transactions, 7 days, net of retries and maintenance | Transaksi gagal, 7 hari, tanpa retry dan pemeliharaan | count | count | 7 days | transactions reported for 7 days and the maintenance calendar | customer | Transaction System | act |
| `failed_distinct_days_7d` | Days with a failed transaction, 7 days (net) | Hari dengan transaksi gagal, 7 hari (neto) | count | distinct_days | 7 days | transactions reported for 7 days and the maintenance calendar | customer | Transaction System | act |
| `failed_distinct_channels_7d` | Channels with a failed transaction, 7 days (net) | Kanal dengan transaksi gagal, 7 hari (neto) | count | count | 7 days | transactions reported for 7 days and the maintenance calendar | customer | Transaction System | act |
| `txn_count_30d` | Transactions, 30 days | Transaksi, 30 hari | count | count | 30 days | transactions reported for 30 days | customer | Transaction System | base |
| `txn_count_60d` | Transactions, 60 days | Transaksi, 60 hari | count | count | 60 days | transactions reported for 60 days | customer | Transaction System | base |
| `txn_count_prev_60d` | Transactions, the 60 days before | Transaksi, 60 hari sebelumnya | count | count | 120 days | transactions reported for 120 days | customer | Transaction System | base |
| `txn_count_change_pct_60d` | Change of the transaction count, 60 days against the 60 before (%) | Perubahan jumlah transaksi, 60 hari terhadap 60 hari sebelumnya (%) | pct | pct_change | 120 days | transactions reported for 120 days; the earlier 60 days must have a transaction | customer | Transaction System | base |
| `invest_txn_count_30d` | Investment purchases, 30 days | Pembelian investasi, 30 hari | count | count | 30 days | transactions reported for 30 days | customer | Transaction System | base |
| `days_since_last_invest_purchase` | Days since the last investment purchase | Hari sejak pembelian investasi terakhir | days | days_since | the history | a transaction history; none in it is not a number | customer | Transaction System | base |
| `cash_balance_min_30d` | Lowest cash balance, 30 days | Saldo kas terendah, 30 hari | amount | min | 30 days | a balance for every one of the 30 days | customer | Core Banking | base |
| `cash_balance_avg_30d` | Average cash balance, 30 days | Rata-rata saldo kas, 30 hari | amount | avg | 30 days | a balance for every one of the 30 days | customer | Core Banking | base |
| `cash_balance_avg_45d` | Average cash balance, 45 days | Rata-rata saldo kas, 45 hari | amount | avg | 45 days | a balance for every one of the 45 days | customer | Core Banking | base |
| `aum_change_pct_30d` | Change of the value of the customer, 30 days (%) | Perubahan nilai customer, 30 hari (%) | pct | pct_change | 30 days | a value snapshot of 30 days ago (at most 30 days older) and of today | customer | WMS | base |
| `aum_change_pct_90d` | Change of the value of the customer, 90 days (%) | Perubahan nilai customer, 90 hari (%) | pct | pct_change | 90 days | a value snapshot of 90 days ago (at most 30 days older) and of today | customer | WMS | base |
| `customer_equity_pct` | Equity share of the customer (%) | Porsi ekuitas customer (%) | pct | ratio | - | the value snapshot of today by asset class | customer | WMS | base |
| `customer_equity_pct_change_pts_90d` | Equity share change, 90 days (points) | Perubahan porsi ekuitas, 90 hari (poin) | pts | pt_change | 90 days | the value snapshot of 90 days ago (at most 30 days older) and of today by asset class | customer | WMS | base |

### Fitur tingkat entitas (27): dibaca di scope dan blok relasi sejak tahap 2

Tetap **bukan** field customer (FT-09). Sejak P6c tahap 2 (PE-01 s.d. PE-13) fitur ini, dan atribut tiap jenis entitas, adalah kondisi pada scope atau blok relasi sebuah rule; lihat bagian "P6c tahap 2" di bawah.

| id | EN | ID | tipe | fungsi | jendela | syarat data | tingkat | sumber P4 | asal |
|---|---|---|---|---|---|---|---|---|---|
| `days_behind_schedule` | Days behind schedule | Hari tertinggal dari jadwal | days | days_since | - | start date, target date, target and funded amounts | goals | WMS | ent |
| `progress_gap_pts` | Progress gap (points, negative = behind) | Selisih progres (poin, negatif = tertinggal) | pts | pt_change | - | start date, target date, target and funded amounts | goals | WMS | ent |
| `funding_gap_amount` | Funding gap | Kekurangan dana | amount | value | - | target and funded amounts | goals | WMS | ent |
| `funding_gap_pct` | Funding gap (% of target) | Kekurangan dana (% dari target) | pct | ratio | - | target and funded amounts | goals | WMS | ent |
| `days_to_target` | Days to the target date | Hari menuju tanggal target | days | days_since | - | target date | goals | WMS | ent |
| `is_active` | Goal is active | Goal aktif | bool | flag | - | status | goals | WMS | ent |
| `return_vs_benchmark_90d_pts` | Return vs benchmark, 90 days (points) | Return terhadap benchmark, 90 hari (poin) | pts | pt_change | 90 days | the 90-day return of the portfolio and of its benchmark, and the link to the benchmark | portfolios | WMS | ent |
| `equity_pct` | Equity share (%) | Porsi ekuitas (%) | pct | ratio | - | the allocation by asset class | portfolios | WMS | ent |
| `equity_pct_change_pts_90d` | Equity share change, 90 days (points) | Perubahan porsi ekuitas, 90 hari (poin) | pts | pt_change | 90 days (a snapshot of that age, at most 30 days older) | the allocation now and a snapshot of 90 days ago | portfolios | WMS | ent |
| `risk_level_change_90d` | Risk level change, 90 days | Perubahan level risiko, 90 hari | num | pt_change | 90 days (a snapshot of that age, at most 30 days older) | the risk level now and a snapshot of 90 days ago | portfolios | WMS | ent |
| `exceeds_policy_limit` | Equity share exceeds the policy limit | Porsi ekuitas melampaui batas kebijakan | bool | flag | - | the allocation and the equity limit of the portfolio policy | portfolios | WMS | ent |
| `cash_reserve_below_minimum` | Cash reserve below the minimum | Cadangan kas di bawah minimum | bool | flag | - | the value and the cash share of the portfolio, and its minimum cash reserve | portfolios | WMS | ent |
| `risk_profile_expired` | Risk profile expired | Profil risiko kedaluwarsa | bool | flag | - | the date the risk profile is valid until | portfolios | WMS | ent |
| `days_to_maturity` | Days to maturity | Hari menuju jatuh tempo | days | days_since | - | maturity date | holdings | WMS | ent |
| `maturity_amount` | Maturity amount | Nilai jatuh tempo | amount | value | - | maturity amount | holdings | WMS | ent |
| `has_valid_instruction` | Has a valid maturity instruction | Punya instruksi jatuh tempo yang valid | bool | flag | - | maturity date and the maturity instruction | holdings | WMS | ent |
| `coverage_of_goal_gap_pct` | Maturity proceeds as % of the goal shortfall | Hasil jatuh tempo terhadap kekurangan goal (%) | pct | ratio | - | maturity amount, the link to the goal and its shortfall | holdings | WMS | ent |
| `holding_return_30d_pct` | Holding return, 30 days (%) | Return produk, 30 hari (%) | pct | value | 30 days | the 30-day return the source supplies (not available when it does not) | holdings | WMS | ent |
| `consecutive_failed_executions` | Failed executions in a row | Eksekusi gagal berturut-turut | count | count | the history | the execution history | instructions | WMS | ent |
| `consecutive_failed_insufficient_funds` | Failed executions in a row for insufficient funds | Eksekusi gagal berturut-turut karena saldo kurang | count | count | the history | the execution history with the reason of each failure | instructions | WMS | ent |
| `next_installment_amount` | Next installment | Cicilan berikutnya | amount | value | - | the installment and the status of an active instruction | instructions | WMS | ent |
| `cash_below_next_installment` | Cash below the next installment | Kas di bawah cicilan berikutnya | bool | flag | - | the cash of the customer (Core Banking) and the installment | instructions | WMS | ent |
| `days_to_expiry` | Days to expiry | Hari menuju berakhir | days | days_since | - | end date | policies | - | ent |
| `renewal_confirmed` | Renewal confirmed | Perpanjangan dikonfirmasi | bool | flag | - | the renewal status or an active replacement policy | policies | - | ent |
| `age_days` | Case age (days) | Umur kasus (hari) | days | days_since | - | opened date (and resolved date for a closed case) | cases | CRM | ent |
| `is_unresolved` | Case is unresolved | Kasus belum selesai | bool | flag | - | status | cases | CRM | ent |
| `sla_breached` | SLA breached | SLA terlampaui | bool | flag | - | opened date and the SLA of the case | cases | CRM | ent |

## Riwayat kurang berarti tidak tersedia (FT-02)

Nilai fitur yang riwayatnya tidak menutup jendela, atau baseline-nya terlalu pendek, atau sumbernya hilang, tidak ada ("tidak tersedia" dengan sebab `history`, `zero`, `none`, `missing`, `source`, `stale`). Kondisi yang membacanya dan rule yang bergantung padanya menjadi "tidak dapat dievaluasi"; baris customer bersebab `history` (badge "History not available"), dihitung di `neHist` (juga masuk `neMiss`) dan dicatat di catatan result drawer. Nol sungguhan adalah nilai. Sumber yang mati membuat fitur tidak ditawarkan di editor dan semua customer "tidak dapat dievaluasi" (DI-03, DI-04). Opsi rule "missing = no match" tidak berlaku di dalam grup yang dinegasikan.

## NOT pada grup (FT-04)

Grup punya bendera `not` (hanya ada bila benar). Tiga nilai: NOT(lulus) = gagal, NOT(gagal) = lulus, NOT(tidak dapat dievaluasi) = tidak dapat dievaluasi. NOT tidak menambah kedalaman (batas 3 tingkat dan 12 kondisi tetap); grup kosong ditolak validasi; bentuk normal memisahkan grup bernegasi dari grup yang sama tanpa negasi; teks rule memakai "NOT (...)". Tombol NOT (Chip) di header grup dan item menu grup hanya muncul bila paket aktif atau grup sudah bernegasi.

## Field-vs-field (FT-05)

Nilai kondisi numerik dapat berupa acuan `ref: { f, k }` ke field atau fitur numerik sejenis dengan pengali `k` (bilangan > 0; kosong = 1). Operator: `gt`, `gte`, `lt`, `lte`, `eq`. Kesejenisan: jumlah uang dengan jumlah uang, persen dengan persen, hari dengan hari, hitungan dengan hitungan. Ditolak validasi: acuan tak dikenal atau tipe tak cocok (`sr.v.ref`), pengali 0, negatif, atau bukan angka (`sr.v.refk`), field yang sama di kedua sisi (`sr.v.refself`), rentang (`sr.v.refop`), field non-numerik. Sisi tanpa nilai membuat kondisi "tidak dapat dievaluasi" dengan sebab sisi itu. Perbandingan dibulatkan ke rupiah (9 desimal). Tidak ada aritmetika selain pengali. Sakelar "Value / Field" muncul hanya bila paket aktif atau kondisi sudah berupa acuan.

Angka negatif: fitur yang mengukur perubahan (`pct`, `pts`) dapat dibandingkan dengan angka negatif ("turun 50% atau lebih" = `<= -50`); 13 field kanonik tetap menolaknya.

## Versi skema dan versi rule (FT-06)

`SR_SCHEMA` naik dari 2 ke 3 (2 menambah blok rekomendasi `rc`, 3 menambah `not`, `ref`, dan fitur turunan). Rule versi lama dimigrasi oleh `srMig`, tetap sah, dan hasilnya tidak berubah (tidak ada kunci baru yang ditambahkan pada rule yang tidak memakainya; `not` yang bukan `true` dan `ref` yang rusak dibuang). Negasi, acuan, dan fitur ada di isi versi rule: disimpan, dibandingkan (Versions diff lewat bentuk normal dan teks rule), dipulihkan, di-rollback, diduplikasi, melalui maker-checker dan working copy `rev`; perubahannya adalah kejadian rule seperti perubahan kondisi lain.

## Evidence (FT-07)

Nilai tiap fitur dan nilai kedua sisi kondisi field-vs-field yang dipakai rule dicatat di fakta signal (`OppSource.F`) dan tampil di result drawer: kolom nilai pada baris customer, "X against Y" pada kondisi acuan, "NOT ·" pada grup negasi, dan sebab "history" bila nilainya tidak ada. Teks "Why?" memakai `{id_fitur}` seperti field biasa.

## Contoh

`cash_balance_min_45d >= Rp 100.000.000` DAN NOT (`aum > 20 x cash_balance_min_45d`): customer dengan saldo harian kurang dari 45 hari "tidak dapat dievaluasi (history)"; customer lain dievaluasi, dan result drawer menampilkan nilai kedua sisi.

## Fitur Blok A dan data aktivitas (tahap 1c)

Keputusan owner 2026-10-29, P6c tahap 1c. Aturan di register: EN-11 (data dan fitur) dan EN-12 (data demo). Kode: `src/domain/entities/activity.ts` (katalog `ACT_FEATURES`), generator `src/domain/entities/activityDemo.ts`. Tes: `tests/unit/entities/entities.p.test.ts`. Skenario: [rules-scenarios-R01-R20.md](rules-scenarios-R01-R20.md). Fitur atas entitas goal dan asuransi ada di katalog lain, `ENT_FEATURES` ([entities-goal-insurance.md](entities-goal-insurance.md)).

Fitur ini **belum** dapat dipilih di editor rule dan belum dibaca evaluator (tahap 2 dan 3); data aktivitas belum dipasok ke aplikasi. Semuanya fungsi murni dan deterministik atas tanggal demo hidup (`TODAY`, tanpa `Date.now`); input tidak diubah.

## Prinsip

Prinsip DQ-01 sampai DQ-08: riwayat yang tidak menutup jendela, atau baseline yang terlalu pendek, adalah "tidak tersedia" dengan sebab `history`; penyebut nol adalah `zero`; sumber mati atau basi adalah `source` atau `stale`; data hilang adalah `missing`; tidak ada transfer adalah `none`. Nol sungguhan (tidak ada pembelian, tidak ada kegagalan) adalah nilai. Nominal dalam miliar rupiah (B) dibulatkan ke rupiah (9 desimal): Rp49.999.999 = 0,049999999 di bawah Rp50.000.000 = 0,05.

## Model data

| Data | Isi | Cakupan riwayat |
|---|---|---|
| Transaksi (`Txn`) | `at` (tanggal dan jam), jenis (investment_purchase, transfer_in, transfer_out, payment, other), nominal, status (settled / failed), kanal, penanda reversal, `logicalId` (percobaan ulang satu transaksi logis berbagi id) | `txnFrom`: hari pertama transaksi dilaporkan penuh (`null` = tidak ada) |
| Saldo harian (`BalDay`) | saldo kas per hari | harus ada untuk setiap hari jendela |
| Kewajiban (`Obl`) | dibayar (riwayat) atau jatuh tempo (jadwal), nominal | `oblFrom` (riwayat), `dueSync` (jadwal dilaporkan) |
| Snapshot nilai (`ValSnap`) dan arus keluar (`Flow`) | nilai per kelas aset; penarikan dan hasil jatuh tempo per kelas | snapshot 30 hari lalu dan hari ini |
| Kalender pemeliharaan (`Maint`) | jendela pemeliharaan/insiden | global |

Transaksi "layak" = berstatus selesai dan bukan reversal (kecuali fitur kegagalan, yang justru menghitung yang gagal).

## Fitur

Sumber P4 yang mengontrol (EN-05): Transaction System (transaksi), Core Banking (saldo, kewajiban), WMS (snapshot nilai). Bila sumbernya mati fitur tidak tersedia (`source`), bila lewat batas `stale`.

| Fitur | Jendela | Rumus dan syarat data | Skenario |
|---|---|---|---|
| `cash_balance_min_90d` | 90 hari | saldo terendah; harus ada saldo untuk tiap hari (kurang = `history`) | R01 |
| `cash_balance_min_45d` | 45 hari | sama, 45 hari | R08 |
| `cash_available` | hari ini | saldo tanggal demo (tidak ada = `missing`) | R20 F |
| `invest_txn_count_90d` | 90 hari | jumlah pembelian investasi selesai; transaksi harus dilaporkan sejak 89 hari lalu; tidak ada pembelian = 0 | R01 |
| `invest_txn_change_pct_60d` | 120 hari | (nilai pembelian 60 hari terakhir - nilai 60 hari sebelumnya) / nilai sebelumnya x 100; transaksi dilaporkan sejak 119 hari lalu; sebelumnya nol = `zero` (bukan -100% atau 0) | R08 |
| `txn_count_24h` | 24 jam | transaksi layak pada hari kalender tanggal demo; tanpa data = `history`; tidak ada transaksi = 0 | R05, R16 |
| `txn_sum_24h` | 24 jam | jumlah nominalnya | R05, R16 |
| `txn_avg_daily_30d_prior` | 30 hari | transaksi layak 30 hari sebelum hari ini / jumlah hari yang tercakup; kurang dari 14 hari tercakup = `history` | R16 |
| `txn_velocity_ratio_24h` | 30 hari | `txn_count_24h` / rata-rata (dihitung dari nilai tak dibulatkan); rata-rata 0 = `zero` | R16 |
| `largest_inflow_30d` | 30 hari | transfer masuk layak terbesar; transaksi dilaporkan sejak 29 hari lalu; tidak ada = 0 | R10 |
| `outflow_ratio_72h` | 72 jam | jumlah transfer keluar layak dalam 72 jam sejak transfer masuk terbesar (hingga akhir tanggal demo, batas 72 jam termasuk) / nominalnya; tidak ada transfer masuk = `none` | R10 |
| `outflow_count_72h` | 72 jam | banyaknya transfer keluar itu | R10 |
| `obligations_change_pct_vs_3_period_avg` | 120 hari | (kewajiban dibayar 30 hari terakhir - rata-rata 3 periode 30 hari sebelumnya) / rata-rata x 100; riwayat kewajiban sejak 119 hari lalu; rata-rata 0 = `zero` | R11 |
| `obligations_due_30d` | 30 hari | jumlah kewajiban jatuh tempo hari ini sampai 30 hari ke depan; jadwal harus dilaporkan (kurang = `missing`) | R20 F |
| `value_change_pct_30d_adj_total` / `_equity` / `_cash` | 30 hari | (nilai akhir + arus keluar sejak awal - nilai awal) / nilai awal x 100, per kelas atau total; snapshot awal = yang terbaru bertanggal paling lambat 30 hari lalu dan tidak lebih tua dari 60 hari (kurang = `history`); snapshot hari ini wajib; nilai awal 0 = `zero` | R17 |
| `failed_txn_count_7d_net` | 7 hari | transaksi gagal 7 hari, tanpa percobaan di jendela pemeliharaan, dan percobaan satu `logicalId` dihitung sekali (yang pertama); transaksi dilaporkan sejak 6 hari lalu | R18 |
| `failed_distinct_days_7d` | 7 hari | banyaknya hari berbeda pada kegagalan neto itu | R18 |
| `failed_distinct_channels_7d` | 7 hari | banyaknya kanal berbeda | R18 |

Label EN/ID, tipe, jendela, dan syarat data tiap fitur ada di `ACT_FEATURES`.

## Pilihan yang saya ambil dan perlu dikonfirmasi

- **24 jam** = hari kalender tanggal demo (data hanya bertanggal-jam; tidak ada "sekarang"). **72 jam** dihitung dari transfer masuk terbesar.
- **`invest_txn_change_pct_60d` memakai nilai pembelian, bukan jumlah transaksi**, karena kasus batas R08 (-50,0% cocok, -49,9% tidak) hanya dapat dibuat dengan nilai; SR-01 di laporan stres memakai jumlah.
- **Transaksi layak** = selesai dan bukan reversal.
- **`txn_velocity_ratio_24h`** adalah fitur tambahan (selain `txn_avg_daily_30d_prior`) supaya perbandingan "3x" tepat; membandingkan hitungan dengan 3 x rata-rata yang dibulatkan memberi galat floating-point.
- **Obligasi dan kas R20 F** (`obligations_due_30d`, `cash_available`) dibaca per customer, sama untuk semua goal R20.
- Fitur belum memakai batas "baseline minimal 14 dari 30 hari" sebagai kondisi terpisah: tidak terpenuhi membuat rata-rata dan rasio tidak tersedia.

## Keputusan P6b yang perlu dikonfirmasi owner

- **Satu pintu aktivasi.** Fitur turunan (entitas maupun aktivitas), NOT, dan sakelar Value / Field hanya muncul di editor bila **paket entitas aktif** (EN-06). Itu satu-satunya cara agar halaman keadaan awal, golden DOM, dan snapshot tidak berubah. Konsekuensi: field-vs-field dan NOT (yang sebenarnya tidak bergantung pada entitas) ikut tersembunyi sampai paket aktif; bila owner ingin keduanya selalu tampil, itu mengubah ratusan golden DOM editor dan harus diputuskan terpisah (opsi A: biarkan; B: tampilkan selalu dan regenerasi golden dengan persetujuan; C: sakelar aktivasi tersendiri bagi NOT dan field-vs-field).
- **Data fitur di aplikasi.** Selama paket aktif, fitur membaca data demo sintetis untuk 19 customer seed (`src/domain/features/data.ts`): saldo, transaksi, snapshot nilai, dan data entitas. Setiap customer kelima punya riwayat saldo 40 hari, setiap keenam riwayat transaksi 20 hari, dan setiap ketujuh tanpa snapshot 30 dan 90 hari, sehingga keadaan "riwayat tidak tersedia" terlihat. Data produksi datang dari adapter sistem klien (EN-01), bukan dari sini.
- **Sumber ganda.** `warning_category_count` membaca WMS dan CRM; sumber pengontrolnya dicatat sebagai WMS, dan ketersediaan CRM ditangani di dalam fungsi (kategori yang sumbernya tidak tersedia ditandai tidak tersedia).
- **Menu ⋮ pada grup.** Tombol ⋮ di header grup tidak membuka menu (klik dokumen menutupnya segera karena tombol itu tidak berstatus `aria-haspopup="menu"`); hanya pegangan seret yang membuka menu. Ini sudah ada sebelum P6b dan tidak diubah; NOT juga tersedia lewat Chip di header grup.

## Kebutuhan yang masih kurang

R19 (selisih saldo antar-sumber) tidak dibuat: pemeriksaan rekonsiliasi terpisah. R20 N5 (cooldown 14 hari) adalah konsep run untuk tahap 2.

## P6c tahap 2: evaluasi per entitas (keputusan owner 2026-10-29, PE-01 s.d. PE-13)

Kode: `src/domain/features/scope.ts` (katalog atribut dan fitur per jenis entitas, relasi satu lompatan, instans per customer; satu-satunya tempat mesin rule membaca rekaman entitas), `src/domain/rules/eval.ts` (`scopedRows`, `blockEval`), `run.ts`, `model.ts` (skema, migrasi, teks, diff), `validate.ts`. Tes: `tests/unit/rules/scope.rules.test.tsx`, `tests/unit/rules/stress/p6c2.stress.test.ts`. Belum ada UI pemilih lingkup (tahap 3): scope dan blok ada di model, evaluator, run, versi, dan tes.

**Bentuk rule.** `scope = { kind, tree }` (jenis entitas penghasil sinyal dan kondisi pada satu instansnya) dan `relationBlocks = [{ id, rel, tree }]` (kondisi pada rekaman terkait). Kondisi customer tetap di `tree`. Skema 4 (`SR_SCHEMA`); rule lama bermigrasi tanpa perubahan hasil.

**Jenis scope:** goal, portofolio, kepemilikan produk, instruksi berkala, polis, kasus layanan. Benchmark hanya dapat dicapai lewat relasi.

| Dari | Relasi | Ke | Banyak |
|---|---|---|---|
| goal | `holdings`, `portfolios` | kepemilikan, portofolio (sisi lain tautan yang disimpan di sana) | ya |
| portofolio | `goal`, `benchmark` | goal, benchmark | tidak |
| kepemilikan | `goal` | goal | tidak |
| instruksi | `holding` | kepemilikan | tidak |
| polis | `cases` | kasus yang menyebut polis | ya |
| kasus | `policy` | polis | tidak |

**Semantik.** Instans cocok bila kondisi customer DAN kondisi instans DAN setiap blok relasi benar. Tiga nilai: gagal mengalahkan tidak dapat dievaluasi, tidak dapat dievaluasi mengalahkan cocok. Blok: ANY rekaman terkait memenuhi SEMUA kondisi blok pada rekaman yang sama; relasi `none` membuat blok gagal, `unavailable` (data relasi tidak ada, polis tanpa sinkron kasus, tautan menyebut rekaman yang tidak ada, atau ada tautan lain milik customer yang tidak tersedia ketika tidak ada rekaman yang memenuhi) membuatnya tidak dapat dievaluasi dengan sebab `link`. Sebab lain: `off` (paket mati / tanpa repositori), `source`, `stale`, `invalid` (rule tidak lolos validasi), dan sebab fitur (`history`, `missing`, `sla`, `zero`, `inactive`, `none`, `cash`).

**Atribut per jenis** (label EN dan ID ada di katalog kode, bukan di i18n): goal `status`, `goal_kind`, `target_amount`, `funded_amount`, `target_date`; portofolio `risk_level`, `portfolio_value`, `return_30d_pct`, `return_90d_pct`, `policy_limit_equity_pct`, `risk_profile_valid_until`; kepemilikan `asset_class`, `maturity_date`, `maturity_instruction`; instruksi `instruction_status`, `installment`; polis `policy_kind`, `policy_type`, `policy_status`, `end_date`, `renewal_status`; kasus `case_type`, `case_channel`, `case_status`, `opened`, `sla_days`; benchmark `benchmark_return_30d_pct`, `benchmark_return_90d_pct`. Ditambah fitur entitas jenis itu (ENT_FEATURES).

**Run harian.** Satu sinyal per instans yang cocok; semuanya digabung ke satu opportunity per (customer, jenis) seperti RN-02. Kunci dedupe dan cooldown: (rule, customer, instans); cooldown memakai `g.cool` tiap rule (14 atau 30). Opportunity aktif milik customer dan jenis melewati semua instansnya (RN-03). Batas per RM menghitung customer sekali. Ringkasan run: `inst` = instans dievaluasi, cocok, tidak cocok, tidak dapat dievaluasi. Evidence per instans di `OppSignalRef.ent`.

### Asumsi P6c tahap 2 yang perlu dikonfirmasi owner

- **Butir keputusan 1 sampai 7 tidak ikut tertempel** ("sesuai tabel di atas"). Saya menyimpulkannya dari daftar PE-xx dan butir 8 sampai 13: jenis scope enam entitas, relasi satu lompatan dari tabel di atas, ANY pada rekaman yang sama, tiga nilai, satu sinyal per instans, kunci dedupe tiga komponen, cooldown per rule, satu opportunity per (customer, jenis). Bila tabel aslinya berbeda, koreksi PE-01 s.d. PE-07 lebih dulu.
- ~~Tidak ada OR lintas level~~ Diputuskan owner di tahap 2b (PE-14..PE-17, di bawah).
- **Relasi `none` = blok gagal.** Tidak ada rekaman terkait berarti kondisi "ada rekaman yang memenuhi" salah, bukan tidak dapat dievaluasi (selaras dengan R12 N4 dan R13). Hanya data relasi yang tidak tersedia yang menghasilkan tidak dapat dievaluasi.
- **Gagal mengalahkan tidak dapat dievaluasi** juga lintas bagian (customer, instans, blok), seperti AND biasa.
- **Variabel "Why?"**: `{field}` untuk field instans dan `{relasi_field}` untuk field blok (mis. `{holdings_maturity_amount}`); nilai diambil dari rekaman pertama (urut id) yang memenuhi blok.
- **Opportunity gabungan** memuat satu referensi sinyal per instans; fakta tingkat opportunity (`src.F`) hanya fakta customer.
- ~~Data R11~~ Diputuskan owner di tahap 2b (PE-18, di bawah).
- **Label field entitas** ada di katalog kode (dua bahasa), bukan di kunci i18n; pemilih di tahap 3 sebaiknya memindahkannya ke i18n.
- **Pengaitan aplikasi**: `RulesProvider` mengirim repositori entitas ke evaluator hanya saat paket aktif. Tanpa UI, tidak ada rule bercakupan di aplikasi sampai tahap 3.

## P6c tahap 2b: verifikasi keputusan, OR lintas level, data R11 (keputusan owner 2026-10-29, PE-14 s.d. PE-18)

**Verifikasi tujuh keputusan owner terhadap asumsi tahap 2** (semuanya cocok; tidak ada yang diubah):

| Butir | Keputusan owner | Asumsi tahap 2 | Cocok |
|---|---|---|---|
| 1 | semua mengikuti pack entitas, default mati | rule bercakupan butuh pack (sebab `off`), pack default nonaktif (PE-10, EN-04, EN-06) | ya |
| 2 | lingkup customer default, rule lama tidak berubah | tanpa `scope` = rule customer; migrasi tanpa perubahan hasil; 99 hasil seed identik (PE-01, PE-12) | ya |
| 3 | relasi ANY, semua kondisi blok pada rekaman yang sama, tanpa ALL/COUNT | PE-03; tidak ada ALL atau COUNT | ya |
| 4 | satu sinyal per instans | PE-06 | ya |
| 5 | kunci dedupe (customer, rule, entityId); cooldown 14 hari bila rule menandai, selain itu 30 | kunci tiga komponen (rule, customer, instans); cooldown = `g.cool` rule (default 30, rule menandai 14); rentang 0..365 tetap seperti rule customer | ya (rentang bawaan tidak dipersempit agar rule lama tidak berubah) |
| 6 | satu opportunity per (customer, jenis) dengan evidence per entitas | PE-06, PE-08 (`OppSignalRef.ent`) | ya |
| 7 | none = tidak cocok, unavailable = tidak dapat dievaluasi, entitas tak tersedia = tidak dapat dievaluasi | PE-03, PE-10 | ya |

**OR lintas level (`anyOf`, PE-14..PE-17).** Rule bercakupan boleh punya satu `anyOf` berisi 2 sampai 4 cabang; tiap cabang: kondisi customer (`customer`), kondisi pada instans scope (`scope`), atau satu blok relasi (`block`, dengan relasinya). Bagian ini lulus bila ADA cabang lulus (Kleene tiga nilai: ada yang lulus = lulus; semua gagal = gagal; selain itu tidak dapat dievaluasi), lalu di-AND dengan kondisi customer, kondisi scope, dan blok. Contoh: "A AND B AND (E ATAU F)" dengan E pada portofolio dan F pada customer (SR-15, R20). Tidak menambah kedalaman (tiap pohon cabang mengikuti batas 3 tingkat dan 12 kondisi); cabang customer berlaku untuk semua instans milik customer; satu sinyal per instans tetap. Validasi menolak: kurang dari 2 atau lebih dari 4 cabang, tanpa scope, level tak dikenal, cabang kosong, relasi tak dikenal, field level lain di cabang. Evidence: `ent.any = { passed, branches }` (keadaan tiap cabang, rekaman terkait yang memenuhi cabang blok). Skema 5; ikut versi, diff (satu baris dengan cabang dipisah OR), restore, duplikat, maker-checker, event `scopechanged`.

Catatan perilaku: rule dengan `anyOf` yang kondisi lain (customer, scope, blok) sudah gagal tidak mengevaluasi cabang (gagal mengalahkan). Dua blok berbeda boleh memakai dua rekaman berbeda (PE-03): "portofolio di bawah benchmark" dan "kas portofolio rendah" pada R20 bisa dipenuhi dua portofolio berbeda milik goal itu; pada data demo satu goal punya satu portofolio.

**Data R11 (PE-18).** Kepemilikan R11 (HX-0201..HX-0211, CUS-0141..CUS-0150) adalah `HoldingX` di generator aktivitas. Sumber demo fitur (`ftSource`, `src/domain/features/data.ts`) menambahkannya ke repositori entitas hanya untuk customer yang diminta; 19 customer seed tidak mendapat satu pun (keluaran `entDemo`, golden, dan tes EN-01..EN-12 tidak berubah). R11 ditulis sebagai scope kepemilikan (jatuh tempo ≤ 14 hari, nilai ≥ Rp250 jt) dengan kondisi customer pada kewajiban (+30%); anchor: M, M2, B cocok; N1 (30 hari), N2 (Rp100 jt), N3 (kewajiban +10%), Bx (15 hari), Bx2 (Rp249.999.999), Bx3 (+29,9%), N4 tidak cocok; D (riwayat kewajiban pendek) tidak dapat dievaluasi.

### Yang perlu dikonfirmasi owner (tahap 2b)

- Dua blok pada rule yang sama boleh memakai rekaman berbeda; bila owner ingin "portofolio yang sama" untuk R20, cabang E harus memuat juga syarat benchmark (lalu syarat benchmark di blok utama dihapus) atau perlu fitur "blok dengan cabang" baru.
- Satu `anyOf` per rule dan maksimal 4 cabang; tidak ada OR bertingkat.
- Cabang customer tanpa kondisi scope berlaku untuk semua instans (sesuai instruksi); rule seperti itu setara dengan grup OR di kondisi customer.

## P6c tahap 3: antarmuka evaluasi per entitas (keputusan owner 2026-10-29, UI-01 s.d. UI-12)

Kode: `src/features/rules/ScopeSection.tsx` (editor), `EntEvidence.tsx` (bukti instans), `RulesDrawers.tsx` (drawer hasil), `OppDetailParts.tsx` (Opportunity Detail), `IntegrationPage.tsx` dan `IntegrationView.tsx` (baris sumber asuransi), `src/domain/rules/scopeEdit.ts` (operasi editor, murni). Tes: `tests/unit/rules/scopeui.rules.test.tsx`, `tests/e2e/rules/scopeui.spec.ts`, 16 snapshot `ui-*`.

**Gerbang (UI-01).** Semua elemen baru hanya dirender saat pack entitas aktif (`ftPackOn()`); bukti hanya bila datanya punya instans. Dengan pack mati DOM, testid, dan snapshot semua layar sama seperti sebelumnya (diukur: 0 pengecekan golden terdampak; lihat laporan).

**Editor (UI-02..UI-05).** Pada langkah Kondisi, di bawah pembangun kondisi customer: kartu "Evaluasi per" (Customer atau enam jenis entitas), kondisi pada instans (daftar datar, semua/salah satu pada akar), kartu "Rekaman terkait" (maks 4 blok; tiap blok memilih satu relasi jenis itu dan punya kondisi sendiri), kartu "Salah satu dari" (2-4 cabang; level customer, instans, atau rekaman terkait + relasinya; cabang customer boleh membandingkan dengan field lain). Pemilih field memakai kelas yang sama dengan pemilih customer: atribut dulu, lalu fitur di bawah Badge kategori (di baris judul, bukan di dalam tombol opsi, BD-10). Perubahan jenis menghapus kondisi, blok, dan cabang level instans/rekaman yang bergantung padanya (teks pemberitahuan permanen); cabang customer tetap. Semua masuk draft dan ikut disimpan/ditayangkan seperti isi lain. Undo/redo tetap hanya untuk pohon customer.

**Batas UI yang disengaja (model lebih luas).** Kondisi pada instans dan blok berupa daftar datar (tidak ada grup bersarang di UI; OR di dalam scope ditulis sebagai "Salah satu dari" dengan cabang level instans, setara); operator "salah satu dari" (in) untuk enum tidak ditawarkan pada kondisi entitas dan cabang; tidak ada perbandingan field-ke-field pada kondisi entitas (PE-04).

**Label (UI-06).** Label field entitas dipindah dari katalog kode ke i18n: `sr.efld.<id>` (28 atribut dan 27 fitur), nilai enum `sr.eval.<nilai>` (35), kategori `ft.cat.<id>` (4 baru: goal, kepemilikan produk, instruksi berkala, asuransi), id field tidak berubah; teks terbaca, diff versi, dan bukti memakainya (nilai enum kini diterjemahkan).

**Hasil dan bukti (UI-07, UI-08).** Drawer hasil: satu baris per instans (customer + jenis + id), tiga nilai, sebab "tidak dapat dievaluasi" (pack mati, sumber, relasi, rule tidak valid, dst.), nilai yang dibaca, rekaman terkait tiap blok, cabang yang lulus; satu baris ringkasan jumlah instans. Opportunity Detail: bagian "Entitas pemicu" per sinyal berinstans dan "Why?" terisi variabel instans.

**Sumber asuransi (UI-09).** Sumber opsional `Insurance System`: bukan bagian dari lima sumber P4 dan skema 1 DI-08 tidak berubah; disimpan sebagai kunci opsional di state sumber, tanpa kunci = tersambung dan segar. Baris keenam di Data & Integration hanya saat pack aktif, dengan empat kontrol yang sama; polis (scope polis, blok atau cabang yang mencapai polis) membacanya (EN-05 diamandemen). Sumber putus atau lewat batas membuat rule yang bergantung padanya "tidak dapat dievaluasi" dengan sumber disebut.

### Yang perlu dikonfirmasi owner (tahap 3)

- **Tidak ada layar untuk menyalakan pack entitas.** Pack hanya dapat diaktifkan lewat perintah domain (`applyEntPack`) atau penyimpanan; tanpa itu seluruh antarmuka baru tidak terlihat oleh pengguna. Usulan: satu baris saklar "Entitas goal dan asuransi" di Data & Integration (hanya admin), memanggil `applyEntPack` (audit sudah ada). Tidak dibuat karena di luar daftar butir tahap 3.
- **Default sumber asuransi** ikut menua seperti lima sumber lain (tanggal muat awal H-1, ambang 2 hari): setelah demo maju 3 hari tanpa "Muat sekarang", rule polis menjadi "tidak dapat dievaluasi: kedaluwarsa".
- **UI datar** untuk kondisi entitas dan blok (lihat batas di atas); grup bersarang di model belum bisa disusun di UI.
- **Rule R01..R20 belum dibuat**; semuanya dapat disusun lewat editor (STRESS-P6D-01 membuktikan 20 skenario beserta hasil yang sama dengan model).

