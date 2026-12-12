# LAPORAN TEKNIS
# PORTAL PERNYATAAN PEKERJA KAI

## Identitas Laporan

| Keterangan | Isi |
|---|---|
| Judul | Analisis dan Dokumentasi Portal Pernyataan Pekerja KAI |
| Nama penyusun | [Nama lengkap] |
| NIM/NIPP | [Nomor identitas] |
| Program/unit | [Program studi atau unit kerja] |
| Instansi | [Nama kampus atau instansi] |
| Periode penyusunan | [Bulan dan tahun] |
| Versi aplikasi yang didokumentasikan | [Cabang/versi/commit, bila diperlukan] |

> **Catatan ruang lingkup:** Laporan ini disusun dari struktur, kode sumber, skema basis data, dan dokumentasi proyek yang tersedia. Laporan ini tidak menggunakan dokumen milik pihak lain sebagai sumber. Isi laporan menjelaskan kondisi implementasi yang tampak pada repository, bukan pengesahan proses bisnis resmi PT Kereta Api Indonesia (Persero), bukan hasil audit keamanan, dan bukan bukti bahwa aplikasi telah di-deploy atau digunakan secara resmi.

---

## Ringkasan Eksekutif

Portal Pernyataan Pekerja KAI adalah aplikasi web internal untuk membantu pekerja membuat pernyataan, mengirimkannya untuk pemeriksaan berjenjang, melihat keputusan, mengelola dokumen pendukung, dan mengunduh salinan PDF. Aplikasi dibuat sebagai satu aplikasi Next.js dengan App Router. Halaman, komponen antarmuka, dan API berada dalam repository yang sama, sedangkan akses data menggunakan Prisma ORM ke basis data MySQL.

Pengguna dibedakan menjadi empat peran: `PEKERJA`, `ATASAN`, `ADMIN_TI`, dan `SUPER_ADMIN`. Data pernyataan dibatasi di sisi server berdasarkan peran dan hubungan atasan-bawahan. Proses aktif yang diterapkan dimulai saat pekerja mengajukan pernyataan, dilanjutkan persetujuan atasan, lalu persetujuan tahap TI. Jika ditolak pada suatu tahap, status menjadi ditolak. Persetujuan tahap TI menandai status menjadi selesai.

Antarmuka menggunakan komponen server untuk mengambil data dan komponen klien untuk interaksi seperti formulir, tanda tangan digital berbasis canvas, keputusan persetujuan, pengunggahan lampiran, command palette, dan navigasi responsif. Autentikasi menggunakan NIPP dan kata sandi; kata sandi di-hash memakai `scrypt`, sedangkan sesi disimpan di basis data dan dihubungkan dengan cookie HTTP-only.

Repository juga menyediakan panduan pengembangan lokal dengan data simulasi, perintah migrasi Prisma, dan panduan persiapan deployment. Panduan deployment sendiri menegaskan bahwa provisioning infrastruktur, persetujuan, penyimpanan lampiran, pengujian operasional, dan prosedur resmi tetap harus dilakukan sebelum penggunaan produksi.

---

## 1. Pendahuluan

### 1.1 Latar Belakang

Proses pengajuan dokumen pernyataan memerlukan pencatatan identitas, isi pernyataan, versi formulir yang digunakan, tanda tangan, keputusan pemeriksa, dan bukti dokumen. Jika seluruh proses dilakukan secara terpisah, pengguna dapat mengalami kesulitan untuk mengetahui status terbaru, menemukan arsip, atau memastikan dokumen yang ditinjau menggunakan formulir yang tepat.

Portal ini menggabungkan fungsi pengajuan dan pemantauan tersebut dalam satu aplikasi. Pekerja dapat mengirim data melalui formulir digital, sedangkan atasan dan petugas TI dapat memeriksa antrean sesuai tahap kewenangannya. Riwayat keputusan dan tindakan tertentu dicatat sebagai audit log.

### 1.2 Tujuan

Tujuan aplikasi sebagaimana tercermin pada implementasi adalah:

1. Menyediakan halaman masuk bagi pengguna yang memiliki akun.
2. Menyediakan formulir digital untuk membuat pernyataan pekerja.
3. Mencatat identitas pekerja dan versi formulir sebagai bagian dari data pengajuan.
4. Menampilkan pengajuan sesuai cakupan akses pengguna.
5. Mendukung keputusan persetujuan atau penolakan pada dua tahap.
6. Menyediakan detail, arsip, riwayat persetujuan, lampiran, dan unduhan PDF.
7. Mencatat aktivitas penting aplikasi untuk membantu penelusuran administratif.
8. Menyediakan halaman administratif terbatas untuk melihat direktori pekerja dan aktivitas audit.

### 1.3 Batasan Dokumentasi

Laporan ini membedakan antara:

- **Implementasi yang terlihat pada kode:** fitur yang mempunyai route, komponen, model data, atau logika server.
- **Panduan operasional:** langkah yang disarankan dokumentasi proyek, tetapi belum membuktikan bahwa langkah tersebut telah dijalankan.
- **Rekomendasi:** pekerjaan yang perlu ditinjau atau diuji sebelum aplikasi digunakan lebih luas.

Jika isi dokumen perencanaan lama tidak sejalan dengan kode dan skema basis data, laporan ini mengutamakan implementasi aktual. Status deployment, persetujuan organisasi, hasil uji produksi, dan kebenaran materi formulir tidak disimpulkan tanpa bukti yang tersedia.

---

## 2. Gambaran Umum Aplikasi

### 2.1 Jenis Aplikasi

Aplikasi merupakan portal web internal yang dibangun sebagai aplikasi full-stack dalam satu proyek Next.js. Antarmuka menggunakan rendering sisi server untuk halaman yang membutuhkan data pengguna dan basis data. Interaksi yang memerlukan state browser, seperti input formulir dan canvas tanda tangan, ditangani komponen React sisi klien.

### 2.2 Aktor dan Peran Pengguna

| Peran | Cakupan dan fungsi utama menurut kode |
|---|---|
| `PEKERJA` | Melihat pernyataan milik sendiri, membuat pengajuan, melihat detail dan PDF, serta mengubah atau menarik pernyataan yang masih berada pada status yang dapat diubah. Dapat mengunggah lampiran untuk pernyataannya pada tahap yang diizinkan. |
| `ATASAN` | Melihat pernyataannya sendiri dan pernyataan bawahan langsung. Dapat memproses pengajuan tahap pertama milik bawahan langsung, tetapi tidak dapat menyetujui pernyataannya sendiri. |
| `ADMIN_TI` | Melihat pengajuan yang memasuki tahap pemeriksaan TI dan memproses tahap kedua. Cakupan arsip berbeda dari antrean aktif. |
| `SUPER_ADMIN` | Memiliki cakupan administratif yang lebih luas, dapat memproses tahap pertama maupun kedua selain pengajuan sendiri, serta dapat membuka halaman direktori pegawai dan audit aktivitas. |

Pemeriksaan kewenangan dilakukan pada server. Menyembunyikan tombol di antarmuka bukan satu-satunya kontrol; API juga memeriksa sesi, peran, status dokumen, dan hubungan pemilik/atasan sebelum menjalankan tindakan.

### 2.3 Fitur yang Terlihat

- Login dengan NIPP dan kata sandi.
- Dashboard berisi statistik dan aktivitas terbaru sesuai cakupan pengguna.
- Formulir pengajuan dengan identitas, alasan, versi dokumen, dan tanda tangan.
- Daftar pernyataan dengan pencarian, filter status, serta tab antrean dan daftar.
- Detail pernyataan dengan data pengajuan dan riwayat keputusan.
- Persetujuan atau penolakan disertai catatan; catatan wajib untuk penolakan.
- Arsip dokumen.
- Pembuatan dan unduhan PDF.
- Daftar lampiran serta endpoint upload dan download.
- Navigasi responsif, command palette, dan kontrol keluar.
- Halaman direktori pegawai dan audit aktivitas untuk `SUPER_ADMIN`.

---

## 3. Teknologi dan Perangkat Pengembangan

### 3.1 Teknologi Utama

| Area | Teknologi |
|---|---|
| Bahasa | TypeScript dan JavaScript |
| Framework web | Next.js App Router |
| UI | React |
| Styling | CSS aplikasi, Tailwind CSS 4/Turbopack, serta `app/figma.css` |
| ORM | Prisma |
| Basis data | MySQL |
| Validasi input | Zod |
| Dokumen PDF | PDFKit |
| Tanda tangan | `react-signature-canvas` |
| Animasi | Motion; GSAP dan ScrollTrigger pada shell; Lenis untuk perilaku scroll |
| Lampiran cloud opsional | Vercel Blob dengan akses privat |
| Package manager | npm, menggunakan `package-lock.json` |

Versi yang dicantumkan dalam `package.json` saat dokumentasi ini ditulis meliputi Next.js `^16.4.6`, React `19.3.0`, Prisma `^6.19.3`, Zod `^4.6.7`, PDFKit `^0.20.2`, dan TypeScript `^5`. Versi yang benar-benar terpasang pada mesin atau lingkungan deployment dapat berbeda sesuai lockfile dan proses instalasi.

### 3.2 Perintah Proyek

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan server pengembangan Next.js. |
| `npm run build` | Membuat build produksi. |
| `npm run start` | Menjalankan build produksi. |
| `npm run lint` | Menjalankan ESLint. |
| `npm run db:generate` | Membuat Prisma Client dari skema. |
| `npm run db:migrate` | Menerapkan migrasi Prisma ke basis data yang dikonfigurasi. |
| `npm run db:setup-local` | Membuat data simulasi lokal dengan pemeriksaan database dan lingkungan yang ketat. |
| `npm run db:migrate-public-attachments` | Memigrasikan lampiran dari pola penyimpanan publik lama ke penyimpanan privat. |

---

## 4. Arsitektur Sistem

### 4.1 Gambaran Arsitektur

```text
Browser pengguna
    │
    ├── Halaman Next.js (App Router)
    │      ├── Server Components: autentikasi, query, dan tampilan data
    │      └── Client Components: formulir, canvas, navigasi, dan aksi interaktif
    │
    ├── API Routes Next.js
    │      ├── Validasi request dan pemeriksaan sesi/role
    │      ├── Proses bisnis dan transaksi
    │      └── Respons JSON, PDF, atau stream lampiran
    │
    ├── Prisma Client
    │      └── MySQL
    │
    └── Penyimpanan lampiran privat
           ├── Direktori lokal persisten, atau
           └── Vercel Blob privat jika dikonfigurasi dan disetujui
```

### 4.2 Pemisahan Tanggung Jawab

1. **Lapisan tampilan:** route di `app/` menyajikan halaman; komponen bersama di `components/` menyediakan tabel, formulir, navigasi, dan kontrol interaktif.
2. **Lapisan API:** route handler di `app/api/` menerima request, mengautentikasi pengguna, memvalidasi payload, menerapkan kewenangan, dan mengembalikan respons.
3. **Lapisan aturan akses dan validasi:** `lib/auth/` mengatur sesi serta scope data; `lib/validators/` menyimpan skema validasi Zod.
4. **Lapisan layanan:** `lib/services/` mengelola operasi yang memerlukan abstraksi, termasuk penyimpanan lampiran privat.
5. **Lapisan data:** Prisma menghubungkan model TypeScript dengan tabel MySQL.

### 4.3 Struktur Direktori

| Direktori/file | Tanggung jawab |
|---|---|
| `app/` | Halaman, layout, API routes, CSS global, dan stylesheet sistem visual. |
| `app/(app)/` | Route halaman setelah login, termasuk dashboard, pernyataan, arsip, dan administrasi. |
| `app/api/` | Endpoint autentikasi, pernyataan, persetujuan, PDF, dan lampiran. |
| `components/` | Komponen UI bersama dan bagian workflow di sisi klien. |
| `components/navbar/` | Navigasi responsif dan command palette. |
| `lib/auth/` | Sesi, password, scope data, dan izin aksi. |
| `lib/validators/` | Validasi input request. |
| `lib/services/` | Layanan penyimpanan lampiran. |
| `prisma/schema.prisma` | Model, relasi, enum, dan konfigurasi datasource MySQL. |
| `prisma/migrations/` | Riwayat perubahan struktur basis data. |
| `scripts/` | Setup data simulasi lokal dan migrasi lampiran lama. |
| `docs/` | Panduan menjalankan aplikasi lokal dan persiapan deployment. |
| `public/assets/` | Aset visual yang disajikan aplikasi. |

---

## 5. Rancangan Antarmuka dan Halaman

### 5.1 Bahasa Visual

Antarmuka menggunakan identitas visual yang merujuk pada tema KAI, dengan logo aset lokal, kombinasi warna gelap dan aksen jingga, tipografi Geist, kartu ringkasan, indikator status, dan tata letak adaptif. `app/globals.css` dan `app/figma.css` menjadi bagian dari styling aplikasi. Aset logo yang digunakan berada di `public/assets/`.

Halaman login menampilkan formulir NIPP dan kata sandi, opsi menampilkan kata sandi, pesan error, serta tautan bantuan melalui email. Panel visual memakai animasi Motion dan elemen dekoratif; pengaturan reduced motion diperhatikan melalui hook `useReducedMotion` dan aturan stylesheet.

### 5.2 Navigasi

- Shell autentikasi terdapat pada `components/figma-portal-shell.tsx`.
- Sidebar desktop dapat diciutkan dan memuat menu sesuai role.
- Sidebar mobile dapat dibuka sebagai panel navigasi.
- Bottom tab bar ditampilkan pada ukuran layar kecil.
- Floating pill pada implementasi saat ini berfungsi sebagai tombol pencarian halaman dan shortcut, sementara menu utama tetap disediakan melalui sidebar/bottom tab.
- Command palette dapat dibuka dengan `Ctrl+K` atau `⌘K`, serta tombol pencarian pada navigasi. Hasilnya merupakan daftar rute yang dikenal aplikasi, difilter berdasarkan kata yang diketik dan role. Fitur ini bukan pencarian teks penuh terhadap seluruh isi dokumen.
- Tombol keluar memanggil endpoint logout dan mengarahkan pengguna kembali ke halaman login.
- Perilaku animasi/scroll pada shell menghormati preferensi reduced motion.

Menu utama mencakup ringkasan, pernyataan, arsip, dan menu persetujuan untuk role non-pekerja. Menu data pegawai serta audit hanya ditampilkan untuk `SUPER_ADMIN`.

### 5.3 Daftar Halaman

| Rute | Fungsi |
|---|---|
| `/login` | Formulir autentikasi. |
| `/` | Dashboard statistik dan aktivitas terbaru. Halaman ini memerlukan sesi aktif. |
| `/statements` | Daftar pernyataan; untuk role pemeriksa tersedia tab antrean dan semua pernyataan. |
| `/statements/new` | Formulir pengajuan baru khusus `PEKERJA`. |
| `/statements/[id]` | Detail pengajuan dan riwayat persetujuan. |
| `/statements/[id]/edit` | Form perubahan untuk dokumen yang masih dapat diubah. |
| `/approvals` | Mengarahkan pengguna ke tab antrean di `/statements?tab=pending`; bukan halaman persetujuan terpisah. |
| `/archive` | Daftar pernyataan selesai, status legacy yang diarsipkan, atau ditolak sesuai scope. |
| `/admin/employees` | Direktori pegawai terbatas untuk `SUPER_ADMIN`; implementasi yang terlihat berupa daftar, bukan formulir CRUD. |
| `/admin/audit` | Aktivitas terbaru untuk `SUPER_ADMIN`. |

Dashboard menampilkan total dokumen dalam cakupan pengguna, jumlah yang menunggu tindakan, jumlah yang disetujui pada bulan berjalan, beberapa aktivitas terbaru, dan ringkasan proses.

---

## 6. Alur Kerja Bisnis

### 6.1 Pengajuan Pernyataan

1. Pengguna masuk dengan akun pekerja yang aktif.
2. Pekerja membuka `/statements/new`.
3. Server mengambil data pekerja, wilayah kerja, dan versi formulir aktif.
4. Pekerja mengisi identitas yang akan dicetak, alasan, lokasi, dan tanda tangan melalui canvas.
5. Browser mengirim payload ke `POST /api/statements`.
6. Server memvalidasi payload, memeriksa role dan status aktif pekerja/wilayah/formulir, lalu membuat nomor referensi jika tidak disertakan.
7. Dalam transaksi basis data, sistem membuat record dengan status `DIAJUKAN` dan mencatat audit `AJUKAN_PERNYATAAN`.
8. Antarmuka menampilkan konfirmasi beserta nomor referensi.

Nomor referensi yang dihasilkan mengikuti pola `PST-YYYY-MM-NNNN`. Urutan disimpan per tahun dan bulan dalam model `RefCounter`, dan tanggal pengajuan dirangkai berdasarkan tanggal Jakarta. Formulir normal di UI tidak mengirim nomor referensi; server membuatnya jika tidak ada.

### 6.2 Persetujuan dan Penolakan

```text
DIAJUKAN
   ├── Ditolak pada tahap 1 ───────────────> DITOLAK
   └── Disetujui atasan / Super Admin ─────> DISETUJUI_ATASAN
                                               ├── Ditolak pada tahap 2 -> DITOLAK
                                               └── Disetujui Admin TI /
                                                   Super Admin ----------> SELESAI
```

Setiap keputusan membuat record `Approval` yang berisi tahap, pemeriksa, keputusan, catatan, dan waktu. Penolakan mengharuskan catatan. Update status dan pembuatan riwayat keputusan berlangsung di dalam transaksi. Jika status berubah lebih dulu karena diproses pengguna lain, API mengembalikan konflik dan tidak mencatat keputusan kedua.

Pemeriksa tidak boleh menyetujui pernyataannya sendiri. Atasan hanya dapat memproses pengajuan bawahan langsung pada status `DIAJUKAN`; `ADMIN_TI` memproses tahap kedua; `SUPER_ADMIN` dapat memproses dua tahap sesuai status, tetapi tetap dilarang menyetujui pengajuan sendiri.

### 6.3 Status Dokumen

Enum `StatementStatus` berisi:

| Status | Makna tampilan/posisi |
|---|---|
| `DRAFT` | Status awal model dan status yang dikenali beberapa aturan izin; endpoint pengajuan normal saat ini langsung membuat `DIAJUKAN`. |
| `DIAJUKAN` | Pengajuan masuk dan menunggu persetujuan tahap pertama. |
| `DISETUJUI_ATASAN` | Tahap pertama selesai dan menunggu pemeriksaan tahap TI. |
| `DISETUJUI_TI` | Masih tercantum di enum, filter, label, dan sebagian scope arsip/akses; route keputusan aktif yang diperiksa tidak mengubah status menjadi nilai ini. |
| `SELESAI` | Status hasil persetujuan tahap kedua pada endpoint aktif. |
| `DITOLAK` | Pengajuan ditolak pada salah satu tahap. |

Dengan demikian, implementasi alur aktif yang tampak adalah `DIAJUKAN` → `DISETUJUI_ATASAN` → `SELESAI`, atau `DITOLAK` jika keputusan menolak. Status `DISETUJUI_TI` perlu diperlakukan sebagai status yang masih tersedia pada model/kompatibilitas, bukan sebagai transisi yang dipastikan terjadi pada jalur aktif.

### 6.4 Perubahan dan Penghapusan

Aturan izin bersama mengizinkan perubahan pemilik pada status yang dianggap belum diputuskan (`DRAFT` atau `DIAJUKAN`). Perubahan data menggunakan transaksi dan menghasilkan audit `UBAH_PERNYATAAN`. Penghapusan dibatasi berdasarkan role/status; API menghapus record lampiran, keputusan, dan pernyataan dalam transaksi serta mencatat `HAPUS_PERNYATAAN`. Berkas lampiran kemudian dibersihkan setelah transaksi.

Hak aksi ditampilkan kembali pada komponen daftar/detail, tetapi server tetap melakukan validasi ulang ketika permintaan diterima.

---

## 7. Backend dan API

Semua endpoint yang memerlukan identitas memeriksa sesi aktif. API umumnya mengembalikan JSON berisi `data`, `ok`, atau pesan `error` serta kode HTTP yang sesuai, seperti `401` untuk belum masuk, `403` untuk tidak berwenang, `404` untuk data tidak ditemukan, `409` untuk konflik status, dan `400` untuk input tidak valid.

| Endpoint | Method | Fungsi |
|---|---|---|
| `/api/auth/login` | `POST` | Memvalidasi NIPP dan kata sandi, menghitung kegagalan login, membuat sesi, serta mencatat audit login. |
| `/api/auth/logout` | `POST` | Menghapus sesi aktif, menghapus cookie, dan mencatat audit logout jika pengguna masih tersedia. |
| `/api/statements` | `GET` | Mengambil daftar dalam scope pengguna; mendukung filter status dan membatasi hasil maksimum 100. |
| `/api/statements` | `POST` | Membuat pengajuan pekerja, memvalidasi formulir aktif, menghasilkan nomor referensi bila tidak diberikan, dan menulis audit. |
| `/api/statements/[id]` | `GET` | Mengambil detail, snapshot pekerja, versi formulir, riwayat keputusan, dan izin aksi. |
| `/api/statements/[id]` | `PATCH` | Mengubah pernyataan yang masih dapat diedit oleh pengguna yang berhak. |
| `/api/statements/[id]` | `DELETE` | Menghapus pernyataan sesuai izin, termasuk relasi lampiran/keputusan, dan mencatat audit. |
| `/api/approvals/[id]` | `POST` | Mencatat keputusan tahap 1 atau 2 dan memperbarui status dalam transaksi. |
| `/api/statements/[id]/pdf` | `GET` | Membuat dokumen PDF dari data snapshot dan versi formulir, setelah pemeriksaan akses. |
| `/api/statements/[id]/attachments` | `GET` | Mengambil metadata lampiran yang dapat dilihat pengguna; dapat difilter berdasarkan jenis. |
| `/api/statements/[id]/attachments` | `POST` | Menerima upload pendukung untuk pemilik yang berwenang dan status yang diizinkan. |
| `/api/statements/[id]/attachments` | `DELETE` | Menghapus record lampiran milik pengunggah jika status dokumen masih sesuai. |
| `/api/statements/[id]/attachments/[attachmentId]/download` | `GET` | Memeriksa akses, membaca file dari penyimpanan privat, menulis audit unduh, dan mengirim file. |

### 7.1 Pembuatan PDF

Route PDF memakai PDFKit untuk menyusun dokumen berukuran A4. Data yang dipakai mencakup nomor referensi, tanggal, identitas, alasan, lokasi, tanda tangan, dan informasi versi formulir. PDF tidak tersedia untuk status `DRAFT`; data juga dibatasi melalui scope akses. Respons diberi tipe konten PDF serta header `Cache-Control: private, no-store`.

### 7.2 Lampiran

Upload memeriksa ukuran maksimum 10 MB dan daftar MIME type yang diizinkan, meliputi PDF, beberapa format gambar, dokumen Word/Excel, dan teks biasa. Kode membatasi jumlah lampiran pendukung hingga lima per pernyataan. Berkas diberi key acak; metadata nama, MIME, ukuran, pengunggah, dan key penyimpanan dicatat pada model `Attachment`.

Abstraksi penyimpanan mendukung dua pilihan:

- direktori lokal privat yang ditentukan oleh `PRIVATE_UPLOAD_DIR` (default `.private/uploads`), atau
- Vercel Blob dengan akses privat jika `BLOB_READ_WRITE_TOKEN` tersedia.

Pada deployment Vercel produksi, helper menolak penyimpanan lokal jika token Blob tidak ada. Pada server lain, direktori lokal harus persisten dan memiliki akses terbatas sesuai panduan deployment.

**Catatan kesesuaian implementasi:** jalur upload dan download menggunakan helper penyimpanan privat, tetapi handler `DELETE` lampiran yang terlihat masih membentuk path lama di bawah folder publik. Karena key baru berbentuk `local:` atau `blob:`, penghapusan berkas perlu diuji dan diselaraskan sebelum dianggap siap untuk penggunaan operasional. Model juga memiliki enum `DOKUMEN_TTD`, tetapi endpoint upload yang diperiksa menyimpan upload sebagai `PENDUKUNG`; alur upload dokumen bertanda tangan terpisah belum dapat dipastikan dari endpoint tersebut.

---

## 8. Model Data dan Relasi

Basis data dirancang menggunakan MySQL dan dikelola melalui Prisma. Nama tabel pada database menggunakan pemetaan nama jamak/snake_case, sementara model menggunakan nama tipe Prisma.

### 8.1 Entitas Utama

| Model | Fungsi |
|---|---|
| `BusinessArea` | Menyimpan kode, nama, dan status aktif wilayah kerja. |
| `Employee` | Menyimpan NIPP, nama, jabatan, lokasi, wilayah kerja, dan relasi atasan-bawahan. |
| `User` | Akun login yang terhubung satu-ke-satu dengan pegawai; memuat role, hash kata sandi, status aktif, dan status lockout. |
| `Session` | Sesi terautentikasi dengan identifier hash dan waktu kedaluwarsa. |
| `FormVersion` | Versi formulir, nomor dokumen, tanggal terbit, teks ketentuan, dan penanda aktif. |
| `Statement` | Data inti pengajuan, snapshot identitas, alasan, tanda tangan, status, nomor referensi, dan relasi versi formulir. |
| `Attachment` | Metadata serta key penyimpanan lampiran yang berhubungan dengan pernyataan dan pengunggah. |
| `Approval` | Riwayat keputusan per tahap beserta pemeriksa, catatan, dan waktu. |
| `AuditLog` | Catatan aksi pengguna, entitas, ID entitas, data sebelum/sesudah, alamat IP opsional, dan waktu. |
| `RefCounter` | Counter urutan nomor referensi per tahun dan bulan. |

### 8.2 Relasi Ringkas

```text
BusinessArea 1 ─── * Employee
Employee (atasan) 1 ─── * Employee (bawahan)
Employee 1 ─── 0..1 User
User 1 ─── * Session
User 1 ─── * AuditLog
Employee 1 ─── * Statement (sebagai pekerja)
FormVersion 1 ─── * Statement
Statement 1 ─── * Approval
Statement 1 ─── * Attachment
Employee 1 ─── * Approval (sebagai pemeriksa)
User 1 ─── * Attachment (sebagai pengunggah)
```

### 8.3 Integritas dan Indeks

Skema menerapkan primary key, unique key untuk NIPP, email (opsional), kode wilayah, nomor referensi, dan relasi akun-pegawai. Beberapa relasi memakai kebijakan `Restrict` untuk mencegah penghapusan data yang masih dirujuk; sesi dan lampiran memiliki aturan cascade pada relasi tertentu. Indeks disediakan untuk pencarian berdasarkan atasan, wilayah, pemilik/status pernyataan, tanggal, status, sesi, lampiran, dan waktu audit.

### 8.4 Snapshot Data

Model `Statement` menyimpan salinan beberapa atribut pekerja, seperti nama, NIPP, jabatan, lokasi, dan nama wilayah kerja. Dengan pola snapshot ini, dokumen dapat merepresentasikan data yang dikirim ketika pengajuan dibuat, tidak hanya mengambil profil pegawai terbaru. Hubungan ke `FormVersion` juga memungkinkan dokumen merujuk versi formulir tertentu.

Tanda tangan disimpan sebagai teks panjang pada record pernyataan, sementara file tambahan disimpan melalui storage key di record `Attachment`. Data tersebut patut diperlakukan sebagai informasi internal dan dilindungi melalui akses basis data dan penyimpanan yang sesuai.

---

## 9. Validasi dan Aturan Input

Validasi server menggunakan Zod pada request API, dengan validasi browser tambahan pada elemen formulir.

### 9.1 Pengajuan dan Perubahan

- Alasan: 10–5.000 karakter setelah pemangkasan spasi.
- Nama lengkap: 3–120 karakter, huruf, spasi, titik, apostrof, dan karakter Latin beraksen tertentu.
- NIPP pada snapshot formulir: 1–10 digit angka menurut validator pengajuan/perubahan.
- Jabatan dan lokasi: minimal 2 dan maksimal 120 karakter.
- Nomor referensi bila dikirim: pola `PST-YYYY-MM-NNNN`.
- Versi formulir: ID integer positif, dan server harus menemukan formulir yang masih aktif.
- Tanda tangan: string data URL yang tidak kosong secara minimum.

### 9.2 Keputusan

- Keputusan hanya `SETUJU` atau `TOLAK`.
- Catatan maksimal 2.000 karakter.
- Catatan wajib jika keputusan adalah `TOLAK`.

### 9.3 Login

Skema login menerima identitas NIPP dan kata sandi dengan batas panjang yang ditentukan validator autentikasi. NIPP login tidak sama dengan aturan NIPP snapshot pada formulir pengajuan: komponen login menyediakan panjang maksimum 30 karakter dan data akun lokal juga menggunakan NIPP simulasi berawalan `LOCAL-`. Karena itu, laporan ini tidak menyimpulkan bahwa NIPP akun harus tepat lima digit.

---

## 10. Autentikasi, Otorisasi, dan Audit

### 10.1 Verifikasi Kata Sandi

Helper autentikasi menggunakan `scrypt` dengan salt acak 16 byte dan key 64 byte. Nilai tersimpan memiliki penanda algoritma, salt, dan hash; saat verifikasi, perbandingan dilakukan menggunakan `timingSafeEqual` setelah panjang key dipastikan sesuai.

### 10.2 Pembatasan Percobaan Login

Implementasi menetapkan maksimum lima kegagalan login. Setelah ambang tersebut, akun dikunci selama 15 menit. Percobaan yang salah memperbarui counter secara transaksional, sedangkan login berhasil menghapus jumlah kegagalan dan waktu kunci.

### 10.3 Sesi

Saat login berhasil, aplikasi membuat token acak 32 byte. Nilai yang disimpan dalam basis data adalah SHA-256 token, bukan token mentah. Cookie sesi diberi atribut `HttpOnly`, `SameSite=Lax`, path `/`, masa berlaku delapan jam, dan `Secure` ketika lingkungan `NODE_ENV` adalah production. Setiap pembacaan sesi memeriksa kedaluwarsa serta status aktif akun dan pegawai. Logout menghapus record sesi dan cookie.

### 10.4 Pembatasan Akses Data

Helper di `lib/auth/scope.ts` menyusun kondisi query Prisma berdasarkan role. Contohnya, pekerja hanya melihat pengajuan sendiri; atasan dapat melihat data sendiri dan bawahan langsung; antrean persetujuan menggunakan kondisi lebih ketat daripada daftar umum. Pemeriksaan tahap keputusan juga memeriksa status dokumen dan hubungan atasan.

API detail, PDF, dan lampiran menerapkan pemeriksaan hak akses di server. Dengan demikian, URL langsung tidak seharusnya menjadi pengganti pemeriksaan izin.

### 10.5 Audit Log

Model audit mendukung aksi seperti login, logout, pengajuan, perubahan, penghapusan, upload/download lampiran, serta keputusan. Data sebelum dan sesudah dapat disimpan sebagai JSON. Halaman audit yang terlihat membatasi hasil ke 200 aktivitas terbaru dan hanya dapat dibuka `SUPER_ADMIN`.

---

## 11. Setup dan Operasional Lokal

### 11.1 Prasyarat

- Node.js yang sesuai dengan versi Next.js pada proyek.
- npm.
- MySQL 8.0 atau lebih baru untuk panduan lokal.
- Repository dan `package-lock.json`.
- Konfigurasi lokal pada `.env`; file tersebut tidak boleh di-commit.

### 11.2 Alur Setup

Panduan lokal proyek menggunakan database bernama `pernyataan_kai` di MySQL localhost. Secara ringkas, alurnya:

1. Siapkan database lokal kosong.
2. Isi `DATABASE_URL` lokal di `.env` dengan kredensial milik pengembang.
3. Jalankan `npm ci`.
4. Jalankan `npm run db:generate`.
5. Validasi skema Prisma bila diperlukan.
6. Jalankan `npm run db:migrate`.
7. Tetapkan `LOCAL_APP_PASSWORD` hanya pada proses setup lokal.
8. Jalankan `npm run db:setup-local`.
9. Jalankan `npm run dev`.

Script setup lokal memeriksa bahwa protokol database adalah MySQL, host berada di localhost, nama database tepat `pernyataan_kai`, dan `NODE_ENV` bukan production. Script membuat empat akun simulasi, satu area kerja simulasi, dan satu versi formulir simulasi. Data simulasi bukan data pekerja asli dan naskah formulirnya dinyatakan bukan dokumen resmi.

Password simulasi diberikan melalui `LOCAL_APP_PASSWORD` dan dibatasi 12–128 karakter oleh script. Akun simulasi menggunakan NIPP berawalan `LOCAL-`; password tidak dicetak di dalam laporan dan harus dipilih serta disimpan secara lokal oleh pengembang.

### 11.3 Variabel Lingkungan

Nama variabel yang digunakan kode/dokumentasi meliputi:

| Variabel | Penggunaan |
|---|---|
| `DATABASE_URL` | Koneksi Prisma ke MySQL. |
| `APP_URL` | Origin aplikasi untuk metadata; fallback kode adalah `http://localhost:3000`. |
| `LOCAL_APP_PASSWORD` | Password sementara untuk membuat akun simulasi lokal. |
| `BLOB_READ_WRITE_TOKEN` | Mengaktifkan akses penyimpanan Vercel Blob privat. |
| `PRIVATE_UPLOAD_DIR` | Lokasi penyimpanan file lokal privat; default `.private/uploads`. |
| `NODE_ENV` | Menentukan perilaku lingkungan, termasuk flag secure cookie. |
| `VERCEL` | Digunakan helper storage untuk menolak penyimpanan lokal pada Vercel production tanpa token Blob. |

Nilai rahasia harus berada di environment lokal/secret manager yang disetujui, bukan di laporan, browser, atau Git. Laporan ini sengaja tidak memuat nilai `.env`.

---

## 12. Persiapan Deployment

Dokumentasi proyek menempatkan deployment sebagai pekerjaan yang memerlukan koordinasi resmi dengan tim infrastruktur dan DBA. Sebelum deployment sekurang-kurangnya diperlukan:

1. Database MySQL khusus aplikasi, akun dengan hak minimum, jalur jaringan/TLS, backup, serta prosedur pemulihan.
2. Pemeriksaan kondisi database dan riwayat migrasi sebelum menjalankan migrasi.
3. Penyimpanan lampiran privat dan persisten yang telah disetujui.
4. Pengaturan `DATABASE_URL` dan `APP_URL` pada environment server/secret manager.
5. Penggunaan akun resmi yang diprovision oleh pihak berwenang, bukan akun simulasi lokal.
6. Build dan migrasi yang dilakukan terpisah sesuai persetujuan DBA.
7. Smoke test melalui HTTPS untuk login, akses role, alur pengajuan/keputusan, PDF, lampiran, dan arsip.
8. Tinjauan formulir, logo, retensi data, logging, pemulihan backup, keamanan, dan prosedur insiden oleh unit terkait.

Panduan repository tidak menyatakan aplikasi sudah live. Oleh karena itu, status produksi, persetujuan keamanan, domain, dan infrastruktur harus dikonfirmasi secara terpisah.

---

## 13. Pengujian dan Verifikasi

### 13.1 Area Uji yang Disarankan

| Area | Contoh pemeriksaan |
|---|---|
| Autentikasi | Login valid/tidak valid, akun nonaktif, lockout setelah lima kegagalan, kedaluwarsa sesi, dan logout. |
| Hak akses | Cakupan tiap role, akses langsung ke ID dokumen, larangan memproses dokumen sendiri, dan akses arsip. |
| Pengajuan | Validasi field, formulir aktif, nomor referensi unik, penyimpanan snapshot, dan audit. |
| Persetujuan | Perubahan status berurutan, catatan wajib saat menolak, konflik keputusan serentak, dan riwayat approval. |
| Lampiran | Batas ukuran, tipe MIME, jumlah file, akses lintas pengguna, upload, download, penghapusan, dan retensi storage. |
| PDF | Isi dan tata letak, akses berdasarkan role, penolakan status `DRAFT`, header unduhan, serta data formulir lama. |
| Antarmuka | Ukuran desktop/mobile, navigasi, command palette, error state, reduced motion, dan formulir keyboard-accessible. |
| Operasional | Build, lint, migrasi di database yang tepat, backup/restore, serta penyimpanan persisten. |

### 13.2 Status Bukti Pengujian

Inventarisasi repository untuk laporan ini tidak menemukan file test dengan pola umum `*.test.*` atau `*.spec.*`. Hal ini tidak membuktikan bahwa tidak ada pengujian manual atau pengujian lain di luar repository. Dokumen ini tidak mengklaim bahwa seluruh suite, build produksi, smoke test, atau uji penerimaan telah dijalankan. Hasil pengujian harus diisi setelah pelaksanaannya dan dicatat dengan lingkungan serta versi aplikasi yang diuji.

Contoh tabel pencatatan:

| Tanggal | Lingkungan | Pengujian | Hasil | Bukti/catatan |
|---|---|---|---|---|
| [Tanggal] | [Lokal/Staging/Produksi] | [Nama pengujian] | [Lulus/Gagal/Belum dijalankan] | [Tautan/log/screenshot] |

---

## 14. Batasan dan Hal yang Perlu Ditindaklanjuti

Bagian ini mencatat hal yang perlu diuji atau diselaraskan; bukan klaim bahwa sistem telah mengalami insiden.

1. **Transisi status:** enum `DISETUJUI_TI` masih digunakan pada beberapa scope dan tampilan, sedangkan route keputusan aktif menyelesaikan persetujuan tahap kedua dengan status `SELESAI`. Dokumentasi bisnis dan implementasi status perlu diselaraskan.
2. **Status draf:** model dan beberapa aturan mengakui `DRAFT`, tetapi endpoint pembuatan pengajuan yang diperiksa membuat status langsung `DIAJUKAN`. Pastikan apakah penyimpanan draf memang diperlukan.
3. **Penghapusan lampiran:** handler penghapusan masih menggunakan path publik lama, sementara helper upload/download menggunakan key penyimpanan privat. Jalur ini harus disesuaikan dan diuji.
4. **Jenis dokumen bertanda tangan:** enum `DOKUMEN_TTD` serta UI filter tersedia, tetapi endpoint upload yang diperiksa menyimpan jenis `PENDUKUNG`. Pastikan apakah workflow dokumen bertanda tangan diperlukan.
5. **Pemulihan kata sandi:** halaman login menampilkan tautan kontak melalui email; dari route yang diinventarisasi tidak terlihat workflow reset kata sandi otomatis di dalam portal.
6. **Administrasi data:** halaman pegawai dan audit yang terlihat bersifat daftar baca; tidak terlihat alur UI untuk membuat/mengubah akun, role, wilayah, maupun versi formulir.
7. **Pengujian otomatis:** tambahkan pengujian untuk aturan role, transisi status, validasi request, nomor referensi, dan siklus file privat.
8. **Lampiran produksi:** pastikan storage privat persisten, akses minimum, backup, retensi, dan pemulihan sudah diuji pada lingkungan yang disetujui.
9. **Materi formulir:** data setup lokal adalah simulasi. Naskah formulir dan ketentuan resmi harus diverifikasi dan disetujui pemilik proses sebelum penggunaan nyata.
10. **Deployment:** ketersediaan source code dan panduan tidak membuktikan bahwa provisioning, persetujuan, atau deployment produksi telah selesai.

---

## 15. Rekomendasi Pengembangan

Prioritas berikut dapat digunakan sebagai bahan tindak lanjut:

### Prioritas 1 — Keandalan alur inti

- Selaraskan transisi status, label, scope akses, arsip, dan diagram proses dengan pemilik proses.
- Perbaiki dan uji penghapusan file lampiran dengan helper storage yang sama seperti upload/download.
- Tegaskan apakah `DOKUMEN_TTD` adalah jenis upload yang benar-benar diperlukan.
- Tambahkan pengujian unit/integrasi untuk authorization dan transisi status.

### Prioritas 2 — Kesiapan operasional

- Tentukan provider penyimpanan final, kebijakan backup, pemulihan, retensi, dan pemantauan.
- Uji migrasi lampiran lama pada salinan data yang aman sebelum migrasi produksi.
- Tambahkan prosedur provisioning akun dan pemulihan akses yang disetujui.
- Siapkan catatan perubahan, checklist release, serta smoke test yang dapat diulang.

### Prioritas 3 — Kualitas penggunaan dan pemeliharaan

- Sediakan antarmuka administrasi hanya setelah kebutuhan, pembatasan role, dan audit perubahan dirancang.
- Pertimbangkan notifikasi status bila kebutuhan proses dan infrastruktur pengiriman telah disetujui.
- Evaluasi pagination dan pencarian untuk dataset yang besar, karena beberapa daftar menggunakan batas hasil maksimum.
- Dokumentasikan skema formulir dan perubahan versi agar PDF lama tetap dapat ditafsirkan.

---

## 16. Kesimpulan

Portal Pernyataan Pekerja KAI telah memiliki fondasi aplikasi web full-stack untuk login, pengajuan digital, persetujuan berjenjang, pencatatan audit, daftar arsip, PDF, dan lampiran. Arsitektur satu aplikasi Next.js dengan Prisma/MySQL menggabungkan halaman dan API dalam repository yang sama. Pembatasan berdasarkan peran diterapkan melalui sesi server dan helper scope, sementara validasi payload dilakukan pada endpoint.

Kesiapan penggunaan resmi tidak dapat disimpulkan hanya dari adanya fitur dan dokumentasi. Sebelum penggunaan operasional, perlu dipastikan konsistensi status, kesesuaian penghapusan lampiran dengan storage privat, implementasi jenis dokumen yang diperlukan, pengujian menyeluruh, persetujuan isi formulir, serta kesiapan infrastruktur dan prosedur organisasi.

---

## 17. Glosarium

| Istilah | Penjelasan |
|---|---|
| App Router | Sistem routing Next.js yang mengatur halaman, layout, dan route handler melalui struktur direktori `app/`. |
| API Route/Route Handler | Endpoint server Next.js yang menerima HTTP request dan mengembalikan response. |
| Audit log | Catatan aktivitas yang disimpan untuk membantu penelusuran tindakan. |
| Command palette | Dialog pencarian navigasi yang dapat dibuka dengan shortcut keyboard. |
| ORM | Lapisan pemetaan antara model aplikasi dan tabel basis data; pada proyek ini menggunakan Prisma. |
| Prisma Client | Client TypeScript hasil generate Prisma untuk membaca dan mengubah data. |
| Role | Peran akun yang menentukan cakupan fitur dan data. |
| Scope akses | Kondisi query server yang membatasi record yang boleh dilihat atau diproses pengguna. |
| Snapshot | Salinan nilai tertentu yang disimpan pada saat pengajuan agar isi dokumen mencerminkan data ketika dibuat. |
| Transaksi | Sekumpulan operasi basis data yang dijalankan sebagai satu unit agar perubahan terkait konsisten. |
| Zod | Library validasi skema data yang digunakan pada request server. |

---

## Referensi Implementasi

Rujukan utama untuk memeriksa ulang detail teknis laporan:

- `package.json` — dependensi dan perintah proyek.
- `README.md` — ikhtisar dan perintah umum.
- `docs/PANDUAN-LOKAL.md` — prosedur setup lokal dan data simulasi.
- `docs/DEPLOY-PRODUKSI-MYSQL.md` — prasyarat serta langkah persiapan deployment.
- `prisma/schema.prisma` — model, enum, relasi, dan batasan data.
- `app/(app)/` — halaman dashboard, pernyataan, arsip, antrean, dan administrasi.
- `app/api/` — handler autentikasi, pengajuan, persetujuan, PDF, dan lampiran.
- `components/` — formulir, navigasi, tabel, tanda tangan, dan aksi antarmuka.
- `lib/auth/` dan `lib/validators/` — sesi, password, scope, izin, dan validasi.
- `lib/services/attachment-storage.ts` — penyimpanan lampiran privat.
- `scripts/` — setup lokal dan migrasi lampiran publik lama.
