# Desain: pengalihan task saat RM tidak masuk, dan peran Branch Manager

Tanggal: 2026-12-08. Status: **menunggu persetujuan owner**. Sumber: permintaan owner 2026-12-08 dan pilihan "Alur B".

## 1. Maksud
- Task prioritas high milik RM yang tidak masuk tetap dikerjakan: dibagi ke RM lain yang masuk dan punya waktu.
- Branch Manager (BM) mengawasi dan memutuskan, tidak mengerjakan task.

Bukan tujuan: persetujuan cuti, absensi, memindahkan kepemilikan nasabah, integrasi HR (nanti di produksi).

## 2. Peran BM (usulan saya yang tidak Anda koreksi)
- Dicabut dari BM: **Take Action** (termasuk Call / WhatsApp / Email cepat) dan **Reschedule** (satu maupun massal). Complete memang sudah tidak ada.
- Tetap: **Assign**, **Dismiss**, persetujuan rule, melihat task tim.

## 3. Data tidak masuk
- Diisi **Administrator** di halaman Users & Roles, pada RM yang bersangkutan: jenis (Cuti, Sakit, Izin), tanggal mulai, tanggal selesai. Bisa diubah dan dihapus.
- Sabtu dan Minggu bukan hari kerja (sama dengan aturan XR-06). Hari libur bank belum dihitung.

## 4. Pengalihan otomatis
**Kapan:** saat data tidak masuk disimpan, dan saat daily run (untuk task high baru yang jatuh di masa tidak masuk).

**Yang dialihkan:** task belum selesai, dari peluang prioritas **high**, tanggalnya di dalam masa tidak masuk. Task lain tetap pada pemiliknya.

**Siapa penggantinya:** RM lain di tim BM yang sama, yang tidak sedang tidak masuk pada tanggal task. Dipilih yang task-nya paling sedikit pada hari itu, sehingga terbagi rata (contoh 4 task: B dua, C satu, D satu). Seri diputus urutan nama.

**Jam:** bila jam task bentrok dengan jadwal pengganti atau nasabah, dipindah ke jam kosong berikutnya di hari yang sama antara 09:00 dan 17:00; bila penuh, pengganti lain; bila semua penuh, hari kerja berikutnya dalam masa tidak masuk.

**Tidak ada pengganti:** task tetap pada RM asal, BM mendapat notifikasi "perlu dialihkan manual".

**Akses:** pengganti melihat task itu serta nasabah dan peluangnya **selama task belum selesai**, dengan penanda "Dialihkan dari <nama>". Pemilik nasabah dan peluang tidak berubah. Setelah RM asal kembali, task yang belum dikerjakan dan tidak ditolak **tidak** otomatis dikembalikan (keputusan saya; bisa diubah).

## 5. Penolakan (Alur B)
1. RM pengganti mendapat notifikasi. Di My Tasks, task itu punya tombol **Tolak pengalihan**.
2. Drawer: pilih jenis penolakan dan isi alasan (wajib, maks. 300 karakter).
   - **Minta dialihkan ke orang lain**
   - **Hanya menyampaikan alasan**
3. BM mendapat notifikasi dan membuka daftar "Penolakan pengalihan" di Team Tasks.
4. Isian BM mengikuti jenis dari RM:
   - Minta dialihkan: field **Change assigned** (sudah terisi usulan sistem, hanya RM yang masuk). Disimpan: task pindah, jam dicek lagi, RM baru mendapat notifikasi dan boleh menolak.
   - Hanya menyampaikan alasan: field **Alasan BM** (wajib). Disimpan: task **tetap** pada RM pengganti, ia mendapat notifikasi berisi alasan BM.
5. Selama menunggu BM, task tetap tampil pada RM pengganti dengan status "Menunggu keputusan BM" dan masih boleh dikerjakan; bila diselesaikan, penolakan ditutup.

Semua langkah (alih, tolak, keputusan) tercatat di activity log.

## 6. Tampilan
Hanya komponen yang sudah ada (Card, Table, Drawer, DateField, Select, RadioCard, Textarea, Badge, DotBadge, Button). Tidak ada komponen baru. Dua bahasa, terang dan gelap, 390 dan 1440.

## 7. Pendekatan
| Pendekatan | Untung / rugi | Pilihan |
|---|---|---|
| A. Pengalihan disimpan sebagai catatan sendiri (siapa, dari siapa, kapan, penolakan, keputusan); task asli hanya berganti pelaksana | Riwayat jelas, bisa dibatalkan, mudah diganti API di produksi | **Dipakai** |
| B. Dihitung ulang setiap layar dibuka | Tanpa penyimpanan, tetapi penolakan dan keputusan tidak punya tempat dan pembagian bisa berubah sendiri | Tidak |
| C. Pemilik nasabah dan peluang ikut dipindah | Akses sederhana, tetapi portofolio dan angka kinerja RM berubah | Tidak |

## 8. Urutan pengerjaan
1. Peran BM (kecil, bisa dirilis sendiri).
2. Data tidak masuk dan pengalihan otomatis, akses sementara, notifikasi.
3. Penolakan dan keputusan BM.

Aturan baru dicatat di register (dengan tes) dan konflik dicek dulu. Prompt untuk Kora Apps dan sinkron skill hanya bila diminta.

## 9. Diserahkan ke pembuat
Nama modul, kunci penyimpanan (`kora.react.*`), data contoh tidak masuk untuk demo (kosong secara bawaan supaya golden tetap).
