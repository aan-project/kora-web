# Artikel Help Center: bahan pemeriksaan (Bahasa Indonesia)

Sumber: `src/content/help/id/*.md` (versi Inggris di `src/content/help/en/`). Ditulis dari aturan register dan teks aplikasi, **belum dicocokkan dengan tiap layar**. Di bawah tiap artikel ada daftar hal yang perlu Anda pastikan. Ubah langsung berkas `.md` aslinya (dan pasangannya di `en`), atau catat revisi Anda.

Jumlah: 17 artikel per bahasa. Versi pemeriksaan: 2.60.

---

## Panduan Administrator

`adm-start` · peran: [adm] · topik: start

Sebagai Administrator Anda menjaga Kora tetap berjalan: pengguna dan peran, signal rule, sumber data, branding, dan activity log. Anda tidak melihat nama nasabah (scope: none).

- **Data & Integration**: sistem sumber, dan **Execution routing** yang memberi tahu Kora alamat tim mana yang menerima permintaan eksekusi tiap kategori produk, dan dalam berapa hari kerja harus dikonfirmasi.
- **Products & rates**: Anda menentukan apakah sebuah produk tersedia. Rate dan fee berasal dari sumber.
- **Problem reports**: laporan yang dikirim pengguna. Lihat [Laporan masalah](help:adm-issues).

Menu yang tidak dipakai setiap hari dikelompokkan di bawah **Administration**.

**Periksa:**
- [ ] Penjelasan Execution routing dan menu Administration sudah tepat?


---

## Laporan masalah: tinjau, tahan, dan ekspor

`adm-issues` · peran: [adm] · topik: flow

Pengguna mengirim masalah dari Pusat Bantuan. Anda menyimpannya sebagai catatan: laporan tidak dapat diubah atau dihapus.

1. Buka **Problem reports**. Tabnya **New**, **Held**, dan **Exported**.
2. Buka sebuah laporan untuk membaca isi dan riwayatnya.
3. Bila teksnya tampak menyebut nasabah, **tahan** laporan itu. Anda harus menulis alasan. Laporan yang ditahan tetap utuh tetapi tidak diekspor sampai Anda mencabut penahanan.
4. **Export** mengunduh satu berkas CSV berisi laporan baru yang tidak ditahan. Statusnya menjadi **Exported**. Untuk mengekspor lagi, pakai **Export again** di tab Exported.

Setiap penahanan, pencabutan, dan ekspor tercatat di activity log. Di demo, laporan disimpan di browser ini.

**Periksa:**
- [ ] Alur tinjau, tahan, ekspor sama dengan yang Anda maksud?


---

## Hari pertama Anda di Marketing

`mkt-start` · peran: [mkt] · topik: start

Pekerjaan Anda ada di **Marketing Workspace**. Anda melihat semua nasabah (scope: all), tetapi Anda tidak mengerjakan penjualan.

Alurnya:
1. **Bangun audiens** dari nasabah yang cocok dengan kriteria, lalu simpan sebagai **segmen**.
2. Buat **engagement brief** untuk segmen tersimpan: tujuan, channel, periode.
3. **Kirim untuk ditinjau.** Brief menjadi engagement request yang ditinjau supervisor.
4. Anda juga dapat **mengekspor** audiens sebagai berkas.

Mulailah dengan [Segmen](help:mkt-segments).

**Periksa:**
- [ ] Alur Marketing (audiens, segmen, brief, ajukan, ekspor) benar urutannya? Saya belum menelusurinya di layar.


---

## Segmen: bangun dan simpan audiens

`mkt-segments` · peran: [mkt] · topik: flow

Di **Marketing Workspace**, **Build audience** memungkinkan Anda memilih kriteria dan melihat nasabah mana yang cocok, serta alasan masing-masing disertakan. Simpan hasilnya sebagai **segmen** agar dapat dipakai lagi.

- **Saved segments** menampilkan semuanya, dengan pemilik, jumlah nasabah yang dijangkau, dan di brief mana segmen dipakai.
- Anda dapat mengubah segmen nanti, atau mengarsipkannya bila tidak diperlukan lagi.

Berikutnya: [Engagement brief](help:mkt-brief).

**Periksa:**
- [ ] Nama fitur (Build audience, Saved segments) dan arsip segmen: sesuai layar?


---

## Engagement brief dan permintaan

`mkt-brief` · peran: [mkt] · topik: flow

**Engagement brief** merencanakan sebuah kampanye untuk satu segmen tersimpan: nama, tujuan, channel, dan periode.

1. Buka **Marketing Workspace** dan pilih **Create brief**.
2. Pilih segmen tersimpan dan isi brief. Anda dapat menyimpannya sebagai draf.
3. **Submit for review.** Kora membuat **engagement request** untuk tim yang akan melaksanakannya; seorang supervisor meninjaunya.
4. Pantau statusnya di **Engagement requests**.

Sebuah brief juga dapat dibatalkan.

**Periksa:**
- [ ] Siapa yang meninjau permintaan (supervisor atau Kepala Cabang): di teks aplikasi tertulis Branch Manager. Kata mana yang Anda mau?


---

## Istilah investasi

`help-glossary-invest` · peran: [rm, sup, mkt, adm] · topik: glossary

Arti tiap istilah, dan cara Kora memakainya. Kora tidak mengajarkan investasi; untuk sebuah produk, pakai materi resmi bank.

| Istilah | Arti |
|---|---|
| NAV | Nilai aktiva bersih: harga satu unit reksa dana. Di Kora angkanya dari sistem sumber. |
| AUM | Aset kelolaan: total nilai yang dikelola dana atau bank untuk nasabah. Ditampilkan sebagaimana dikirim sumber. |
| Yield | Imbal hasil investasi dalam persen per tahun. Ditampilkan sebagaimana dikirim sumber. |
| Kupon | Bunga yang dibayar obligasi, biasanya persentase dari nominalnya. |
| Tenor | Berapa lama deposito atau obligasi berjalan, misalnya 3 bulan. |
| Profil risiko | Seberapa besar risiko yang diterima nasabah: Conservative, Moderate, Growth, atau Aggressive. Kora membandingkannya dengan risiko sebuah produk. |
| Asset class | Kategori produk: Mutual fund, Bonds, CASA, Time deposit, FX, Stocks, Bancassurance, atau Credit. |
| Sub class | Kelompok di dalam asset class, misalnya pasar uang, pendapatan tetap, campuran, dan saham di dalam Mutual fund. |
| Prospektus | Dokumen resmi yang menjelaskan sebuah dana. Untuk reksa dana Anda menegaskan bahwa dokumen itu sudah diberikan kepada nasabah. |
| Fund fact sheet | Ringkasan bulanan singkat sebuah dana. Diberikan kepada nasabah bersama prospektus. |
| Redemption | Menjual kembali unit reksa dana kepada dana. |
| Switch | Memindahkan dana dari satu reksa dana ke yang lain. |
| CASA | Rekening giro dan tabungan. |
| FX | Valuta asing. |
| Bancassurance | Asuransi yang dijual lewat bank. |

**Periksa:**
- [ ] Definisi singkat (NAV, AUM, yield, kupon, tenor, dan lain-lain) sesuai materi resmi bank? Istilah mana yang kurang?


---

## Istilah Kora

`help-glossary-kora` · peran: [rm, sup, mkt, adm] · topik: glossary

| Istilah | Arti |
|---|---|
| Signal rule | Aturan yang melihat data nasabah dan membuat opportunity bila cocok. |
| Opportunity | Alasan untuk menghubungi nasabah, dengan prioritas dan rekomendasi tindakan. |
| Activity | Kontak yang direncanakan (telepon, pertemuan, pesan) dengan tanggal, dan kemudian hasilnya. |
| Outcome | Hasil sebuah aktivitas: Interested, Not Interested, Need More Information, No Response, Customer agreed, atau Follow-up Required. |
| Recommendation | Produk atau tindakan yang disarankan untuk sebuah opportunity, dengan skor. |
| Score | Seberapa cocok sebuah rekomendasi, dari 100. "Why this rating" menunjukkan bagian-bagiannya. |
| Data confidence | Seberapa banyak data di balik sebuah penilaian, ditampilkan bersama skor. Nilai rendah berarti penilaian mungkin kurang dapat diandalkan. |
| Scope | Catatan mana yang boleh dilihat peran Anda: milik sendiri, tim, semua, atau tidak ada. |
| Execution request | Email yang dikirim Kora ke tim yang melaksanakan pembelian setelah "Customer agreed". |
| Conversion | Opportunity yang berakhir dengan pembelian yang dikonfirmasi sistem sumber. |
| Not evaluated | Nasabah yang datanya tidak ada untuk sebuah kondisi rule, sehingga rule tidak dapat memutuskan. Tidak sama dengan "not matched". |
| Cool-down | Jeda setelah sebuah opportunity, agar nasabah yang sama tidak ditawari hal yang sama sekaligus. |

**Periksa:**
- [ ] Definisi Score, Data confidence, Not evaluated, Cool-down: belum saya cocokkan dengan perancang rule. Cek ke tim produk.


---

## Melaporkan masalah

`help-report` · peran: [rm, sup, mkt, adm] · topik: trouble

Ada yang salah, atau punya ide? Pakai [Laporkan masalah](#/help/report).

1. Pilih jenisnya: error atau bug, data yang tampak salah, atau saran.
2. Sebut layar yang sedang Anda buka, apa yang terjadi, dan apa yang Anda harapkan. Bila ada pesan di layar, ketik pesannya.
3. Kirim. Anda mendapat **nomor laporan** (RPT-0001 dan seterusnya). Simpan.

**Jangan menulis nama nasabah, CIF, atau nomor rekening.** Kora menolak laporan yang memuat CIF atau nomor rekening, tetapi tidak dapat menolak nama, jadi jangan menulis nama. Anda tidak dapat melampirkan berkas atau tangkapan layar, karena layar Kora biasanya memuat data nasabah.

Administrator menyimpan laporan dan mengirimkannya ke tim yang memperbaiki Kora.

**Periksa:**
- [ ] Aturan "jangan menulis nama, CIF, nomor rekening" sudah cukup jelas?


---

## Kenapa saya tidak melihat seorang nasabah atau catatan?

`help-trouble-missing` · peran: [rm, sup, mkt] · topik: trouble

Kora menampilkan catatan yang boleh dilihat peran Anda (**scope** Anda):

| Peran | Yang Anda lihat |
|---|---|
| Relationship Manager | Nasabah, opportunity, dan aktivitas milik Anda. |
| Supervisor | Milik tim Anda. |
| Marketing | Semua nasabah, tetapi bukan pekerjaan penjualan pribadi. |
| Administrator | Tidak ada data nasabah sama sekali. |

Bila nasabah yang Anda harapkan tidak ada, kemungkinan ia milik RM atau tim lain. Minta supervisor Anda menugaskannya. Bila angkanya berbeda dari sistem lain, datanya mungkin usang atau sebagian: [laporkan masalah](#/help/report) dengan layar dan apa yang Anda harapkan, tetapi jangan menulis nama atau nomor nasabah.

**Periksa:**
- [ ] Tabel scope: sudah benar untuk Supervisor bertingkat dan Kepala Cabang?


---

## Hari pertama Anda di Kora

`rm-start` · peran: [rm] · topik: start

Kora menunjukkan nasabah mana yang perlu Anda hubungi dan apa yang ditawarkan. Mulailah dari **Home**: di sana tertera apa yang perlu Anda perhatikan hari ini.

## Menu Anda
- **Opportunities**: nasabah yang dipilih sebuah signal rule untuk Anda, dengan rekomendasi tindakan.
- **Customers**: nasabah Anda dan detailnya.
- **Activities**: panggilan dan pertemuan yang Anda rencanakan, dan tempat mencatat hasilnya.
- **Signal rules**: aturan yang menemukan opportunity. Anda dapat mengusulkan aturan.
- **Products & rates**: produk yang dapat Anda tawarkan. Anda dapat membacanya; rate dan fee tidak dapat Anda ubah.
- **Analytics** dan **Reports**: bagaimana pekerjaan Anda berjalan.

## Urutan yang biasa
1. Ambil sebuah opportunity.
2. Hubungi nasabah.
3. Catat hasilnya di aktivitas.
4. Bila nasabah setuju, Kora mengirim permintaan eksekusi.

Mulailah dengan [Opportunities](help:rm-opportunities).

**Periksa:**
- [ ] Daftar menu RM dan urutan "biasa" sesuai kenyataan?


---

## Opportunities: arti dan cara memilih

`rm-opportunities` · peran: [rm] · topik: flow

**Opportunity** adalah alasan untuk menghubungi nasabah, ditemukan oleh sebuah signal rule. Buka **Opportunities** untuk melihat milik Anda.

## Status
| Status | Arti |
|---|---|
| New | Baru ditemukan, belum ada tindakan. |
| Assigned | Diberikan kepada seorang RM. |
| In Progress | Sudah ada tindakan dan aktivitas. |
| Completed | Selesai. Pembelian selesai hanya setelah sistem sumber mengonfirmasinya. |
| Dismissed | Dikesampingkan; keluar dari daftar aktif. |
| Expired | Waktunya habis. |

## Prioritas
Setiap opportunity punya prioritas: High, Medium, atau Low. Kerjakan yang High lebih dulu.

## Buka satu
Detailnya menampilkan nasabah, alasan rule cocok, dan rekomendasi beserta skornya. Pilih satu rekomendasi, lalu pakai **Take Action** ([artikel berikutnya](help:rm-take-action)).

**Periksa:**
- [ ] Arti tiap status (terutama Assigned dan Expired) sesuai maksud Anda?
- [ ] Apakah "kerjakan yang High lebih dulu" memang panduan yang Anda mau?


---

## Take Action: rencanakan kontaknya

`rm-take-action` · peran: [rm] · topik: flow

**Take Action** mengubah sebuah opportunity menjadi kontak yang terencana.

1. Periksa tindakan yang direkomendasikan.
2. Pilih **channel** (cara Anda menghubungi nasabah).
3. Pilih **tanggal dan jam**. Harus hari ini atau sesudahnya, dan jam yang sudah Anda pakai ditolak.
4. Tambahkan **catatan** bila perlu.
5. Tekan **Confirm Action**.

Kora membuat sebuah **aktivitas** dan opportunity menjadi **In Progress**. Aktivitasnya ada di **Activities**.

Bila opportunity sudah punya permintaan eksekusi yang menunggu, Take Action ditutup sampai Anda mengirim ulang atau membatalkan permintaan itu. Lihat [Permintaan eksekusi](help:rm-execution).

**Periksa:**
- [ ] Langkah dan nama kolom (channel, tanggal dan jam, catatan) sesuai layar Take Action?
- [ ] Opportunity menjadi In Progress setelah Confirm Action: benar?


---

## Catat hasil sebuah aktivitas

`rm-outcome` · peran: [rm] · topik: flow

Setelah menghubungi nasabah, buka **Activities**, pilih aktivitasnya, lalu **Complete Activity**. Pilih hasilnya:

| Hasil | Pakai bila |
|---|---|
| Interested | Nasabah ingin tahu lebih banyak atau melanjutkan. |
| Not Interested | Nasabah menolak penawaran ini. |
| Need More Information | Nasabah meminta rincian sebelum memutuskan. |
| No Response | Nasabah tidak dapat dihubungi. |
| Customer agreed | Nasabah setuju membeli. Permintaan eksekusi menyusul. |
| Follow-up Required | Perlu langkah berikutnya pada tanggal tertentu. |

Untuk **Follow-up Required** Anda harus mengisi tanggalnya; Kora membuat aktivitas tindak lanjut untuk tanggal itu.

Catat setiap hasil: Analytics menghitung aktivitas yang selesai, jadi kontak yang tidak dicatat membuat angka Anda keliru.

**Periksa:**
- [ ] Enam pilihan hasil dan kapan dipakai: sesuai praktik RM Anda?
- [ ] Follow-up Required wajib tanggal dan membuat aktivitas tindak lanjut: benar?


---

## Permintaan eksekusi: setelah nasabah setuju

`rm-execution` · peran: [rm] · topik: flow

Memilih **Customer agreed** belum membeli apa pun. Pembelian terjadi di sistem bank lain, dikerjakan tim operasional, dealer, atau spesialis investasi. Kora mengirim **permintaan eksekusi** lewat email kepada mereka.

## Yang Anda isi
Produk berasal dari **Products & rates** dan hanya produk yang tersedia yang ditawarkan. Kora mengisinya dari rekomendasi yang Anda pilih; Anda dapat mengubahnya atau menekan **Reset to recommendation**. Lalu jenis order, nominal, dan kolom sesuai kategori (misalnya prospektus dan fund fact sheet untuk reksa dana).

Kora juga memeriksa **profil risiko**. Bila profil sudah kedaluwarsa, atau produk lebih berisiko dari profilnya, permintaan tidak dapat disimpan sampai Anda memperbaikinya.

## Status
| Status | Arti |
|---|---|
| Email sent / Waiting for confirmation | Tim sudah menerima permintaan. |
| Overdue | Hari kerja untuk konfirmasi sudah lewat. Anda dan supervisor Anda diingatkan. |
| Email failed | Email tidak terkirim. Kirim ulang. |
| Confirmed | Sistem sumber menampilkan pembelian. Ini otomatis. |
| Cancelled | Anda membatalkannya; opportunity terbuka lagi. |

Selama permintaan menunggu, Take Action ditutup dan Anda tidak dapat memilih Customer agreed lagi. Kirim ulang atau batalkan dulu.

## Confirmed
Kora mengonfirmasi sendiri bila sistem sumber menampilkan catatan untuk nasabah dan produk yang sama, nominal dalam selisih 1%, pada atau setelah hari nasabah setuju. Barulah opportunity menjadi **Completed** dan dihitung sebagai konversi.

**Periksa:**
- [ ] Semua dari aturan XR (permintaan eksekusi, status, konfirmasi otomatis dengan toleransi 1%): bahasa sudah cukup sederhana untuk RM baru?
- [ ] Kata "tim operasional, dealer, atau spesialis investasi": sudah sebut tim yang tepat?


---

## Products & rates: apa yang dapat Anda tawarkan

`rm-products` · peran: [rm] · topik: flow

**Products & rates** berisi produk dari sistem bank, dalam delapan kategori: Mutual fund, Bonds, CASA, Time deposit, FX, Stocks, Bancassurance, dan Credit.

- Rate dan fee ditampilkan sebagaimana dikirim sistem sumber. Tidak ada yang mengubahnya di Kora.
- Hanya Administrator yang menentukan apakah produk **tersedia**. Anda hanya melihat statusnya.
- Chip di bawah tab adalah sub kelas. Produk dengan sub kelas yang belum dikenal Kora tampil sebagai **Not mapped** dan tidak dipakai untuk rekomendasi sampai dipetakan.

Hanya produk yang tersedia yang dapat dipilih di permintaan eksekusi.

**Periksa:**
- [ ] Delapan kategori dan peran Admin atas ketersediaan: benar? Perlu menyebut dokumen yang bisa diunduh di detail produk?


---

## Kenapa tombol tidak aktif?

`help-trouble-disabled` · peran: [rm] · topik: trouble

Tombol yang tidak aktif hampir selalu punya alasan. Cari teks di sebelahnya atau arahkan kursor ke tombolnya. Alasan yang umum:

- **Peran Anda tidak dapat melakukannya.** Setiap peran punya tindakannya sendiri. Misalnya hanya Administrator yang mengubah ketersediaan produk.
- **Ada permintaan eksekusi yang menunggu.** Take Action ditutup pada opportunity itu, dan Anda tidak dapat memilih Customer agreed lagi, sampai Anda mengirim ulang atau membatalkan permintaannya. Lihat [Permintaan eksekusi](help:rm-execution).
- **Tanggal atau jam tidak diizinkan.** Tanggal rencana harus hari ini atau sesudahnya, dan jam yang sudah Anda pakai ditolak.

Bila tidak ada yang cocok, [laporkan masalah](#/help/report).

**Periksa:**
- [ ] Hanya tiga alasan tombol mati. Ada alasan umum lain yang sering ditanyakan RM?


---

## Hari pertama Anda sebagai Supervisor

`sup-start` · peran: [sup] · topik: start

Anda bekerja dengan **tim** Anda (scope: team): para RM di bawah Anda, pada kedalaman organisasi berapa pun.

- **Opportunities**: lihat opportunity tim Anda dan tugaskan kepada seorang RM.
- **Activities**: lihat apa yang direncanakan dan dikerjakan tim Anda.
- **Analytics** dan **Reports**: kinerja tim.
- **Engagement requests**: tinjau permintaan yang diajukan Marketing.
- **Pengingat**: Anda diberi tahu bila permintaan eksekusi tim Anda terlambat.

Bila catatan yang Anda harapkan tidak ada, lihat [Kenapa saya tidak melihat seorang nasabah atau catatan?](help:help-trouble-missing).

**Periksa:**
- [ ] Tugas Supervisor hanya lima butir: ada yang kurang (misalnya menugaskan opportunity)?


---
