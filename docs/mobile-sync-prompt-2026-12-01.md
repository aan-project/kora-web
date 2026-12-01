# Prompt: samakan Kora Apps (mobile) dengan Kora web (DS 2.198.0, 2026-12-02)

Salin isi blok di bawah ke sesi yang mengerjakan Kora Apps (mobile). Sumber kebenarannya adalah Kora web, repo `aan-project/kora-web` (aturan ada di `docs/design-system/rules-register.md`, id `AS-01` sampai `AS-05`, `OS-01` sampai `OS-03`, `HM-04`, `HM-05`, `PC-06`). Sampai PR DS 2.198.0 dimerge, baca dari branch `ds/tasks` (sudah memuat `ds/opp-status`); setelah itu dari `main`.

```text
Tugas: samakan Kora Apps (mobile) dengan Kora web terbaru. Kora web adalah sumber kebenaran; jangan mengubah web.
Jawab dalam bahasa Indonesia, ringkas. Teks UI harus ada dalam Bahasa Inggris dan Indonesia, tampilan terang dan gelap.

LANGKAH 0 (jangan ubah kode dulu)
Baca aturan web di repo kora-web (branch ds/tasks sampai dimerge, lalu main), file docs/design-system/rules-register.md dan changelog docs/design-system/changelog.md (baris 2.194.0 sampai 2.198.0): AS-01 sampai AS-05 (My Tasks, To do, status, nama Task), SB-16 (urutan menu), OS-01 sampai OS-03 (status peluang dan Take Action), HM-04 dan HM-05 (Home), PC-06 (kartu profil RM). Lalu periksa kode mobile dan buat tabel: untuk tiap poin di bawah, "sudah sama", "beda" atau "tidak ada di mobile". Tunjukkan tabel itu ke owner sebelum mengubah apa pun, dan hanya kerjakan baris "beda" yang owner setujui. Jangan push atau merge tanpa izin owner.

A. ACTIVITIES (wajib, keputusan owner 2026-12-01)
1. Satu kelompok untuk semua yang masih butuh tindakan RM, bernama "To do" (ID: "Perlu dikerjakan"; di web nama "My Tasks" kini dipakai MENU, lihat poin 2). Isinya: setiap aktivitas yang BELUM selesai, yaitu Open, Follow-up DAN Overdue. Overdue masuk karena masih butuh tindakan RM.
2. Menu Activities di web bernama "My Tasks" (ID: "Tugas Saya"), dan "Team Tasks" (ID: "Tugas Tim") untuk Branch Manager (peran yang melihat timnya): nama menu, judul halaman dan breadcrumb. Kelompok di dalamnya adalah kartu/tab "To do" (poin 1), jadi tab "My Tasks" di mobile bernama "To do" mengikuti web. Rute tetap `#/activities`, satu item tetap disebut "Activity", status Open tetap "Open". Hanya namanya yang beda untuk Branch Manager, bukan hitungannya.
3. Kartu statistik di atas daftar hanya tiga: Total, To do, Completed. Kartu dan tab "Follow-ups" dan "Overdue" dihapus. Persentase tiap kartu = jumlahnya terhadap Total, jadi To do + Completed = Total. Menekan kartu menyaring daftar; menekan lagi (atau Total) menampilkan semua. Tab atau link lama yang bilang "fu" atau "over" membuka To do.
4. Angka di badge menu My Tasks (navigasi bawah atau menu; label aksesibilitas "N tugas yang perlu dikerjakan") = jumlah To do dalam cakupan peran (RM: miliknya; Branch Manager: timnya), BUKAN lagi hanya yang jatuh tempo hari ini.
5. Status yang tertulis di tiap baris (badge, dua bahasa):
   - Open ("Open" / "Terbuka")
   - Follow-up ("Follow-up" / "Tindak lanjut")
   - Overdue ("Overdue" / "Terlambat"): aktivitas Open yang tanggalnya sudah lewat.
   - Late follow-up ("Late follow-up" / "Tindak lanjut terlambat"): aktivitas Follow-up yang tanggalnya sudah lewat.
   - Completed ("Completed" / "Selesai")
   Overdue dan Late follow-up sama-sama warna bahaya (merah). Status dihitung dari state dan tanggal setiap kali layar dibuka, tidak disimpan: belum selesai dan tanggal < hari ini berarti terlambat (jatuh tempo HARI INI belum terlambat). Urutan kolom status: Overdue, Late follow-up, Open, Follow-up, Completed.
6. Status yang sama dipakai di mana pun status aktivitas tampil (daftar, detail opportunity, halaman RM, riwayat engagement customer, daftar overdue Branch Manager, ekspor). Hitungan "overdue" di Analytics dan Home tidak dipecah: follow-up yang terlambat tetap dihitung overdue di sana.
7. KPI Home RM ("Actions due", "Follow-ups") dan statistik profil TIDAK diubah oleh aturan ini; biarkan seperti sekarang dan tanyakan ke owner jika mobile punya hitungan yang bentrok.

Angka uji (data demo RM Andi Wijaya): Open 3, Follow-up 1, Overdue 2, Completed 2. Hasil yang benar: Total 8, To do 6, Completed 2, badge menu 6, dan 6 + 2 = 8. Dengan satu aktivitas Follow-up yang tanggalnya lewat, baris itu bertuliskan "Late follow-up" tetapi tetap dihitung di To do.

A2. NAMA "TASK" (AS-05, keputusan owner 2026-12-01)
Yang dijadwalkan RM (panggilan, pertemuan, pesan dengan tanggal) disebut "Task" (ID: "Tugas"), BUKAN "Activity" ("Aktivitas"), di seluruh antarmuka: kolom, drawer (Task Outcome / Hasil Tugas, Complete Task / Selesaikan Tugas, Reschedule task / Jadwalkan ulang tugas), tombol (View task, Cancel task), pesan dan toast ("Task created", "Next step changed"), notifikasi dan pengingat ("Tasks due today", "Overdue tasks"), teks Analytics, Reports dan ekspor ("Task ID", "Latest task status"), label status ("Task status"), dan artikel bantuan. TIDAK diganti: "Activity log", "Activity history", "My activity" (jejak audit apa yang dilakukan pengguna), aktivitas pada Signal rule, dan kata "inactivity" (customer tidak aktif). Rute dan nama field data tidak berubah. Daftar lengkap kunci teks yang berubah ada di commit DS 2.197.0 (src/i18n/en.json dan id.json, kunci act.*, out.*, rsc.*, take.*, od.*, nt.*, pm.*, hr.*, sh.*, rem.*, cal.*, ex.*).

B. HOME (kerjakan hanya jika layar Home mobile punya padanannya; tanya owner bila ragu)
1. HM-04: hero Home semua peran (RM, Branch Manager, Administrator) berupa satu kartu putih dengan sapaan, ringkasan, tombol, dan SATU chart area bertumpuk "peluang terbuka per prioritas per minggu" (High merah, Medium kuning, Low abu-abu; pilihan periode 4W, 12W bawaan, 6M). Tanpa maskot dan tanpa kartu di samping (Next Best Action, Customers to re-engage dan sejenisnya dihapus dari hero). Cakupan chart: RM milik sendiri, Branch Manager timnya, Administrator semua tim. Titik terakhir chart = jumlah peluang aktif cakupan itu.
2. HM-05: tanggal hari ini ditulis lengkap (hari, tanggal, bulan, tahun, bahasa pengguna, contoh "Sabtu, 22 November 2026") sebagai chip kecil di atas sapaan.

C. KARTU PROFIL RM (PC-06, hanya jika mobile punya kartu profil)
Kartu profil seorang RM (yang boleh dilihat tim, dan oleh RM sendiri) menampilkan: kiri avatar, nama, jabatan, NIK, Role, Branch, Team (Status hanya untuk Administrator); kanan atau di bawahnya (di layar sempit ditumpuk) judul "Certifications" dan satu item per sertifikasi: ikon, nama singkat (WAPERD, SBN, AAJI), keterangan (Mutual fund agent, Government bond seller, Insurance agent), baris Status (badge Active hijau atau Expired abu-abu) dan baris "Valid until" (ID: "Berlaku sampai") dengan tanggalnya. Labelnya "Valid until", bukan "Active date".

E. STATUS PELUANG DAN TAKE ACTION (OS-01, OS-02, OS-03, keputusan owner 2026-12-01; DS 2.195.0)
1. Tidak ada status "Assigned". Status peluang: New, In Progress, Completed, Dismissed, Expired. Setiap customer sudah punya RM, jadi peluang dari rule langsung milik RM pemilik customer dan berstatus New sampai RM bertindak (Take Action atau mencatat hasil menjadikannya In Progress). Penugasan ulang oleh Branch Manager atau Admin hanya mengganti pemilik (aktivitas terbuka ikut), TIDAK mengubah status. Data lama berstatus Assigned dibaca New. Papan Kanban lima kolom. Hitungan di menu Opportunities = peluang New. Di Analytics, KPI "Opportunities assigned" menjadi "Opportunities started" (ID: "Peluang dimulai") dan tahap funnel "Assigned" menjadi "Started" ("Dimulai"); artinya porsi peluang yang sudah keluar dari New.
2. Satu peluang punya paling banyak SATU aktivitas terbuka (open atau follow-up). Take Action pada peluang yang sudah punya aktivitas terbuka menjadi "Change next step" (ID: "Ubah langkah berikutnya"): form terisi dari aktivitas itu (kanal, tanggal dan jam, teks, catatan, rekomendasi), dan menyimpan MENGUBAH aktivitas yang sama (id sama), tidak membuat yang baru, dan peluang tetap In Progress. Pesan sukses: "Next step changed" / "Langkah berikutnya diubah". Perubahan dicatat satu entri log ("Changed the next step", dari tanggal dan kanal lama ke yang baru). Peluang tanpa aktivitas terbuka (semua sudah selesai) tetap membuat aktivitas baru. Error "duplikat kanal yang sama" tidak ada lagi.
3. Peluang yang aktivitas terbukanya bertanggal SETELAH hari ini dianggap menunggu aktivitas itu: tidak muncul di daftar "yang perlu RM sekarang" (daftar peluang prioritas di Home RM dan sejenisnya) sampai harinya tiba atau aktivitasnya terlambat, lalu muncul lagi. Di kartu peluang (Kanban atau kartu lain) tampilkan "Next step: 8 Des · Meeting" di tempat tanggal jatuh tempo peluang. Jumlah peluang aktif dan tabel peluang tidak berubah.

D. TIDAK PERLU DIIKUTI (khusus web)
Sel Activity dan Opportunity yang dipotong di tengah di tabel (TB-33), tombol Table/Week, lebar kolom, kartu profil dua kolom di desktop (cukup versi yang sesuai layar mobile).

F. URUTAN MENU (SB-16, keputusan owner 2026-12-02)
RM dan Branch Manager: Home, lalu My Tasks (Team Tasks untuk Branch Manager), Opportunities, Customers, Products & rates, Signal rules, lalu Analytics dan Reports. Administrator: Home, Rules, Data & Integration, Users & Roles, Problem reports, lalu Analytics dan Reports. Navigasi bawah menampilkan empat item pertama: Home, My Tasks, Opportunities, Customers (Administrator: Home, Rules, Data & Integration, Users & Roles). Help Center, Branding dan Design System tetap di menu pengguna. Samakan urutan tab atau menu mobile dengan ini bila mobile punya padanannya.

SELESAI JIKA
- Tabel perbedaan dari langkah 0 sudah ditunjukkan dan disetujui.
- Poin A (dan B, C yang relevan) terpasang di EN dan ID, terang dan gelap.
- Angka uji di atas cocok, termasuk badge menu.
- Tes yang ada lulus; tes lama yang menyebut hitungan terpisah Open dan Follow-up diperbarui MENGIKUTI aturan baru (jangan melonggarkan tes supaya lulus), dan jawaban menyebut tes mana yang berubah dan kenapa.
```
