import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import {
  canOwnerMutate,
  getStatementActionPermissions,
  OWNER_MUTABLE_STATUSES,
} from "@/lib/auth/statement-permissions";
import { updateStatementSchema } from "@/lib/validators/statement";

type RouteContext = { params: Promise<{ id: string }> };

const statementAccessSelect = {
  id: true,
  noRef: true,
  status: true,
  alasan: true,
  pekerjaId: true,
  pekerja: { select: { atasanId: true } },
} satisfies Prisma.StatementSelect;

type StatementAccessRecord = Prisma.StatementGetPayload<{
  select: typeof statementAccessSelect;
}>;

async function resolveStatementId(params: RouteContext["params"]) {
  const { id: rawId } = await params;
  const statementId = Number(rawId);
  if (!Number.isSafeInteger(statementId) || statementId < 1) return null;
  return statementId;
}

function toAccessInput(statement: StatementAccessRecord) {
  return {
    pekerjaId: statement.pekerjaId,
    atasanId: statement.pekerja.atasanId,
    status: statement.status,
    noRef: statement.noRef,
  };
}

export async function GET(_request: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json(
      { error: "Silakan masuk untuk melanjutkan" },
      { status: 401 },
    );

  const statementId = await resolveStatementId(params);
  if (!statementId)
    return NextResponse.json(
      { error: "Nomor pernyataan tidak valid" },
      { status: 400 },
    );

  const statement = await prisma.statement.findUnique({
    where: { id: statementId },
    include: {
      pekerja: {
        select: {
          namaLengkap: true,
          nipp: true,
          jabatan: true,
          atasanId: true,
          businessArea: { select: { nama: true } },
        },
      },
      formVersion: {
        select: { nomorDokumen: true, versi: true, tanggalTerbit: true },
      },
      approvals: {
        select: {
          id: true,
          tahap: true,
          keputusan: true,
          catatan: true,
          waktu: true,
          approver: { select: { namaLengkap: true } },
        },
        orderBy: { tahap: "asc" },
      },
    },
  });

  if (!statement)
    return NextResponse.json(
      { error: "Pernyataan tidak ditemukan" },
      { status: 404 },
    );

  const permissions = getStatementActionPermissions(
    user,
    toAccessInput(statement),
  );
  if (!permissions.canView)
    return NextResponse.json(
      { error: "Anda tidak berwenang melihat pernyataan ini" },
      { status: 403 },
    );

  return NextResponse.json({ data: statement, permissions });
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json(
      { error: "Silakan masuk untuk melanjutkan" },
      { status: 401 },
    );

  const statementId = await resolveStatementId(params);
  if (!statementId)
    return NextResponse.json(
      { error: "Nomor pernyataan tidak valid" },
      { status: 400 },
    );

  const existing = await prisma.statement.findUnique({
    where: { id: statementId },
    select: statementAccessSelect,
  });
  if (!existing)
    return NextResponse.json(
      { error: "Pernyataan tidak ditemukan" },
      { status: 404 },
    );

  const permissions = getStatementActionPermissions(
    user,
    toAccessInput(existing),
  );
  if (!permissions.canView)
    return NextResponse.json(
      { error: "Anda tidak berwenang mengubah pernyataan ini" },
      { status: 403 },
    );
  if (!permissions.canEdit)
    return NextResponse.json(
      {
        error: canOwnerMutate(existing.status)
          ? "Hanya pemilik pernyataan yang dapat mengubah data ini."
          : "Pernyataan yang sudah diputuskan tidak dapat diubah lagi.",
      },
      { status: 409 },
    );

  const parsed = updateStatementSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success)
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Data pernyataan tidak valid",
      },
      { status: 400 },
    );

  try {
    const updated = await prisma.$transaction(
      async (transaction: Prisma.TransactionClient) => {
        const changed = await transaction.statement.updateMany({
          where: { id: statementId, status: { in: OWNER_MUTABLE_STATUSES } },
          data: {
            alasan: parsed.data.alasan,
            namaLengkap: parsed.data.namaLengkap,
            nipp: parsed.data.nipp,
            jabatan: parsed.data.jabatan,
            tempatKedudukan: parsed.data.tempatKedudukan,
            tandaTangan: parsed.data.tandaTanganBase64,
          },
        });
        if (!changed.count) throw new Error("STATUS_CHANGED");

        await transaction.auditLog.create({
          data: {
            userId: user.id,
            aksi: "UBAH_PERNYATAAN",
            entitas: "Statement",
            entitasId: String(statementId),
            dataSebelum: {
              alasan: existing.alasan,
              status: existing.status,
            },
            dataSesudah: {
              alasan: parsed.data.alasan,
              status: existing.status,
            },
          },
        });

        return transaction.statement.findUniqueOrThrow({
          where: { id: statementId },
        });
      },
    );

    return NextResponse.json({ data: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "STATUS_CHANGED") {
      return NextResponse.json(
        { error: "Status pernyataan sudah berubah. Muat ulang halaman." },
        { status: 409 },
      );
    }
    throw error;
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json(
      { error: "Silakan masuk untuk melanjutkan" },
      { status: 401 },
    );

  const statementId = await resolveStatementId(params);
  if (!statementId)
    return NextResponse.json(
      { error: "Nomor pernyataan tidak valid" },
      { status: 400 },
    );

  try {
    await prisma.$transaction(async (transaction: Prisma.TransactionClient) => {
      await transaction.$queryRaw<{ id: number }[]>`
        SELECT id FROM statements WHERE id = ${statementId} FOR UPDATE
      `;
      const statement = await transaction.statement.findUnique({
        where: { id: statementId },
        select: statementAccessSelect,
      });
      if (!statement) throw new Error("NOT_FOUND");

      const permissions = getStatementActionPermissions(
        user,
        toAccessInput(statement),
      );
      if (!permissions.canView) throw new Error("FORBIDDEN");
      if (!permissions.canDelete) {
        throw new Error(
          ["SELESAI", "DISETUJUI_TI", "DITOLAK"].includes(statement.status)
            ? "FINAL_STATUS"
            : "FORBIDDEN",
        );
      }

      await transaction.approval.deleteMany({ where: { statementId } });
      const deleted = await transaction.statement.deleteMany({
        where: { id: statementId, status: statement.status },
      });
      if (!deleted.count) throw new Error("STATUS_CHANGED");

      await transaction.auditLog.create({
        data: {
          userId: user.id,
          aksi: "HAPUS_PERNYATAAN",
          entitas: "Statement",
          entitasId: String(statementId),
          dataSebelum: {
            noRef: statement.noRef,
            status: statement.status,
            pekerjaId: statement.pekerjaId,
          },
        },
      });
    });
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    if (error.message === "NOT_FOUND") {
      return NextResponse.json(
        { error: "Pernyataan tidak ditemukan" },
        { status: 404 },
      );
    }
    if (error.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "Anda tidak berwenang menghapus pernyataan ini" },
        { status: 403 },
      );
    }
    if (error.message === "FINAL_STATUS" || error.message === "STATUS_CHANGED") {
      return NextResponse.json(
        {
          error:
            "Pernyataan yang sudah diputuskan tidak dapat dihapus. Muat ulang halaman.",
        },
        { status: 409 },
      );
    }
    throw error;
  }

  return NextResponse.json({ ok: true });
}
