"use client";

import Link from "next/link";
import Image from "next/image";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import SignatureCanvas from "react-signature-canvas";
import { getStatementTerms } from "@/lib/statement-terms";

const DEFAULT_WORK_AREA = "Daop 6 Yogyakarta";
const CUSTOM_WORK_AREA = "__CUSTOM__";
const WORK_AREA_GROUPS = [
  { label: "Kantor Pusat", options: ["Kantor Pusat Bandung"] },
  {
    label: "Daop (Daerah Operasi)",
    options: [
      "Daop 1 Jakarta",
      "Daop 2 Bandung",
      "Daop 3 Cirebon",
      "Daop 4 Semarang",
      "Daop 5 Purwokerto",
      DEFAULT_WORK_AREA,
      "Daop 7 Madiun",
      "Daop 8 Surabaya",
      "Daop 9 Jember",
    ],
  },
  {
    label: "Divre (Divisi Regional)",
    options: [
      "Divre I Sumatera Utara (Medan)",
      "Divre II Sumatera Barat (Padang)",
      "Divre III Palembang",
      "Divre IV Tanjungkarang (Lampung)",
    ],
  },
  {
    label: "Balai Yasa",
    options: [
      "Balai Yasa Manggarai",
      "Balai Yasa Yogyakarta",
      "Balai Yasa Tegal",
      "Balai Yasa Surabaya Gubeng",
      "Balai Yasa Lahat",
      "Balai Yasa Pulubrayan",
    ],
  },
] as const;
const KNOWN_WORK_AREAS = new Set<string>(
  WORK_AREA_GROUPS.flatMap((group) => group.options),
);

function parseStatementTerms(text: string) {
  const entries: { marker: string; content: string }[] = [];

  for (const line of text.trim().split(/\r?\n/)) {
    const match = line.match(/^[ \t]*([a-d])\.\s*(.*)$/i);
    if (match) {
      entries.push({
        marker: `${match[1].toLowerCase()}.`,
        content: match[2].trim(),
      });
    } else if (line.trim()) {
      const previous = entries[entries.length - 1];
      if (previous) previous.content += ` ${line.trim()}`;
      else entries.push({ marker: "", content: line.trim() });
    }
  }

  return entries;
}

type EmployeeSnapshot = {
  namaLengkap: string;
  nipp: string;
  jabatan: string;
  tempatKedudukan: string;
  businessArea: string;
};

type FormVersion = {
  id: number;
  nomorDokumen: string;
  versi: string;
  tanggalTerbit: string;
  teksKetentuan: string;
};

export function NewStatementForm({
  employee,
  formVersion,
  unavailable,
  formattedToday,
  statementDate,
}: {
  employee: EmployeeSnapshot | null;
  formVersion: FormVersion | null;
  unavailable: boolean;
  formattedToday: string;
  statementDate: string;
}) {
  const router = useRouter();
  const [alasan, setAlasan] = useState("");
  const [namaLengkap, setNamaLengkap] = useState(employee?.namaLengkap ?? "");
  const [nipp, setNipp] = useState(employee?.nipp ?? "");
  const [jabatan, setJabatan] = useState(employee?.jabatan ?? "");
  const masterTempatKedudukan = employee?.tempatKedudukan.trim() ?? "";
  const employeeBusinessArea = employee?.businessArea.trim() ?? "";
  const initialWorkArea =
    masterTempatKedudukan && KNOWN_WORK_AREAS.has(masterTempatKedudukan)
      ? masterTempatKedudukan
      : masterTempatKedudukan
        ? CUSTOM_WORK_AREA
        : employeeBusinessArea && KNOWN_WORK_AREAS.has(employeeBusinessArea)
          ? employeeBusinessArea
          : DEFAULT_WORK_AREA;
  const [selectedWorkArea, setSelectedWorkArea] = useState(initialWorkArea);
  const [customWorkArea, setCustomWorkArea] = useState(
    masterTempatKedudukan && !KNOWN_WORK_AREAS.has(masterTempatKedudukan)
      ? masterTempatKedudukan
      : "",
  );
  const [tempatKedudukan, setTempatKedudukan] = useState(
    masterTempatKedudukan ||
      (initialWorkArea === CUSTOM_WORK_AREA ? customWorkArea : initialWorkArea),
  );
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingStatement, setCheckingStatement] = useState(false);
  const [statementId, setStatementId] = useState<number | null>(null);
  const [statementNoRef, setStatementNoRef] = useState<string | null>(null);
  const sigCanvas = useRef<SignatureCanvas>(null);
  const identityFields = [
    {
      id: "namaLengkap",
      label: "Nama Lengkap",
      value: namaLengkap,
      minLength: 3,
      maxLength: 120,
      pattern: "(?:[A-Za-zÀ-ÿ'.\\s]|-)+",
      title: "Nama hanya boleh berisi huruf, spasi, titik, apostrof, atau tanda hubung",
    },
    {
      id: "nipp",
      label: "NIPP",
      value: nipp,
      minLength: 5,
      maxLength: 12,
      pattern: "[0-9]{5,12}",
      inputMode: "numeric" as const,
      title: "NIPP harus berupa 5-12 digit angka",
    },
    {
      id: "jabatan",
      label: "Jabatan",
      value: jabatan,
      minLength: 2,
      maxLength: 120,
    },
  ];

  const isCustomWorkArea = selectedWorkArea === CUSTOM_WORK_AREA;
  const isDefaultWorkArea =
    selectedWorkArea === DEFAULT_WORK_AREA &&
    !masterTempatKedudukan &&
    !employeeBusinessArea;
  const workAreaBadge = isCustomWorkArea
    ? "Custom"
    : isDefaultWorkArea
      ? `Default: ${DEFAULT_WORK_AREA}`
      : "Wilayah pilihan";

  const termsText = getStatementTerms(formVersion?.teksKetentuan);
  const statementTerms = parseStatementTerms(termsText);

  async function handleCreateAnother() {
    if (statementId === null || checkingStatement) return;
    setCheckingStatement(true);
    setError("");
    try {
      const response = await fetch(`/api/statements/${statementId}`, {
        cache: "no-store",
      });
      const result = await response.json().catch(() => ({}));

      if (response.status === 404) {
        setStatementId(null);
        setStatementNoRef(null);
        setAlasan("");
        setSelectedWorkArea(initialWorkArea);
        setCustomWorkArea(
          masterTempatKedudukan && !KNOWN_WORK_AREAS.has(masterTempatKedudukan)
            ? masterTempatKedudukan
            : "",
        );
        setTempatKedudukan(
          masterTempatKedudukan ||
            (initialWorkArea === CUSTOM_WORK_AREA ? "" : initialWorkArea),
        );
        setError("");
        return;
      }

      if (!response.ok) {
        throw new Error(
          result.error ?? "Status pengajuan sebelumnya belum dapat diperiksa.",
        );
      }

      setError(
        `Pengajuan ${statementNoRef ?? "sebelumnya"} masih tercatat. Periksa statusnya sebelum membuat pengajuan lain.`,
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Status pengajuan belum dapat diperiksa. Silakan coba lagi.",
      );
    } finally {
      setCheckingStatement(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || statementId !== null) return;
    setError("");
    const signature = sigCanvas.current;
    if (!signature || signature.isEmpty()) {
      setError("Tanda tangan wajib diisi.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/statements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alasan,
          formVersionId: formVersion?.id,
          tempatKedudukan:
            tempatKedudukan.trim() ||
            masterTempatKedudukan ||
            employeeBusinessArea ||
            DEFAULT_WORK_AREA,
          tandaTanganBase64: signature.toDataURL(),
        }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error ?? "Pengajuan belum dapat dikirim.");

      if (
        typeof result.data?.id !== "number" ||
        typeof result.data?.noRef !== "string"
      ) {
        throw new Error("Nomor referensi pengajuan tidak berhasil dibuat.");
      }

      // Set the statement ID to show success state
      setStatementId(result.data.id);
      setStatementNoRef(result.data.noRef);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Terjadi kesalahan. Silakan coba lagi.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="new-statement-page">
      <header className="new-statement-topbar">
        <Link className="new-statement-brand" href="/">
          <Image
            src="/assets/kai-logo-official.png"
            alt="KAI"
            width={100}
            height={50}
            priority
          />
        </Link>
        <Link className="new-statement-back" href="/statements">
          Kembali ke pernyataan
        </Link>
      </header>

      <div className="new-statement-content">
        <nav className="new-statement-breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Ringkasan</Link>
          <span aria-hidden="true">/</span>
          <Link href="/statements">Pernyataan saya</Link>
          <span aria-hidden="true">/</span>
          <strong>Pengajuan baru</strong>
        </nav>
        <div className="new-statement-heading">
          <h1>Buat pernyataan</h1>
          <p>Periksa data dan isi formulir sesuai dokumen yang akan diterbitkan.</p>
        </div>

        {unavailable || !employee || !formVersion ? (
          <section className="new-statement-unavailable">
            <h2>Pengajuan belum dapat dibuat</h2>
            <p>
              Data pekerja, wilayah aktif, atau formulir aktif belum tersedia.
              Hubungi administrator wilayah untuk pemeriksaan data.
            </p>
            <Link href="/statements">Kembali ke pernyataan</Link>
          </section>
        ) : (
          <>
            {statementId === null && (
              <form className="new-statement-form" onSubmit={handleSubmit}>
                <article className="statement-paper" aria-label="Pratinjau surat pernyataan">
                  <header className="statement-paper-header">
                    <div className="statement-paper-logo">
                      <Image
                        src="/assets/kai-logo-official.png"
                        alt="PT Kereta Api Indonesia (Persero)"
                        width={100}
                        height={45}
                      />
                      <span>TERBATAS</span>
                    </div>
                    <div className="statement-paper-title">
                      <strong>PT KERETA API INDONESIA</strong>
                      <strong>(PERSERO)</strong>
                      <span>SISTEM INFORMASI</span>
                      <strong>FORMULIR SURAT PERNYATAAN</strong>
                      <strong>PEKERJA</strong>
                    </div>
                    <div className="statement-paper-version">
                      {[
                        ["Nomor", formVersion.nomorDokumen],
                        ["Tanggal Terbit", formVersion.tanggalTerbit],
                        ["Versi", formVersion.versi],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <span>{label}</span>
                          <strong>{value}</strong>
                        </div>
                      ))}
                    </div>
                  </header>

                  <section className="statement-paper-metadata" aria-label="Data dokumen">
                    {[
                      ["No. Ref", "Terbit setelah pengajuan"],
                      ["Tanggal", formattedToday],
                      ["Business Area", employee.businessArea],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <span>{label}</span>
                        <strong>{value}</strong>
                      </div>
                    ))}
                  </section>

                  <div className="statement-paper-body">
                    <p className="statement-paper-date">
                      Pada hari ini, tanggal {statementDate}.
                    </p>
                    <p>Dengan ini, saya yang bertandatangan di bawah ini:</p>

                    <div className="statement-paper-identity">
                      {identityFields.map((field) => (
                        <div
                          className="statement-paper-identity-row"
                          key={field.id}>
                          <span>{field.label}</span>
                          <span aria-hidden="true">:</span>
                          <div
                            className={`statement-floating-field ${field.value ? "has-value" : ""}`}>
                            <input
                              id={field.id}
                              inputMode={"inputMode" in field ? field.inputMode : undefined}
                              maxLength={field.maxLength}
                              minLength={field.minLength}
                              pattern={"pattern" in field ? field.pattern : undefined}
                              placeholder=" "
                              required
                              title={field.title}
                              value={field.value}
                              onChange={(event) => {
                                if (field.id === "namaLengkap") setNamaLengkap(event.target.value);
                                if (field.id === "nipp") setNipp(event.target.value);
                                if (field.id === "jabatan") setJabatan(event.target.value);
                              }}
                            />
                            <label htmlFor={field.id}>{field.label}</label>
                          </div>
                        </div>
                      ))}
                      <div className="statement-paper-identity-row statement-paper-location-row">
                        <span>Lokasi</span>
                        <span aria-hidden="true">:</span>
                        <div className="statement-paper-work-area">
                          <select
                            id="tempatKedudukan"
                            aria-label="Wilayah kerja"
                            value={selectedWorkArea}
                            onChange={(event) => {
                              const value = event.target.value;
                              setSelectedWorkArea(value);
                              setTempatKedudukan(
                                value === CUSTOM_WORK_AREA
                                  ? customWorkArea || masterTempatKedudukan
                                  : value,
                              );
                            }}
                            required
                            title="Pilih wilayah kerja atau masukkan wilayah lainnya">
                            {WORK_AREA_GROUPS.map((group) => (
                              <optgroup label={group.label} key={group.label}>
                                {group.options.map((area) => (
                                  <option value={area} key={area}>
                                    {area}
                                  </option>
                                ))}
                              </optgroup>
                            ))}
                            {masterTempatKedudukan &&
                            !KNOWN_WORK_AREAS.has(masterTempatKedudukan) ? (
                              <optgroup label="Wilayah saat ini">
                                <option value={CUSTOM_WORK_AREA}>
                                  {masterTempatKedudukan}
                                </option>
                              </optgroup>
                            ) : null}
                            {employeeBusinessArea &&
                            !KNOWN_WORK_AREAS.has(employeeBusinessArea) &&
                            employeeBusinessArea !== masterTempatKedudukan ? (
                              <optgroup label="Business area master">
                                <option value={CUSTOM_WORK_AREA}>
                                  {employeeBusinessArea}
                                </option>
                              </optgroup>
                            ) : null}
                            <optgroup label="Lainnya">
                              <option value={CUSTOM_WORK_AREA}>
                                Custom / Wilayah Kerja Lainnya
                              </option>
                            </optgroup>
                          </select>

                          {isCustomWorkArea && (
                            <div
                              className={`statement-floating-field statement-floating-field--compact ${
                                customWorkArea ? "has-value" : ""
                              }`}>
                              <input
                                id="customTempatKedudukan"
                                minLength={2}
                                maxLength={120}
                                placeholder=" "
                                required
                                value={customWorkArea}
                                onChange={(event) => {
                                  setCustomWorkArea(event.target.value);
                                  setTempatKedudukan(event.target.value);
                                }}
                              />
                              <label htmlFor="customTempatKedudukan">
                                Wilayah kerja lainnya
                              </label>
                            </div>
                          )}

                          <div
                            className="statement-work-area-summary"
                            aria-live="polite">
                            <div>
                              <strong>
                                {tempatKedudukan || "Silakan pilih wilayah kerja"}
                              </strong>
                              <span
                                className={`statement-work-area-badge ${
                                  isCustomWorkArea
                                    ? "is-custom"
                                    : isDefaultWorkArea
                                      ? "is-default"
                                      : ""
                                }`}>
                                {workAreaBadge}
                              </span>
                            </div>
                            <small>
                              Business Area: {employee.businessArea} · Tanggal
                              surat: {formattedToday}
                            </small>
                          </div>
                        </div>
                      </div>
                    </div>

                    <p className="statement-paper-declaration">
                      menyatakan tidak bersedia dilaksanakan install/uninstall
                      perangkat lunak dan bersedia menanggung segala
                      konsekuensinya baik secara finansial maupun hukum sesuai
                      peraturan perundangan yang berlaku.
                    </p>

                    <div className="reason-input-group">
                      <div className="reason-input-label">
                        <label htmlFor="alasan">Alasan pernyataan</label>
                        <span className="reason-input-required">*</span>
                      </div>
                      <textarea
                        id="alasan"
                        className="reason-textarea"
                        maxLength={5000}
                        minLength={10}
                        onChange={(event) => setAlasan(event.target.value)}
                        placeholder=" "
                        required
                        rows={6}
                        value={alasan}
                      />
                      <div className="reason-meta">
                        <div className="reason-hint">
                          <span className="doc-icon" aria-hidden="true">📄</span>
                          <span>Alasan ini dicetak pada dokumen PDF.</span>
                        </div>
                        <span className={`reason-counter ${alasan.length > 4500 ? "warn" : ""}`}>
                          {alasan.length.toLocaleString("id-ID")} / 5.000 karakter
                        </span>
                      </div>
                    </div>

                    <p className="statement-paper-closing">
                      Demikian, surat pernyataan ini dibuat.
                    </p>
                    <p className="statement-paper-place">
                      {tempatKedudukan}, {formattedToday}
                    </p>

                    <div
                      className="statement-paper-signature"
                      aria-label="Tanda tangan pekerja">
                      <div aria-hidden="true" />
                      <div className="statement-paper-signature-worker">
                        <div className="statement-signature-title">
                          <strong>Pekerja</strong>
                          <button
                            type="button"
                            onClick={() => sigCanvas.current?.clear()}>
                            Hapus tanda tangan
                          </button>
                        </div>
                        <div className="statement-signature-pad">
                          <SignatureCanvas
                            ref={sigCanvas}
                            canvasProps={{
                              width: 280,
                              height: 65,
                              className: "signature-canvas",
                              "aria-label": "Area tanda tangan pekerja",
                            }}
                          />
                        </div>
                        <div>
                          <strong>{namaLengkap || "Nama lengkap"}</strong>
                          <span>NIPP</span>
                          <strong>{nipp || "NIPP"}</strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  <section className="statement-paper-terms">
                    <h2>Ketentuan Perusahaan dan Peraturan Perundang-undangan:</h2>
                    <div className="statement-paper-term-list">
                      {statementTerms.map((term, index) => (
                        <div
                          className="statement-paper-term"
                          key={`${term.marker}-${index}`}>
                          <span>{term.marker}</span>
                          <p>
                            {term.content
                              .split(/(DILARANG)/gi)
                              .map((part, partIndex) =>
                                part.toUpperCase() === "DILARANG" ? (
                                  <strong key={partIndex}>{part}</strong>
                                ) : (
                                  <span key={partIndex}>{part}</span>
                                ),
                              )}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                </article>

                {error && (
                  <p className="new-statement-error" role="alert">
                    {error}
                  </p>
                )}
                <div className="new-statement-actions">
                  <Link href="/statements">Batal</Link>
                  <button disabled={loading} type="submit">
                    {loading ? "Mengirim..." : "Kirim pernyataan"}
                  </button>
                </div>
              </form>
            )}

            {statementId !== null && (
              <section className="success-page">
                <header className="success-page-header">
                  <div className="success-page-eyebrow">Buat pernyataan</div>
                  <h1>Buat pernyataan</h1>
                  <p>Periksa data dan isi formulir sesuai dokumen yang akan diterbitkan.</p>
                </header>
                <div className="success-card">
                  <div className="success-check-circle" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </div>
                  <h2>Pernyataan berhasil dibuat</h2>
                  <p>Pengajuan telah dikirim untuk persetujuan dengan tanda tangan online.</p>
                  <div className="success-ref">
                    No. Ref: <strong className="tabular">{statementNoRef}</strong>
                  </div>
                  <div className="success-actions">
                    <button
                      className="success-btn"
                      disabled={checkingStatement}
                      type="button"
                      onClick={() => void handleCreateAnother()}>
                      {checkingStatement ? "Memeriksa status..." : "Buat pengajuan baru"}
                    </button>
                    <button
                      className="success-btn primary"
                      type="button"
                      onClick={() => {
                        router.push("/statements?success=1");
                        router.refresh();
                      }}>
                      Lihat pengajuan
                    </button>
                  </div>
                </div>
              </section>
            )}
          </>
        )}

        <footer className="new-statement-footer">
          PT Kereta Api Indonesia (Persero) · Portal Pernyataan
        </footer>
      </div>
    </div>
  );
}
