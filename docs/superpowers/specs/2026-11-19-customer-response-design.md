# Rancangan fitur: respons nasabah (alasan, waktu, preferensi kontak)

Status: **draf untuk persetujuan owner**. Belum ada kode. Aturan baru di bawah bertanda "perlu keputusan owner" (RG-04) sampai owner menyetujuinya.
Tanggal: 2026-11-19.

## 1. Maksud dan alasan

Saat RM menghubungi nasabah, jawaban selain "setuju" hari ini hanya tersimpan sebagai salah satu dari enam status dan teks bebas. Jawaban seperti "nanti saja, sedang sibuk" tidak mengubah apa pun pada tindak lanjut berikutnya.

Tujuan: mengubah jawaban itu menjadi data terstruktur yang dipakai untuk (a) menjadwalkan tindak lanjut pada waktu dan kanal yang cocok, dan (b) menunjukkan kepada bisnis mengapa aturan tertentu ditolak. Ini memperkuat kalimat jual "hasil yang terbukti": data setelah RM menanggapi tidak dimiliki WMS maupun CRM Praisindo.

## 2. Sasaran, bukan sasaran, dan hal yang harus dihindari

**Sasaran**
- RM memilih alasan dan waktu dengan satu ketukan, dan jadwal tindak lanjut terbentuk otomatis.
- Nasabah punya ringkasan "riwayat respons" yang membantu RM berikutnya memilih waktu dan kanal.
- Admin dan bisnis melihat alasan penolakan per aturan.

**Bukan sasaran (tahap ini)**
- Prediksi atau skor perilaku nasabah dengan pembelajaran mesin.
- Menghubungi nasabah secara otomatis.

**Harus dihindari (anti-sasaran)**
- Label "karakter" atau penilaian pribadi pada nasabah. Istilah di aplikasi: "riwayat respons" dan "preferensi kontak".
- Mengolah teks bebas untuk menyimpulkan sesuatu tentang nasabah.
- Mencatat alasan yang sensitif (kesehatan, keluarga, kondisi keuangan pribadi).
- Fitur yang membuat RM merasa diawasi lewat data nasabah, atau yang menambah formulir panjang.

## 3. Keadaan sekarang (diperiksa di kode, `src/domain/activities/outcome.ts`)

- Hasil: enam pilihan RM (`interested`, `not_interested`, `need_info`, `no_response`, `agreed`, `follow_up`); `converted` hanya ditulis sistem saat sumber mengonfirmasi (aturan XR-02).
- Catatan: teks bebas sampai 500 karakter. Tanggal tindak lanjut hanya untuk `follow_up`.
- Aktivitas tindak lanjut selalu dibuat pukul 09:00 dengan kanal yang sama.
- Performa aturan menghitung Hit, Engaged, Converted, Dismissed, Expired, No response (PM-01). Tidak menyimpan alasan.

## 4. Perilaku yang diusulkan

**4.1 Alasan terstruktur (formulir Outcome)**
Muncul untuk hasil `not_interested`, `follow_up`, `need_info`, dan `no_response`. Satu pilihan dari daftar baku, boleh dikosongkan:
belum butuh · waktu tidak tepat (sibuk) · sudah punya di tempat lain · ragu soal risiko · imbal hasil kurang menarik · perlu informasi lebih · lainnya.
Daftar baku, tanpa teks bebas, tanpa alasan sensitif. Daftar ini lebih dari lima pilihan, jadi tampil sebagai teks atau Chip, bukan Badge (BD-16).

**4.2 Waktu dan kanal yang diminta nasabah**
Untuk `follow_up`: selain tanggal (sudah ada), RM memilih jam (langkah 15 menit, seperti FP-02) dan boleh mengganti kanal. Aktivitas tindak lanjut memakai jam itu, bukan 09:00 tetap. Alasan "waktu tidak tepat" menyarankan `follow_up` dan membuka isian waktu.

**4.3 Riwayat respons nasabah (kartu di detail nasabah)**
Kartu baru di tab nasabah, memakai kartu dan baris detail yang sudah ada. Isi: jumlah interaksi, alasan yang paling sering, kanal dan jam yang paling sering dijawab. Pola hanya tampil bila ada minimal tiga interaksi, dengan keterangan "berdasarkan N interaksi". RM bisa mengoreksi atau mengosongkan. Data lebih tua dari 12 bulan tidak dihitung (pilihan saya, perlu persetujuan).

**4.4 Saran di Take Action berikutnya**
Kanal dan waktu terisi dari preferensi sebagai usulan. RM bebas mengubah. Tidak pernah menimpa isian RM.

**4.5 Alasan per aturan (tahap lanjut)**
Kartu "Performa" aturan menambah sebaran alasan penolakan dari hasil aturan itu, agregat tanpa nama nasabah.

## 5. Privasi dan kepatuhan

- Hanya nilai bisnis di notifikasi dan log; tidak ada nama atau ID nasabah (NT-07).
- Alasan berasal dari daftar baku; tidak ada inferensi dari teks bebas.
- Kartu riwayat respons mengikuti cakupan data peran yang sudah ada (RM hanya nasabahnya).
- **Perlu dipastikan dengan kepatuhan dan hukum bank** sebelum produksi: dasar hukum penyimpanan riwayat respons, hak nasabah untuk melihat atau meminta penghapusan, dan masa simpan. Saya tidak menyimpulkan batasan hukum.

## 6. Pendekatan yang dipertimbangkan

| | Pendekatan | Kelebihan | Kekurangan |
|---|---|---|---|
| **A (usulan)** | Memperluas formulir Outcome dengan alasan dan waktu, ditambah kartu riwayat respons turunan | Kecil, memakai komponen yang ada, nilai langsung terasa, risiko privasi rendah | Pola sederhana, bukan prediksi |
| B | Modul catatan nasabah terpisah | Fleksibel | Menambah pekerjaan RM, data terpisah dari hasil, komponen baru |
| C | Skor dan prediksi perilaku sejak awal | Menarik untuk dijual | Butuh data lebih banyak, berisiko pemrofilan, belum ada riwayat |

Usulan: **A**, lalu C hanya setelah ada riwayat cukup dari pilot dan persetujuan kepatuhan.

## 7. Tahapan

1. Alasan terstruktur + jam tindak lanjut (4.1, 4.2). Perubahan data minim dan dapat dipakai langsung.
2. Kartu riwayat respons + saran di Take Action (4.3, 4.4).
3. Sebaran alasan per aturan dan laporan (4.5).

## 8. Dampak pada aturan dan pengujian (perkiraan)

- Aturan terkait: PM-01 (penghitungan tidak berubah), NT-07, FP-02, BD-16, BN-01, FM-13.
- Aturan baru yang diusulkan (id sementara RS-01 sampai RS-06), semua **perlu keputusan owner**; sebelum menambah harus menjalankan `node tools/rules_conflicts.mjs --new`.
- Komponen: tidak ada komponen baru. Bila Select, Chip, atau RichSelect tidak cukup, berhenti dan minta izin owner (PR-04).
- Terdampak: tipe `Outcome` (field opsional, data seed tidak berubah), formulir Outcome dan Take Action, tab nasabah, kunci terjemahan EN/ID, dokumentasi DS, changelog, golden dan snapshot visual untuk drawer Outcome serta detail nasabah (disebutkan saat diubah), artikel Help Center `rm-outcome`.

## 9. Pertanyaan untuk owner

1. Alasan wajib atau opsional? Saya usulkan opsional, kecuali wajib untuk `not_interested`.
2. Daftar alasan di 4.1 sudah sesuai bahasa lapangan RM?
3. Masa pakai data riwayat 12 bulan dan minimal tiga interaksi: setuju?
4. Siapa di bank (kepatuhan, hukum) yang harus menyetujui sebelum produksi?
5. Tahap 1 dulu, atau langsung 1 dan 2?
