import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { formatJakartaDate } from "@/lib/jakarta-time";
import { StatementActions } from "@/components/statement-actions";
import {
  getStatementActionPermissions,
  type StatementActor,
} from "@/lib/auth/statement-permissions";

type StatementRecord = Prisma.StatementGetPayload<{
  select: {
    id: true;
    noRef: true;
    pekerjaId: true;
    status: true;
    alasan: true;
    tanggal: true;
    pekerja: {
      select: {
        namaLengkap: true;
        nipp: true;
        atasanId: true;
        businessArea: { select: { nama: true } };
      };
    };
  };
}>;

const labels: Record<string, string> = {
  DRAFT: "Draf",
  DIAJUKAN: "Menunggu persetujuan",
  DISETUJUI_ATASAN: "Disetujui atasan",
  SELESAI: "Selesai",
  DITOLAK: "Ditolak",
};

const tones: Record<string, string> = {
  DRAFT: "red",
  DIAJUKAN: "amber",
  DISETUJUI_ATASAN: "blue",
  SELESAI: "green",
  DITOLAK: "red",
};

export function StatementList({
  statements,
  emptyMessage,
  actor,
}: {
  statements: readonly StatementRecord[];
  emptyMessage: string;
  actor: StatementActor;
}) {
  if (!statements.length)
    return <div className="list-empty">{emptyMessage}</div>;

  return (
    <div className="table-card">
      <div className="table-head">
        <span>Dokumen</span>
        <span>Tanggal pengajuan</span>
        <span>Status</span>
        <span>Aksi</span>
      </div>
      {statements.map((statement) => {
        const label = statement.noRef ?? `Draf #${statement.id}`;
        const permissions = getStatementActionPermissions(actor, {
          pekerjaId: statement.pekerjaId,
          atasanId: statement.pekerja.atasanId,
          status: statement.status,
          noRef: statement.noRef,
        });

        return (
          <article className="table-row" key={statement.id}>
            <div className="table-document">
              <div className="document-icon" aria-hidden="true">
                ▤
              </div>
              <div>
                <strong>{label}</strong>
                <span>
                  {statement.pekerja.namaLengkap} ·{" "}
                  {statement.pekerja.businessArea.nama}
                </span>
                <span className="table-reason">{statement.alasan}</span>
              </div>
            </div>
            <span className="table-date">
              {formatJakartaDate(statement.tanggal, {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </span>
            <span className={`status ${tones[statement.status]}`}>
              <i />
              {labels[statement.status]}
            </span>
            <div className="table-actions">
              <StatementActions
                statementId={statement.id}
                label={label}
                permissions={permissions}
              />
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="data-page-heading">
      <div>
        <div className="eyebrow">
          <span /> {eyebrow}
        </div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action && <div>{action}</div>}
    </header>
  );
}

export function BackToDashboard() {
  return (
    <Link className="data-back" href="/">
      ← Kembali ke ringkasan
    </Link>
  );
}
