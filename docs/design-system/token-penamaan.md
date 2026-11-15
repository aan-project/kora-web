# Penamaan variabel `:root` dan variabel komponen (audit; dieksekusi di DS 2.79 dengan jawaban owner 2026-11-13)

Dasar: 34 variabel didefinisikan di CSS, 102 dipakai lewat `var(--...)`, ditambah token warna yang dibuat mesin warna (`src/design-system/tokens`). "Dipakai" = jumlah pemakaian di `src/design-system/styles`.

## A. Yang sudah jelas (tidak diubah)
Warna: `--color-<peran>-<intent>-<level>`, misalnya `--color-surface-brand-subtle-1`, `--color-foreground-danger-default`, `--color-border-neutral-subtle`. Peran (foreground, surface, border, background), intent, dan level terbaca dan konsisten, dipakai di ratusan tempat. Satu-satunya yang kurang jelas adalah angka pada teks netral (`foreground-neutral-subtle-3` dan `-4`, 154 pemakaian): yang mana lebih redup? Lihat pertanyaan 2.

## B. Token global `:root` yang singkatannya kurang jelas

| Sekarang | Dipakai | Usulan | Catatan |
|---|---|---|---|
| `--font` | 2 | `--font-family` | |
| `--fs-xs/sm/md/lg` | 104 / 119 / 21 / 17 | `--font-size-xs/sm/md/lg` | |
| `--fs-h-sm/md/lg/xl` dan `--fs-h3` | 5 / 9 / 1 / 3 dan 1 | `--font-size-heading-sm/md/lg/xl` | `--fs-h3` ganda dengan `--fs-h-md`: digabung |
| `--lh-xs/sm/md/lg` | 10 / 7 / 6 / 4 | `--line-height-xs/sm/md/lg` | |
| `--lh-h-sm/md/lg/xl` | 1 / 4 / 0 / 2 | `--line-height-heading-sm/md/lg/xl` | `--lh-h-lg` tak terpakai |
| `--ls` | 1 | `--letter-spacing` | |
| `--fwd` | 148 | `--font-weight-shift` | pergeseran bobot font dari Branding (FW-02) |
| `--r-card/badge/pill` | 51 / 2 / 2 | `--radius-card/badge/pill` | |
| `--pad` | 20 | `--page-padding` | padding halaman |
| `--dur-fast/base/slow/page` | 8 / 4 / 2 / 1 | `--duration-fast/base/slow/page` | |
| `--ease-out` | 6 | `--easing-out` | |
| `--scrim` | 1 | `--color-overlay-scrim` | masuk keluarga warna |

## C. Variabel milik komponen (diberi awalan nama komponen)

| Sekarang | Komponen | Usulan |
|---|---|---|
| `--x-def`, `--x-h`, `--x-p`, `--x-fg`, `--x-bd`, `--x-sub`, `--x-on` (tentang 50 pemakaian) | Button, Tabs, Badge, Widget (set intent) | `--intent-default`, `--intent-hover`, `--intent-pressed`, `--intent-foreground`, `--intent-border`, `--intent-subtle`, `--intent-on-default` |
| `--cbg` | Card body | `--card-gap` |
| `--dbp` | Drawer body | `--drawer-padding` |
| `--ds-l`, `--ds-w`, `--dsh` | hero Design page | `--hero-left`, `--hero-width`, `--hero-height` |
| `--f`, `--g` | Dialog | `--dialog-foreground`, `--dialog-glow` |
| `--fa` | tabel, kolom aksi kedua | `--frozen-column-offset` |
| `--rh`, `--rp`, `--hp` | tabel (ukuran S/M/L) | `--table-row-height`, `--table-row-padding`, `--table-head-padding` |
| `--n`, `--p`, `--i` | SegmentedControl | `--seg-count`, `--seg-from`, `--seg-to` |
| `--sz`, `--th` | ring pada stat card | `--ring-size`, `--ring-thickness` |
| `--v` | ring skor profil | `--ring-value` |
| `--tt-bg`, `--tt-arrow` | Tooltip | `--tooltip-bg`, `--tooltip-arrow` |
| `--kb-top`, `--kb-h`, `--kb-bot` | Kanban | `--kanban-top`, `--kanban-height`, `--kanban-bottom` |
| `--lgg` | halaman masuk | `--sign-in-glow` |

## D. Dampak
Selain CSS (lewat postcss, bukan search-and-replace): atribut `style` yang menulis variabel dari TSX (`--n`, `--p`, `--i`, `--x-*`), pembacaan nilai lewat `cssVar`, golden `css-source` dan `ds-page` (nama token tercetak di halaman Color dan Typography), tes aturan yang membaca teks CSS, dokumen yang dihasilkan, register, dan referensi skill Praisindo. Tampilan tidak berubah (snapshot visual tetap sama).

## E. Pertanyaan untuk owner
1. **Gaya nama:** kata lengkap (`--font-size-md`, usulan saya, lebih mudah dipahami) atau singkatan yang konsisten (`--fs-md`, sudah ada)?
2. **Warna teks netral:** biarkan `foreground-neutral-subtle-3/-4`, atau beri nama semantik (`--color-text-secondary`, `--color-text-tertiary`) sebagai nama baru?
3. **Alias lama:** hapus total nama lama (usulan saya, tidak ada pemakai lain di luar repo), atau simpan alias sementara?

## Jawaban owner dan hasil (DS 2.79)
1. Gaya nama: **singkatan yang konsisten** (bukan kata lengkap). `--fs-*`, `--lh-*`, `--ls`, `--r-*`, `--dur-*`, `--ease-out`, `--tt-*`, `--kb-*` dipertahankan; yang tidak konsisten diganti: `--font` ke `--ff`, `--fwd` ke `--fw-shift`, `--pad` ke `--page-pad`, `--scrim` ke `--color-scrim`. Variabel komponen: `--int-*` (set intent), `--card-gap`, `--drawer-pad`, `--hero-l/-w/-h`, `--dlg-fg/-glow`, `--frozen-r`, `--tbl-row-h/-row-pad/-head-pad`, `--seg-n/-from/-to`, `--ring-sz/-th/-v`, `--sign-glow`.
2. Warna teks netral hanya **7** (5 dipakai), jadi diberi nama semantik: `--color-text-primary` (default), `-secondary` (subtle-4), `-tertiary` (subtle-3), `-muted` (subtle-2, belum dipakai), `-faint` (subtle-1, belum dipakai), `-white`, `-black`. Warna teks dengan intent lain tetap `--color-foreground-<intent>-*`.
3. Nama lama dihapus total. Golden oracle (CSS dan markup prototipe) tetap memakai nama lama; `tests/unit/helpers/legacy.ts` membaca teks kembali ke nama lama untuk perbandingan.
- `--fs-h3` tidak pernah didefinisikan (selalu jatuh ke 20px). Dibiarkan; perlu keputusan bila ingin dirapikan.
