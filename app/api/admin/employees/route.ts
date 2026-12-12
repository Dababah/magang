import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/prisma";
import { createEmployeeSchema } from "@/lib/validators/employee";

const employeeInclude = {
  businessArea: { select: { id: true, nama: true } },
  atasan: { select: { id: true, namaLengkap: true } },
  user: { select: { id: true, role: true, aktif: true, email: true } },
} satisfies Prisma.EmployeeInclude;

function isUniqueConstraintError(cause: unknown) {
  return (
    cause instanceof Prisma.PrismaClientKnownRequestError &&
    cause.code === "P2002"
  );
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json(
      { error: "Silakan masuk untuk melanjutkan" },
      { status: 401 },
    );
  if (user.role !== "SUPER_ADMIN") {
    return NextResponse.json(
      { error: "Hanya Super Admin yang dapat mengelola akun" },
      { status: 403 },
    );
  }

  const parsed = createEmployeeSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data pegawai tidak valid" },
      { status: 400 },
    );
  }

  const { account, ...employeeData } = parsed.data;
  const businessArea = await prisma.businessArea.findFirst({
    where: { id: employeeData.businessAreaId, aktif: true },
    select: { id: true },
  });
  if (!businessArea) {
    return NextResponse.json(
      { error: "Area kerja tidak ditemukan atau tidak aktif" },
      { status: 400 },
    );
  }

  if (employeeData.atasanId !== null) {
    const supervisor = await prisma.employee.findUnique({
      where: { id: employeeData.atasanId },
      include: { businessArea: true, user: true },
    });
    if (
      !supervisor ||
      !supervisor.aktif ||
      !supervisor.businessArea.aktif ||
      supervisor.businessAreaId !== employeeData.businessAreaId ||
      !supervisor.user?.aktif ||
      !["ATASAN", "SUPER_ADMIN"].includes(supervisor.user.role)
    ) {
      return NextResponse.json(
        { error: "Atasan harus aktif dan berada di area kerja yang sama" },
        { status: 400 },
      );
    }
  }

  const passwordHash = await hashPassword(account.password);
  try {
    const employee = await prisma.$transaction(async (transaction) => {
      const created = await transaction.employee.create({
        data: {
          ...employeeData,
          user: {
            create: {
              role: account.role,
              email: account.email,
              passwordHash,
            },
          },
        },
        include: employeeInclude,
      });
      await transaction.auditLog.create({
        data: {
          userId: user.id,
          aksi: "BUAT_AKUN_PEGAWAI",
          entitas: "Employee",
          entitasId: String(created.id),
          dataSesudah: {
            nipp: created.nipp,
            namaLengkap: created.namaLengkap,
            role: created.user?.role,
          },
        },
      });
      return created;
    });

    return NextResponse.json({ data: employee }, { status: 201 });
  } catch (cause) {
    if (isUniqueConstraintError(cause)) {
      return NextResponse.json(
        { error: "NIPP atau email sudah terdaftar" },
        { status: 409 },
      );
    }
    throw cause;
  }
}
