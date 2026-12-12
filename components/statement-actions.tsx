"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import type { StatementActionPermissions } from "@/lib/auth/statement-permissions";

export function StatementActions({
  statementId,
  label,
  permissions,
  context = "list",
}: {
  statementId: number;
  label: string;
  permissions: StatementActionPermissions;
  context?: "list" | "detail";
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/statements/${statementId}`, {
        method: "DELETE",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error ?? "Pernyataan belum dapat dihapus.");
      }
      setConfirming(false);
      if (context === "detail") router.push("/statements");
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Terjadi kesalahan. Silakan coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="statement-actions">
      {context === "list" && permissions.canView && (
        <Link
          className="statement-action-icon"
          href={`/statements/${statementId}`}
          aria-label={`Lihat detail ${label}`}
          title="Lihat detail">
          <Icon name="eye" size={17} />
        </Link>
      )}

      {permissions.canDownload && (
        <a
          className="statement-action-icon"
          href={`/api/statements/${statementId}/pdf`}
          aria-label={`Unduh PDF ${label}`}
          title="Unduh PDF">
          <Icon name="download" size={17} />
        </a>
      )}

      {permissions.canDelete && (
        <button
          className="statement-action-icon is-danger"
          type="button"
          aria-label={`Hapus ${label}`}
          title="Hapus pernyataan"
          onClick={() => {
            setError("");
            setConfirming(true);
          }}>
          <Icon name="trash" size={17} />
        </button>
      )}

      {context === "detail" && (
        <>
          <button
            className="detail-icon-btn edit"
            aria-label="Ubah pernyataan"
            title="Ubah pernyataan"
            type="button"
            disabled={!permissions.canEdit}
            style={!permissions.canEdit ? { opacity: 0.5, pointerEvents: "none" } : undefined}>
            <Icon name="edit" size={17} />
          </button>
          <a
            className="detail-icon-btn download"
            aria-label="Unduh PDF pernyataan"
            title="Unduh PDF pernyataan"
            href={permissions.canDownload ? `/api/statements/${statementId}/pdf` : undefined}
            onClick={!permissions.canDownload ? (e) => e.preventDefault() : undefined}
            style={!permissions.canDownload ? { opacity: 0.5, pointerEvents: "none" } : undefined}>
            <Icon name="download" size={17} />
          </a>
          <button
            className="detail-icon-btn preview"
            aria-label="Preview pernyataan"
            title="Preview pernyataan"
            type="button"
            onClick={() => window.open(`/api/statements/${statementId}/pdf`, "_blank")}>
            <Icon name="eye" size={17} />
          </button>
          <button
            className="detail-icon-btn delete"
            aria-label="Hapus pernyataan"
            title="Hapus pernyataan"
            type="button"
            disabled={!permissions.canDelete}
            style={!permissions.canDelete ? { opacity: 0.5, pointerEvents: "none" } : undefined}>
            <Icon name="trash" size={17} />
          </button>
        </>
      )}

      {confirming && (
        <div
          className="action-confirm-backdrop"
          role="presentation"
          onClick={() => !busy && setConfirming(false)}>
          <div
            className="action-confirm"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`confirm-title-${statementId}`}
            onClick={(event) => event.stopPropagation()}>
            <div className="action-confirm-header">
              <span className="action-confirm-icon" aria-hidden="true">
                <Icon name="alert" size={20} />
              </span>
              <div>
                <h3 id={`confirm-title-${statementId}`}>Hapus pernyataan?</h3>
                <p>
                  <strong>{label}</strong> akan dihapus permanen beserta
                  riwayat persetujuannya. Tindakan ini tidak dapat
                  dibatalkan.
                </p>
              </div>
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="action-confirm-footer">
              <button
                type="button"
                className="ghost-button"
                disabled={busy}
                onClick={() => setConfirming(false)}>
                Batal
              </button>
              <button
                type="button"
                className="danger-button"
                disabled={busy}
                onClick={() => void handleDelete()}>
                {busy ? "Menghapus..." : "Hapus permanen"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
