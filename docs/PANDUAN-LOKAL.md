# Menjalankan Portal secara Lokal

Pengembangan lokal menggunakan MySQL 8.0+ yang sudah terpasang dan data
simulasi. Jangan arahkan perintah setup lokal ke database staging/production
atau gunakan data pekerja asli.

## 1. Siapkan database melalui MySQL Workbench

Hubungkan MySQL Workbench ke server lokal yang sudah berjalan, lalu jalankan:

```sql
CREATE DATABASE IF NOT EXISTS pernyataan_kai
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

Gunakan username dan password MySQL lokal Anda sendiri. Jangan mengirim
password ke chat atau menyimpannya di Git.

## 2. Konfigurasi dan siapkan schema

Isi `DATABASE_URL` pada `.env` dengan kredensial MySQL lokal Anda. Formatnya:

```text
mysql://MYSQL_USER:URL_ENCODED_PASSWORD@127.0.0.1:3306/pernyataan_kai
```

URL-encode karakter khusus pada password. Jalankan perintah berikut di
PowerShell:

Jika `npm run dev` sudah aktif, hentikan dengan `Ctrl+C` lebih dulu agar proses
baru membaca `.env` dan Prisma Client dapat digenerate ulang.

```powershell
Set-Location "D:\MAGANG KAI"
npm ci
npm run db:generate
npx prisma validate --schema prisma\schema.prisma
npm run db:migrate
$env:LOCAL_APP_PASSWORD = "PilihPasswordLokalYangKuat!"
npm run db:setup-local
Remove-Item Env:LOCAL_APP_PASSWORD
npm run dev
```

`db:setup-local` hanya menerima MySQL di `localhost` dengan nama database
`pernyataan_kai`. Jika database sudah berisi tabel/data, periksa kondisinya
sebelum menjalankan migrasi atau setup akun. Script membuat akun simulasi empat
role. Buka
<http://localhost:3000/login> dan gunakan NIPP berikut dengan password lokal
yang dipilih:

| Role | NIPP lokal |
| --- | --- |
| `PEKERJA` | `10002` |
| `ATASAN` | `10001` |
| `ADMIN_TI` | `10003` |
| `SUPER_ADMIN` | `10004` |

Setelah selesai, hentikan server dengan `Ctrl+C`. Kredensial tetap lokal di
`.env` dan file tersebut tidak boleh di-commit.

Lampiran lokal disimpan di `.private/uploads`. Direktori tersebut privat dan
tidak boleh dihapus jika masih menyimpan berkas yang diperlukan. Production
memerlukan penyimpanan privat yang persisten dan telah disetujui.
