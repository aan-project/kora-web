# Inventaris drawer (aturan DK-01, 2026-11-11)

Hasil pemindaian semua `<Drawer>` di `src/features` (tanpa halaman Design). Penjaga: `tests/unit/rules/decisions.rules.test.tsx` `[DK-01]` dan `tools/dk01_allowlist.json`. Kolom Tahap: `tetap` = bukan pelanggaran, `keep` = pengecualian DK-04 (aksi kontekstual), 1 sampai 3 = menunggu konversi ke halaman form.

## Pelanggar (drawer berisi form dengan tombol Save)
| Drawer | Berkas | Jenis | Keputusan | Tahap |
|---|---|---|---|---|
| Engagement brief (tambah / ubah) | `marketing/BriefFormPage.tsx` | tambah-ubah catatan | halaman form (SELESAI tahap 1; drawer baca-saja `BriefDrawer` tetap, DK-10) | 1 (pilot) |
| Audience builder (segmen: tambah / ubah) | `marketing/AudFormPage.tsx` | tambah-ubah catatan, dua langkah | halaman stepper (SELESAI tahap 1; `AudDrawer` dihapus) | 1 (pilot) |
| Execution routing (ubah rute) | `integration/ExecRouting.tsx` (`RoutePage`) | ubah konfigurasi | halaman form (SELESAI tahap 2) | 2 |
| Pemetaan sinyal (tambah / ubah / petakan antrean) dan batas kesegaran sinyal | `integration/ExternalBody.tsx` (`MapPage`, `StalePage`) | ubah konfigurasi | halaman form (SELESAI tahap 2) | 2 |
| Ambang kesegaran sumber (Source systems) | `integration/IntegrationPage.tsx` (`ThrPage`) | ubah konfigurasi, 1 input | halaman form (SELESAI tahap 2) | 2 |
| Kelola sub kelas produk | `products/ProductsDrawers.tsx` (`SubsDrawer`) | tambah catatan | tetap drawer (keputusan owner 2026-11-11, dikembalikan di 2.67) | - |
| Konfigurasi laporan | `reports/RepDrawers.tsx` (`RepCfgPage`) | ubah konfigurasi, 8 input | halaman form `#/reports/configure` (SELESAI tahap 3) | 3 |
| Log outcome aktivitas | `activities/ActFlowDrawers.tsx` | aksi kontekstual (3 input) | tetap drawer sm (DK-04) | keep |
| Tolak rekomendasi dengan alasan | `rx/RxPanel.tsx` | aksi kontekstual | tetap (DK-04) | keep |

## Bukan pelanggar (periksa bila ada perubahan)
- **Filter lanjutan dan pilih kolom** (`tbl.adv`, `tbl.colsT`): Customers, Opportunities, Activities, Signal rules, Marketing, Products, Users, Audit log, Analytics, Customer 360, dan `shared/ColumnsDrawer.tsx` (DK-11).
- **Pratinjau baca-saja:** Users (dua drawer, OG-06), Audit log detail, Rx (detail, perbandingan), konteks editor rule, hasil rule, Marketing (brief dan segmen yang tidak bisa diubah, permintaan), Login SSO, Help (daftar laporan dan topik) (DK-10).
- **Ekspor:** `export/ExportDrawer.tsx`, `ExportColumnsDrawer.tsx` (DK-06).
- **Aksi kontekstual dengan input sedikit yang tidak terdeteksi penjaga** (tidak punya tombol Save berlabel kunci save): Take action (`opportunities/TakeDrawer.tsx`, 6 input), Assign dan Dismiss (`BulkDrawers.tsx`), Tambah ke segmen (`marketing/ToaDrawer.tsx`), Reschedule (`ActFlowDrawers.tsx`), Perf thresholds (`rules/PerfCard.tsx`), ambang di Data & Integration (`IntegrationPage.tsx`), Tolak atau setujui permintaan (`marketing/ReqDrawer.tsx`). Perlu diperiksa pada tahap 2 dan 3: yang ternyata mengubah catatan atau konfigurasi dijadikan halaman, yang aksi tetap.

## Keputusan owner (2026-11-11)
- **Preferences** (`profile/ProfileDrawers.tsx`, `prefs.title`): **tetap drawer** (keputusan Aan). Pengaturan pengguna yang tersimpan langsung, dihitung sebagai DK-03 (satu nilai di tempat) dan bukan add / edit catatan.
- **Slot logo Branding** (`admin/BrandingView.tsx`): **tetap drawer** (keputusan Aan). Pemilih unggah logo, bukan add / edit catatan.
- Keduanya tidak terdeteksi penjaga DK-01 (tanpa dua field dan tombol Save) dan tidak masuk allowlist; jangan diubah menjadi halaman tanpa keputusan baru dari Aan.
