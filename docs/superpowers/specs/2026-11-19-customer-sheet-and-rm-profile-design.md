# Rancangan: lembar ringkasan nasabah dan profil RM (AUM, pendapatan, sertifikasi)

Status: **draf untuk persetujuan owner**. Belum ada kode. Aturan di bawah bertanda "perlu keputusan owner" (RG-04) sampai disetujui.
Tanggal: 2026-11-19.

## 1. Maksud dan alasan

1. **Lembar ringkasan untuk nasabah.** Saat RM menemui atau menghubungi nasabah, RM tidak boleh membuka aplikasi di depan nasabah: data nasabah lain bisa tidak sengaja terlihat. RM butuh lembar ringkas yang rapi, bisa dicetak, diunduh sebagai PDF, dan dikirim lewat email.
2. **Total dana kelolaan (AUM) per RM** dan 3. **pendapatan per RM** belum ditampilkan di Kora. RM dan manajer perlu melihatnya.
4. **Sertifikasi RM.** Satu RM berpeluang menjual banyak produk dengan Kora, tetapi hanya produk yang sertifikasinya ia miliki. Data staf ada di Core Banking, jadi Kora menampilkan sertifikasi yang dimiliki RM dan menjaga agar RM tidak menawarkan produk di luar sertifikasinya.

Keputusan owner 2026-11-19 (chat): lembar ringkasan dibuat dan harus profesional, rapi, dapat dicetak, diunduh, dan dikirim via email berformat PDF; RM cuti ditangani manual (peluang dipindahkan ke RM lain oleh manajer cabang), tidak dibangun; AUM dan pendapatan RM dibangun di Kora; sertifikasi RM diambil dari informasi staf Core Banking dan ditampilkan.

## 2. Sasaran, bukan sasaran, dan hal yang harus dihindari

**Sasaran**
- Lembar satu halaman A4 yang hanya memuat nasabah itu dan produk yang dibahas.
- RM melihat AUM dan pendapatannya sendiri; Branch Manager melihat per RM di cabangnya.
- RM melihat sertifikasi miliknya; Kora memperingatkan sebelum RM menawarkan produk yang sertifikasinya tidak ia miliki.

**Bukan sasaran (tahap ini)**
- Status cuti RM dan pengalihan otomatis (owner: data cuti sulit didapat; tetap manual lewat fitur Assign yang sudah ada).
- Pengiriman email sungguhan: aplikasi ini simulasi, tidak ada email yang keluar (sama seperti email permintaan eksekusi).
- Menghitung komisi atau insentif.

**Harus dihindari**
- Data nasabah lain, atau data internal (skor, alasan aturan, catatan RM), muncul di lembar.
- Janji hasil atau jaminan imbal hasil. Teks risiko dan disklaimer berasal dari bank, bukan dari Kora.
- Menampilkan pendapatan sebagai angka pasti bila Kora hanya memperkirakannya.

## 3. Keadaan sekarang (diperiksa di kode)

- Tidak ada gaya cetak dan tidak ada pustaka PDF (`package.json` hanya React, ApexCharts, DataTables).
- Email di aplikasi adalah simulasi ("no email leaves this device") dan dicatat di log aktivitas.
- Branch Manager (peran `sup`) sudah bisa memindahkan peluang aktif ke RM lain; aktivitas terbuka ikut pindah.
- Nasabah punya AUM sendiri; total per RM belum dihitung atau ditampilkan. Katalog Produk dan rate punya field biaya (mis. biaya subscription, biaya manajemen) tetapi bukan pendapatan bank.
- Tidak ada data sertifikasi RM; sumber Core Banking adalah salah satu dari lima sumber yang sudah ada.
- Peran yang ada: RM, Branch Manager (kunci `sup`, label sudah "Branch Manager", OG-03), Marketing, Admin. Approver dan Auditor dicabut 2026-10-30 (RL-01); pengalihan haknya ke Branch Manager dirancang di `2026-11-19-approval-and-log-handover-design.md`.

## 4. Perilaku yang diusulkan

**4.1 Lembar ringkasan nasabah**
Dibuka dari Take Action atau Customer 360 ("Lembar ringkasan"). Satu halaman A4 portrait: logo bank, nama dan salam untuk nasabah, ringkasan singkat mengapa RM menghubungi (kalimat netral, bukan alasan aturan), produk yang dipilih RM (nama, jenis, risiko, imbal hasil atau biaya dari katalog, minimum, tenor), langkah berikut, data kontak RM (nama, sertifikasi relevan), tanggal, dan teks disklaimer dari bank.
Tiga aksi: **Cetak** (gaya cetak), **Unduh PDF**, **Kirim email** (simulasi: tercatat di log aktivitas, ada teks "tidak ada email yang keluar").
Pratinjau memakai komponen yang ada (Drawer, Button); halaman lembarnya sendiri adalah dokumen, bukan komponen aplikasi.

**4.2 AUM per RM**
Total AUM = jumlah AUM nasabah yang ditangani RM itu (satu sumber: `customers.rm`). RM melihat angka sendiri di Home atau Analytics; Branch Manager melihat tabel per RM di cabangnya; Admin melihat semua.

**4.3 Pendapatan per RM**
Kora tidak punya angka pendapatan nyata. Usulan (perlu keputusan): **perkiraan pendapatan fee** = transaksi RM yang selesai dalam periode × biaya produk dari katalog, ditandai "perkiraan". Bank bisa menggantinya dengan angka sebenarnya lewat sambungan data nanti. Catatan: bila data sistem lain tidak lengkap, hasil ikut terpengaruh, dan itu ditulis di halaman.

**4.4 Sertifikasi RM**
Sertifikasi diambil dari Core Banking (sumber sudah ada, dengan status segar atau usang). Ditampilkan di profil RM dan di Users & Roles (daftar sertifikasi, tanggal berlaku). Kategori produk memiliki sertifikasi yang disyaratkan. Di Take Action, bila RM tidak memiliki sertifikasi produk yang direkomendasikan, Kora memberi peringatan nyata (bukan memblokir secara diam-diam) dan menyarankan memindahkan ke RM bersertifikasi.

## 5. Pendekatan yang dipertimbangkan untuk lembar PDF

| | Pendekatan | Kelebihan | Kekurangan |
|---|---|---|---|
| **A (usulan)** | Lembar dengan gaya cetak. Cetak langsung; "Unduh PDF" membuka dialog cetak untuk Simpan sebagai PDF | Tanpa pustaka baru; PDF vektor, teks bisa dipilih dan tajam; bekerja offline | Bukan unduhan satu klik; pengguna memilih "Simpan sebagai PDF" |
| B | Menambah pustaka PDF di browser | Unduhan satu klik | Dependensi baru (butuh izin), hasil dari html2canvas berupa gambar buram, bukan teks |
| C | PDF dibuat server | Kualitas terbaik, email dengan lampiran sungguhan | Belum ada server; dikerjakan saat integrasi produksi |

Usulan: **A sekarang, C saat ada server**.

## 6. Tahapan

1. Lembar ringkasan nasabah (4.1).
2. AUM dan pendapatan per RM (4.2, 4.3).
3. Sertifikasi RM dan peringatan di Take Action (4.4).

## 7. Dampak pada aturan dan pengujian (perkiraan)

- Aturan baru yang diusulkan (id sementara CS-01..CS-xx untuk lembar, RP-01..RP-xx untuk profil RM), semua **perlu keputusan owner**; sebelum menambah jalankan `node tools/rules_conflicts.mjs --new`.
- Komponen: tidak ada komponen baru bila memungkinkan. Lembar adalah dokumen cetak; bila butuh pola yang tidak ada (mis. kartu angka per RM) berhenti dan minta izin (PR-04).
- Terdampak: tipe data (sertifikasi RM, sumber Core Banking), seed, Take Action, Customer 360, Home atau Analytics, Users & Roles, kunci terjemahan EN/ID, dokumentasi DS, changelog, golden dan snapshot visual, artikel Help `rm-take-action`.
- Verifikasi visual wajib untuk lembar (cetak A4, terang dan gelap tidak relevan untuk lembar cetak).

## 8. Pertanyaan untuk owner

1. ~~Pendapatan~~ **Diputuskan owner 2026-11-19:** keduanya (perkiraan dari biaya katalog dan angka dari bank), disertai persentase pendapatan yang terjadi lewat Kora dan yang tanpa Kora (nasabah transaksi sendiri, RM masih manual, dan seterusnya).
2. ~~PDF~~ **Diputuskan owner 2026-11-19:** tambah pustaka (pendekatan B); pustaka dan cara membuat PDF yang teksnya tetap tajam dipilih saat tahap 1 dan disetujui dulu.
3. ~~Manajer cabang~~ **Diputuskan owner 2026-11-19:** di bank klien tidak ada supervisor; perannya di tangan Branch Manager (kunci `sup`), yang memindahkan peluang RM cuti secara manual.
4. ~~Isi lembar~~ **Diputuskan owner 2026-11-19:** tidak perlu tempat teks disklaimer yang diisi Admin.
5. ~~Urutan~~ **Disetujui owner 2026-11-19:** lembar dulu, lalu AUM, pendapatan, dan sertifikasi RM; didahului perubahan hak Approver dan Auditor.
