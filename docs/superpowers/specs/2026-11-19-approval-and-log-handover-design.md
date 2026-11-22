# Rancangan: hak Approver dan Auditor diserahkan ke Branch Manager

Status: **draf untuk persetujuan owner**. Belum ada kode. Perubahan ini mengubah aturan owner RL-01, RL-02, RL-03, RL-05 dan RL-06 (RL-04 dan RL-08 mungkin terpengaruh); karena itu ditulis dulu (CLAUDE.md: aturan register tidak diubah tanpa keputusan owner yang tercatat).
Tanggal: 2026-11-19.

## 1. Maksud

Keputusan owner 2026-11-19 (chat):
- Peran Supervisor tidak ada di bank klien Praisindo; tugasnya di tangan **Branch Manager**. Di aplikasi peran itu **sudah ada**: kunci `sup`, label Branch Manager / Kepala Cabang (OG-03). Tidak ada peran baru.
- Hak Approver dan Auditor (yang sejak 2026-10-30 dipegang Admin, RL-01) diserahkan ke Branch Manager, supaya Admin tidak memegang semua tugas dan orang yang memelihara sistem tetap sedikit.
- **Approver:** Branch Manager menyetujui atau menolak aturan sinyal yang diusulkan; setelah disetujui, **Admin yang menerbitkan**.
- **Auditor:** Branch Manager melihat log aktivitas **cabangnya saja**; Admin tetap melihat seluruh log.

## 2. Sasaran, bukan sasaran, hal yang harus dihindari

**Sasaran:** alur aturan menjadi usul, setujui atau tolak oleh Branch Manager, terbit oleh Admin; Branch Manager bisa memeriksa log cabangnya.

**Bukan sasaran:** peran baru; persetujuan untuk hal selain aturan sinyal (mis. segmen Marketing sudah ditinjau Branch Manager, OG-03); mengubah cara aturan dievaluasi.

**Harus dihindari:** aturan terbit tanpa persetujuan; orang menyetujui usulannya sendiri; Branch Manager membaca log di luar cabangnya.

## 3. Keadaan sekarang (diperiksa di kode)

- Status aturan: `draft`, `proposed`, `rejected`, `scheduled`, `active`, `paused`, `archived`. Tidak ada status "disetujui" (RL-02: tidak ada maker-checker).
- Izin `sig.publish` (Admin) dipakai untuk menerbitkan, menolak, dan juga untuk kontrol Data & Integration (DI-06), paket entitas (EN-06), sinyal eksternal (XS-14), dan run harian (RN-11). Itu tetap milik Admin.
- RM, Branch Manager, dan Marketing sudah bisa mengusulkan (`sig.propose`); Admin menerbitkan langsung, termasuk aturannya sendiri.
- Log: Admin memiliki `log.view.all`; peran lain `log.view.own`; query log sudah mengenal tampilan tim (`v.team`).
- Kartu KPI Home Branch Manager (RL-05) berlabel "Awaiting decision ... with an Administrator".

## 4. Perilaku yang diusulkan

**4.1 Alur aturan**
`draft` → (RM, Branch Manager, Marketing, atau Admin mengusulkan) → `proposed` → **Branch Manager** menyetujui → `approved` → **Admin** menerbitkan → `active` atau `scheduled`. Branch Manager menolak dengan alasan (wajib, sampai 300 karakter) → `rejected` → pengusul merevisi dan mengajukan lagi.
- Hanya aturan `approved` yang bisa diterbitkan. Admin tidak bisa menerbitkan draf atau usulan langsung, termasuk miliknya sendiri.
- **Tidak ada persetujuan sendiri:** orang yang mengusulkan tidak bisa menyetujui usulannya (Branch Manager yang mengusulkan butuh Branch Manager lain). Pesan kesalahan `sr.e.self` dihidupkan lagi.
- Admin tetap menjeda, melanjutkan, mengarsipkan, dan menghapus aturan yang boleh dihapus (RL-08).
- Revisi aturan terbit mengikuti alur yang sama.

**4.2 Izin**
Izin baru **`sig.approve`** untuk Branch Manager (menyetujui dan menolak). `sig.publish` tetap izin Admin (menerbitkan dan kontrol data). Admin kehilangan hak menolak (pindah ke Branch Manager).

**4.3 Log**
Izin baru **`log.view.branch`** untuk Branch Manager: membaca dan mengekspor log orang di bawah hierarkinya (RM, Marketing, dan dirinya) lewat tampilan tim yang sudah ada. Admin tetap `log.view.all`.

**4.4 Home Branch Manager**
Kartu KPI RL-05 diganti: **Menunggu keputusan saya** (usulan yang harus ia setujui), serta kartu usulan sendiri bila perlu. Kartu Admin menambah **Disetujui, siap terbit**.

## 5. Pendekatan yang dipertimbangkan

| | Pendekatan | Kelebihan | Kekurangan |
|---|---|---|---|
| **A (usulan)** | Izin baru `sig.approve` dan status `approved`; `sig.publish` tetap Admin | Pemisahan jelas, kontrol data Admin tidak berubah | Menghidupkan lagi status dan antrean persetujuan yang dibuang 2026-10-30 |
| B | Memindahkan `sig.publish` ke Branch Manager | Perubahan kecil | Admin kehilangan kontrol data, run harian, paket entitas; bertentangan dengan keputusan "Admin yang menerbitkan" |

Usulan: **A**.

## 6. Dampak pada aturan dan pengujian (perkiraan)

- Aturan register yang diubah dengan keputusan owner ini: RL-01 (hak Approver dan Auditor pergi ke Branch Manager, bukan Admin), RL-02 (maker-checker kembali), RL-03 (Branch Manager menolak), RL-05 (kartu KPI), RL-06 (ada kesalahan persetujuan sendiri). RL-04 (migrasi) dan RL-08 dicek. Aturan baru: izin `sig.approve`, `log.view.branch`, alur, dan tes. Sebelum menambah jalankan `node tools/rules_conflicts.mjs --new`.
- Komponen: tidak ada komponen baru (Button, Badge status, Drawer, tab yang ada).
- Terdampak: model dan alur aturan (`workflow.ts`, `model.ts`, migrasi `srMig`), izin dan matriks peran (`roles.ts`), halaman aturan (daftar, detail, editor, tab Proposal), Home, log, Help, terjemahan EN/ID.
- Golden dari prototipe (permissions, aturan, Home) berubah dengan sengaja; perlu pembaruan terarah dan dicatat di migration-log. Snapshot visual halaman aturan dan Home diperbarui terarah dan dibuka satu per satu.

## 7. Pertanyaan untuk owner

1. **Pendekatan A** (izin `sig.approve` baru, `sig.publish` tetap Admin): setuju?
2. **Tidak ada persetujuan sendiri** (pengusul tidak boleh menyetujui usulannya, juga Branch Manager): setuju?
3. **Admin menerbitkan hanya aturan yang sudah disetujui** (tidak lagi langsung dari draf): setuju?
