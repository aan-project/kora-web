# Ketersediaan data pada rule (data hilang dan operator tak dikenal)

Keputusan owner 2026-10-28, P6a. Aturan di register: DQ-01 sampai DQ-07 (`docs/design-system/rules-register.md`). Tes: `tests/unit/rules/dataavailability.rules.test.ts`, `tests/e2e/rules/dataavailability.spec.ts`.

## Prinsip

**Data yang tidak tersedia tidak pernah bernilai nol, false, atau "tidak terjadi".** Kondisi yang bergantung padanya menghasilkan "tidak dapat dievaluasi" dengan sebab, dan hasil gabungan memakai logika tiga nilai yang sudah ada (tidak diubah):

| Gabungan | Hasil |
|---|---|
| AND, ada satu gagal | gagal |
| AND, satu tidak dapat dievaluasi, sisanya lulus | tidak dapat dievaluasi |
| OR, ada satu lulus | lulus |
| OR, tidak ada yang lulus, satu tidak dapat dievaluasi | tidak dapat dievaluasi |

Nol sungguhan (0 hari, 0 %) adalah nilai dan dievaluasi. Satu penjelasan: field **peristiwa** (`idle_days`, `last_cashin`, `maturity_days`, `aum_drop_pct`) dari sumber yang **tersedia** dan tidak punya peristiwa berarti "tidak terjadi" (sumbernya diketahui, peristiwanya tidak ada). Bila sumber tidak tersedia atau lebih tua dari batas rule, semua customer menjadi "tidak dapat dievaluasi" (DI-03, DI-04); preset data `missing` juga mengosongkan field pertama rule menjadi "tidak dapat dievaluasi".

## Hasil audit sapuan

| Tempat | Pemetaan data hilang | Hasil |
|---|---|---|
| `srFacts` (eval.ts) | field keadaan dan peristiwa tetap `null` bila tidak ada transaksi, produk jatuh tempo, atau cash_in. `cash_balance` 0 bila tidak ada baris Cash di portofolio (portofolio diketahui; 0 adalah nilai) | aman |
| `srLeaf` | field keadaan `null` = tidak dapat dievaluasi; field peristiwa `null` = gagal (lihat penjelasan di atas); field tak dikenal dan ambang tidak valid = tidak dapat dievaluasi | aman |
| `srLeaf`, operator | operator yang tidak dimiliki tipe field dibaca sebagai `=` (angka), "is not" (enum), diabaikan (bool), "between" (tanggal) | **diperbaiki**: tidak dapat dievaluasi, sebab `op` (DQ-03) |
| `srNode`, opsi `miss = nm` | tidak dapat dievaluasi menjadi gagal: konfigurasi eksplisit owner rule | aman (dikecualikan untuk sebab `op`) |
| `srEval` | sumber mati / basi, preset `missing`, pohon kosong: semua "tidak dapat dievaluasi"; pembagi banjir (flood) hanya customer yang dievaluasi | aman |
| `srReady`, `srFindings` | cakupan field menghitung `!= null`; customer tak dievaluasi dilaporkan sebagai info | aman |
| `runDaily` | customer "tidak dapat dievaluasi" tidak pernah membuat signal; `factsOf` mempertahankan `null` | aman |
| `runDaily` `draftOpp` dan `srVO` (eval.ts) | `b` opportunity memakai `F.idle_days || 0` (dll.): fakta kosong menjadi 0 hari / 0 % pada opportunity yang dibuat rule yang tidak memuat fakta itu | **diperbaiki (DQ-08, pilihan B)**: opportunity buatan rule ditandai `src.nn` dan memakai teks netral; `b` tetap 0 bertipe angka. `srVO` hanya dipakai rekomendasi (tidak menampilkan teks angka) dan tidak diubah |
| `runDefaultScore` | `b = 0` menambah 0 ke skor: netral | aman |
| `extPass` (sinyal eksternal) | event tanpa `n` tidak mengisi fakta; teks netral (XS-16) | aman |
| `rcBases` / `rcAmount` | dasar jumlah kosong menjadi 0 sehingga jumlah `null` (tidak dihitung), kecuali preset punya minimum sendiri; RC-13 sudah memperingatkan | aman |
| rekomendasi `rxCtx` (kelayakan) | tujuan investasi / likuiditas kosong dicatat sebagai `missing` (obj, liq), diberi peringatan dan penalti data, tidak dianggap cocok | aman |
| performa (`performance.ts`) | menghitung opportunity dan hasilnya; tidak memetakan data hilang | aman |

### Koreksi atas temuan uji stres

Kasus SR-01 C6, SR-05 C8, SR-06 C6 dan SR-15 C6 menghasilkan sinyal. Itu **bukan** evaluator yang membaca data hilang sebagai "tidak terjadi": rule pra-penyaring tidak memuat kondisi C/D (tidak dapat dinyatakan di skema), jadi evaluator tidak pernah membaca data pembandingnya. Kondisi yang bisa dinyatakan (A, B) datanya ada. Ini batas representasi yang tetap berlaku dan tetap tercatat di `docs/signal-rules-stress-report.md`; tes karakterisasi keempat kasus itu tidak berubah.

## Operator tak dikenal (DQ-03 sampai DQ-06)

- Evaluator: operator yang tidak ada di `SR_OPS` untuk tipe field itu menghasilkan `{ st: 'na', why: 'op' }`. Diperiksa sebelum nilai field dan tidak diubah menjadi "gagal" oleh opsi `miss = nm`.
- `srEval`: customer yang hasilnya masih bergantung padanya adalah "tidak dievaluasi", dihitung terpisah (`neOp`, tidak masuk `neMiss`) dan barisnya bersebab `op`. Kondisi gagal atau cabang OR yang lulus tetap menentukan (DQ-02). `neOp` hanya ada bila > 0, jadi hasil rule yang sehat tidak berubah.
- Run harian: `badOp` per rule pada ringkasan run dan pada daftar `notEvaluable`, ikut `totals.notEvaluable`; tidak ada signal, run tidak berhenti, rule lain berjalan seperti biasa. Tidak ada `badOp` sama sekali bila tidak ada operator tak dikenal.
- Tampilan (tanpa UI baru, komponen yang ada): Alert peringatan per rule di kartu Run pada Monitoring (kondisi nyata), catatan di drawer hasil uji, badge "Unknown operator" pada baris customer. Editor tetap menolak operator itu lewat kesalahan kondisi yang ada (`sr.v.cv`).
- 3 key i18n baru (EN dan ID): `sr.fd.op`, `sr.rn.op`, `rn.ne.op`. Tidak ada key yang dihapus.

## Dampak pada keadaan awal

Hasil `srEval` dan `runDaily` untuk 10 rule seed x 19 customer x 3 preset data x 3 keadaan sumber (tanpa status, bawaan, satu sumber mati) dibandingkan baris demi baris dengan hasil sebelum P6a (`tests/fixtures/dq/seed-eval-before.json`, dibangkitkan dari commit d4013fc): **1.710 hasil customer dan 9 keluaran run identik, 0 perbedaan** (DQ-07). Tidak ada golden, snapshot, atau seed yang berubah.

## Opportunity buatan rule tanpa angka tipenya (DQ-08, pilihan B)

Keputusan owner 2026-10-28, P6a. Saat run membuat opportunity dari rule dan customer tidak punya angka tipenya (`idle_days` untuk investment, `maturity_days` untuk maturity, `days_since_txn` untuk inactivity, `aum_drop_pct` untuk retention), `OppSource.nn: true` ditulis (hanya bila benar; tidak ada kuncinya bila tidak). `noNum()` di `src/domain/data/format.ts` membaca tanda itu selain aturan XS-16, sehingga `nk()` memilih varian `.nn` yang sudah ada (22 key XS-16) di judul, alasan, bukti, dan penjelasan. Tidak ada key baru, tipe `Opportunity.b` dan nilainya tidak berubah, dan seed serta keadaan awal tidak terkena (DQ-07 dan tes ketiga DQ-08: tidak ada `nn` di keluaran run seed). Bila rule memuat faktanya, atau customer punya angkanya walau rule tidak memuatnya, atau event membawa `n`, tidak ada tanda dan teksnya seperti sebelumnya. Aturan XS-16 "opportunity rule tidak terpengaruh" dipersempit di register menjadi "yang punya angkanya".
