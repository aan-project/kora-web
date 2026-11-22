# Rancangan: area pada Signal rule dan tab tindakan

Status: **draf untuk persetujuan owner**. Belum ada kode. Aturan baru bertanda "perlu keputusan owner" (RG-04) sampai disetujui.
Tanggal: 2026-11-20. Gambar rancangan: ditampilkan di chat (tab Needs my action, baris disorot, field Area).

## 1. Maksud

1. **Area.** Setiap Signal rule berlaku untuk satu atau beberapa area (cabang atau kota), supaya RM dan Branch Manager membuat rule sesuai karakter areanya. Nasabah mendapat RM otomatis dari cabang tempat ia membuka rekening, jadi area nasabah mengikuti area RM-nya.
2. **Tindakan.** Pengguna kebingungan mencari apa yang harus ditindak lanjuti (Branch Manager: rule yang harus disetujui atau ditolak; Admin: rule yang harus diterbitkan). Halaman memberi tahu langsung.

Keputusan owner 2026-11-20 (chat):
- Daftar area dari data master bank (Core Banking); Admin Kora tidak boleh mengubahnya.
- RM dan Branch Manager hanya boleh membuat atau mengusulkan rule untuk areanya sendiri, tidak untuk "Semua".
- Branch Manager hanya menyetujui rule untuk areanya.
- Admin boleh semua area (field pilihan banyak area atau kota).
- RM dan Branch Manager tidak melihat area lain.

## 2. Sasaran, bukan sasaran, hal yang harus dihindari

**Sasaran:** rule berlaku hanya di areanya; pengguna hanya melihat rule areanya; tab dan sorotan baris menunjukkan apa yang menunggu tindakan.
**Bukan sasaran:** Admin mengubah daftar area; area per kelompok nasabah atau per produk; mengubah cara rule dievaluasi untuk satu area.
**Hindari:** RM atau Branch Manager menjangkau nasabah area lain lewat rule; sorotan yang hanya mengandalkan warna (selalu ada teks "Action for you").

## 3. Keadaan sekarang (diperiksa di kode)
- Nasabah belum punya field area. Pengguna punya `unit` (mis. Jakarta Selatan, Head office).
- Semua data demo berada di satu cabang (Jakarta Selatan); satu Branch Manager (Yohanes) dengan empat RM.
- `srNeedsMe` (domain/rules/list.ts) sudah menentukan rule yang menunggu tindakan seseorang; sekarang belum dipakai di halaman.
- Kartu Home dan notifikasi untuk usulan dan persetujuan sudah ada (RL-02).

## 4. Perilaku yang diusulkan

**4.1 Area**
- Master area dari Core Banking (sumber yang sudah ada) dan hanya dibaca. Pengguna dan nasabah mendapat area dari sumber itu: pengguna dari data stafnya, nasabah dari RM-nya.
- Rule punya daftar area (minimal satu). Admin memilih banyak area atau "All areas"; RM dan Branch Manager terkunci pada satu area miliknya (field baca-saja berikon gembok).
- Rule hanya dievaluasi untuk nasabah yang areanya ada di daftar rule; hasil, peluang, dan performa mengikuti.
- Seseorang hanya melihat rule yang daftar areanya memuat areanya (atau All areas); Admin melihat semua.
- Branch Manager hanya menyetujui atau menolak rule yang memuat areanya. Pengusul tetap tidak boleh menyetujui usulannya sendiri (RL-06).
- Kolom Area di tabel rule, dan filter Area untuk Admin.

**4.2 Tindakan**
- Tab **Needs my action** dengan angka, di antara Library dan Monitoring, hanya tampil bila ada yang harus ditindak. Isinya rule yang menunggu orang itu: usulan untuk Branch Manager, rule disetujui untuk Admin, draf atau rule ditolak milik RM (untuk direvisi).
- Baris yang menunggu tindakan di Library juga disorot (latar lembut dan garis di sisi kiri) dengan kolom teks "Action for you" ("Waiting for your approval", "Ready to publish", "Revise"), jadi tidak hanya warna.
- Angka di menu samping pada Signal rules, seperti Opportunities dan Activities.

## 5. Keputusan owner 2026-11-20 (lanjutan) dan perubahan rancangan
- **Rule buatan Admin** (banyak area atau All areas): Branch Manager tidak dapat menyetujui maupun menolaknya; Admin menerbitkannya langsung (pengecualian RL-02 hanya untuk rule buatan Admin; draf, edit, jeda, arsip tetap seperti biasa).
- **Sub rule:** Branch Manager boleh mengusulkan sub rule dari rule Admin untuk areanya. Admin menyetujui atau menolaknya, lalu menerbitkannya. Setelah terbit, **sub rule menggantikan rule induk di area itu**; di area lain induk tetap berjalan, jadi nasabah tidak mendapat peluang ganda.
- **Rule "All areas":** sama dengan rule Admin di atas.
- **Data demo:** area kedua ditambahkan (Depok: satu Branch Manager, RM, dan nasabah) ke data demo.
- **Tampilan:** baris yang menunggu tindakan memakai tinta biru sangat tipis (campuran `--bg-accent` 28%) tanpa garis tebal, dengan kolom teks "Action for you". Kolom Area menampilkan **dua** label; selebihnya satu label "N more" yang saat di-hover membuka dropdown berukuran medium berisi **chip mendatar** (yang membungkus ke baris berikutnya) dari area sisanya. Semua area: satu label "All". Field Area memakai komponen **MultiSelect** dari design system untuk Admin, dan field baca-saja berikon gembok untuk RM dan Branch Manager.
- **Satu nasabah banyak peluang:** mungkin. Saat ini setiap nasabah di data demo punya tepat satu peluang (90 nasabah, 90 peluang); skenario "Several opportunities" (DA-04) di Customer 360 sudah memberi tiga peluang kepada satu nasabah. Usulan: menambahkan beberapa nasabah dengan 2 sampai 4 peluang ke data dasar bersama data Depok.

## 6. Pendekatan dan urutan pengerjaan
Tahap 1 (tab, baris lembut, angka di menu) **selesai** di 2.144.0. Tahap 2 dikerjakan per bagian karena besar:
- **2a. Area pada rule.** Master area dari Core Banking (tetap, baca-saja); area pengguna dari unit stafnya, area nasabah dari RM-nya; field `areas` pada rule; Admin memilih banyak area atau All (MultiSelect), RM dan Branch Manager terkunci pada areanya; rule hanya dievaluasi untuk nasabah di areanya; RM dan Branch Manager hanya melihat rule areanya (atau All); kolom Area (dua label, lalu "N more" dengan chip mendatar saat di-hover, atau "All") dan filter Area; Branch Manager hanya menyetujui rule areanya; rule buatan Admin (banyak area atau All) tidak disetujui Branch Manager dan Admin menerbitkannya langsung (tombol Publish kembali di editor untuk rule buatan Admin saja). Semua data yang ada berarea Jakarta dan semua rule yang ada berarea All, jadi perilaku sekarang tidak berubah.
- **2b. Sub rule.** Branch Manager mengusulkan sub rule dari rule Admin untuk areanya; Admin menyetujui dan menerbitkannya; sub rule menggantikan induk di areanya.
- **2c. Paket demo Depok** (keputusan owner 2026-11-20: paket demo yang dinyalakan dari Data & Integration, seperti paket entitas, bukan data dasar): Branch Manager, RM, nasabah, dan peluang Depok; akun masuk untuk Branch Manager Depok.
- **2d. Satu nasabah banyak peluang** di data demo (paket yang sama, 2 sampai 4 peluang untuk beberapa nasabah).

## 7. Dampak
Aturan baru (id sementara AC-xx untuk tindakan, AR-xx untuk area); `rules_conflicts` dijalankan sebelum menambah. Komponen: tab dan baris tabel yang sudah ada; satu keadaan baris baru (`row-action`: latar `--bg-warning` dan garis kiri, memakai token) perlu persetujuan sebelum dibuat (PR-04). Terdampak: halaman daftar rule, menu samping, tipe rule dan penyimpanannya, evaluasi dan run harian, form editor, kunci i18n EN/ID, Help, golden, snapshot visual, dokumen DS dan changelog.
