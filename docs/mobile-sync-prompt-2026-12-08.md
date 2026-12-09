# Prompt: samakan aturan bisnis Kora Apps (mobile) dengan Kora web (DS 2.207.0, 2026-12-08)

Salin isi blok di bawah ke sesi yang mengerjakan Kora Apps (mobile). Sumber kebenarannya adalah Kora web, repo `aan-project/kora-web` (aturan ada di `docs/design-system/rules-register.md`, id `RL-10`, `HO-01` sampai `HO-09`, `NT-05`). Sampai PR #21 (branch `ds/handover`) dimerge, baca dari branch itu; setelah itu dari `main`. Prompt ini melanjutkan `docs/mobile-sync-prompt-2026-12-02.md` (DS 2.202.0): kerjakan yang itu dulu bila belum. Versi 2.203.0 dan 2.204.0 hanya mengubah tampilan web, jadi tidak ada di sini.

```text
Tugas: samakan aturan bisnis Kora Apps (mobile) dengan Kora web terbaru. Kora web adalah sumber kebenaran; jangan mengubah web.
Jawab dalam bahasa Indonesia, ringkas. Teks UI harus ada dalam Bahasa Inggris dan Indonesia, tampilan terang dan gelap.

LANGKAH 0 (jangan ubah kode dulu)
Baca aturan web di repo kora-web (branch ds/handover sampai PR #21 dimerge, lalu main): docs/design-system/rules-register.md baris RL-10, HO-01 sampai HO-09 dan NT-05, docs/design-system/changelog.md (baris 2.205.0 sampai 2.207.0), logika di src/domain/handover/ (leave.ts, plan.ts, reject.ts), dan tes di tests/unit/rules/ (bm.rules.test.tsx, handover*.test.ts*). Lalu periksa kode mobile dan buat tabel: untuk tiap poin di bawah, "sudah sama", "beda" atau "tidak ada di mobile". Sebutkan juga peran apa saja yang ada di mobile. Tunjukkan tabel itu ke owner sebelum mengubah apa pun, dan hanya kerjakan baris yang owner setujui. Bila mobile tidak punya layar Administrator atau Branch Manager, jangan membuatnya sendiri: tanyakan. Jangan push atau merge tanpa izin owner.

A. BRANCH MANAGER TIDAK MENGERJAKAN TASK (RL-10)
1. Branch Manager tidak punya Take Action (termasuk aksi cepat Call, WhatsApp, Email, dan tombol permintaan eksekusi) dan tidak punya Reschedule, satu maupun massal. Complete memang tidak pernah dimiliki.
2. Tetap dimiliki: Assign, Dismiss, persetujuan rule, melihat task tim.
3. Terapkan di izin peran (web: peran `sup` tanpa `opp.take` dan `act.manage`), bukan hanya menyembunyikan tombol. Periksa juga deep link, swipe action, menu konteks dan tombol di notifikasi.

B. DATA TIDAK MASUK (HO-03)
1. Hanya Administrator yang mengisi, per RM: jenis Leave, Sick atau Permit, hari pertama dan hari terakhir. Ditolak: tanggal kosong, hari terakhir sebelum hari pertama, tumpang tindih dengan data lain milik RM yang sama.
2. Bila data dikoreksi atau dihapus, task alihan yang belum disentuh (belum dijadwal ulang oleh pengganti, belum ditolak, belum diputuskan), bertanggal hari ini atau setelahnya, dan tidak lagi tercakup, kembali ke pemilik pertama dengan tanggal dan jam semula. RM yang kembali sesuai rencana tidak mendapat task lama kembali.
3. Disimpan sebagai satu JSON berversi (web: kunci `kora.react.leave`); nilai rusak atau versi lebih baru diabaikan dan tidak boleh merusak aplikasi; "Reset demo data" menghapusnya. Di produksi data ini berasal dari sistem HR.

C. PEMBAGIAN TASK OTOMATIS (HO-01, HO-02, HO-04, HO-05)
1. Yang dialihkan: task belum selesai dari peluang prioritas HIGH, bertanggal di dalam masa tidak masuk (dan tidak sebelum hari ini). Prioritas lain tidak dialihkan.
2. Calon pengganti: RM aktif lain di bawah Branch Manager yang sama dan masuk pada hari itu. Urutan pilihan: paling sedikit task hari itu, lalu paling sedikit menerima alihan, lalu urutan nama.
3. Waktu: jam asli dipakai bila pengganti dan nasabah tidak bentrok. Bila bentrok, jam kosong berikutnya (mulai paling awal 09:00, selesai paling lambat 17:00); bila tidak ada, coba calon berikutnya; bila semua penuh, hari kerja berikutnya (Senin sampai Jumat) selama masih dalam masa tidak masuk. Task bertanggal akhir pekan pindah ke hari kerja berikutnya.
4. Tidak ada yang bisa: task tetap pada pemiliknya dan Branch Manager diberi tahu. Branch Manager menanganinya lewat Assign pada peluang.
5. Dijalankan saat data tidak masuk disimpan, saat aplikasi memuat data, setelah proses harian, dan saat follow-up baru dibuat. Menjalankan ulang tidak membuat alihan ganda. Pengganti yang kemudian tercatat tidak masuk akan meneruskan task ke orang lain.
6. Yang berpindah hanya aktivitasnya. Pemilik nasabah dan peluang tidak berubah. Pengganti boleh melihat peluang dan nasabah itu selama task belum selesai, tanpa Take Action, aksi cepat atau export. Ia boleh menyelesaikan task; mengubah langkah berikutnya tidak mengubah pemilik peluang.
7. Follow-up dari task alihan kembali ke pemilik pertama, lalu dibagi lagi bila masih di masa tidak masuk. Task selesai menutup alihan. Bila Branch Manager meng-assign ulang peluangnya, task ikut ke pemilik baru dan alihan ditutup.
Contoh dari owner: RM A cuti dengan 4 task high; hasilnya bisa 2 ke RM B, 1 ke RM C, 1 ke RM D, sesuai kepadatan jadwal masing-masing.

D. PENOLAKAN DAN KEPUTUSAN (HO-07, HO-08, HO-09)
1. Hanya pemegang task alihan saat ini yang boleh menolak (tombol "Reject handover" di My Tasks). Pilih salah satu: "Ask to reassign" atau "Only state a reason". Alasan wajib, 1 sampai 300 karakter.
2. Selama menunggu, task bertanda "Waiting for Branch Manager" dan tetap bisa diselesaikan (menyelesaikannya menutup penolakan).
3. Branch Manager memutuskan dari kartu "Handover refusals" di Team Tasks (hanya tampil bila ada yang menunggu).
   - "Ask to reassign": isian "Change assigned" hanya menawarkan RM tim yang masuk dan punya jam kosong, bukan pemilik pertama atau orang yang pernah menolak task itu; tampilkan waktu barunya. Orang baru diberi tahu dan boleh menolak. Bila tidak ada calon, tombol simpan mati dan Branch Manager diarahkan ke Assign.
   - "Only state a reason": Branch Manager wajib mengisi alasan; task tetap pada orang yang menolak.
4. Setelah alasannya dijawab, orang yang sama tidak bisa menolak task itu lagi.

E. NOTIFIKASI DAN LOG (HO-06, HO-08, NT-05)
1. Notifikasi: pengganti saat menerima task; Branch Manager untuk task tanpa pengganti dan untuk penolakan yang menunggu; penolak saat Branch Manager memutuskan. Isi hanya nilai bisnis (id task, nama staf, alasan Branch Manager), tanpa nama atau id nasabah. Tujuannya daftar task.
2. Log aktivitas: data tidak masuk disimpan dan dihapus, setiap pengalihan, setiap penolakan, setiap keputusan.

F. TEKS, BAHASA, BANTUAN
Tambahkan teks dua bahasa (kunci web: `ab.*`, `ho.*`, `nt.handover*`, `lg.a.absence`, `lg.a.absencedel`, `lg.a.handover`, `lg.a.horeject`, `lg.a.hodecide`; ambil kata-katanya dari src/i18n/en.json dan id.json). Perbarui artikel bantuan mengikuti src/content/help/{en,id}/: rm-outcome (task alihan dan menolaknya), sup-start (Branch Manager tidak mengerjakan task, penolakan pengalihan), adm-start (data tidak masuk).

G. CARA MENGERJAKAN
Untuk tiap baris yang disetujui: tulis tes yang gagal dulu, ubah, lalu jalankan semua tes mobile. Minimal uji: Branch Manager tidak bisa Take Action atau Reschedule lewat jalur mana pun; hanya task high yang dialihkan; jam bentrok digeser; tidak ada pengganti; menjalankan ulang tidak menggandakan; penolakan dua jenis; data rusak diabaikan. Catat aturan di register mobile dengan id, sumber dan tes. Jika ada konflik dengan aturan mobile yang sudah ada, berhenti dan laporkan kedua id ke owner; jangan memilih sendiri. Jika mobile memakai data bersama dengan web atau server sendiri dan hal itu mengubah cara aturan ini diterapkan, tanyakan dulu.
```
