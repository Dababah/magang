import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/prisma";
import {
  setEmployeeActiveSchema,
  updateEmployeeSchema,
} from "@/lib/validators/employee";

type RouteContext = { params: Promise<{ id: string }> };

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

async function getEmployeeId(params: RouteContext["params"]) {
  const { id: rawId } = await params;
  const id = Number(rawId);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function hasReportingCycle(employeeId: number, supervisorId: number) {
  const visited = new Set<number>();
  let currentId: number | null = supervisorId;

  while (currentId !== null) {
    if (currentId === employeeId || visited.has(currentId)) return true;
    visited.add(currentId);
    const employee: { atasanId: number | null } | null =
      await prisma.employee.findUnique({
        where: { id: currentId },
        select: { atasanId: true },
      });
    if (!employee) return true;
    currentId = employee.atasanId;
  }

  return false;
}

export async function PATCH(request: Request, { params }: RouteContext) {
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

  const employeeId = await getEmployeeId(params);
  if (employeeId === null) {
    return NextResponse.json(
      { error: "ID pegawai tidak valid" },
      { status: 400 },
    );
  }

  const payload = await request.json().catch(() => null);
  const activeParsed = setEmployeeActiveSchema.safeParse(payload);
  if (activeParsed.success) {
    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
      include: { user: true, businessArea: true },
    });
    if (!employee) {
      return NextResponse.json(
        { error: "Pegawai tidak ditemukan" },
        { status: 404 },
      );
    }

    if (!activeParsed.data.active && employee.id === user.employeeId) {
      return NextResponse.json(
        { error: "Anda tidak dapat menonaktifkan akun sendiri" },
        { status: 409 },
      );
    }
    if (activeParsed.data.active && !employee.businessArea.aktif) {
      return NextResponse.json(
        { error: "Area kerja belum aktif" },
        { status: 409 },
      );
    }
    if (!activeParsed.data.active) {
      const activeReports = await prisma.employee.count({
        where: { atasanId: employeeId, aktif: true },
      });
      if (activeReports > 0) {
        return NextResponse.json(
          {
            error:
              "Pindahkan bawahan aktif ke atasan lain sebelum menonaktifkan akun ini",
          },
          { status: 409 },
        );
      }
      if (
        employee.user?.role === "SUPER_ADMIN" &&
        employee.user.aktif &&
        employee.aktif
      ) {
        const activeAdmins = await prisma.user.count({
          where: {
            role: "SUPER_ADMIN",
            aktif: true,
            employee: { aktif: true },
          },
        });
        if (activeAdmins <= 1) {
          return NextResponse.json(
            { error: "Minimal harus ada satu Super Admin aktif" },
            { status: 409 },
          );
        }
      }
    }

    const updated = await prisma.$transaction(async (transaction) => {
      await transaction.employee.update({
        where: { id: employeeId },
        data: { aktif: activeParsed.data.active },
      });
      if (employee.user) {
        await transaction.user.update({
          where: { id: employee.user.id },
          data: { aktif: activeParsed.data.active },
        });
      }
      const result = await transaction.employee.findUniqueOrThrow({
        where: { id: employeeId },
        include: employeeInclude,
      });
      await transaction.auditLog.create({
        data: {
          userId: user.id,
          aksi: activeParsed.data.active
            ? "AKTIFKAN_AKUN_PEGAWAI"
            : "NONAKTIFKAN_AKUN_PEGAWAI",
          entitas: "Employee",
          entitasId: String(employeeId),
          dataSebelum: { aktif: employee.aktif, akunAktif: employee.user?.aktif },
          dataSesudah: {
            aktif: result.aktif,
            akunAktif: result.user?.aktif,
          },
        },
      });
      return result;
    });

    return NextResponse.json({ data: updated });
  }

  const parsed = updateEmployeeSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data pegawai tidak valid" },
      { status: 400 },
    );
  }

  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: { user: true },
  });
  if (!employee) {
    return NextResponse.json(
      { error: "Pegawai tidak ditemukan" },
      { status: 404 },
    );
  }
  if (
    employee.id === user.employeeId &&
    parsed.data.account.role !== "SUPER_ADMIN"
  ) {
    return NextResponse.json(
      { error: "Role akun Super Admin yang sedang digunakan tidak dapat diubah" },
      { status: 409 },
    );
  }

  const { account, ...employeeData } = parsed.data;
  const businessArea = await prisma.businessArea.findUnique({
    where: { id: employeeData.businessAreaId },
    select: { id: true, aktif: true },
  });
  if (
    !businessArea ||
    (!businessArea.aktif && businessArea.id !== employee.businessAreaId)
  ) {
    return NextResponse.json(
      { error: "Area kerja tidak ditemukan atau tidak aktif" },
      { status: 400 },
    );
  }
  if (employeeData.atasanId !== null) {
    if (
      employeeData.atasanId === employeeId ||
      (await hasReportingCycle(employeeId, employeeData.atasanId))
    ) {
      return NextResponse.json(
        { error: "Hubungan atasan tidak boleh membentuk siklus" },
        { status: 400 },
      );
    }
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

  const activeReports = await prisma.employee.findMany({
    where: { atasanId: employeeId, aktif: true },
    select: { businessAreaId: true },
  });
  if (
    activeReports.length > 0 &&
    (account.role !== "ATASAN" && account.role !== "SUPER_ADMIN")
  ) {
    return NextResponse.json(
      {
        error:
          "Akun dengan bawahan aktif harus tetap memiliki role Atasan atau Super Admin",
      },
      { status: 409 },
    );
  }
  if (
    activeReports.some(
      (report) => report.businessAreaId !== employeeData.businessAreaId,
    )
  ) {
    return NextResponse.json(
      { error: "Pindahkan bawahan sebelum mengubah area kerja atasan" },
      { status: 409 },
    );
  }
  if (
    employee.user?.role === "SUPER_ADMIN" &&
    employee.user.aktif &&
    employee.aktif &&
    account.role !== "SUPER_ADMIN"
  ) {
    const activeAdmins = await prisma.user.count({
      where: {
        role: "SUPER_ADMIN",
        aktif: true,
        employee: { aktif: true },
      },
    });
    if (activeAdmins <= 1) {
      return NextResponse.json(
        { error: "Minimal harus ada satu Super Admin aktif" },
        { status: 409 },
      );
    }
  }

  const passwordHash = account.password
    ? await hashPassword(account.password)
    : null;
  if (!employee.user && passwordHash === null) {
    return NextResponse.json(
      { error: "Kata sandi minimal 12 karakter wajib untuk membuat akun" },
      { status: 400 },
    );
  }
  const accountData = {
    role: account.role,
    email: account.email,
    ...(passwordHash !== null ? { passwordHash } : {}),
  };
  const userData = employee.user
    ? { update: accountData }
    : passwordHash !== null
      ? {
          create: {
            ...accountData,
            passwordHash,
            aktif: employee.aktif,
          },
        }
      : null;
  if (!userData) {
    return NextResponse.json(
      { error: "Kata sandi minimal 12 karakter wajib untuk membuat akun" },
      { status: 400 },
    );
  }
  try {
    const updated = await prisma.$transaction(async (transaction) => {
      if (employee.user && passwordHash !== null) {
        await transaction.session.deleteMany({
          where: { userId: employee.user.id },
        });
      }
      const result = await transaction.employee.update({
        where: { id: employeeId },
        data: {
          ...employeeData,
          user: userData,
        },
        include: employeeInclude,
      });
      await transaction.auditLog.create({
        data: {
          userId: user.id,
          aksi: employee.user ? "UBAH_DATA_PEGAWAI" : "BUAT_AKUN_PEGAWAI",
          entitas: "Employee",
          entitasId: String(employeeId),
          dataSebelum: {
            nipp: employee.nipp,
            namaLengkap: employee.namaLengkap,
            role: employee.user?.role ?? null,
          },
          dataSesudah: {
            nipp: result.nipp,
            namaLengkap: result.namaLengkap,
            role: result.user?.role ?? null,
          },
        },
      });
      return result;
    });
    return NextResponse.json({ data: updated });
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
