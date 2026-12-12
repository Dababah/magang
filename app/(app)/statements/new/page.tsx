import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { NewStatementForm } from "@/components/new-statement-form";

export const instant = false;

export default async function NewStatementPage() {
  const user = await requireUser();
  if (user.role !== "PEKERJA") redirect("/statements");

  const [employee, formVersion] = await Promise.all([
    prisma.employee.findUnique({
      where: { id: user.employeeId },
      include: { businessArea: true },
    }),
    prisma.formVersion.findFirst({
      where: { aktif: true },
      orderBy: { tanggalTerbit: "desc" },
    }),
  ]);

  const unavailable =
    !employee ||
    !employee.aktif ||
    !employee.businessArea.aktif ||
    !employee.tempatKedudukan.trim() ||
    !formVersion;
  const today = new Date();
  const dateFormatter = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
  const dateParts = dateFormatter.formatToParts(today);
  const todayParts = {
    day: dateParts.find((part) => part.type === "day")?.value,
    month: dateParts.find((part) => part.type === "month")?.value,
    year: dateParts.find((part) => part.type === "year")?.value,
  };

  return (
    <NewStatementForm
      formattedToday={dateFormatter.format(today)}
      statementDate={`${todayParts.day} bulan ${todayParts.month} tahun ${todayParts.year}`}
      employee={
        employee
          ? {
              namaLengkap: employee.namaLengkap,
              nipp: employee.nipp,
              jabatan: employee.jabatan,
              tempatKedudukan: employee.tempatKedudukan,
              businessArea: employee.businessArea.nama,
            }
          : null
      }
      formVersion={
        formVersion
          ? {
              nomorDokumen: formVersion.nomorDokumen,
              versi: formVersion.versi,
              tanggalTerbit: new Intl.DateTimeFormat("id-ID", {
                day: "numeric",
                month: "long",
                year: "numeric",
                timeZone: "Asia/Jakarta",
              }).format(formVersion.tanggalTerbit),
              teksKetentuan: formVersion.teksKetentuan,
              id: formVersion.id,
            }
          : null
      }
      unavailable={unavailable}
    />
  );
}
