import { redirect } from "next/navigation";
import { BackToDashboard, PageHeading } from "@/components/statement-list";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { formatJakartaDate } from "@/lib/jakarta-time";
import { getPaginationValues } from "@/lib/pagination";
import { PaginationNav } from "@/components/pagination-nav";

export const instant = false;

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; limit?: string }>;
}) {
  const user = await requireUser();
  if (user.role !== "SUPER_ADMIN") redirect("/");

  const params = await searchParams;
  const parsedPagination = getPaginationValues(params.page, params.limit);
  const { page: requestedPage, limit } = parsedPagination ?? {
    page: 1,
    limit: 25,
    skip: 0,
  };
  const total = await prisma.auditLog.count();
  const page = Math.min(requestedPage, Math.max(1, Math.ceil(total / limit)));
  const events = await prisma.auditLog.findMany({
    select: {
      id: true,
      aksi: true,
      entitas: true,
      entitasId: true,
      waktu: true,
      user: {
        select: {
          employee: { select: { namaLengkap: true, nipp: true } },
        },
      },
    },
    orderBy: [{ waktu: "desc" }, { id: "desc" }],
    skip: (page - 1) * limit,
    take: limit,
  });

  return (
    <div className="data-page">
      <BackToDashboard />
      <PageHeading
        eyebrow="KEAMANAN DAN KEPATUHAN"
        title="Audit aktivitas"
        description="Catatan login, pengajuan, dan keputusan yang direkam aplikasi."
      />
      <section className="data-panel">
        <div className="data-panel-top">
          <strong>{total} aktivitas tercatat</strong>
          <span>Hanya Super Admin</span>
        </div>
        <div className="statement-table-wrap">
          <table className="statement-table">
            <thead>
              <tr>
                <th>WAKTU</th>
                <th>PENGGUNA</th>
                <th>AKSI</th>
                <th>ENTITAS</th>
                <th>ID</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id.toString()}>
                  <td className="time-cell">
                    {formatJakartaDate(event.waktu, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </td>
                  <td>
                    {event.user
                      ? `${event.user.employee.namaLengkap} · ${event.user.employee.nipp}`
                      : "Pengguna tidak tersedia"}
                  </td>
                  <td>{event.aksi}</td>
                  <td>{event.entitas}</td>
                  <td>{event.entitasId ?? "-"}</td>
                </tr>
              ))}
              {events.length === 0 && (
                <tr>
                  <td className="empty-table" colSpan={5}>
                    Belum ada aktivitas yang tercatat.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <PaginationNav
        pathname="/admin/audit"
        page={page}
        limit={limit}
        total={total}
        query={{}}
      />
    </div>
  );
}
