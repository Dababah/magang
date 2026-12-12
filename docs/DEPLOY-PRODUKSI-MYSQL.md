# Persiapan deployment Portal Pernyataan KAI

Aplikasi memakai Next.js, Prisma, dan MySQL 8.0 atau lebih baru. Dokumen ini
menjelaskan langkah aplikasi; provisioning server, database, akun, dan akses
jaringan tetap mengikuti prosedur resmi PT KAI.

## Sebelum deployment

1. Minta tim infrastruktur menyediakan database MySQL khusus aplikasi, user
   dengan hak minimum yang diperlukan, TLS/jalur jaringan, backup, dan prosedur
   pemulihan. Jangan gunakan akun `root`.
2. Pastikan database baru kosong. Migrasi awal pada repository ini membuat
   seluruh tabel. Jika database sudah berisi tabel atau data, hentikan dan
   tinjau/baseline riwayatnya bersama DBA; jangan jalankan migrasi secara buta.
3. Pastikan backup database dan prosedur pemulihan tersedia sebelum migrasi.
4. Jangan menyalin `.env` lokal, akun contoh, atau data dari lingkungan lain
   ke server produksi. Jangan commit kredensial ke repository.

## Build dan migrasi

Atur `DATABASE_URL` sebagai environment variable server-side dengan format
berikut. Atur juga `APP_URL` ke origin HTTPS yang diberikan tim infrastruktur:

```text
mysql://APP_USER:URL_ENCODED_PASSWORD@MYSQL_HOST:3306/DATABASE_NAME
APP_URL=https://HOST-APLIKASI-RESMI
```

Karakter khusus pada password harus di-URL-encode. Simpan nilai asli hanya pada
secret manager/environment server yang disetujui.

Pada runner yang dapat menjangkau database:

```powershell
npm ci
npm run db:generate
npm run db:migrate
npm run build
```

Jalankan `db:migrate` setelah backup dan persetujuan DBA, bukan sebagai bagian
dari proses build otomatis. Jalankan aplikasi hasil build dengan
`npm run start` di bawah process manager yang disetujui. Atur `NODE_ENV` sebagai
`production`; Next.js akan mengaturnya sendiri saat build/start.

Migrasi `20261212075100_remove_attachments` menghapus tabel metadata lampiran.
Sebelum menerapkannya di lingkungan yang pernah memakai fitur lampiran, ekspor
tabel `attachments`, tinjau kebijakan retensi, dan inventarisasi berkas pada
`public/uploads/statements` atau penyimpanan privat. Berkas lama tidak dihapus
oleh migrasi ini; penanganannya harus mengikuti persetujuan dan prosedur backup
organisasi.

## Smoke test sebelum digunakan

- Pastikan `/login` tampil melalui HTTPS dan tidak ada URL database di browser.
- Gunakan hanya akun resmi yang diprovision oleh pihak berwenang.
- Uji cakupan role, pengajuan, persetujuan, penolakan, unduh PDF, dan akses arsip.
- Tinjau formulir/PDF, logo, kebijakan retensi, log, dan prosedur insiden dengan
  unit terkait sebelum dipakai untuk proses resmi.

Panduan ini bukan pengganti persetujuan keamanan, infrastruktur, maupun
prosedur change management PT KAI.
