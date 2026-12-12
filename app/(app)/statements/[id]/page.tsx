import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { getStatementActionPermissions } from "@/lib/auth/statement-permissions";
import { formatJakartaDate } from "@/lib/jakarta-time";
import { BackToDashboard } from "@/components/statement-list";
import { StatementActions } from "@/components/statement-actions";

export const instant = false;

const statusLabels: Record<string, string> = {
  DRAFT: "Draf",
  DIAJUKAN: "Menunggu persetujuan atasan",
  DISETUJUI_ATASAN: "Menunggu verifikasi TI",
  SELESAI: "Selesai",
  DITOLAK: "Ditolak",
};

export default async function StatementDetailPage({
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
        include: { approver: { select: { namaLengkap: true, nipp: true } } },
        orderBy: { tahap: "asc" },
      },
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

  const label = statement.noRef ?? `Draf #${statement.id}`;

  return (
    <div className="data-page">
      <BackToDashboard />
      <section className="detail-header-card">
        <div className="detail-header-eyebrow">DETAIL DOKUMEN</div>
        <h1 className="detail-header-title">{label}</h1>
        <p className="detail-header-subtitle">
          {statement.pekerja.namaLengkap} · {statement.pekerja.businessArea.nama}
        </p>
      </section>

      <section className="detail-grid">
        <article className="detail-panel detail-panel-wide">
          <h2>Informasi pernyataan</h2>
          <dl className="detail-list">
            <div>
              <dt>Status</dt>
              <dd>
                <span className="status-pill pending">
                  <span className="dot" aria-hidden="true" />
                  {statusLabels[statement.status] ?? statement.status}
                </span>
              </dd>
            </div>
            <div>
              <dt>No. Ref</dt>
              <dd className="tabular">{statement.noRef ?? "Terbit setelah pengajuan"}</dd>
            </div>
            <div>
              <dt>Tanggal</dt>
              <dd className="tabular">
                {formatJakartaDate(statement.tanggal, {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </dd>
            </div>
            <div>
              <dt>Diajukan</dt>
              <dd className="tabular">
                {statement.submittedAt
                  ? formatJakartaDate(statement.submittedAt, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })
                  : "Belum diajukan"}
              </dd>
            </div>
            <div>
              <dt>Formulir</dt>
              <dd className="tabular">
                {statement.formVersion.nomorDokumen} · v
                {statement.formVersion.versi}
              </dd>
            </div>
          </dl>

          <h2>Data pekerja</h2>
          <dl className="detail-list">
            <div>
              <dt>Nama lengkap</dt>
              <dd>{statement.namaLengkap}</dd>
            </div>
            <div>
              <dt>NIPP</dt>
              <dd className="tabular">{statement.nipp}</dd>
            </div>
            <div>
              <dt>Jabatan</dt>
              <dd>{statement.jabatan}</dd>
            </div>
            <div>
              <dt>Lokasi</dt>
              <dd>{statement.tempatKedudukan}</dd>
            </div>
          </dl>

          <h2>Alasan pernyataan</h2>
          <div className="reason-card">
            <p>{statement.alasan ?? "Belum ada alasan tercatat"}</p>
          </div>
        </article>

        <aside className="detail-panel detail-panel-actions">
          <h2>Riwayat persetujuan</h2>
          {statement.approvals.length ? (
            <ol className="detail-timeline">
              {statement.approvals.map((approval) => (
                <li key={approval.id}>
                  <span
                    className={`detail-timeline-dot ${approval.keputusan === "SETUJU" ? "is-active" : approval.keputusan === "TOLAK" ? "is-rejected" : ""}`}
                  />
                  <div>
                    <strong>
                      {approval.keputusan === "SETUJU"
                        ? "Menunggu persetujuan atasan"
                        : approval.keputusan === "TOLAK"
                          ? "Ditolak"
                          : "Verifikasi TI"}
                    </strong>
                    <span className="tabular">
                      {approval.approver?.namaLengkap ?? "-"} ·{" "}
                      {formatJakartaDate(approval.waktu, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </span>
                    {approval.catatan && <p>{approval.catatan}</p>}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <div className="approval-waiting">
              <ol className="approval-waiting-steps">
                <li className="is-current">
                  <span className="step-marker" aria-hidden="true" />
                  <div>
                    <strong>Disetujui atasan</strong>
                    <small>Menunggu tindakan</small>
                  </div>
                </li>
                <li>
                  <span className="step-marker" aria-hidden="true" />
                  <div>
                    <strong>Verifikasi TI</strong>
                    <small>Sebelum atasan disetujui</small>
                  </div>
                </li>
              </ol>
              <p className="approval-waiting-note">
                Pernyataan masih dalam tahap pertama. Anda akan diberitahu setelah atasan meninjaunya.
              </p>
            </div>
          )}

          <div className="detail-callout">
            <span className="info-icon" aria-hidden="true">i</span>
            <span>
              Pernyataan ini sedang dalam tahap persetujuan. Status akan diperbarui setelah atasan meninjau.
            </span>
          </div>

          <StatementActions
            statementId={statement.id}
            label={label}
            permissions={permissions}
            context="detail"
          />
        </aside>
      </section>
    </div>
  );
}
