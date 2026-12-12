# Pengujian sebelum deployment MySQL

Lakukan pengujian pada server/database staging yang disetujui, bukan langsung
pada database produksi.

## Persiapan staging

1. Provision database MySQL 8.0+ terpisah dengan user aplikasi non-root.
2. Atur `DATABASE_URL` sebagai secret server-side:

   ```text
   mysql://APP_USER:URL_ENCODED_PASSWORD@MYSQL_HOST:3306/DATABASE_NAME
   ```

3. Terapkan migrasi setelah memeriksa database target dan memastikan backup:

   ```powershell
   npm run db:generate
   npm run db:migrate
   npm run build
   npm run start
   ```

Jangan gunakan `db:setup-local` pada staging atau production. Akun dan data
resmi harus disiapkan melalui provisioning yang disetujui.

## Checklist

- Login dan logout berfungsi melalui HTTPS.
- Pekerja hanya melihat dan mengubah pengajuan miliknya.
- Atasan hanya memproses pengajuan bawahan sesuai scope.
- Admin TI dan Super Admin hanya melihat tindakan yang diizinkan.
- Penolakan memerlukan catatan; status dan audit tercatat dengan benar.
- PDF dapat dibuat; berkas lampiran privat dapat diunggah, diunduh, dan dihapus.
- Uji akses tanpa sesi/role, batas ukuran dan tipe berkas, serta percobaan login.
- Uji backup dan pemulihan MySQL serta penyimpanan lampiran secara terpisah.

Catat hasil, versi aplikasi, versi Node/MySQL, dan persetujuan sebelum promosi
staging ke production.
