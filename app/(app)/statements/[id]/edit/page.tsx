import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { getStatementActionPermissions } from "@/lib/auth/statement-permissions";
import { EditStatementForm } from "@/components/edit-statement-form";

export const instant = false;

export default async function EditStatementPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id: rawId } = await params;
  const statementId = Number(rawId);
  if (!Number.isSafeInteger(statementId) || statementId < 1) notFound();

  const statement = await prisma.statement.findUnique({
    where: { id: statementId },
    include: {
      pekerja: { select: { atasanId: true } },
      formVersion: { select: { nomorDokumen: true, versi: true } },
    },
  });

  if (!statement) notFound();

  const permissions = getStatementActionPermissions(
    { role: user.role, employeeId: user.employeeId },
    {
      pekerjaId: statement.pekerjaId,
      atasanId: statement.pekerja.atasanId,
      status: statement.status,
      noRef: statement.noRef,
    },
  );

  if (!permissions.canView) redirect("/statements");
  if (!permissions.canEdit) redirect(`/statements/${statement.id}`);

  return (
    <EditStatementForm
      statement={{
        id: statement.id,
        noRef: statement.noRef,
        alasan: statement.alasan,
        namaLengkap: statement.namaLengkap,
        nipp: statement.nipp,
        jabatan: statement.jabatan,
        businessArea: statement.businessArea,
        tempatKedudukan: statement.tempatKedudukan,
        tandaTangan: statement.tandaTangan,
        formNomor: statement.formVersion.nomorDokumen,
        formVersi: statement.formVersion.versi,
      }}
    />
  );
}
