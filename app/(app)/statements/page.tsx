import { requireUser } from "@/lib/auth/session";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  getStatementVisibilityScope,
  getApprovalQueueScope,
} from "@/lib/auth/scope";
import { statementStatusSchema } from "@/lib/validators/statement";
import {
  StatementList,
  PageHeading,
  BackToDashboard,
} from "@/components/statement-list";
import { ApprovalQueue } from "@/components/approval-queue";
import { formatJakartaDate } from "@/lib/jakarta-time";
import { getPaginationValues } from "@/lib/pagination";
import { PaginationNav } from "@/components/pagination-nav";
import Link from "next/link";

export const instant = false;

type SearchParams = Promise<{
  search?: string;
  status?: string;
  tab?: string;
  page?: string;
  limit?: string;
}>;

const statementListSelect = {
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
} satisfies Prisma.StatementSelect;

export default async function StatementsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const tab = params.tab ?? (user.role !== "PEKERJA" ? "pending" : "all");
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
  const statementsWhere = {
    AND: [
      getStatementVisibilityScope(user),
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
  const pendingWhere = getApprovalQueueScope(user);

  const [statementTotal, pendingTotal] = await Promise.all([
    prisma.statement.count({ where: statementsWhere }),
    user.role !== "PEKERJA"
      ? prisma.statement.count({ where: pendingWhere })
      : Promise.resolve(0),
  ]);
  const statementPage = Math.min(
    requestedPage,
    Math.max(1, Math.ceil(statementTotal / limit)),
  );
  const pendingPage = Math.min(
    requestedPage,
    Math.max(1, Math.ceil(pendingTotal / limit)),
  );
  const [statements, pendingStatements] = await Promise.all([
    prisma.statement.findMany({
      where: statementsWhere,
      select: statementListSelect,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip: (statementPage - 1) * limit,
      take: limit,
    }),
    user.role !== "PEKERJA"
      ? prisma.statement.findMany({
          where: pendingWhere,
          select: {
            id: true,
            noRef: true,
            alasan: true,
            status: true,
            updatedAt: true,
            pekerja: {
              select: {
                namaLengkap: true,
                nipp: true,
                businessArea: { select: { nama: true } },
              },
            },
          },
          orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
          skip: (pendingPage - 1) * limit,
          take: limit,
        })
      : [],
  ]);
  const filterQuery = {
    ...(search ? { search } : {}),
    ...(status ? { status } : {}),
    limit: String(limit),
  };
  const pendingTabQuery = { ...filterQuery, tab: "pending", page: "1" };

  return (
    <div className="data-page">
      <BackToDashboard />
      <PageHeading
        eyebrow="PENGELOLAAN DOKUMEN"
        title={
          user.role === "PEKERJA" ? "Pernyataan Saya" : "Kelola Pernyataan"
        }
        description="Daftar pengajuan pernyataan dalam cakupan akses Anda."
        action={
          user.role === "PEKERJA" ? (
            <Link className="primary-button" href="/statements/new">
              + Buat pernyataan
            </Link>
          ) : undefined
        }
      />

      {user.role !== "PEKERJA" && (
        <div className="tab-bar" role="navigation" aria-label="Tab daftar pernyataan">
          <Link
            href={{ pathname: "/statements", query: pendingTabQuery }}
            className={`tab-item ${tab === "pending" ? "active" : ""}`}
            aria-current={tab === "pending" ? "page" : undefined}>
            Menunggu {user.role === "ADMIN_TI" ? "Verifikasi TI" : "Persetujuan"} ({pendingTotal})
          </Link>
          <Link
            href={{ pathname: "/statements", query: { ...filterQuery, tab: "all", page: "1" } }}
            className={`tab-item ${tab === "all" ? "active" : ""}`}
            aria-current={tab === "all" ? "page" : undefined}>
            Semua Pernyataan ({statementTotal})
          </Link>
        </div>
      )}

      <section className="page-section">
        {user.role !== "PEKERJA" && tab === "pending" ? (
          <ApprovalQueue
            role={user.role}
            items={pendingStatements.map((statement) => ({
              id: statement.id,
              noRef: statement.noRef,
              namaLengkap: statement.pekerja.namaLengkap,
              nipp: statement.pekerja.nipp,
              businessArea: statement.pekerja.businessArea.nama,
              alasan: statement.alasan,
              status: statement.status as "DIAJUKAN" | "DISETUJUI_ATASAN",
              tanggal: formatJakartaDate(statement.updatedAt, {
                day: "numeric",
                month: "long",
                year: "numeric",
              }),
            }))}
          />
        ) : (
          <>
            <form className="filter-bar" action="/statements">
              <input type="hidden" name="tab" value={tab} />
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
                {statementStatusSchema.options.map((value) => (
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
              {(search || status) && (
                <Link href={`/statements?tab=${tab}`}>Hapus filter</Link>
              )}
            </form>
            <StatementList
              statements={statements}
              emptyMessage="Belum ada pernyataan yang tercatat."
              actor={{ role: user.role, employeeId: user.employeeId }}
            />
            <PaginationNav
              pathname="/statements"
              page={statementPage}
              limit={limit}
              total={statementTotal}
              query={{ ...filterQuery, tab, page: String(statementPage) }}
            />
          </>
        )}
        {user.role !== "PEKERJA" && tab === "pending" && (
          <PaginationNav
            pathname="/statements"
            page={pendingPage}
            limit={limit}
            total={pendingTotal}
            query={pendingTabQuery}
          />
        )}
      </section>
    </div>
  );
}
