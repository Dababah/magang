import { redirect } from "next/navigation";
import { BackToDashboard, PageHeading } from "@/components/statement-list";
import { AdminEmployeeManager } from "@/components/admin-employee-manager";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export const instant = false;

export default async function AdminEmployeesPage() {
  const user = await requireUser();
  if (user.role !== "SUPER_ADMIN") redirect("/");

  const [employees, businessAreas] = await Promise.all([
    prisma.employee.findMany({
      include: {
        businessArea: { select: { id: true, nama: true, aktif: true } },
        atasan: { select: { id: true, namaLengkap: true } },
        user: { select: { id: true, role: true, aktif: true, email: true } },
      },
      orderBy: [{ businessArea: { nama: "asc" } }, { namaLengkap: "asc" }],
    }),
    prisma.businessArea.findMany({
      orderBy: { nama: "asc" },
      select: { id: true, nama: true, aktif: true },
    }),
  ]);

  return (
    <div className="data-page">
      <BackToDashboard />
      <PageHeading
        eyebrow="ADMINISTRASI"
        title="Data pegawai"
        description="Tambah dan kelola akun, data pegawai, serta status akses portal."
      />
      <AdminEmployeeManager
        employees={employees}
        businessAreas={businessAreas}
        currentEmployeeId={user.employeeId}
      />
    </div>
  );
}
