import { promisify } from "node:util";
import { randomBytes, scrypt } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const scryptAsync = promisify(scrypt);
const password = process.env.LOCAL_APP_PASSWORD;

async function hashPassword(value) {
  const salt = randomBytes(16).toString("hex");
  const key = await scryptAsync(value, salt, 64);
  return `scrypt:${salt}:${key.toString("hex")}`;
}

async function upsertEmployee(data) {
  return prisma.employee.upsert({
    where: { nipp: data.nipp },
    update: data,
    create: data,
  });
}

async function upsertUser(employeeId, role, email, passwordHash) {
  return prisma.user.upsert({
    where: { employeeId },
    update: {
      email,
      passwordHash,
      role,
      aktif: true,
      failedAttempts: 0,
      lockedUntil: null,
    },
    create: { employeeId, email, passwordHash, role },
  });
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL belum diatur.");
  if (!password || password.length < 12 || password.length > 128) {
    throw new Error("LOCAL_APP_PASSWORD wajib diisi 12 sampai 128 karakter.");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Setup lokal tidak boleh berjalan di production.");
  }

  const url = new URL(databaseUrl);
  const databaseName = decodeURIComponent(url.pathname.replace(/^\//, ""));
  const isLocalHost = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  if (url.protocol !== "mysql:" || !isLocalHost) {
    throw new Error(
      "Setup lokal hanya menerima MySQL di localhost.",
    );
  }
  if (databaseName !== "pernyataan_kai") {
    throw new Error(
      "Setup lokal hanya menerima database pernyataan_kai di localhost. Database lain tidak diubah.",
    );
  }

  const area = await prisma.businessArea.upsert({
    where: { kode: "LOCAL-AREA" },
    update: { nama: "Contoh Lokal - Area Operasional", aktif: true },
    create: { kode: "LOCAL-AREA", nama: "Contoh Lokal - Area Operasional" },
  });

  const manager = await upsertEmployee({
    nipp: "10001",
    namaLengkap: "Contoh Lokal Atasan",
    jabatan: "Contoh Lokal - Atasan Unit",
    tempatKedudukan: "Contoh Lokal",
    businessAreaId: area.id,
    atasanId: null,
    aktif: true,
  });
  const worker = await upsertEmployee({
    nipp: "10002",
    namaLengkap: "Contoh Lokal Pekerja",
    jabatan: "Contoh Lokal - Staf Operasional",
    tempatKedudukan: "Contoh Lokal",
    businessAreaId: area.id,
    atasanId: manager.id,
    aktif: true,
  });
  const itAdmin = await upsertEmployee({
    nipp: "10003",
    namaLengkap: "Contoh Lokal Admin TI",
    jabatan: "Contoh Lokal - Administrator TI",
    tempatKedudukan: "Contoh Lokal",
    businessAreaId: area.id,
    atasanId: null,
    aktif: true,
  });
  const superAdmin = await upsertEmployee({
    nipp: "10004",
    namaLengkap: "Contoh Lokal Super Admin",
    jabatan: "Contoh Lokal - Administrator Sistem",
    tempatKedudukan: "Contoh Lokal",
    businessAreaId: area.id,
    atasanId: null,
    aktif: true,
  });

  const passwordHash = await hashPassword(password);
  await Promise.all([
    upsertUser(
      worker.id,
      "PEKERJA",
      "pekerja.local@example.invalid",
      passwordHash,
    ),
    upsertUser(
      manager.id,
      "ATASAN",
      "atasan.local@example.invalid",
      passwordHash,
    ),
    upsertUser(
      itAdmin.id,
      "ADMIN_TI",
      "admin-ti.local@example.invalid",
      passwordHash,
    ),
    upsertUser(
      superAdmin.id,
      "SUPER_ADMIN",
      "super-admin.local@example.invalid",
      passwordHash,
    ),
  ]);

  const formData = {
    nomorDokumen: "FR.SM/TI/018.004/10-2020",
    versi: "LOCAL-1",
    tanggalTerbit: new Date("2026-01-01T00:00:00.000Z"),
    teksKetentuan:
      "CONTOH LOKAL - Teks simulasi untuk menjalankan aplikasi. Bukan formulir, ketentuan, atau dokumen resmi KAI. Ganti hanya menggunakan naskah yang telah disetujui sebelum deployment resmi.",
    aktif: true,
  };
  const localForm = await prisma.formVersion.findFirst({
    where: { nomorDokumen: formData.nomorDokumen },
  });
  await prisma.formVersion.updateMany({
    where: {
      aktif: true,
      ...(localForm ? { id: { not: localForm.id } } : {}),
    },
    data: { aktif: false },
  });
  if (localForm) {
    await prisma.formVersion.update({
      where: { id: localForm.id },
      data: formData,
    });
  } else {
    await prisma.formVersion.create({ data: formData });
  }

  console.log("Database lokal siap. Tidak ada data KAI asli yang digunakan.");
  console.log("Database: pernyataan_kai (localhost)");
  console.log("Password semua akun: password lokal yang Anda pilih");
  console.log("PEKERJA      10002");
  console.log("ATASAN       10001");
  console.log("ADMIN_TI     10003");
  console.log("SUPER_ADMIN  10004");
}

main()
  .catch((error) => {
    console.error(error.message || error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
