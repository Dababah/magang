import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { getArchiveScope } from "@/lib/auth/scope";
import { statementStatusSchema } from "@/lib/validators/statement";
import Link from "next/link";
import { getPaginationValues } from "@/lib/pagination";
import { PaginationNav } from "@/components/pagination-nav";
import {
  StatementList,
  PageHeading,
  BackToDashboard,
} from "@/components/statement-list";

export const instant = false;

export default async function ArchivePage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    status?: string;
    page?: string;
    limit?: string;
  }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const search = params.search?.trim() ?? "";
  const parsedStatus = params.status
    ? statementStatusSchema.safeParse(params.status)
    : null;
  const status = parsedStatus?.success ? parsedStatus.data : undefined;
  const parsedPagination = getPaginationValues(params.page, params.limit);
  const { page: requestedPage, limit } = parsedPagination ?? {
    page: 1,
    limit: 25,
    skip: 0,
  };
  const where = {
    AND: [
      getArchiveScope(user),
      ...(status ? [{ status }] : []),
      ...(search
        ? [
            {
              OR: [
                { noRef: { contains: search } },
                { alasan: { contains: search } },
                { pekerja: { namaLengkap: { contains: search } } },
              ],
            },
          ]
        : []),
    ],
  };
  const total = await prisma.statement.count({ where });
  const page = Math.min(requestedPage, Math.max(1, Math.ceil(total / limit)));
  const statements = await prisma.statement.findMany({
    where,
    select: {
      id: true,
      noRef: true,
      pekerjaId: true,
      status: true,
      alasan: true,
      tanggal: true,
      pekerja: {
        select: {
          namaLengkap: true,
          nipp: true,
          atasanId: true,
          businessArea: { select: { nama: true } },
        },
      },
    },
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * limit,
    take: limit,
  });

  return (
    <div className="data-page">
      <BackToDashboard />
      <PageHeading
        eyebrow="DOKUMEN SELESAI"
        title="Daftar Arsip"
        description="Dokumen yang telah disetujui atau ditolak."
      />
      <section className="page-section">
        <form className="filter-bar" action="/archive">
          <label className="filter-search">
            <span className="sr-only">Cari nomor atau keterangan</span>
            <input
              name="search"
              defaultValue={search}
              placeholder="Cari nomor atau judul dokumen..."
            />
          </label>
          <select
            name="status"
            defaultValue={status ?? ""}
            aria-label="Filter status">
            <option value="">Semua status</option>
            {["SELESAI", "DITOLAK"].map((value) => (
              <option value={value} key={value}>
                {value.replaceAll("_", " ")}
              </option>
            ))}
          </select>
          <select name="limit" defaultValue={String(limit)} aria-label="Jumlah per halaman">
            {[25, 50, 100].map((size) => (
              <option value={size} key={size}>{size} per halaman</option>
            ))}
          </select>
          <button type="submit">Cari</button>
          {(search || status) && <Link href="/archive">Hapus filter</Link>}
        </form>
        <StatementList
          statements={statements}
          emptyMessage="Arsip masih kosong."
          actor={{ role: user.role, employeeId: user.employeeId }}
        />
        <PaginationNav
          pathname="/archive"
          page={page}
          limit={limit}
          total={total}
          query={{
            ...(search ? { search } : {}),
            ...(status ? { status } : {}),
          }}
        />
      </section>
    </div>
  );
}
