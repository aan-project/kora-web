# Menu Design System: audit pengelompokan dan penamaan (disetujui owner 2026-11-12, dieksekusi di DS 2.76)

Dasar: kosakata MUI, Bootstrap, Material, Radix/shadcn. "Jml file" = berapa file `src` yang memakai nama itu (dampak ganti nama). Tidak ada yang diubah di kode sebelum Anda setuju.

## A. Pengelompokan yang dikoreksi

| Sekarang | Masalah | Usulan |
|---|---|---|
| OTP and stepper | dua hal tak berkaitan | pisah: **OTP input** dan **Number input** |
| Steps | nama bertabrakan dengan Stepper angka; istilah universalnya wizard | **Wizard** |
| Tags and chips input | panjang, ganda | **Tag input** |
| Choice | tidak universal | **Checkbox and radio** (OptionCard ikut: lihat B) |
| Collapse card | tidak universal | **Accordion** |
| Jump rail | istilah internal | **Anchor navigation** |
| States | terlalu umum | **Empty and error states** |
| Search (SearchCombo dan SiteSearch) | dua komponen berbeda di satu halaman | tetap satu halaman, tapi pisah jelas: **Search bar** (toolbar tabel) dan **Global search** (sidebar) |
| Segmented control | `SegToggle` dan `.seg` (grup tombol) sama-sama "segmented" | satu halaman, dua contoh; lihat catatan 2 di bawah |
| Avatar and icon tile | boleh, tapi `LiIc` namanya tidak jelas | **Avatar and icon tile** (komponen: Avatar, IconTile) |

Halaman lain tidak berubah (Button, Badge, Chip, Tooltip, Text field, Select, Date field, Phone, Switch, File drop, Tabs, Sidebar, Pagination, Card, Drawer, Modal and dialog, Menu and popover, Table, List rows, Widgets, Detail layout, Alert, Toast, Notifications, dan semua Pattern).

## B. Nama komponen yang tidak universal atau bertabrakan

| Sekarang | Jml file | Usulan | Alasan |
|---|---|---|---|
| `StepNav` (+ kelas `.sn-*`, 19 kelas) | 8 | `Wizard` (`.wz-*`) | permintaan Anda; bertabrakan dengan `Stepper` |
| `Stepper` | 5 | `NumberInput` | stepper = wizard di MUI/Bootstrap |
| `SegToggle` (+ `.sgt*`) | 12 | `SegmentedControl` | nama universal |
| `Av` | 7 | `Avatar` | singkatan |
| `LiIc` | 22 | `IconTile` | singkatan tak terbaca |
| `GroupT` | 18 | `GroupTitle` | singkatan |
| `DR` | 32 | `DetailRow` | singkatan |
| `Sugg` | 2 | `ShortcutChips` | singkatan |
| `LinkBtn` / `RetryBtn` / `AlertBtn` | 35 / 24 / 29 | `LinkButton` / `RetryButton` / `AlertAction` | singkatan `Btn` |
| `RowMenu` | 9 | `ActionMenu` | halaman dan teks sudah memakai "Action menu" |
| `TipIcon` | 7 | `InfoTooltip` | satu keluarga dengan Tooltip |
| `JumpLayout` | 9 | `AnchorNav` | lihat A |
| `EdgeToggle` | 4 | `SidebarToggle` | menjelaskan fungsinya |
| `OptionCard` | 5 | `RadioCard` | istilah shadcn/Chakra |
| `CollapseCard` | 3 | `Accordion` | istilah universal |
| `StdHead` | 26 | `PageHeader` | sama dengan nama halaman |
| `SearchCombo` | 15 | `SearchBar` | "combo" menyesatkan (bukan combobox) |
| `SiteSearch` | 4 | `GlobalSearch` | |
| `DotBadge` | 1 | `StatusDot` | |
| `SimpleTbl` / `ListTable` | 21 / 5 | `Table` / `DataTable` | "Simple" tidak informatif |
| `GroupInput` | 2 | `GroupedNumberInput` | KTP, NPWP, kartu |
| `FileDrop` | 3 | `FileUpload` | istilah universal |
| `Section` (komponen) | 8 | `PlainSection` | bertabrakan dengan elemen HTML dan section halaman |

## C. Perlu keputusan Anda (bukan sekadar ganti nama)

1. **`ErrState` (27 file) dan `ErrorState` (3 file)** adalah dua komponen untuk hal yang sama. Usul: gabung jadi satu `ErrorState` (ukuran sm dan md lewat prop).
2. **`.seg` (grup tombol) dan `SegToggle`** keduanya segmented. Usul: tetap dua, tapi `.seg` dijelaskan sebagai "Button group" di halaman Button, supaya pencarian "segmented" hanya menemukan satu.
3. **`WoCard`** (card tanpa header, 18 file) lebih tepat menjadi `Card` tanpa prop `title`. Itu perubahan API, bukan ganti nama.
4. **`KPI` dan `StatCards`** tumpang tindih. Usul: biarkan, tapi dua-duanya di halaman Widgets dengan penjelasan kapan dipakai.
5. **`DialogTpl`, `ModalCard`, `Modal`** tiga nama untuk dialog. Usul: `DialogTpl` jadi `Dialog`, `ModalCard` jadi `DialogCard`.

## D. Dampak dan cara mengerjakan
- Ganti nama komponen lewat rename TypeScript (aman). Kelas CSS lewat postcss, bukan search-and-replace (aturan PR-01, PR-02). Setelah itu `npm run check:css`.
- Ikut diperbarui: golden `css-source` dan `ds-page`, tes aturan yang membaca nama dari sumber, register (nama di teks aturan), 34 artikel Help bila menyebut nama, dokumen yang dihasilkan, changelog, dan halaman Design.
- Snapshot visual tidak berubah (tampilan sama).
- Skill Praisindo ikut disinkronkan setelah ini (nama baru di referensi).

## Hasil eksekusi (DS 2.76)
- Keputusan C1 sampai C5: semuanya ya (ErrorState satu, `.seg` tetap dua dengan penjelasan, `WoCard` jadi `Card` tanpa `title`, KPI dan StatCards dibiarkan, `Dialog`/`DialogCard`).
- `ListTable` **tidak** diganti `DataTable`: nama itu sudah dipakai adapter data table (`src/design-system/adapters`). Nama tetap `ListTable`.
- Kelas yang ikut berganti: `.sn-*` ke `.wz-*`, `.sgt*` ke `.sgc*`, `.cc*` (Accordion) ke `.acc*`, `.j*` ke `.anv*`, `.ss*` ke `.gs*`, `.sbtc*` ke `.rdc*`, `.wo-card` ke `.card-bare`. Kelas kecil milik helper (`.dr`, `.av`, `.grpt`) dan `.ccb` tombol kode negara Phone tidak diganti.
- Halaman: 53 (OTP input dan Number input dipisah).
