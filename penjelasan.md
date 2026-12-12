# Laporan Teknis Portal Pernyataan KAI

**Jenis dokumen:** laporan as-built berdasarkan pemeriksaan kode, konfigurasi,
migrasi, dan dokumentasi repository  
**Tanggal pemeriksaan:** 11 Desember 2026  
**Cakupan:** snapshot codebase yang tersedia di workspace saat laporan dibuat

> Laporan ini menjelaskan implementasi yang terlihat di repository, bukan hasil
> penetration test, audit infrastruktur, atau verifikasi persetujuan bisnis
> resmi. Nilai rahasia pada `.env` tidak dibaca atau disalin ke dokumen ini.
> Instruksi resmi PT KAI, kebijakan retensi, dan konfigurasi server produksi
> perlu dikonfirmasi kepada pemilik proses terkait.

## 1. Ringkasan Eksekutif & Gambaran Umum Aplikasi

### 1.1 Tujuan dan pengguna

Portal Pernyataan KAI adalah aplikasi web internal untuk membuat pernyataan
pekerja, memproses persetujuan bertahap, memeriksa dokumen, membuat PDF, serta
menyimpan arsip dan jejak audit. Data pekerja dan akun disiapkan dalam database;
aplikasi tidak menyediakan proses pendaftaran publik.

Role yang didefinisikan di schema dan digunakan oleh pemeriksaan akses:

| Role | Fungsi yang tampak di implementasi |
|---|---|
| `PEKERJA` | Membuat dan melihat pernyataan sendiri, mengunggah lampiran pada tahap yang diizinkan. |
| `ATASAN` | Melihat pernyataan sendiri dan bawahan langsung, serta memproses tahap persetujuan pertama. |
| `ADMIN_TI` | Memproses tahap pemeriksaan TI dan melihat arsip sesuai scope. |
| `SUPER_ADMIN` | Memproses tahap yang diizinkan untuk super admin, serta memiliki akses administratif tertentu seperti halaman audit. |

### 1.2 Fitur dan nilai pengguna

| Fitur | Nilai/alur |
|---|---|
| Login dan session | Membatasi akses aplikasi kepada akun yang telah dibuat; session disimpan di database dan cookie. |
| Pengajuan pernyataan | Menyimpan data pernyataan, tanda tangan, versi formulir yang dipilih, status, dan nomor referensi. |
| Persetujuan bertahap | Mencatat keputusan dan catatan persetujuan; memindahkan status sesuai tahap. |
| PDF | Menghasilkan dokumen PDF dari data pernyataan di server. |
| Lampiran privat | Mengunggah, mencantumkan, mengunduh, dan menghapus lampiran dengan penyimpanan privat. |
| Arsip dan audit | Menampilkan pernyataan selesai/ditolak sesuai scope dan mencatat sebagian tindakan penting ke `AuditLog`. |
| Halaman administratif | Menyediakan tampilan daftar pekerja dan log audit; operasi CRUD master data tidak ditemukan di UI yang diperiksa. |

### 1.3 Struktur direktori

| Direktori/file | Isi |
|---|---|
| [`app/`](./app/) | Next.js App Router: halaman, layout, stylesheet, dan Route Handlers API. |
| [`app/(app)/`](<./app/(app)/>) | Halaman untuk area aplikasi yang memerlukan session. |
| [`components/`](./components/) | Form dan komponen workflow/UI, termasuk approval queue dan lampiran. |
| [`lib/`](./lib/) | Prisma Client, autentikasi, scope akses, validasi, waktu Jakarta, dan layanan storage. |
| [`prisma/`](./prisma/) | Schema Prisma dan migrasi MySQL. |
| [`scripts/`](./scripts/) | Setup data simulasi lokal dan migrasi lampiran lama. |
| [`public/assets/`](./public/assets/) | Aset visual yang disajikan statis. |
| [`docs/`](./docs/) | Panduan lokal, deployment MySQL, dan checklist smoke test. |
| [`proxy.ts`](./proxy.ts) | Pemeriksaan origin untuk request mutasi API. |
| [`next.config.ts`](./next.config.ts) | Konfigurasi Next.js dan security/cache headers. |
| [`package.json`](./package.json) | Dependency dan perintah npm. |

### 1.4 Teknologi dan cara menjalankan

Stack yang dinyatakan di manifest:

- Next.js App Router `^16.4.6`, React `19.3.0`, TypeScript.
- Prisma Client/CLI `^6.19.3` dengan MySQL.
- Zod `^4.6.7`, Tailwind CSS 4 dan `@tailwindcss/turbopack`.
- `motion`, GSAP, Lenis untuk kebutuhan UI/animasi; `react-signature-canvas`
  untuk input tanda tangan.
- PDFKit untuk PDF; `@vercel/blob` untuk opsi penyimpanan lampiran privat.
- ESLint 9 dan `eslint-config-next`.

Persiapan lokal menurut [`docs/PANDUAN-LOKAL.md`](./docs/PANDUAN-LOKAL.md):

```powershell
npm ci
npm run db:generate
npx prisma validate --schema prisma\schema.prisma
npm run db:migrate
$env:LOCAL_APP_PASSWORD = "PilihPasswordLokalYangKuat!"
npm run db:setup-local
Remove-Item Env:LOCAL_APP_PASSWORD
npm run dev
```

Database lokal yang dicontohkan adalah MySQL bernama `pernyataan_kai` di
`localhost`. Script setup lokal membatasi koneksi agar tidak berjalan pada host
produksi/staging, lalu membuat akun simulasi empat role. Jangan menggunakan
akun atau data ini di production.

Environment variable yang ditemukan di contoh dan kode:

| Variabel | Tujuan |
|---|---|
| `DATABASE_URL` | URL koneksi Prisma ke MySQL. |
| `APP_URL` | Origin aplikasi; digunakan, antara lain, sebagai `metadataBase`. |
| `PRIVATE_UPLOAD_DIR` | Direktori penyimpanan lokal privat untuk lampiran. |
| `BLOB_READ_WRITE_TOKEN` | Credential server-side untuk opsi Vercel Blob privat. |
| `LOCAL_APP_PASSWORD` | Password bersama untuk akun simulasi lokal, diberikan ke script setup lokal. |
| `MIGRATE_PUBLIC_ATTACHMENTS` | Opt-in eksplisit untuk script migrasi lampiran lama. |
| `NODE_ENV` | Mode runtime/build Next.js; Next mengaturnya pada proses build/start. |

Contoh nilai koneksi pada `.env.example` menggunakan placeholder. Jangan
menyimpan secret production di repository. Untuk production, dokumentasi
meminta `DATABASE_URL` dan `APP_URL` HTTPS di environment server/secret manager,
penyimpanan lampiran privat persisten, migrasi database terencana, lalu
menjalankan `npm run start`. [`vercel.json`](./vercel.json) menyatakan framework
Next.js dan build command `npm run db:generate && next build`; ini adalah
konfigurasi build, bukan bukti bahwa aplikasi telah dideploy ke Vercel.

## 2. Arsitektur Sistem & Alur End-to-End

### 2.1 Pola arsitektur

Aplikasi merupakan **monolith modular Next.js**: UI server/client, API Route
Handlers, autentikasi, layanan aplikasi, serta akses Prisma berada dalam satu
codebase dan satu runtime Next.js. Halaman server mengambil data melalui Prisma;
form interaktif di browser mengirim request ke Route Handlers `/api/...`.
Tidak ditemukan service terpisah, GraphQL, microservices, message queue,
background worker, cron job, ataupun server actions sebagai jalur utama
workflow.

Komponen alur utama:

1. Browser membuka route Next.js.
2. Halaman aplikasi memeriksa session dan role di server.
3. Request mutasi `/api/...` melewati `proxy.ts` untuk pemeriksaan `Origin` atau
   `Referer`.
4. Route Handler memeriksa session, role/scope, dan payload.
5. Zod memvalidasi payload; logika bisnis mengakses Prisma.
6. Prisma membaca/menulis MySQL; file lampiran disimpan melalui layanan storage
   lokal privat atau Vercel Blob.
7. Route mengembalikan JSON/status HTTP; komponen memperbarui tampilan.

### 2.2 Alur login dan session

1. Pengguna mengirim kredensial ke `POST /api/auth/login`.
2. Route memvalidasi input, mencari akun terkait NIPP, memeriksa status akun dan
   lockout, kemudian memverifikasi password hash.
3. Password disimpan sebagai hash menggunakan scrypt; nilai password asli
   bukan field database.
4. Jika valid, aplikasi membuat token acak, menyimpan hash token sebagai
   `Session.id`, dan mengirim token melalui cookie `HttpOnly`.
5. Request berikutnya membaca cookie, mencocokkan hash session di database,
   memeriksa masa berlaku dan kondisi akun, lalu mengambil user beserta data
   pekerja yang diperlukan.
6. Masa berlaku session yang terlihat di implementasi adalah 8 jam. Logout
   menghapus session/cookie.

Tidak ditemukan alur self-registration, MFA, SSO, atau password reset yang
diimplementasikan sebagai workflow server. Tautan bantuan email, jika tampil
di UI, bukan bukti adanya layanan reset password.

### 2.3 Alur pengajuan pernyataan

1. Pekerja yang login membuka halaman pengajuan. Halaman mengambil data formulir
   aktif dan informasi pekerja untuk mengisi UI.
2. Browser mengirim payload ke `POST /api/statements`.
3. Route menolak user tanpa session, role selain `PEKERJA`, pekerja/wilayah
   nonaktif, payload yang gagal validasi, dan versi formulir yang tidak aktif.
4. Di dalam transaksi Prisma, aplikasi membuat nomor referensi menggunakan
   `RefCounter` bila nomor tidak dikirim, menyimpan snapshot data pernyataan,
   tanda tangan, status `DIAJUKAN`, dan waktu pengajuan.
5. Pada transaksi yang sama, aplikasi menulis log `AJUKAN_PERNYATAAN`.
6. Route mengembalikan `201` beserta data pernyataan; UI menampilkan hasilnya.

### 2.4 Alur persetujuan

1. Queue mengambil item menggunakan `getApprovalQueueScope(user)`, tidak hanya
   berdasarkan role.
2. Saat keputusan dikirim ke `POST /api/approvals/[id]`, server memeriksa user,
   status pernyataan, tahap yang dapat diproses, hubungan atasan-bawahan, dan
   larangan menyetujui pernyataan sendiri.
3. Keputusan dan catatan dicatat pada `Approval`; status statement diperbarui
   dan audit ditulis dalam transaksi.
4. Penolakan mengubah status menjadi `DITOLAK`; persetujuan tahap pertama
   menjadi `DISETUJUI_ATASAN`; persetujuan tahap kedua menjadi `SELESAI`.

Scope, enum, dan tampilan juga masih menggunakan `DISETUJUI_TI`. Perbedaan ini
dibahas pada bagian 7 karena dapat menimbulkan perilaku arsip/daftar yang tidak
konsisten.

### 2.5 PDF, lampiran, dan respons error

- PDF dibuat pada server melalui route `/api/statements/[id]/pdf` dan mengikuti
  scope akses PDF.
- Lampiran dapat disimpan ke direktori privat lokal atau Vercel Blob privat.
  Route upload menetapkan batas 10 MiB per file dan daftar MIME type yang
  diizinkan; jumlah lampiran pendukung dibatasi lima per pernyataan.
- Unduh lampiran dilakukan melalui route terautentikasi; file tidak seharusnya
  diakses langsung sebagai static asset publik.
- API memakai status HTTP seperti `400`, `401`, `403`, `404`, `409`, dan `500`
  serta respons JSON. Beberapa kegagalan operasional dicatat dengan
  `console.error`; error upload umum dikembalikan sebagai pesan generik.
- Audit dibuat untuk beberapa aksi penting, bukan setiap pembacaan atau semua
  perubahan. Field `AuditLog.ip` tersedia, tetapi pengisian IP tidak tampak pada
  jalur audit yang diperiksa.

### 2.6 Keamanan dan state

- Session token acak disimpan dalam cookie `HttpOnly`; database menyimpan hash
  token, bukan token mentah.
- Akses data dibatasi di server menggunakan role dan helper scope. Menyembunyikan
  tombol di browser bukan mekanisme otorisasi utama.
- Mutasi API harus memiliki `Origin` atau `Referer` dengan origin yang sama.
  Request dengan origin hilang/tidak cocok ditolak oleh proxy.
- Header yang dikonfigurasi mencakup CSP, `X-Content-Type-Options`,
  `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`,
  `Cross-Origin-Resource-Policy`, HSTS pada production, serta
  `Cache-Control: private, no-store` untuk API.
- Validasi payload menggunakan schema Zod; validasi ukuran dan jenis file juga
  dilakukan di upload route.
- State UI terutama berada pada komponen React; sumber kebenaran untuk sesi,
  role, workflow, dan data persisten tetap server/database. Tidak ditemukan
  state management global seperti Redux/Zustand.
- CSP masih mengizinkan `unsafe-inline`; autentikasi tidak memakai MFA dan
  rate-limit berbasis IP tidak ditemukan. Ini bukan hasil penetration test;
  catatan risiko selengkapnya di bagian 7.

## 3. Frontend

### 3.1 Stack dan rendering

Frontend menggunakan React dan Next.js App Router. Halaman yang memerlukan
database/session melakukan pekerjaan server-side; form, signature canvas,
queue, modal, dan interaksi lainnya menggunakan komponen client bila
diperlukan. Tidak ada frontend SPA terpisah dari Next.js.

Styling menggunakan Tailwind CSS 4, `app/globals.css`,
`app/figma.css`, serta stylesheet/kelas komponen. `figma.css` mengimpor font
DM Sans dan Manrope dari Google Fonts; kebijakan CSP saat ini tidak mengizinkan
origin stylesheet/font Google secara eksplisit, sehingga pemuatan font tersebut
perlu diuji di production.

### 3.2 Route halaman yang ditemukan

| Route | Kegunaan |
|---|---|
| `/login` | Form login. |
| `/` | Dashboard ringkasan dan navigasi sesuai role. |
| `/statements` | Daftar pernyataan/queue dengan tab dan filter yang tersedia. |
| `/statements/new` | Form pengajuan pekerja. |
| `/statements/[id]` | Detail pernyataan, persetujuan, PDF, dan tindakan yang tersedia. |
| `/statements/[id]/edit` | Form edit untuk kondisi/role yang diizinkan. |
| `/approvals` | Route pengalihan ke queue pada halaman statements. |
| `/archive` | Arsip pernyataan. |
| `/admin/employees` | Tampilan data pekerja. |
| `/admin/audit` | Tampilan log audit dengan akses administratif. |

Semua halaman yang termasuk area aplikasi dilindungi pemeriksaan session di
layout/server page. Scope data tetap diperiksa pada server.

### 3.3 Form, navigasi, dan integrasi API

- Login dan form pernyataan berkomunikasi dengan endpoint API Next.js.
- Form pernyataan berisi identitas, alasan, tanda tangan, dan pilihan versi
  formulir; validasi server tidak bergantung pada validasi browser.
- Navigasi mengikuti role. Queue menampilkan item yang dapat diproses berdasarkan
  scope server.
- PDF dan lampiran diakses melalui API berautentikasi.
- Tidak ditemukan framework form khusus atau global client-side store. Validasi
  menggunakan Zod yang dipakai oleh server dan beberapa komponen form.
- `components/attachment-manager.tsx` tidak tampak dipasang pada route/form yang
  diperiksa; keberadaan komponen itu sendiri tidak membuktikan workflow UI
  lampiran telah tersambung.

## 4. Backend & Integrasi

### 4.1 Komponen backend

- Next.js Route Handlers di `app/api/` menjadi API HTTP.
- `lib/auth/` berisi session, password, dan scope akses.
- `lib/validators/` berisi validasi Zod.
- `lib/services/attachment-storage.ts` mengabstraksikan penyimpanan privat lokal
  dan Blob.
- Prisma Client mengakses MySQL.
- PDFKit membuat dokumen PDF di server.

Tidak ditemukan backend terpisah, API pihak ketiga untuk proses bisnis,
notifikasi email/SMS, queue, cron, atau background job.

### 4.2 Endpoint API

| Method dan endpoint | Fungsi utama |
|---|---|
| `POST /api/auth/login` | Memvalidasi kredensial dan membuat session. |
| `POST /api/auth/logout` | Mengakhiri session. |
| `GET /api/statements` | Membaca pernyataan sesuai scope; daftar dibatasi 100 item. |
| `POST /api/statements` | Membuat pengajuan pekerja. |
| `GET /api/statements/[id]` | Membaca detail sesuai otorisasi. |
| `PATCH /api/statements/[id]` | Memperbarui pernyataan pada kondisi yang diizinkan. |
| `DELETE /api/statements/[id]` | Menghapus pernyataan pada kondisi/role yang diizinkan. |
| `POST /api/approvals/[id]` | Mencatat keputusan persetujuan/penolakan dan transisi status. |
| `GET /api/statements/[id]/attachments` | Membaca daftar lampiran sesuai scope. |
| `POST /api/statements/[id]/attachments` | Mengunggah lampiran pendukung. |
| `DELETE /api/statements/[id]/attachments` | Menghapus lampiran yang memenuhi aturan. |
| `GET /api/statements/[id]/attachments/[attachmentId]/download` | Mengunduh lampiran dengan pemeriksaan akses. |
| `GET /api/statements/[id]/pdf` | Membuat/mengunduh PDF setelah pemeriksaan akses. |

### 4.3 Autentikasi, otorisasi, dan validasi

- Password diverifikasi menggunakan scrypt. Lockout akun diterapkan setelah
  lima kegagalan dalam jendela 15 menit; lockout berbasis akun dapat membantu
  brute force tetapi juga berisiko dipakai untuk mengunci akun korban.
- Session berakhir setelah 8 jam; server memvalidasi session dari database.
- `PEKERJA` dibatasi ke pernyataannya sendiri; `ATASAN` mendapat scope bawahan
  langsung; `ADMIN_TI` dan `SUPER_ADMIN` dibatasi berdasarkan status dan tahap
  yang diizinkan.
- Helper `canUserApproveStatement` melakukan pemeriksaan hubungan/status dan
  menolak persetujuan atas pernyataan milik sendiri.
- Schema Zod memvalidasi payload. NIPP pekerja dibatasi 5–12 digit pada
  validator/schema terkait dan batas database maksimum 12 karakter.
- Tidak ditemukan MFA, reset password server, IP rate limiter, atau sistem
  permission configurable di luar role yang didefinisikan.

### 4.4 Integrasi dan operasional

- MySQL adalah satu-satunya database aplikasi.
- Vercel Blob bersifat opsional; alternatifnya adalah penyimpanan direktori
  lokal privat yang persisten.
- Google Fonts dipanggil dari CSS Figma.
- Tidak ditemukan integrasi payment, analytics, email gateway, SSO, layanan
  tanda tangan elektronik pihak ketiga, maupun queue.
- Migrasi lampiran lama disediakan oleh script, dengan opt-in eksplisit dan
  perhatian khusus karena script dapat menghapus file sumber setelah pemindahan.

## 5. Database & Skema Data

### 5.1 Teknologi, migrasi, dan aturan penting

Database adalah MySQL, dikelola melalui Prisma. Schema kanonis berada di
[`prisma/schema.prisma`](./prisma/schema.prisma); migration SQL berada di
[`prisma/migrations/`](./prisma/migrations/). Riwayat mencakup schema awal,
penambahan tanda tangan, dan pembatasan NIPP. Migrasi NIPP menegakkan panjang
maksimum 12 dan constraint digit 5–12 pada database yang mendukung enforcement
CHECK constraints.

`npm run db:migrate` menjalankan `prisma migrate deploy`; setup akun simulasi
lokal adalah script terpisah (`npm run db:setup-local`) dan bukan provisioning
production. Dokumentasi deployment meminta database target kosong untuk migrasi
awal, backup, dan persetujuan DBA.

### 5.2 Entitas dan field penting

Nama fisik tabel mengikuti `@@map` di schema. Tipe berikut adalah tipe Prisma
yang dipetakan ke tipe MySQL oleh Prisma; panjang/tipe khusus dicatat bila
ditentukan eksplisit dalam schema.

| Tabel/model | Primary key, field penting, tipe dan aturan |
|---|---|
| `business_areas` (`BusinessArea`) | `id Int` autoincrement PK; `kode String` unik, `VarChar(20)`; `nama String VarChar(150)`; `aktif Boolean` default true. |
| `employees` (`Employee`) | `id Int` autoincrement PK; `nipp String VarChar(12)` unik; `namaLengkap`, `jabatan`, `tempatKedudukan String VarChar(150)`; `businessAreaId Int` FK; `atasanId Int?` self-FK; `aktif Boolean`. |
| `users` (`User`) | `id Int` autoincrement PK; `employeeId Int` unik/FK; `email String? VarChar(190)` unik; `passwordHash String VarChar(200)`; `role Role`; `aktif Boolean`; `failedAttempts Int`; `lockedUntil DateTime?`; `createdAt DateTime`. |
| `sessions` (`Session`) | `id String VarChar(64)` PK, menyimpan hash token; `userId Int` FK; `expiresAt`, `createdAt DateTime`. |
| `form_versions` (`FormVersion`) | `id Int` autoincrement PK; `nomorDokumen String VarChar(60)`; `versi String VarChar(20)`; `tanggalTerbit DateTime`; `teksKetentuan String LongText`; `aktif Boolean`. |
| `statements` (`Statement`) | `id Int` autoincrement PK; `noRef String? VarChar(40)` unik; `tanggal DateTime`; `pekerjaId`, `formVersionId Int` FK; snapshot `namaLengkap`, `nipp String VarChar(12)`, `jabatan`, `tempatKedudukan`, `businessArea`; `alasan String Text`; `tandaTangan String? LongText`; `status StatementStatus`; `submittedAt DateTime?`; `createdAt`, `updatedAt DateTime`. |
| `attachments` (`Attachment`) | `id Int` autoincrement PK; `statementId Int` FK; `jenis AttachmentType`; `namaFile String VarChar(255)`; `tipeMime String VarChar(100)`; `ukuran Int`; `filePath String VarChar(500)`; `uploadedBy Int` FK; `createdAt DateTime`. |
| `approvals` (`Approval`) | `id Int` autoincrement PK; `statementId Int` FK; `tahap Int`; `approverId Int` FK ke `Employee`; `keputusan Decision`; `catatan String? Text`; `waktu DateTime`. |
| `audit_logs` (`AuditLog`) | `id BigInt` autoincrement PK; `userId Int?` FK; `aksi`, `entitas String VarChar(60)`; `entitasId String? VarChar(60)`; `dataSebelum`, `dataSesudah Json?`; `ip String? VarChar(64)`; `waktu DateTime`. |
| `ref_counters` (`RefCounter`) | PK komposit `(tahun Int, bulan Int)`; `urutanTerakhir Int` default 0. Dipakai untuk nomor referensi per bulan. |

### 5.3 Enum

| Enum | Nilai |
|---|---|
| `Role` | `PEKERJA`, `ATASAN`, `ADMIN_TI`, `SUPER_ADMIN`. |
| `StatementStatus` | `DRAFT`, `DIAJUKAN`, `DISETUJUI_ATASAN`, `DISETUJUI_TI`, `SELESAI`, `DITOLAK`. |
| `Decision` | `SETUJU`, `TOLAK`. |
| `AttachmentType` | `PENDUKUNG`, `DOKUMEN_TTD`. |

### 5.4 Relasi dan indeks

- `BusinessArea 1 — 0..N Employee`; setiap `Employee` wajib memiliki satu area.
- `Employee 1 — 0..1 User`; `User.employeeId` unik dan wajib terhubung ke satu
  pekerja.
- `Employee` mempunyai relasi hierarki atasan-bawahan self-referential;
  `atasanId` nullable.
- `Employee 1 — 0..N Statement`; setiap pernyataan memiliki satu pekerja.
- `FormVersion 1 — 0..N Statement`; setiap pernyataan terhubung ke satu versi.
- `Statement 1 — 0..N Approval` dan `Statement 1 — 0..N Attachment`.
- `Employee 1 — 0..N Approval` sebagai approver.
- `User 1 — 0..N Session`, `AuditLog`, dan lampiran yang diunggah.
- `User 0..1 — 0..N AuditLog`; ketika user dihapus, referensi audit diset null.
- Tidak ditemukan relasi many-to-many eksplisit.

Indeks/constraint yang terlihat:

- Unik: `BusinessArea.kode`, `Employee.nipp`, `User.employeeId`,
  `User.email`, `Statement.noRef`.
- `Employee.atasanId`, `Employee.businessAreaId`.
- `Session.userId`, `Session.expiresAt`.
- `Statement(pekerjaId, status)`, `Statement.tanggal`, `Statement.status`.
- `Attachment.statementId`, `Attachment.uploadedBy`.
- `Approval.statementId`.
- `AuditLog(entitas, entitasId)`, `AuditLog.waktu`.
- `RefCounter(tahun, bulan)` sebagai PK gabungan.

`Statement.nipp` adalah snapshot dan tidak dideklarasikan unik; NIPP master
pekerja-lah yang unik. Sebagian relasi memakai `Restrict`, session memakai
`Cascade`, dan relasi user pada audit memakai `SetNull`, sesuai definisi
Prisma. Tidak terdapat kolom relasi langsung dari `Statement` ke `BusinessArea`;
field `businessArea` pada statement adalah snapshot teks.

## 6. Diagram UML (Mermaid)

Mermaid tidak menyediakan sintaks use-case UML native yang standar pada semua
renderer. Diagram berikut menggunakan flowchart dengan aktor dan use case
sebagai representasi use-case-style.

### 6.1 Use case

```mermaid
flowchart LR
  pekerja[/"Pekerja"/]
  atasan[/"Atasan"/]
  adminTI[/"Admin TI"/]
  superAdmin[/"Super Admin"/]

  subgraph portal["Portal Pernyataan KAI"]
    login(["Login / logout"])
    buat(["Buat pernyataan"])
    lihat(["Lihat pernyataan dan arsip sesuai scope"])
    lampiran(["Kelola lampiran pendukung"])
    pdf(["Unduh PDF"])
    approval1(["Setujui / tolak tahap atasan"])
    approval2(["Setujui / tolak tahap TI"])
    admin(["Lihat data pekerja"])
    audit(["Lihat audit"])
  end

  pekerja --> login
  atasan --> login
  adminTI --> login
  superAdmin --> login
  pekerja --> buat
  pekerja --> lihat
  pekerja --> lampiran
  pekerja --> pdf
  atasan --> lihat
  atasan --> approval1
  atasan --> pdf
  adminTI --> lihat
  adminTI --> approval2
  adminTI --> pdf
  superAdmin --> lihat
  superAdmin --> approval1
  superAdmin --> approval2
  superAdmin --> admin
  superAdmin --> audit
```

### 6.2 Entity/class diagram

```mermaid
erDiagram
  BUSINESS_AREA {
    int id PK
    string kode UK
    string nama
    boolean aktif
  }
  EMPLOYEE {
    int id PK
    string nipp UK
    string nama_lengkap
    string jabatan
    string tempat_kedudukan
    int business_area_id FK
    int atasan_id FK
    boolean aktif
  }
  USER {
    int id PK
    int employee_id FK_UK
    string email UK
    string password_hash
    Role role
    boolean aktif
    int failed_attempts
    datetime locked_until
  }
  SESSION {
    string id PK
    int user_id FK
    datetime expires_at
  }
  FORM_VERSION {
    int id PK
    string nomor_dokumen
    string versi
    datetime tanggal_terbit
    boolean aktif
  }
  STATEMENT {
    int id PK
    string no_ref UK
    int pekerja_id FK
    int form_version_id FK
    string nipp_snapshot
    string tanda_tangan
    StatementStatus status
    datetime submitted_at
  }
  APPROVAL {
    int id PK
    int statement_id FK
    int approver_id FK
    int tahap
    Decision keputusan
    string catatan
  }
  ATTACHMENT {
    int id PK
    int statement_id FK
    int uploaded_by FK
    AttachmentType jenis
    string file_path
    int ukuran
  }
  AUDIT_LOG {
    bigint id PK
    int user_id FK
    string aksi
    string entitas
    string entitas_id
    json data_sebelum
    json data_sesudah
  }
  REF_COUNTER {
    int tahun PK
    int bulan PK
    int urutan_terakhir
  }

  BUSINESS_AREA ||--o{ EMPLOYEE : menaungi
  EMPLOYEE o|--o{ EMPLOYEE : atasan_bawahan
  EMPLOYEE ||--o| USER : akun
  USER ||--o{ SESSION : memiliki
  EMPLOYEE ||--o{ STATEMENT : mengajukan
  FORM_VERSION ||--o{ STATEMENT : versi_form
  STATEMENT ||--o{ APPROVAL : diproses
  EMPLOYEE ||--o{ APPROVAL : menyetujui
  STATEMENT ||--o{ ATTACHMENT : memiliki
  USER ||--o{ ATTACHMENT : mengunggah
  USER o|--o{ AUDIT_LOG : melakukan
```

`RefCounter` berdiri sendiri; kardinalitas nullable pada `USER`/`AUDIT_LOG`
mengikuti foreign key nullable di schema.

### 6.3 Sequence login, pengajuan, dan persetujuan

```mermaid
sequenceDiagram
  autonumber
  actor Pengguna
  participant Browser
  participant Proxy
  participant Route as Next.js Route Handler
  participant Auth as Auth/Scope
  participant Prisma
  participant DB as MySQL

  Pengguna->>Browser: Isi kredensial
  Browser->>Proxy: POST /api/auth/login
  Proxy->>Proxy: Periksa Origin/Referer same-origin
  Proxy->>Route: Teruskan request
  Route->>Prisma: Cari user berdasarkan identitas
  Prisma->>DB: SELECT user dan employee
  DB-->>Prisma: Data akun
  Prisma-->>Route: Data akun
  Route->>Route: Verifikasi lockout dan password scrypt
  alt Kredensial tidak valid / akun terkunci
    Route-->>Browser: Error JSON dan status HTTP
  else Kredensial valid
    Route->>Prisma: Buat session dengan token hash
    Prisma->>DB: INSERT session
    DB-->>Prisma: Session tersimpan
    Route-->>Browser: Set cookie HttpOnly
  end

  Pengguna->>Browser: Kirim pengajuan
  Browser->>Proxy: POST /api/statements
  Proxy->>Proxy: Periksa Origin/Referer same-origin
  Proxy->>Route: Teruskan request
  Route->>Auth: Validasi session dan role
  Auth->>Prisma: Cari session/user
  Prisma->>DB: SELECT session dan user
  DB-->>Prisma: Data session aktif
  Prisma-->>Auth: User terautentikasi
  Route->>Route: Validasi Zod, status pekerja, versi formulir
  alt Payload/role/data tidak valid
    Route-->>Browser: 400/401/403/409 dengan pesan error
  else Pengajuan valid
    Route->>Prisma: Transaksi nomor referensi, statement, audit
    Prisma->>DB: UPSERT counter, INSERT statement dan audit
    DB-->>Prisma: Commit
    Prisma-->>Route: Pernyataan dibuat
    Route-->>Browser: 201 JSON
  end

  Pengguna->>Browser: Kirim keputusan approval
  Browser->>Proxy: POST /api/approvals/{id}
  Proxy->>Route: Teruskan setelah pemeriksaan origin
  Route->>Auth: Validasi session, role, scope, status, bukan pengajuan sendiri
  Auth-->>Route: Tahap yang diizinkan atau penolakan
  alt Tidak berwenang / status tidak sesuai
    Route-->>Browser: Error 401/403/404/409
  else Keputusan valid
    Route->>Prisma: Transaksi approval, status, dan audit
    Prisma->>DB: INSERT approval dan UPDATE statement
    DB-->>Prisma: Commit
    Route-->>Browser: Hasil keputusan
  end
```

### 6.4 Activity/flow pengajuan

```mermaid
flowchart TD
  A([Mulai]) --> B{Session aktif?}
  B -- Tidak --> X401[Balas 401 / arahkan login]
  B -- Ya --> C{Role PEKERJA?}
  C -- Tidak --> X403[Balas 403]
  C -- Ya --> D{Pekerja dan area aktif?}
  D -- Tidak --> X409a[Balas 409]
  D -- Ya --> E[Validasi payload dengan Zod]
  E --> F{Payload valid?}
  F -- Tidak --> X400[Balas 400]
  F -- Ya --> G{Versi formulir aktif tersedia?}
  G -- Tidak --> X409b[Balas 409]
  G -- Ya --> H[Mulai transaksi database]
  H --> I{Nomor referensi dikirim?}
  I -- Tidak --> J[Naikkan RefCounter dan buat nomor]
  I -- Ya --> K[Gunakan nomor dari payload]
  J --> L[Simpan snapshot, tanda tangan, status DIAJUKAN]
  K --> L
  L --> M[Simpan audit AJUKAN_PERNYATAAN]
  M --> N{Commit berhasil?}
  N -- Tidak --> X500[Rollback dan balas error]
  N -- Ya --> O[Balas 201 dan tampilkan hasil]
  X401 --> Z([Selesai])
  X403 --> Z
  X409a --> Z
  X400 --> Z
  X409b --> Z
  X500 --> Z
  O --> Z
```

Diagram terakhir mengikuti perilaku aktual bahwa `noRef` dari payload dapat
digunakan bila ada. Rekomendasi untuk memaksa pembangkitan server-side ada di
bagian 7.

## 7. Keterbatasan Teknis, Catatan Kualitas Kode & Saran Pengembangan

Catatan berikut adalah hasil pembacaan statis codebase, bukan klaim bahwa sistem
telah dieksploitasi atau telah menjalani penetration test.

### 7.1 Temuan dan risiko yang perlu diprioritaskan

| Prioritas | Temuan berbasis kode | Dampak / tindak lanjut |
|---|---|---|
| Tinggi | `POST /api/statements` menyimpan `namaLengkap`, `nipp`, `jabatan`, `tempatKedudukan` dari payload. `noRef` juga diterima dari payload jika diisi. Route memeriksa pekerja aktif, tetapi nilai snapshot tersebut tidak tampak dibandingkan dengan data master pekerja; `noRef` yang dikirim tidak dibangkitkan ulang. | Jika kebijakan menyatakan identitas harus berasal dari master dan nomor harus resmi, pengguna berpotensi membuat snapshot/nomor yang tidak konsisten. Turunkan field identitas dan nomor dari server; izinkan perubahan hanya berdasarkan aturan bisnis yang eksplisit. |
| Tinggi | Form pengajuan memetakan nama business area ke `tempatKedudukan`; form edit juga menggunakan nilai business area untuk field tersebut. Statement menyimpan `businessArea` terpisah sebagai snapshot. | Lokasi yang tercetak pada dokumen dapat berbeda dari `Employee.tempatKedudukan`. Pisahkan pemetaan tempat kedudukan dan wilayah kerja, lalu uji PDF/form. |
| Tinggi | Persetujuan tahap kedua menghasilkan status `SELESAI`, tetapi `DISETUJUI_TI` tetap ada di enum, visibility/archive scope, dan tampilan. | Record yang baru selesai bisa berbeda perlakuan dari status yang diasumsikan UI/scope; status lama dan transisi baru perlu diputuskan, disejajarkan, dan diuji dengan data historis. |
| Tinggi | `FormVersion.teksKetentuan` tersedia di database, tetapi form dan generator PDF memakai teks ketentuan hard-coded. | Versi formulir yang tersimpan belum tentu menjadi sumber konten dokumen yang ditandatangani. Gunakan teks versi terpilih secara konsisten atau hapus konsep versi bila memang tidak dipakai. |
| Sedang | `AttachmentManager` dan `uploadAttachmentSchema` tidak tampak dipakai oleh halaman/form. Route upload selalu membuat `PENDUKUNG`; alur upload `DOKUMEN_TTD` tidak ditemukan walaupun enum/GET mendukung jenis itu. | Fitur lampiran yang tersedia di API belum seluruhnya tampak tersambung ke UI; tentukan workflow yang disetujui dan tambahkan UI/API atau dokumentasikan bahwa jenis tersebut belum tersedia. |
| Sedang | Validasi nama menyebut tanda hubung sebagai karakter yang diterima, tetapi regex yang diperiksa tidak memasukkan tanda hubung. | Nama sah yang mengandung `-` dapat ditolak. Selaraskan pesan dan aturan validator. |
| Sedang | Penghapusan pernyataan oleh role tertentu mencakup status yang menurut komentar permission seharusnya dipertahankan untuk audit. | Konfirmasi kebijakan retensi dokumen; lebih aman menggunakan arsip/soft delete bila dokumen resmi tidak boleh hilang. |
| Sedang | Daftar pernyataan API memakai `take: 100`; beberapa daftar queue/audit juga mempunyai batas tetap (hingga 200) tanpa pagination yang tampak. | Data lebih lama dapat tidak terlihat dan ukuran query meningkat seiring pertumbuhan. Tambahkan pagination/cursor dan filter rentang tanggal. |
| Sedang | Upload memeriksa `file.type` dan ukuran dari multipart, tetapi validasi signature/magic bytes tidak tampak pada route. | MIME dapat dipalsukan klien. Periksa konten file di server, batasi request body di hosting, dan pertimbangkan pemindaian malware sesuai kebijakan. |
| Sedang | Lockout gagal login berbasis akun ada; rate limit IP dan MFA tidak ditemukan. | Lockout dapat membantu brute force, tetapi percobaan berulang juga dapat mengunci akun korban. Tambahkan rate limit di edge/WAF dan evaluasi MFA untuk role berisiko tinggi. |
| Sedang | Schema memiliki `AuditLog.ip`, tetapi jalur audit yang diperiksa tidak mengisi IP. | Audit tidak menyediakan konteks jaringan untuk investigasi. Tentukan kebutuhan privasi dan isi IP tepercaya dari proxy infrastruktur yang dikonfigurasi dengan aman. |
| Sedang | CSP mengizinkan `unsafe-inline` untuk script/style; stylesheet `figma.css` mengimpor Google Fonts sementara CSP hanya membolehkan sumber lokal untuk style/font. | Penguatan CSP belum ketat dan font eksternal dapat diblokir. Uji CSP production; pertimbangkan self-host font/nonce atau allowlist yang minimal dan terukur. |
| Rendah | `DRAFT` tetap ada di enum dan aturan lampiran, tetapi endpoint pembuatan langsung mengatur `DIAJUKAN`; workflow simpan draft tidak tampak. | Hapus status/aturan draft yang tidak digunakan atau implementasikan penyimpanan draft secara konsisten. |
| Rendah | Halaman data pekerja dan audit bersifat tampilan; CRUD provisioning master user/employee/form version tidak ditemukan. | Perubahan data masih membutuhkan proses luar aplikasi/database. Dokumentasikan prosedur provisioning dan pertimbangkan UI administratif yang berotorisasi bila diperlukan. |
| Rendah | `FormVersion` tidak tampak memiliki UI administrasi versi formulir; layanan email/reset password, notifikasi, dan ekspor audit tidak ditemukan. | Proses pergantian formulir dan pemulihan akun perlu ditangani lewat prosedur eksternal atau dikembangkan. |

### 7.2 Kualitas, pengujian, dan operasional

- `package.json` menyediakan lint, build, Prisma generate/migrate, dan setup
  lokal, tetapi **perintah test otomatis khusus tidak ditemukan**.
- Dokumentasi menyediakan checklist staging/smoke test, termasuk role,
  pengajuan, PDF, lampiran, login, backup, dan pemulihan.
- Pastikan versi MySQL production benar-benar menegakkan `CHECK` constraint
  migrasi NIPP; dokumentasi menyebut MySQL 8.0+, sementara implementasi
  constraint harus diverifikasi pada versi minor server target.
- Perubahan schema harus melalui migrasi terkontrol, backup, dan approval DBA.
  Jangan menggunakan script setup lokal untuk staging/production.
- Penyimpanan lampiran lokal harus persisten dan privat; pada platform
  ephemeral, gunakan storage yang disetujui. Migrasi dari file publik lama
  perlu backup dan verifikasi sebelum script penghapusan sumber dijalankan.
- Rate limit, WAF, backup/restore, retensi audit, monitoring, alerting, dan
  prosedur incident response di hosting **tidak dapat dipastikan dari
  codebase**.

### 7.3 Rekomendasi pengembangan

**Jangka pendek**

1. Kunci identitas pengajuan terhadap master pekerja dan bangkitkan `noRef`
   hanya di server; tambah test untuk manipulasi payload.
2. Betulkan pemetaan `tempatKedudukan` vs `businessArea` dan verifikasi nilai
   pada tampilan detail serta PDF.
3. Putuskan satu lifecycle status resmi; selaraskan enum, approval transition,
   visibility scope, tab, arsip, dashboard, dan migrasi data lama.
4. Sambungkan isi ketentuan pada `FormVersion` ke form/PDF, atau nyatakan
   eksplisit bahwa versi formulir belum dinamis.
5. Putuskan workflow lampiran tanda tangan; pasang UI/API sesuai kebutuhan atau
   hapus jalur/enum yang belum digunakan.
6. Tambahkan pengujian otomatis terarah untuk auth/scope, status approval,
   edit/delete, nomor referensi, validasi NIPP, upload, dan akses PDF.

**Jangka menengah**

1. Tambahkan rate limiting di edge/server dan evaluasi MFA untuk role
   `ADMIN_TI`/`SUPER_ADMIN`.
2. Tambahkan pagination untuk daftar besar dan filter server-side.
3. Terapkan kebijakan retensi/soft delete yang disetujui; batasi penghapusan
   dokumen yang telah diproses.
4. Self-host font atau sesuaikan CSP dengan allowlist minimal; evaluasi
   penghapusan `unsafe-inline` bila konfigurasi Next.js memungkinkan.
5. Lengkapi observabilitas: log terstruktur, korelasi request, audit IP dengan
   sumber proxy tepercaya, monitoring, alerting, dan runbook pemulihan.
6. Buat prosedur provisioning akun/pekerja dan pergantian versi formulir yang
   terkontrol; hindari manipulasi langsung database tanpa jejak perubahan.

## Referensi utama yang diperiksa

- [`README.md`](./README.md), [`docs/PANDUAN-LOKAL.md`](./docs/PANDUAN-LOKAL.md),
  [`docs/DEPLOY-PRODUKSI-MYSQL.md`](./docs/DEPLOY-PRODUKSI-MYSQL.md), dan
  [`docs/TEST-DEPLOY-MYSQL.md`](./docs/TEST-DEPLOY-MYSQL.md).
- [`package.json`](./package.json), [`.env.example`](./.env.example),
  [`vercel.json`](./vercel.json), [`proxy.ts`](./proxy.ts), dan
  [`next.config.ts`](./next.config.ts).
- [`prisma/schema.prisma`](./prisma/schema.prisma) dan migrasi di
  [`prisma/migrations/`](./prisma/migrations/).
- Route halaman di [`app/`](./app/), API di [`app/api/`](./app/api/),
  scope/auth di [`lib/auth/`](./lib/auth/), validator di
  [`lib/validators/`](./lib/validators/), dan layanan storage di
  [`lib/services/attachment-storage.ts`](./lib/services/attachment-storage.ts).
