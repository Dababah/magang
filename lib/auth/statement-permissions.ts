import type { StatementStatus } from "@prisma/client";

export type StatementActor = {
  role: string;
  employeeId: number;
};

export type StatementAccessInput = {
  pekerjaId: number;
  atasanId: number | null;
  status: string;
  noRef: string | null;
};

export type StatementActionPermissions = {
  canView: boolean;
  canDownload: boolean;
  canEdit: boolean;
  canDelete: boolean;
};

const ADMIN_TI_VISIBLE = ["DISETUJUI_ATASAN"];
const ARCHIVED = ["SELESAI", "DITOLAK"];

/**
 * Statuses in which a statement may still be changed or withdrawn. New
 * statements are submitted straight to DIAJUKAN (there is no separate draft
 * step), so both stages count as "not yet decided". Everything after that is a
 * decided record that must be retained for audit.
 */
const OWNER_MUTABLE: StatementStatus[] = ["DRAFT", "DIAJUKAN"];

export function canOwnerMutate(status: string) {
  return (OWNER_MUTABLE as string[]).includes(status);
}

export const OWNER_MUTABLE_STATUSES: StatementStatus[] = OWNER_MUTABLE;

function canViewStatement(
  actor: StatementActor,
  statement: StatementAccessInput,
) {
  if (actor.role === "PEKERJA") {
    return statement.pekerjaId === actor.employeeId;
  }

  if (actor.role === "ATASAN") {
    return (
      statement.pekerjaId === actor.employeeId ||
      statement.atasanId === actor.employeeId
    );
  }

  if (actor.role === "ADMIN_TI") {
    return (
      ADMIN_TI_VISIBLE.includes(statement.status) ||
      ARCHIVED.includes(statement.status)
    );
  }

  return actor.role === "SUPER_ADMIN";
}

function isOwnedByUser(actor: StatementActor, statement: StatementAccessInput) {
  return statement.pekerjaId === actor.employeeId;
}

/**
 * Single source of truth for statement row/detail actions.
 * Mirrored by the API route so the UI never offers an action the server rejects.
 */
export function getStatementActionPermissions(
  actor: StatementActor,
  statement: StatementAccessInput,
): StatementActionPermissions {
  const canView = canViewStatement(actor, statement);
  const owned = isOwnedByUser(actor, statement);
  const mutable = canOwnerMutate(statement.status);
  const isSuperAdmin = actor.role === "SUPER_ADMIN";
  const isAdminTi = actor.role === "ADMIN_TI";
  const isAtasan = actor.role === "ATASAN";
  const isOwner = actor.role === "PEKERJA" && owned;

  // Only undecided statements are mutable for owners; admins & atasan can delete review/draft items.
  const canMutate = canView && mutable && (isSuperAdmin || isOwner);
  const canDelete =
    canView &&
    ((isSuperAdmin && mutable) ||
      (isAdminTi && statement.status === "DISETUJUI_ATASAN") ||
      (isAtasan &&
        ["DIAJUKAN", "DISETUJUI_ATASAN"].includes(statement.status)) ||
      canMutate);

  return {
    canView,
    canDownload: canView,
    canEdit: canMutate,
    canDelete,
  };
}
