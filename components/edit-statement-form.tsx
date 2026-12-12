"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import SignatureCanvas from "react-signature-canvas";
import { Icon } from "@/components/icon";

type EditableStatement = {
  id: number;
  noRef: string | null;
  alasan: string;
  namaLengkap: string;
  nipp: string;
  jabatan: string;
  businessArea: string;
  tempatKedudukan: string;
  tandaTangan: string | null;
  formNomor: string;
  formVersi: string;
};

export function EditStatementForm({
  statement,
}: {
  statement: EditableStatement;
}) {
  const router = useRouter();
  const sigCanvas = useRef<SignatureCanvas>(null);
  const [alasan, setAlasan] = useState(statement.alasan);
  const [namaLengkap, setNamaLengkap] = useState(statement.namaLengkap);
  const [nipp, setNipp] = useState(statement.nipp);
  const [jabatan, setJabatan] = useState(statement.jabatan);
  const [tempatKedudukan, setTempatKedudukan] = useState(
    statement.tempatKedudukan,
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError("");

    const drawnSignature = sigCanvas.current?.getTrimmedCanvas().toDataURL();
    const signature =
      drawnSignature && drawnSignature.length > 10
        ? drawnSignature
        : statement.tandaTangan;

    if (!signature) {
      setError("Tanda tangan wajib diisi sebelum menyimpan perubahan.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`/api/statements/${statement.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alasan,
          namaLengkap,
          nipp,
          jabatan,
          tempatKedudukan,
          tandaTanganBase64: signature,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error ?? "Perubahan belum dapat disimpan.");
      }
      router.push(`/statements/${statement.id}`);
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Terjadi kesalahan. Silakan coba lagi.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="form-page">
      <header className="form-page-top">
        <Link className="form-back" href={`/statements/${statement.id}`}>
          ← Kembali ke detail
        </Link>
      </header>
      <div className="form-page-content">
        <div className="form-title">
          <div className="eyebrow">
            <span /> FORMULIR PERNYATAAN
          </div>
          <h1>Ubah pernyataan</h1>
          <p>
            {statement.noRef ?? `Draf #${statement.id}`} · Formulir{" "}
            {statement.formNomor} v{statement.formVersi}
          </p>
        </div>

        <form className="statement-form" onSubmit={handleSubmit}>
          <section className="form-block">
            <div className="form-block-title">
              <span>1</span>
              <div>
                <strong>Data pekerja</strong>
                <p>Periksa kembali identitas yang tercetak pada dokumen.</p>
              </div>
            </div>
            <div className="form-grid">
              <label>
                Nama lengkap
                <input
                  value={namaLengkap}
                  onChange={(event) => setNamaLengkap(event.target.value)}
                  required
                  minLength={3}
                  maxLength={120}
                  pattern="[A-Za-zÀ-ÿ'.\s-]+"
                  title="Nama hanya boleh berisi huruf (boleh ada spasi, titik, dan tanda hubung)"
                />
              </label>
              <label>
                NIPP
                <input
                  value={nipp}
                  onChange={(event) => setNipp(event.target.value)}
                  required
                  minLength={5}
                  maxLength={12}
                  pattern="\d{5,12}"
                  title="NIPP harus berupa 5-12 digit angka"
                  inputMode="numeric"
                />
              </label>
              <label>
                Jabatan
                <input
                  value={jabatan}
                  onChange={(event) => setJabatan(event.target.value)}
                  required
                  minLength={2}
                  maxLength={120}
                />
              </label>
              <label>
                Business Area
                <input value={statement.businessArea} readOnly disabled />
              </label>
              <label>
                Tempat kedudukan
                <input
                  value={tempatKedudukan}
                  onChange={(event) => setTempatKedudukan(event.target.value)}
                  required
                  minLength={2}
                  maxLength={120}
                />
              </label>
            </div>
          </section>

          <section className="form-block">
            <div className="form-block-title">
              <span>2</span>
              <div>
                <strong>Alasan pernyataan</strong>
                <p>Minimal 10 karakter, maksimal 5.000 karakter.</p>
              </div>
            </div>
            <label className="statement-reason" htmlFor="alasan">
              Alasan pernyataan
              <textarea
                id="alasan"
                maxLength={5000}
                minLength={10}
                onChange={(event) => setAlasan(event.target.value)}
                placeholder="Jelaskan alasan detail pernyataan ini..."
                required
                rows={7}
                value={alasan}
              />
              <small>{alasan.length.toLocaleString("id-ID")} / 5.000 karakter</small>
            </label>
          </section>

          <section className="form-block">
            <div className="form-block-title">
              <span>3</span>
              <div>
                <strong>Tanda tangan</strong>
                <p>
                  Gambar ulang tanda tangan, atau simpan tanpa mengubah tanda
                  tangan sebelumnya.
                </p>
              </div>
            </div>
            <div className="edit-signature">
              <SignatureCanvas
                ref={sigCanvas}
                canvasProps={{
                  width: 320,
                  height: 120,
                  className: "signature-canvas",
                }}
              />
              <button
                type="button"
                className="ghost-button"
                onClick={() => sigCanvas.current?.clear()}>
                <Icon name="close" size={15} />
                Bersihkan
              </button>
            </div>
          </section>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <div className="form-actions">
            <Link href={`/statements/${statement.id}`}>Batal</Link>
            <button className="primary-button" disabled={saving} type="submit">
              {saving ? "Menyimpan..." : "Simpan perubahan"}
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
