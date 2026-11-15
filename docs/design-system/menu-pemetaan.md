# Menu Design System: pemetaan lama ke baru (disetujui owner 2026-11-12, dieksekusi di DS 2.75)

Opsi A: satu halaman per item, alamat `#/design/<id>`. Satu komponen hanya punya satu halaman; di tempat lain hanya tautan "lihat juga". Pencarian berdasarkan nama dan alias. Id section lama dipertahankan sebagai alias sementara.

Kolom "Dari" memakai id section lama.

## Guide (3)
| Halaman | Isi | Dari |
|---|---|---|
| Getting started | pengantar, cara membaca | start |
| What's new | changelog | changes |
| Principles | prinsip | principles |

## Foundations (6)
| Halaman | Isi | Dari |
|---|---|---|
| Color | token warna, intent | colors |
| Typography | skala tipe, bobot font | type |
| Spacing, radius, elevation | jarak, radius, bayangan | space |
| Grid 4px | aturan grid | grid4 |
| Icons | ikon | icons |
| Motion | gerak | motion |

## Components

### Actions
| Halaman | Komponen | Alias | Dari |
|---|---|---|---|
| Button | Button, LinkBtn, tombol ikon, button group (`.seg`) | tombol, link button | buttons, selection |

### Labels
| Halaman | Komponen | Alias | Dari |
|---|---|---|---|
| Badge | Badge, domain badge (status, prioritas, peran...) | status, label | badges |
| Chip | Chip (hitungan, tag, filter cepat, removable); perbandingan Badge dan Chip hanya di sini | tag, pill | chips, badges |
| Tooltip | Tooltip, TipIcon | hint, bantuan | tooltip |
| Avatar and icon tile | Av, LiIc, ProductLogo, Logo | logo, avatar | lists, nav |

### Inputs
| Halaman | Komponen | Alias | Dari |
|---|---|---|---|
| Text field | Input (termasuk uang, satuan, hint), Textarea, GroupInput (KTP, NPWP, kartu), PasswordInput | input, form field | forms |
| Select | Select (biasa, lebih dari lima opsi, kecil), RichSelect, MultiSelect | dropdown, combo, pilihan | forms |
| Date field | DateField (tunggal, rentang) | kalender, tanggal | forms |
| Phone | PhoneInput | telepon, kode negara | forms |
| Choice | checkbox, RadioGroup, OptionCard | radio, centang | selection |
| Switch | Switch (hideLabel, tersimpan) | toggle | selection |
| Segmented control | SegToggle (md, sm), `.lgt` (toggle bahasa) | tab pilihan, toggle group | forms, selection |
| Tags and chips input | TagInput | tag input | forms |
| OTP and stepper | OtpInput, Stepper | kode, angka | forms |
| File drop | FileDrop | upload | forms |

### Navigation
| Halaman | Komponen | Alias | Dari |
|---|---|---|---|
| Tabs | Tabs (underline, segmented), DrawerTabs | tab | tabs |
| Steps | StepNav (semua varian) | stepper, wizard, langkah | nav |
| Breadcrumb | Breadcrumb | remah roti | nav, pagehead |
| Jump rail | JumpLayout | daftar isi, anchor | nav, layouts |
| Sidebar | `.nav`, EdgeToggle, panel aksi | menu, navigasi | nav |
| Search | SearchCombo, SiteSearch | pencarian, cari | forms, selection |
| Pagination | Pagination | halaman, paging | tables |

### Containers
| Halaman | Komponen | Alias | Dari |
|---|---|---|---|
| Card | Card, WoCard, Section, GroupT, DR, Disclaimers | kartu | cards, nav |
| Collapse card | CollapseCard | accordion, lipat | cards |
| Drawer | Drawer (sm, md, lg, Back) | panel samping | overlays |
| Modal and dialog | Modal, ModalCard, DialogTpl | konfirmasi, popup | overlays |
| Menu and popover | RowMenu (`.pop`), popover field | dropdown menu, aksi baris | overlays |

### Data display
| Halaman | Komponen | Alias | Dari |
|---|---|---|---|
| Table | SimpleTbl, ListTable, baris terbuka, pola List (toolbar, filter, kolom) | tabel, daftar | tables, lists |
| List rows | `.li`, LiIc, PrioRow, BriefRow, `.si2` | baris, daftar | lists |
| Widgets | KPI, StatCards, W* (tren, donat, gauge, progress), Delta, Spark, Ring | kpi, statistik, grafik | widgets |
| Detail layout | DetailLayout, DetailPanel, DetailSummary | detail | layouts |

### Feedback
| Halaman | Komponen | Alias | Dari |
|---|---|---|---|
| Alert | Alert (semua varian), AlertBtn, ChangeNotice | banner, peringatan | alerts, feedback |
| Toast | Toast | notifikasi singkat, snackbar | overlays |
| States | EmptyState, ErrState, LoadingState, ErrorState, RetryBtn | kosong, error, memuat | feedback |
| Notifications | NotificationBell, Item, Popover, Panel | lonceng | overlays |

## Patterns (halaman sendiri, dapat dipakai di produk lain)
| Halaman | Isi | Dari |
|---|---|---|
| Page header | StdHead, breadcrumb, judul, aksi | pagehead |
| Page layouts | List, Detail 2 dan 3 panel, Form, jump rail, Home, Sign in | layouts |
| Form pages | FormShell, stepper, leave dialog | layouts, nav |
| Mobile | bottom nav, off-canvas | mobile |
| Signal rules | field, operator, nilai; status; hasil; AND/OR; tip | sigrules |
| Activity log | LogList, ProfileCard, UserName, CustomerName | alog |
| Kanban | KanbanBoard, KanbanCard | kanban |
| Recommendation | RecommendationPickDrawer, kartu rencana | overlays |

## Content and quality (2)
| Halaman | Isi | Dari |
|---|---|---|
| Content and language | gaya tulisan, dua bahasa | content |
| Negative scenarios | skenario error | scenarios |

## Hasil
- 54 halaman: 3 Guide, 6 Foundations, 35 komponen (7 group sebagai label menu, bukan halaman), 8 pola dan 2 Content and quality.
- Tidak ada komponen dengan dua halaman.
- Tabel Badge/Chip, SegToggle, Alert, Card, dan SimpleTbl masing-masing tinggal satu tempat.

## Perubahan saat eksekusi (DS 2.75)
- 52 halaman, bukan 54: **Breadcrumb** dan **Form pages** tidak punya contoh sendiri (breadcrumb hanya ada di dalam contoh header halaman; halaman form hanya satu kartu di daftar layout), jadi Breadcrumb ikut **Page header** dan Form pages ikut **Page layouts** (alias tetap bisa dicari).
- Tiga contoh dipakai dua halaman karena pola memang memakainya: Alert dan SimpleTbl di Signal rules, Card di contoh Steps (tertulis di aturan DS-20).
- Alamat lama (`#/design/forms`, `#/design/chips`, dst.) menjadi alias yang membuka halaman baru; `#/design/all` (tersembunyi) menampilkan semua section utuh untuk tes dan cetak.
