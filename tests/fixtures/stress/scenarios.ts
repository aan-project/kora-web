// STRESS TEST of the Signal rules engine (measurement only, no production change). The 15 scenarios, the closest rule the existing mechanisms allow, and the cases.
// Thresholds are synthetic (they test capability, not policy). Money is in billions (B) like the engine: Rp500.000.000 = 0.5. Records are synthetic; nothing here is a credit or fraud judgement.
// `truth` is the business truth of each condition, fixed BEFORE the engine runs (true / false / null = the data to decide is missing). The expected result is derived from it by the formula alone (three-valued logic).
export type Gap = 'evaluator' | 'schema' | 'data' | 'scope';
export type Repr = 'full' | 'partial' | 'none';
export interface Leaf { f: string; op: string; v: string; v2?: string }
export interface Cond { id: string; text: string; repr: Repr; gaps: Gap[]; leaf?: Leaf; note: string }
export type Expr = { k: 'v'; id: string } | { k: 'and' | 'or'; a: Expr[] } | { k: 'not'; a: Expr };
export interface Feed {
  aum: number; risk: 'Conservative' | 'Moderate' | 'Aggressive'; opp?: { type: string; a: number; b: number }; txns?: { type: string; ago: number; amt: number }[];
  prior?: { type: string; createdAgo: number }[]; preset?: 'live' | 'stale' | 'missing'; expectFacts?: Record<string, number | string | boolean | null>;
}
export type CaseKind = 'match' | 'nomatch' | 'boundary' | 'missing';
export interface Case { id: string; kind: CaseKind; label: string; truth: Record<string, boolean | null>; feed?: Feed }
export interface Scenario {
  id: string; title: string; intent: string; logic: string; expr: Expr; type: 'investment' | 'maturity' | 'inactivity' | 'retention' | 'campaign'; sev: 'high' | 'medium' | 'low'; oos?: boolean;
  obj: string; conds: Cond[]; cases: Case[];
}

const v = (id: string): Expr => ({ k: 'v', id }), AND = (...a: Expr[]): Expr => ({ k: 'and', a }), OR = (...a: Expr[]): Expr => ({ k: 'or', a }), NOT = (a: Expr): Expr => ({ k: 'not', a });
const [A, B, C, D, E, F, G] = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map(v) as [Expr, Expr, Expr, Expr, Expr, Expr, Expr];
/** 'A1 B0 Cn' -> { A: true, B: false, C: null } */
const tr = (s: string): Record<string, boolean | null> => Object.fromEntries(s.split(' ').map((x) => [x[0], x[1] === 'n' ? null : x[1] === '1'])) as Record<string, boolean | null>;
const no = (id: string, text: string, gaps: Gap[], note: string): Cond => ({ id, text, repr: 'none', gaps, note });
const pa = (id: string, text: string, leaf: Leaf, gaps: Gap[], note: string): Cond => ({ id, text, repr: 'partial', gaps, leaf, note });
const L = (f: string, op: string, v1: string, v2?: string): Leaf => ({ f, op, v: v1, ...(v2 !== undefined ? { v2 } : {}) });
const M = (id: string, kind: CaseKind, label: string, t: string, feed?: Feed): Case => ({ id, kind, label, truth: tr(t), ...(feed ? { feed } : {}) });
const MOD = 'Moderate' as const;

export const SCENARIOS: Scenario[] = [
  { id: 'SR-01', title: 'Dana menganggur dan keterlibatan investasi menurun', intent: 'RM menghubungi customer yang kasnya menganggur sementara aktivitas investasinya menurun.', logic: 'A AND B AND C AND D', expr: AND(A, B, C, D), type: 'investment', sev: 'high',
    obj: 'Stress test: idle cash with falling investment activity.', conds: [
      pa('A', 'saldo kas idle layak >= Rp500 jt', L('cash_balance', 'gte', '0.5'), ['data'], 'cash_balance = nilai produk Cash di portofolio; tidak ada notion "idle" atau "layak" (eligible).'),
      pa('B', 'saldo di atas ambang >= 45 hari berturut-turut', L('idle_days', 'gte', '45'), ['evaluator', 'data'], 'idle_days = umur cash_in terakhir selama kas > 0; bukan hitungan hari berturut-turut di atas ambang (tidak ada riwayat saldo harian).'),
      no('C', 'transaksi investasi 60 hari turun >= 50% vs 60 hari sebelumnya', ['evaluator', 'schema'], 'Tidak ada agregasi berjendela atau perbandingan antarperiode; data transaksi bertanggal ada (TXN), tetapi tidak ada field turunan.'),
      no('D', 'tidak ada pembelian investasi layak dalam 30 hari', ['evaluator', 'schema'], 'days_since_txn menghitung semua jenis transaksi; tidak ada filter jenis (subscription) atau NOT-exists.'),
    ], cases: [
      M('C1', 'match', 'semua terpenuhi', 'A1 B1 C1 D1', { aum: 4, risk: MOD, opp: { type: 'investment', a: 0.8, b: 0 }, txns: [{ type: 'cash_in', ago: 50, amt: 0.8 }, ...[70, 80, 90, 100, 40].map((ago) => ({ type: 'subscription', ago, amt: 0.1 }))], expectFacts: { cash_balance: 0.8, idle_days: 50 } }),
      M('C2', 'nomatch', 'saldo tinggi tetapi idle hanya 20 hari', 'A1 B0 C1 D1', { aum: 4, risk: MOD, opp: { type: 'investment', a: 0.8, b: 0 }, txns: [{ type: 'cash_in', ago: 20, amt: 0.8 }, ...[70, 80, 90, 100, 40].map((ago) => ({ type: 'subscription', ago, amt: 0.1 }))], expectFacts: { cash_balance: 0.8, idle_days: 20 } }),
      M('C3', 'nomatch', 'saldo dan durasi memenuhi, aktivitas investasi naik', 'A1 B1 C0 D1', { aum: 4, risk: MOD, opp: { type: 'investment', a: 0.8, b: 0 }, txns: [{ type: 'cash_in', ago: 50, amt: 0.8 }, ...[35, 40, 45, 50].map((ago) => ({ type: 'subscription', ago, amt: 0.1 })), { type: 'subscription', ago: 70, amt: 0.1 }], expectFacts: { idle_days: 50 } }),
      M('C4', 'nomatch', 'ada pembelian investasi 10 hari lalu', 'A1 B1 C1 D0', { aum: 4, risk: MOD, opp: { type: 'investment', a: 0.8, b: 0 }, txns: [{ type: 'cash_in', ago: 50, amt: 0.8 }, ...[70, 80, 90, 100, 10].map((ago) => ({ type: 'subscription', ago, amt: 0.1 }))], expectFacts: { idle_days: 50 } }),
      M('C5', 'boundary', 'tepat di batas: kas 0.5, idle 45 hari, turun tepat 50%, pembelian terakhir 31 hari', 'A1 B1 C1 D1', { aum: 2, risk: MOD, opp: { type: 'investment', a: 0.5, b: 0 }, txns: [{ type: 'cash_in', ago: 45, amt: 0.5 }, ...[70, 75, 80, 85, 31, 40].map((ago) => ({ type: 'subscription', ago, amt: 0.1 }))], expectFacts: { cash_balance: 0.5, idle_days: 45 } }),
      M('C6', 'missing', 'riwayat transaksi investasi tidak tersedia (bukan nol transaksi)', 'A1 B1 Cn Dn', { aum: 4, risk: MOD, opp: { type: 'investment', a: 0.8, b: 0 }, txns: [{ type: 'cash_in', ago: 50, amt: 0.8 }], expectFacts: { idle_days: 50 } }),
    ] },
  { id: 'SR-02', title: 'Tujuan investasi tertinggal dan portofolio di bawah benchmark', intent: 'Goal tertinggal dan portofolio TERKAIT goal itu kalah dari benchmark.', logic: 'A AND B AND C AND D', expr: AND(A, B, C, D), type: 'investment', sev: 'medium',
    obj: 'Stress test: lagging goal with underperforming linked portfolio.', conds: [
      no('A', 'goal aktif tertinggal >= 60 hari', ['data', 'schema'], 'Tidak ada entitas goal di model canonical maupun data demo.'),
      no('B', 'progres aktual >= 15 poin di bawah progres yang diharapkan', ['data', 'evaluator'], 'Tidak ada progres goal; tidak ada perbandingan field-ke-field.'),
      no('C', 'return portofolio terkait 90 hari >= 3 poin di bawah benchmark', ['data', 'evaluator'], 'Tidak ada return portofolio, benchmark, atau relasi portofolio-goal.'),
      no('D', 'goal aktif, belum selesai/dibatalkan', ['data'], 'Tidak ada status goal.'),
    ], cases: [
      M('C1', 'match', 'semua memenuhi untuk goal dan portofolio yang SAMA', 'A1 B1 C1 D1'),
      M('C2', 'nomatch', 'goal tertinggal, portofolio di atas benchmark', 'A1 B1 C0 D1'),
      M('C3', 'nomatch', 'portofolio di bawah benchmark, goal sesuai jadwal', 'A0 B0 C1 D1'),
      M('C4', 'nomatch', 'goal tertinggal di goal G1, portofolio di bawah benchmark milik goal lain (tidak terkait)', 'A1 B1 C0 D1'),
      M('C5', 'boundary', 'tepat 60 hari, 15 poin, 3 poin', 'A1 B1 C1 D1'),
      M('C6', 'missing', 'data benchmark tidak ada', 'A1 B1 Cn D1'),
      M('C7', 'match', 'beberapa goal, hanya satu memenuhi (pasangan goal-portofolio yang sama)', 'A1 B1 C1 D1'),
    ] },
  { id: 'SR-03', title: 'Konsentrasi portofolio meningkat dan risiko', intent: 'Alokasi ekuitas tinggi dan naik cepat, risiko naik, dan ada celah tata kelola profil risiko.', logic: 'A AND B AND C AND (D OR E)', expr: AND(A, B, C, OR(D, E)), type: 'retention', sev: 'medium',
    obj: 'Stress test: rising equity concentration and risk.', conds: [
      no('A', 'eksposur ekuitas layak >= 70% nilai portofolio', ['evaluator', 'schema'], 'holdings() tahu nilai Equity Fund, tetapi tidak ada field eksposur/persentase alokasi di katalog SR_FIELDS.'),
      no('B', 'alokasi ekuitas naik >= 15 poin dalam 90 hari', ['evaluator', 'data'], 'Tidak ada snapshot historis alokasi; tidak ada perbandingan antarperiode.'),
      no('C', 'indikator risiko portofolio naik >= 1 level', ['data', 'evaluator'], 'Tidak ada indikator risiko portofolio atau riwayatnya; field risk adalah profil customer, statis.'),
      no('D', 'tinjauan profil risiko customer terlambat', ['data'], 'Hanya kyc_expired/kyc_valid_until (KYC), bukan tanggal tinjauan profil risiko; proxy tidak dipakai karena berada di cabang OR.'),
      no('E', 'alokasi melampaui batas kebijakan portofolio', ['data', 'evaluator'], 'Tidak ada batas kebijakan per portofolio.'),
    ], cases: [
      M('C1', 'match', 'semua memenuhi (D benar, E salah)', 'A1 B1 C1 D1 E0'),
      M('C2', 'nomatch', 'alokasi tinggi tetapi tidak naik material', 'A1 B0 C1 D1 E0'),
      M('C3', 'nomatch', 'alokasi naik tetapi indikator risiko tetap', 'A1 B1 C0 D1 E0'),
      M('C4', 'nomatch', 'D dan E sama-sama salah', 'A1 B1 C1 D0 E0'),
      M('C5', 'boundary', 'tepat 70%, 15 poin, naik 1 level; hanya E benar', 'A1 B1 C1 D0 E1'),
      M('C6', 'missing', 'data risiko historis hilang', 'A1 B1 Cn D1 E0'),
    ] },
  { id: 'SR-04', title: 'Kegagalan transaksi berulang lintas hari', intent: 'Pola kegagalan transaksi berulang (sinyal tinjauan operasional, bukan keputusan fraud).', logic: 'A AND B AND (C OR D) AND NOT E', expr: AND(A, B, OR(C, D), NOT(E)), type: 'inactivity', sev: 'medium', oos: true,
    obj: 'Stress test: repeated transaction failures across days.', conds: [
      no('A', '>= 5 transaksi gagal layak dalam 7 hari', ['evaluator', 'scope'], 'Transaction.st = failed ada per baris, tetapi tidak ada hitungan berjendela. Pola operasional: di luar cakupan produk.'),
      no('B', 'gagal pada >= 3 hari kalender berbeda', ['evaluator', 'scope'], 'Tidak ada distinct-count.'),
      no('C', '>= 2 kategori transaksi terdampak', ['evaluator', 'scope'], 'Ada Transaction.cat, tetapi tidak ada distinct-count.'),
      no('D', 'melibatkan beberapa kanal', ['data', 'scope'], 'Transaksi tidak membawa field kanal.'),
      no('E', 'dijelaskan jendela pemeliharaan/insiden sistem', ['data', 'scope'], 'Tidak ada kalender insiden/pemeliharaan.'),
    ], cases: [
      M('C1', 'match', '5 gagal pada >= 3 hari', 'A1 B1 C1 D0 E0'),
      M('C2', 'nomatch', '5 gagal pada satu hari saja', 'A1 B0 C1 D0 E0'),
      M('C3', 'nomatch', 'gagal saat jendela pemeliharaan', 'A1 B1 C1 D0 E1'),
      M('C4', 'nomatch', 'transaksi logis yang sama dicoba ulang berkali-kali (< 5 transaksi logis)', 'A0 B1 C1 D0 E0'),
      M('C5', 'boundary', 'tepat 5 gagal, tepat 3 hari, tepat 2 kategori', 'A1 B1 C1 D0 E0'),
      M('C6', 'missing', 'riwayat transaksi tidak lengkap', 'An B1 C1 D0 E0'),
    ] },
  { id: 'SR-05', title: 'Dana masuk lalu keluar cepat', intent: 'Pola sintetis: dana masuk besar lalu keluar hampir semuanya dalam 72 jam (bukan penetapan fraud).', logic: 'A AND B AND C AND D AND NOT E', expr: AND(A, B, C, D, NOT(E)), type: 'retention', sev: 'medium', oos: true,
    obj: 'Stress test: large inflow followed by fast outflow (synthetic pattern).', conds: [
      pa('A', 'transfer masuk layak >= Rp200 jt', L('last_cashin', 'gte', '0.2'), ['data'], 'last_cashin = nilai cash_in TERAKHIR (satu transaksi); tidak ada filter "layak" dan tidak ada tanggalnya sebagai field.'),
      no('B', 'dalam 72 jam total keluar >= 80% dari jumlah masuk', ['evaluator', 'schema'], 'Tidak ada jumlah berjendela jam, tidak ada rasio antar-agregat; tanggal transaksi hanya harian.'),
      no('C', '>= 3 transfer keluar', ['evaluator'], 'Tidak ada count.'),
      no('D', '>= 2 counterparty berbeda', ['data', 'evaluator'], 'Transaksi tidak membawa counterparty.'),
      no('E', 'dijelaskan pengecualian yang disetujui', ['data'], 'Tidak ada daftar pengecualian.'),
    ], cases: [
      M('C1', 'match', 'semua memenuhi', 'A1 B1 C1 D1 E0', { aum: 2, risk: MOD, txns: [{ type: 'cash_in', ago: 1, amt: 0.25 }, ...[0, 1, 2].map((ago) => ({ type: 'cash_out', ago, amt: 0.07 }))], expectFacts: { last_cashin: 0.25 } }),
      M('C2', 'nomatch', 'keluar hanya 40%', 'A1 B0 C1 D1 E0', { aum: 2, risk: MOD, txns: [{ type: 'cash_in', ago: 1, amt: 0.25 }, ...[0, 1, 2].map((ago) => ({ type: 'cash_out', ago, amt: 0.033 }))], expectFacts: { last_cashin: 0.25 } }),
      M('C3', 'nomatch', 'jumlah memenuhi tetapi hanya satu transfer keluar', 'A1 B1 C0 D1 E0', { aum: 2, risk: MOD, txns: [{ type: 'cash_in', ago: 1, amt: 0.25 }, { type: 'cash_out', ago: 0, amt: 0.21 }], expectFacts: { last_cashin: 0.25 } }),
      M('C4', 'nomatch', 'sebagian transaksi keluar adalah reversal (keluar netto < 80%)', 'A1 B0 C1 D1 E0', { aum: 2, risk: MOD, txns: [{ type: 'cash_in', ago: 1, amt: 0.25 }, ...[0, 1, 2].map((ago) => ({ type: 'cash_out', ago, amt: 0.07 })), { type: 'reversal', ago: 0, amt: 0.1 }], expectFacts: { last_cashin: 0.25 } }),
      M('C5', 'nomatch', 'transfer masuk di bawah ambang (0.15)', 'A0 B1 C1 D1 E0', { aum: 2, risk: MOD, txns: [{ type: 'cash_in', ago: 1, amt: 0.15 }, ...[0, 1, 2].map((ago) => ({ type: 'cash_out', ago, amt: 0.05 }))], expectFacts: { last_cashin: 0.15 } }),
      M('C6', 'nomatch', 'pengecualian yang disetujui ada', 'A1 B1 C1 D1 E1', { aum: 2, risk: MOD, txns: [{ type: 'cash_in', ago: 1, amt: 0.25 }, ...[0, 1, 2].map((ago) => ({ type: 'cash_out', ago, amt: 0.07 }))], expectFacts: { last_cashin: 0.25 } }),
      M('C7', 'boundary', 'tepat 0.2 masuk, tepat 80% keluar, tepat 3 transfer, 2 counterparty', 'A1 B1 C1 D1 E0', { aum: 2, risk: MOD, txns: [{ type: 'cash_in', ago: 1, amt: 0.2 }, ...[0, 1, 2].map((ago) => ({ type: 'cash_out', ago, amt: 0.16 / 3 }))], expectFacts: { last_cashin: 0.2 } }),
      M('C8', 'missing', 'data counterparty tidak ada (kondisi D)', 'A1 B1 C1 Dn E0', { aum: 2, risk: MOD, txns: [{ type: 'cash_in', ago: 1, amt: 0.25 }, ...[0, 1, 2].map((ago) => ({ type: 'cash_out', ago, amt: 0.07 }))], expectFacts: { last_cashin: 0.25 } }),
    ] },
  { id: 'SR-06', title: 'Jatuh tempo investasi mendekat dan kebutuhan kas berubah', intent: 'Produk besar jatuh tempo dalam 2 minggu sementara kewajiban keluar berulang naik.', logic: 'A AND B AND C AND NOT D', expr: AND(A, B, C, NOT(D)), type: 'maturity', sev: 'high',
    obj: 'Stress test: nearing maturity with changing cash needs.', conds: [
      pa('A', 'produk investasi layak jatuh tempo <= 14 hari', L('maturity_days', 'btw', '0', '14'), ['data'], 'maturity_days hanya satu nilai per customer (opportunity maturity-nya); beberapa produk berbeda tanggal tidak dapat dibedakan.'),
      no('B', 'nilai jatuh tempo >= Rp250 jt', ['schema', 'data'], 'Nilai ada di Opportunity.a, tetapi tidak dipublikasikan sebagai field canonical.'),
      no('C', 'kewajiban keluar berulang >= 30% di atas rata-rata 3 periode sebelumnya', ['evaluator', 'data'], 'Tidak ada kewajiban berulang; tidak ada rata-rata historis.'),
      no('D', 'instruksi reinvestasi/jatuh tempo valid sudah ada', ['data'], 'Tidak ada instruksi.'),
    ], cases: [
      M('C1', 'match', 'semua memenuhi', 'A1 B1 C1 D0', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.4, b: 10 }, expectFacts: { maturity_days: 10 } }),
      M('C2', 'nomatch', 'jatuh tempo 30 hari lagi', 'A0 B1 C1 D0', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.4, b: 30 }, expectFacts: { maturity_days: 30 } }),
      M('C3', 'nomatch', 'instruksi reinvestasi valid ada', 'A1 B1 C1 D1', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.4, b: 10 }, expectFacts: { maturity_days: 10 } }),
      M('C4', 'nomatch', 'dua produk: yang <= 14 hari bernilai 0.1, yang bernilai 0.4 jatuh tempo 40 hari (tidak ada satu produk yang memenuhi A dan B)', 'A0 B0 C1 D0', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.1, b: 10 }, expectFacts: { maturity_days: 10 } }),
      M('C5', 'boundary', 'tepat 14 hari, nilai tepat 0.25, kewajiban tepat +30%', 'A1 B1 C1 D0', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.25, b: 14 }, expectFacts: { maturity_days: 14 } }),
      M('C6', 'missing', 'riwayat kewajiban tidak ada', 'A1 B1 Cn D0', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.4, b: 10 }, expectFacts: { maturity_days: 10 } }),
      M('C7', 'missing', 'customer tanpa produk jatuh tempo (field maturity_days kosong)', 'A0 B0 Cn D0', { aum: 3, risk: MOD }),
    ] },
  { id: 'SR-07', title: 'Komitmen investasi berkala berisiko', intent: 'Instruksi investasi berkala gagal dua kali berturut-turut padahal kas tidak cukup.', logic: 'A AND B AND C AND NOT D', expr: AND(A, B, C, NOT(D)), type: 'investment', sev: 'medium',
    obj: 'Stress test: at-risk recurring investment commitment.', conds: [
      no('A', 'instruksi investasi berkala aktif', ['data', 'schema'], 'Tidak ada entitas instruksi berkala.'),
      no('B', '>= 2 eksekusi terjadwal berturut-turut gagal/terlewat', ['data', 'evaluator'], 'Tidak ada eksekusi terjadwal; tidak ada operator urutan/konsekutif.'),
      no('C', 'saldo kas layak < nominal cicilan berikutnya', ['data', 'evaluator'], 'Tidak ada nominal cicilan; tidak ada perbandingan field-ke-field (nilai kondisi hanya konstanta).'),
      no('D', 'instruksi dibatalkan/dijeda/diganti', ['data'], 'Tidak ada status instruksi.'),
    ], cases: [
      M('C1', 'match', 'dua eksekusi berturut-turut gagal dan saldo kurang', 'A1 B1 C1 D0'),
      M('C2', 'nomatch', 'hanya satu gagal', 'A1 B0 C1 D0'),
      M('C3', 'nomatch', 'dua gagal tetapi saldo cukup', 'A1 B1 C0 D0'),
      M('C4', 'nomatch', 'instruksi dijeda', 'A1 B1 C1 D1'),
      M('C5', 'boundary', 'tepat 2 gagal berturut-turut, saldo = nominal - 1 rupiah', 'A1 B1 C1 D0'),
      M('C6', 'missing', 'status eksekusi belum tersedia', 'A1 Bn C1 D0'),
    ] },
  { id: 'SR-08', title: 'Jatuh tempo investasi dan kekurangan pendanaan goal', intent: 'Produk tertaut goal jatuh tempo dan hasilnya menutup kekurangan dana goal.', logic: 'A AND B AND C AND D AND E', expr: AND(A, B, C, D, E), type: 'maturity', sev: 'high',
    obj: 'Stress test: maturity of a goal-linked product against a goal funding gap.', conds: [
      pa('A', 'produk tertaut ke goal jatuh tempo <= 30 hari', L('maturity_days', 'btw', '0', '30'), ['data', 'schema'], 'Hanya bagian "jatuh tempo <= 30 hari" yang dapat dinyatakan; relasi produk-goal tidak ada.'),
      no('B', 'kekurangan dana goal >= 20% dari target', ['data'], 'Tidak ada goal.'),
      no('C', 'hasil jatuh tempo menutup >= 30% dari sisa kekurangan', ['data', 'evaluator'], 'Tidak ada perbandingan field-ke-field.'),
      no('D', 'tidak ada instruksi jatuh tempo/reinvestasi valid', ['data'], 'Tidak ada instruksi.'),
      no('E', 'relasi produk-ke-goal terbukti eksplisit', ['data', 'schema'], 'Tidak ada relasi antar entitas.'),
    ], cases: [
      M('C1', 'match', 'semua memenuhi untuk produk dan goal tertaut', 'A1 B1 C1 D1 E1', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.4, b: 20 }, expectFacts: { maturity_days: 20 } }),
      M('C2', 'nomatch', 'produk tidak tertaut ke goal', 'A0 Bn Cn D1 E0', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.4, b: 20 }, expectFacts: { maturity_days: 20 } }),
      M('C3', 'nomatch', 'goal sudah terdanai penuh', 'A1 B0 C1 D1 E1', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.4, b: 20 }, expectFacts: { maturity_days: 20 } }),
      M('C4', 'nomatch', 'hasil jatuh tempo tidak cukup menutup kekurangan', 'A1 B1 C0 D1 E1', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.4, b: 20 }, expectFacts: { maturity_days: 20 } }),
      M('C5', 'boundary', 'tepat 30 hari, kekurangan tepat 20%, menutup tepat 30%', 'A1 B1 C1 D1 E1', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.4, b: 30 }, expectFacts: { maturity_days: 30 } }),
      M('C6', 'missing', 'data jatuh tempo basi (sumber WMS terlalu tua)', 'An B1 C1 D1 E1', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.4, b: 20 }, preset: 'stale', expectFacts: { maturity_days: 20 } }),
    ] },
  { id: 'SR-09', title: 'Perubahan eksposur lintas produk', intent: 'Nilai portofolio turun, ekuitas turun, kas naik, tanpa penjelasan penarikan/valuasi.', logic: 'A AND B AND C AND NOT (D OR E)', expr: AND(A, B, C, NOT(OR(D, E))), type: 'retention', sev: 'medium',
    obj: 'Stress test: cross-product exposure change.', conds: [
      no('A', 'nilai portofolio layak turun >= 20% dalam 30 hari', ['data', 'evaluator'], 'aum adalah nilai saat ini; tidak ada snapshot historis. aum_drop_pct adalah angka opportunity retention, bukan hasil hitung periode.'),
      no('B', 'eksposur ekuitas turun >= 30% relatif', ['data', 'evaluator'], 'Tidak ada eksposur historis per produk.'),
      no('C', 'eksposur kas naik >= 50% relatif', ['data', 'evaluator'], 'Tidak ada eksposur historis; penyebut nol tidak dapat diuji karena tidak ada operator rasio.'),
      no('D', 'dijelaskan penarikan/jatuh tempo tercatat', ['data'], 'Tidak ada daftar peristiwa penjelas.'),
      no('E', 'penyesuaian valuasi diketahui', ['data'], 'Tidak ada log valuasi.'),
    ], cases: [
      M('C1', 'match', 'semua memenuhi', 'A1 B1 C1 D0 E0'),
      M('C2', 'nomatch', 'persentase kas naik tetapi nilai kas tidak berubah', 'A1 B1 C0 D0 E0'),
      M('C3', 'nomatch', 'ekuitas turun karena jatuh tempo tercatat', 'A1 B1 C1 D1 E0'),
      M('C4', 'boundary', 'tepat 20%, 30%, 50%', 'A1 B1 C1 D0 E0'),
      M('C5', 'missing', 'snapshot historis tidak ada', 'An Bn Cn D0 E0'),
      M('C6', 'missing', 'tanggal konversi mata uang tidak konsisten (nilai tidak dapat dipercaya)', 'An B1 C1 D0 E0'),
      M('C7', 'missing', 'penyebut nol: eksposur kas sebelumnya 0 (kenaikan relatif tidak terdefinisi)', 'A1 B1 Cn D0 E0'),
    ] },
  { id: 'SR-10', title: 'Polis asuransi akan berakhir dan kasus layanan belum selesai', intent: 'Polis berakhir dalam 30 hari sementara permintaan layanan/klaim terkait menggantung.', logic: 'A AND B AND C AND NOT D', expr: AND(A, B, C, NOT(D)), type: 'retention', sev: 'medium',
    obj: 'Stress test: policy ending with an unresolved service case.', conds: [
      no('A', 'polis layak berakhir <= 30 hari', ['data', 'schema'], 'Insurance hanya label produk pada Opportunity; tidak ada entitas polis atau tanggal berakhir.'),
      no('B', 'permintaan layanan/klaim terkait belum selesai >= 7 hari', ['data', 'schema'], 'Tidak ada entitas kasus layanan.'),
      no('C', 'status permintaan termasuk status belum selesai yang layak', ['data'], 'Tidak ada status kasus.'),
      no('D', 'perpanjangan/polis pengganti sudah dikonfirmasi', ['data'], 'Tidak ada konfirmasi.'),
    ], cases: [
      M('C1', 'match', 'semua memenuhi', 'A1 B1 C1 D0'),
      M('C2', 'nomatch', 'polis berakhir > 30 hari', 'A0 B1 C1 D0'),
      M('C3', 'nomatch', 'kasus sudah selesai', 'A1 B0 C0 D0'),
      M('C4', 'nomatch', 'perpanjangan dikonfirmasi', 'A1 B1 C1 D1'),
      M('C5', 'boundary', 'tepat 30 hari dan tepat 7 hari', 'A1 B1 C1 D0'),
      M('C6', 'missing', 'polis dan kasus tidak dapat ditautkan', 'A1 Bn Cn D0'),
    ] },
  { id: 'SR-11', title: 'Keluhan layanan berulang lintas kanal', intent: 'Keluhan berulang di beberapa kanal, sebagian melanggar SLA, belum ada tindak lanjut setara.', logic: 'A AND B AND C AND D AND NOT E', expr: AND(A, B, C, D, NOT(E)), type: 'retention', sev: 'medium',
    obj: 'Stress test: repeated cross-channel service complaints.', conds: [
      no('A', '>= 3 keluhan layak dalam 30 hari', ['data', 'evaluator'], 'Tidak ada entitas keluhan; tidak ada count.'),
      no('B', 'lintas >= 2 kanal berbeda', ['data', 'evaluator'], 'Tidak ada kanal keluhan; tidak ada distinct-count.'),
      no('C', '>= 2 keluhan berkategori ternormalisasi sama', ['data', 'evaluator'], 'Tidak ada kategori; tidak ada group-by.'),
      no('D', 'minimal satu keluhan melanggar SLA penyelesaian', ['data'], 'Tidak ada konfigurasi/hasil SLA.'),
      no('E', 'sinyal tindak lanjut setara dalam masa cooldown', ['evaluator'], 'Cooldown ADA (g.cool: opportunity sejenis < N hari menekan sinyal), tetapi sebagai penekan keluaran, bukan operator NOT, dan tidak per "sinyal setara"; tidak ada rule yang dapat dibangun karena A-D tidak dapat dinyatakan.'),
    ], cases: [
      M('C1', 'match', 'semua memenuhi', 'A1 B1 C1 D1 E0'),
      M('C2', 'nomatch', 'tiga keluhan dengan kategori tidak terkait', 'A1 B1 C0 D1 E0'),
      M('C3', 'nomatch', 'catatan kasus duplikat (setelah dedupe < 3)', 'A0 B1 C1 D1 E0'),
      M('C4', 'nomatch', 'sinyal setara sebelumnya masih dalam cooldown', 'A1 B1 C1 D1 E1'),
      M('C5', 'boundary', 'tepat 3 keluhan, 2 kanal, 2 sekategori', 'A1 B1 C1 D1 E0'),
      M('C6', 'missing', 'konfigurasi SLA hilang', 'A1 B1 C1 Dn E0'),
    ] },
  { id: 'SR-12', title: 'Customer dorman dengan aktivitas bernilai tinggi baru', intent: 'Customer lama tidak berinvestasi tiba-tiba punya aktivitas besar baru.', logic: 'A AND B AND C AND D AND NOT E', expr: AND(A, B, C, D, NOT(E)), type: 'inactivity', sev: 'medium',
    obj: 'Stress test: dormant customer with new high-value activity.', conds: [
      no('A', 'tidak ada aktivitas investasi layak >= 120 hari', ['evaluator', 'schema'], 'days_since_txn adalah umur transaksi TERAKHIR jenis apa pun; bila C benar (aktivitas dalam 7 hari) nilainya <= 7, jadi A tidak dapat dinyatakan tanpa filter jenis (bertentangan dengan C).'),
      pa('B', 'masih ada saldo rekening/investasi layak', L('aum', 'gt', '0'), ['data'], 'aum > 0; tidak ada notion "layak".'),
      pa('C', 'ada aktivitas layak baru dalam 7 hari', L('idle_days', 'lte', '7'), ['data', 'evaluator'], 'idle_days = umur cash_in terakhir (hanya jenis cash_in, hanya saat kas > 0).'),
      pa('D', 'nominal >= Rp100 jt (atau ambang khusus customer)', L('last_cashin', 'gte', '0.1'), ['schema', 'data'], 'last_cashin = nilai cash_in terakhir; ambang khusus per customer tidak didukung (nilai kondisi konstanta sama untuk semua customer).'),
      no('E', 'aktivitas reversal, duplikat, atau dibuat sistem', ['data'], 'Transaction tidak membawa penanda reversal/duplikat/sumber.'),
    ], cases: [
      M('C1', 'match', 'semua memenuhi', 'A1 B1 C1 D1 E0', { aum: 2, risk: MOD, txns: [{ type: 'cash_in', ago: 3, amt: 0.15 }, { type: 'subscription', ago: 200, amt: 0.1 }], expectFacts: { idle_days: 3, last_cashin: 0.15 } }),
      M('C2', 'nomatch', 'nominal di bawah ambang', 'A1 B1 C1 D0 E0', { aum: 2, risk: MOD, txns: [{ type: 'cash_in', ago: 3, amt: 0.05 }, { type: 'subscription', ago: 200, amt: 0.1 }], expectFacts: { idle_days: 3, last_cashin: 0.05 } }),
      M('C3', 'nomatch', 'peristiwa baru adalah reversal', 'A1 B1 C1 D1 E1', { aum: 2, risk: MOD, txns: [{ type: 'cash_in', ago: 3, amt: 0.15 }, { type: 'subscription', ago: 200, amt: 0.1 }], expectFacts: { idle_days: 3, last_cashin: 0.15 } }),
      M('C4', 'nomatch', 'tidak ada saldo layak', 'A1 B0 C1 D1 E0', { aum: 0, risk: MOD, txns: [{ type: 'cash_in', ago: 3, amt: 0.15 }, { type: 'subscription', ago: 200, amt: 0.1 }], expectFacts: { idle_days: null } }),
      M('C5', 'nomatch', 'peristiwa sudah diproses (opportunity sejenis dibuat 3 hari lalu)', 'A1 B1 C1 D1 E1', { aum: 2, risk: MOD, txns: [{ type: 'cash_in', ago: 3, amt: 0.15 }, { type: 'subscription', ago: 200, amt: 0.1 }], prior: [{ type: 'inactivity', createdAgo: 3 }], expectFacts: { idle_days: 3 } }),
      M('C6', 'nomatch', 'ada aktivitas investasi 60 hari lalu (A salah)', 'A0 B1 C1 D1 E0', { aum: 2, risk: MOD, txns: [{ type: 'cash_in', ago: 3, amt: 0.15 }, { type: 'subscription', ago: 60, amt: 0.1 }], expectFacts: { idle_days: 3 } }),
      M('C7', 'boundary', 'tepat 7 hari dan tepat 0.1', 'A1 B1 C1 D1 E0', { aum: 2, risk: MOD, txns: [{ type: 'cash_in', ago: 7, amt: 0.1 }, { type: 'subscription', ago: 120, amt: 0.1 }], expectFacts: { idle_days: 7, last_cashin: 0.1 } }),
    ] },
  { id: 'SR-13', title: 'Kecepatan transaksi dibanding baseline historis', intent: 'Lonjakan jumlah transaksi 24 jam terhadap baseline 30 hari (pola sintetis).', logic: 'A AND B AND C AND D AND NOT E', expr: AND(A, B, C, D, NOT(E)), type: 'inactivity', sev: 'medium', oos: true,
    obj: 'Stress test: transaction velocity against a historical baseline.', conds: [
      no('A', '>= 10 transaksi layak dalam 24 jam', ['evaluator', 'scope'], 'Tidak ada count berjendela; tanggal transaksi harian.'),
      no('B', 'jumlah >= 3x rata-rata harian 30 hari sebelumnya', ['evaluator', 'scope'], 'Tidak ada baseline/rata-rata; tidak ada perbandingan field-ke-field atau kali-lipat.'),
      no('C', 'nilai agregat melebihi minimum yang dikonfigurasi', ['evaluator'], 'Tidak ada agregat jumlah (sum).'),
      no('D', 'baseline punya data valid yang cukup', ['data', 'evaluator'], 'Tidak ada ukuran kelengkapan baseline.'),
      no('E', 'dijelaskan pengecualian batch/pemeliharaan', ['data', 'scope'], 'Tidak ada kalender pengecualian.'),
    ], cases: [
      M('C1', 'match', 'semua memenuhi', 'A1 B1 C1 D1 E0'),
      M('C2', 'nomatch', 'jumlah 12 tetapi rata-rata historis 10/hari', 'A1 B0 C1 D1 E0'),
      M('C3', 'nomatch', '3x baseline tetapi di bawah minimum nilai tetap', 'A1 B1 C0 D1 E0'),
      M('C4', 'nomatch', 'baseline kurang hari (D salah)', 'A1 B1 C1 D0 E0'),
      M('C5', 'nomatch', 'peristiwa batch menggelembungkan jumlah', 'A1 B1 C1 D1 E1'),
      M('C6', 'boundary', 'tepat 10 transaksi dan tepat 3,0x', 'A1 B1 C1 D1 E0'),
    ] },
  { id: 'SR-14', title: 'Beberapa indikator peringatan independen', intent: 'Beberapa kategori peringatan berbeda hadir bersamaan (bukan kesimpulan kesulitan keuangan).', logic: 'A AND (B OR C) AND D AND NOT E', expr: AND(A, OR(B, C), D, NOT(E)), type: 'retention', sev: 'medium',
    obj: 'Stress test: several independent warning indicators.', conds: [
      no('A', 'minimal satu goal aktif terlambat >= 30 hari', ['data', 'schema'], 'Tidak ada goal.'),
      no('B', 'eksekusi investasi berkala gagal dalam 30 hari', ['data', 'schema'], 'Tidak ada eksekusi berkala.'),
      no('C', 'pembayaran kontraktual berlaku dan terlambat', ['data', 'schema'], 'Tidak ada pembayaran kontraktual.'),
      no('D', '>= 2 kategori peringatan berbeda hadir', ['evaluator'], 'Tidak ada distinct-count atas hasil kondisi lain.'),
      no('E', 'sinyal setara sudah dibuat dalam 14 hari', ['evaluator'], 'Cooldown ADA (g.cool = 14 menekan keluaran), tetapi bukan operator NOT; tidak ada rule yang dapat dibangun karena A-D tidak dapat dinyatakan.'),
    ], cases: [
      M('C1', 'nomatch', 'hanya goal terlambat', 'A1 B0 C0 D0 E0'),
      M('C2', 'match', 'goal dan eksekusi berkala gagal', 'A1 B1 C0 D1 E0'),
      M('C3', 'match', 'goal dan pembayaran kontraktual terlambat', 'A1 B0 C1 D1 E0'),
      M('C4', 'nomatch', 'customer tanpa produk berpembayaran kontraktual (C tidak berlaku)', 'A1 B0 C0 D0 E0'),
      M('C5', 'nomatch', 'sinyal setara dalam cooldown', 'A1 B1 C0 D1 E1'),
      M('C6', 'missing', 'satu sumber peringatan tidak tersedia (data eksekusi berkala)', 'A1 Bn C0 Dn E0'),
      M('C7', 'boundary', 'goal terlambat tepat 30 hari, tepat 2 kategori', 'A1 B1 C0 D1 E0'),
    ] },
  { id: 'SR-15', title: 'Aturan komposit goal, portofolio, dan jatuh tempo', intent: 'Goal tertinggal dengan kekurangan besar, produk tertaut jatuh tempo, portofolio kalah, dan tekanan kas.', logic: 'A AND B AND C AND D AND (E OR F) AND NOT G', expr: AND(A, B, C, D, OR(E, F), NOT(G)), type: 'maturity', sev: 'high',
    obj: 'Stress test: composite of goal, portfolio and maturity.', conds: [
      no('A', 'goal aktif tertinggal >= 45 hari', ['data', 'schema'], 'Tidak ada goal.'),
      no('B', 'kekurangan dana goal >= Rp300 jt', ['data'], 'Tidak ada goal.'),
      pa('C', 'produk tertaut eksplisit ke goal itu jatuh tempo <= 21 hari', L('maturity_days', 'btw', '0', '21'), ['data', 'schema'], 'Hanya "jatuh tempo <= 21 hari" yang dapat dinyatakan; "tertaut eksplisit ke goal itu" tidak.'),
      no('D', 'portofolio terkait di bawah benchmark 90 hari', ['data', 'evaluator'], 'Tidak ada return/benchmark/relasi.'),
      no('E', 'cadangan kas di bawah ambang yang dikonfigurasi', ['data'], 'cash_balance ada, tetapi "cadangan kas" tidak didefinisikan; proxy tidak dipakai karena berada di cabang OR.'),
      no('F', 'kewajiban jatuh tempo 30 hari > cadangan kas tersedia', ['data', 'evaluator'], 'Tidak ada kewajiban; tidak ada perbandingan field-ke-field.'),
      no('G', 'instruksi valid yang menyelesaikan peristiwa jatuh tempo ada', ['data'], 'Tidak ada instruksi.'),
    ], cases: [
      M('C1', 'match', 'semua memenuhi untuk goal, produk, portofolio tertaut', 'A1 B1 C1 D1 E1 F0 G0', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.4, b: 15 }, expectFacts: { maturity_days: 15 } }),
      M('C2', 'nomatch', 'produk yang jatuh tempo milik goal lain', 'A1 B1 C0 D1 E1 F0 G0', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.4, b: 15 }, expectFacts: { maturity_days: 15 } }),
      M('C3', 'nomatch', 'portofolio di atas benchmark', 'A1 B1 C1 D0 E1 F0 G0', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.4, b: 15 }, expectFacts: { maturity_days: 15 } }),
      M('C4', 'nomatch', 'E dan F sama-sama salah', 'A1 B1 C1 D1 E0 F0 G0', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.4, b: 15 }, expectFacts: { maturity_days: 15 } }),
      M('C5', 'nomatch', 'peristiwa jatuh tempo sudah diselesaikan instruksi valid', 'A1 B1 C1 D1 E1 F0 G1', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.4, b: 15 }, expectFacts: { maturity_days: 15 } }),
      M('C6', 'missing', 'data portofolio tertaut hilang', 'A1 B1 C1 Dn E1 F0 G0', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.4, b: 15 }, expectFacts: { maturity_days: 15 } }),
      M('C7', 'boundary', 'tepat 21 hari', 'A1 B1 C1 D1 E1 F0 G0', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.4, b: 21 }, expectFacts: { maturity_days: 21 } }),
      M('C8', 'match', 'beberapa goal dan produk pada customer yang sama; hanya satu rangkaian memenuhi semuanya', 'A1 B1 C1 D1 E1 F0 G0', { aum: 3, risk: MOD, opp: { type: 'maturity', a: 0.4, b: 15 }, expectFacts: { maturity_days: 15 } }),
    ] },
];

/** The business expectation, derived from the truth vector by the formula only (Kleene three-valued logic): signal / nosignal / ne. */
export type Out = 'signal' | 'nosignal' | 'ne';
export function evalExpr(e: Expr, t: Record<string, boolean | null>): boolean | null {
  if (e.k === 'v') { const x = t[e.id]; if (x === undefined) throw new Error('truth missing ' + e.id); return x; }
  if (e.k === 'not') { const x = evalExpr(e.a, t); return x === null ? null : !x; }
  const r = e.a.map((x) => evalExpr(x, t));
  if (e.k === 'and') return r.some((x) => x === false) ? false : r.some((x) => x === null) ? null : true;
  return r.some((x) => x === true) ? true : r.some((x) => x === null) ? null : false;
}
export const expected = (s: Scenario, c: Case): Out => { const r = evalExpr(s.expr, c.truth); return r === null ? 'ne' : r ? 'signal' : 'nosignal'; };
