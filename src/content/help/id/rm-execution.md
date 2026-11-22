---
id: rm-execution
title: Permintaan eksekusi: setelah nasabah setuju
roles: [rm]
topic: flow
order: 50
related: [rm-outcome, rm-products]
checked: 2.156.0
---
Memilih **Customer agreed** belum membeli apa pun. Pembelian terjadi di sistem bank lain, dikerjakan tim operasional, dealer, atau spesialis investasi. Kora mengirim **permintaan eksekusi** lewat email kepada mereka.

## Yang Anda isi
Pilih kategori, lalu **jenis order** (pembelian, penjualan, penjualan kembali, dan seterusnya). Produk menyusul. Untuk pembelian, produk berasal dari **Products & rates** dan hanya produk yang tersedia yang ditawarkan; untuk order yang menjual (penjualan, penjualan kembali, pencairan, pencairan polis) daftarnya hanya yang dimiliki nasabah, lengkap dengan nilai pasarnya, dan menampilkan jumlah unit, nilai pasar, serta tanggal dimiliki sejak. Kora mengisinya dari rekomendasi yang Anda pilih; Anda dapat mengubahnya atau menekan **Reset to recommendation**. Lalu nominal dan kolom sesuai kategori (misalnya prospektus dan fund fact sheet untuk reksa dana).

Kora juga memeriksa **profil risiko**. Bila profil sudah kedaluwarsa, atau produk lebih berisiko dari profilnya, permintaan tidak dapat disimpan sampai Anda memperbaikinya.

## Status
| Status | Arti |
|---|---|
| Email sent / Waiting for confirmation | Tim sudah menerima permintaan. |
| Overdue | Hari kerja untuk konfirmasi sudah lewat. Anda dan Branch Manager Anda diingatkan. |
| Email failed | Email tidak terkirim. Kirim ulang. |
| Confirmed | Sistem sumber menampilkan pembelian. Ini otomatis. |
| Cancelled | Anda membatalkannya; opportunity terbuka lagi. |

Selama permintaan menunggu, Take Action ditutup dan Anda tidak dapat memilih Customer agreed lagi. Kirim ulang atau batalkan dulu.

## Confirmed
Kora mengonfirmasi sendiri bila sistem sumber menampilkan catatan untuk nasabah dan produk yang sama, nominal dalam selisih 1%, pada atau setelah hari nasabah setuju. Barulah opportunity menjadi **Completed** dan dihitung sebagai konversi.
