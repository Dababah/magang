"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";

type Role = "PEKERJA" | "ATASAN" | "ADMIN_TI" | "SUPER_ADMIN";

type BusinessAreaOption = {
  id: number;
  nama: string;
  aktif: boolean;
};

type EmployeeRecord = {
  id: number;
  nipp: string;
  namaLengkap: string;
  jabatan: string;
  tempatKedudukan: string;
  businessAreaId: number;
  atasanId: number | null;
  aktif: boolean;
  businessArea: BusinessAreaOption;
  atasan: { id: number; namaLengkap: string } | null;
  user: {
    id: number;
    role: Role;
    aktif: boolean;
    email: string | null;
  } | null;
};

type FormValues = {
  namaLengkap: string;
  nipp: string;
  jabatan: string;
  tempatKedudukan: string;
  businessAreaId: string;
  atasanId: string;
  role: Role;
  email: string;
  password: string;
};

const roles: { value: Role; label: string }[] = [
  { value: "PEKERJA", label: "Pekerja" },
  { value: "ATASAN", label: "Atasan" },
  { value: "ADMIN_TI", label: "Admin TI" },
  { value: "SUPER_ADMIN", label: "Super Admin" },
];

function createInitialValues(
  employee: EmployeeRecord | null,
  businessAreas: BusinessAreaOption[],
): FormValues {
  return {
    namaLengkap: employee?.namaLengkap ?? "",
    nipp: employee?.nipp ?? "",
    jabatan: employee?.jabatan ?? "",
    tempatKedudukan: employee?.tempatKedudukan ?? "",
    businessAreaId: String(
      employee?.businessAreaId ??
        businessAreas.find((area) => area.aktif)?.id ??
        "",
    ),
    atasanId: employee?.atasanId ? String(employee.atasanId) : "",
    role: employee?.user?.role ?? "PEKERJA",
    email: employee?.user?.email ?? "",
    password: "",
  };
}

function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  loading,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  loading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    document.body.style.overflow = "hidden";
    cancelButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = "";
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [open]);

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
      if (event.key !== "Tab") return;

      const focusable = document.querySelectorAll<HTMLButtonElement>(
        ".admin-confirm-button:not(:disabled)",
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
  }

  if (!open) return null;

  function handleBackdropClick(event: ReactMouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget && !loading) onCancel();
  }

  return (
    <div
      className="admin-confirm-overlay"
      onClick={handleBackdropClick}
      onKeyDown={handleKeyDown}
      role="presentation">
      <div
        className="admin-confirm-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-confirm-title"
        aria-describedby="admin-confirm-description">
        <div className="admin-confirm-header">
          <div
            className={`admin-confirm-icon ${
              title.toLowerCase().startsWith("nonaktifkan")
                ? "admin-confirm-icon-danger"
                : "admin-confirm-icon-success"
            }`}
            aria-hidden="true">
            {title.toLowerCase().startsWith("nonaktifkan") ? "!" : "✓"}
          </div>
          <div>
            <h2 id="admin-confirm-title">{title}</h2>
            <p id="admin-confirm-description">{description}</p>
          </div>
        </div>
        <div className="admin-confirm-actions">
          <button
            ref={cancelButtonRef}
            type="button"
            className="admin-confirm-button admin-confirm-cancel"
            onClick={onCancel}
            disabled={loading}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className="admin-confirm-button admin-confirm-primary"
            onClick={onConfirm}
            disabled={loading}>
            {loading ? "Memproses..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function EmployeeForm({
  employee,
  employees,
  businessAreas,
  onCancel,
  onSaved,
}: {
  employee: EmployeeRecord | null;
  employees: EmployeeRecord[];
  businessAreas: BusinessAreaOption[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [values, setValues] = useState(() =>
    createInitialValues(employee, businessAreas),
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const supervisors = employees.filter(
    (candidate) =>
      candidate.id !== employee?.id &&
      candidate.aktif &&
      candidate.user?.aktif &&
      ["ATASAN", "SUPER_ADMIN"].includes(candidate.user.role),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError("");
    setSaving(true);

    const payload = {
      namaLengkap: values.namaLengkap,
      nipp: values.nipp,
      jabatan: values.jabatan,
      tempatKedudukan: values.tempatKedudukan,
      businessAreaId: Number(values.businessAreaId),
      atasanId: values.atasanId ? Number(values.atasanId) : null,
      account: {
        role: values.role,
        email: values.email.trim() || null,
        ...(values.password ? { password: values.password } : {}),
      },
    };

    try {
      const response = await fetch(
        employee
          ? `/api/admin/employees/${employee.id}`
          : "/api/admin/employees",
        {
          method: employee ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Data pegawai gagal disimpan.");
      }
      onSaved();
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

  const inputClass =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";
  const labelClass = "grid gap-1 text-sm font-medium text-slate-700";

  return (
    <section className="data-panel p-5">
      <h2 className="mb-4 text-lg font-semibold text-slate-900">
        {employee ? "Edit pegawai dan akun" : "Tambah pegawai dan akun"}
      </h2>
      <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
        <label className={labelClass} htmlFor="admin-employee-name">
          Nama lengkap
          <input
            autoComplete="name"
            className={inputClass}
            id="admin-employee-name"
            maxLength={120}
            minLength={3}
            onChange={(event) =>
              setValues({ ...values, namaLengkap: event.target.value })
            }
            pattern="(?:[A-Za-zÀ-ÿ'.\s]|-)+"
            required
            value={values.namaLengkap}
          />
        </label>
        <label className={labelClass} htmlFor="admin-employee-nipp">
          NIPP
          <input
            autoComplete="off"
            className={inputClass}
            id="admin-employee-nipp"
            inputMode="numeric"
            maxLength={12}
            minLength={5}
            onChange={(event) =>
              setValues({ ...values, nipp: event.target.value })
            }
            pattern="[0-9]{5,12}"
            required
            value={values.nipp}
          />
        </label>
        <label className={labelClass} htmlFor="admin-employee-title">
          Jabatan
          <input
            className={inputClass}
            id="admin-employee-title"
            maxLength={150}
            minLength={2}
            onChange={(event) =>
              setValues({ ...values, jabatan: event.target.value })
            }
            required
            value={values.jabatan}
          />
        </label>
        <label className={labelClass} htmlFor="admin-employee-location">
          Tempat kedudukan
          <input
            className={inputClass}
            id="admin-employee-location"
            maxLength={150}
            minLength={2}
            onChange={(event) =>
              setValues({ ...values, tempatKedudukan: event.target.value })
            }
            required
            value={values.tempatKedudukan}
          />
        </label>
        <label className={labelClass} htmlFor="admin-employee-area">
          Area kerja
          <select
            className={inputClass}
            id="admin-employee-area"
            onChange={(event) =>
              setValues({ ...values, businessAreaId: event.target.value })
            }
            required
            value={values.businessAreaId}>
            <option value="" disabled>
              Pilih area kerja
            </option>
            {businessAreas.map((area) => (
              <option
                disabled={
                  !area.aktif && values.businessAreaId !== String(area.id)
                }
                key={area.id}
                value={area.id}>
                {area.nama}
                {!area.aktif ? " (nonaktif)" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass} htmlFor="admin-employee-manager">
          Atasan langsung
          <select
            className={inputClass}
            id="admin-employee-manager"
            onChange={(event) =>
              setValues({ ...values, atasanId: event.target.value })
            }
            value={values.atasanId}>
            <option value="">Tanpa atasan</option>
            {supervisors.map((supervisor) => (
              <option key={supervisor.id} value={supervisor.id}>
                {supervisor.namaLengkap} · {supervisor.nipp}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass} htmlFor="admin-account-role">
          Role akun
          <select
            className={inputClass}
            id="admin-account-role"
            onChange={(event) => {
              const role = roles.find(
                (option) => option.value === event.target.value,
              );
              if (role) setValues({ ...values, role: role.value });
            }}
            value={values.role}>
            {roles.map((role) => (
              <option key={role.value} value={role.value}>
                {role.label}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass} htmlFor="admin-account-email">
          Email (opsional)
          <input
            autoComplete="email"
            className={inputClass}
            id="admin-account-email"
            maxLength={190}
            onChange={(event) =>
              setValues({ ...values, email: event.target.value })
            }
            type="email"
            value={values.email}
          />
        </label>
        <label className={labelClass} htmlFor="admin-account-password">
          {employee?.user ? "Password baru (opsional)" : "Password awal"}
          <input
            autoComplete="new-password"
            className={inputClass}
            id="admin-account-password"
            maxLength={128}
            minLength={12}
            onChange={(event) =>
              setValues({ ...values, password: event.target.value })
            }
            required={!employee?.user}
            type="password"
            value={values.password}
          />
          <span className="text-xs font-normal text-slate-500">
            Minimal 12 karakter. Kosongkan saat edit jika tidak ingin mengganti
            password.
          </span>
        </label>
        {error && (
          <p className="form-error md:col-span-2" role="alert">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2 md:col-span-2">
          <button
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            onClick={onCancel}
            type="button">
            Batal
          </button>
          <button
            className="primary-button"
            disabled={saving}
            type="submit">
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </form>
    </section>
  );
}

export function AdminEmployeeManager({
  employees,
  businessAreas,
  currentEmployeeId,
}: {
  employees: EmployeeRecord[];
  businessAreas: BusinessAreaOption[];
  currentEmployeeId: number;
}) {
  const router = useRouter();
  const [editor, setEditor] = useState<"create" | EmployeeRecord | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    employee: EmployeeRecord;
    active: boolean;
  } | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || !confirmDialog) return;
      event.preventDefault();
      setConfirmDialog(null);
    }

    document.addEventListener("keydown", handleKeyDown, { capture: true });
    return () =>
      document.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [confirmDialog]);

  async function runSetActive(employee: EmployeeRecord, active: boolean) {
    setError("");
    setMessage("");
    setUpdatingId(employee.id);
    try {
      const response = await fetch(`/api/admin/employees/${employee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set-active", active }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Status akun gagal diperbarui.");
      }
      setMessage(
        active
          ? `Akun ${employee.namaLengkap} diaktifkan.`
          : `Akun ${employee.namaLengkap} dinonaktifkan.`,
      );
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Terjadi kesalahan. Silakan coba lagi.",
      );
    } finally {
      setUpdatingId(null);
    }
  }

  function startCreate() {
    setError("");
    setMessage("");
    setEditor("create");
  }

  function startEdit(employee: EmployeeRecord) {
    setError("");
    setMessage("");
    setEditor(employee);
  }

  function finishEditing() {
    setEditor(null);
    setMessage("Data pegawai dan akun berhasil disimpan.");
    router.refresh();
  }

  return (
    <div className="grid gap-5">
      <ConfirmDialog
        open={confirmDialog !== null}
        title={
          confirmDialog?.active
            ? "Aktifkan akun?"
            : "Nonaktifkan akses akun?"
        }
        description={
          confirmDialog?.active
            ? `Akun ${confirmDialog.employee.namaLengkap} akan diaktifkan. Data dan riwayat tetap disimpan.`
            : `Akun ${confirmDialog?.employee?.namaLengkap ?? ""} akan dinonaktifkan. Data dan riwayat tetap disimpan.`
        }
        confirmLabel={
          confirmDialog?.active
            ? "Ya, aktifkan"
            : "Ya, nonaktifkan"
        }
        cancelLabel="Batal"
        loading={
          Boolean(confirmDialog) &&
          updatingId === confirmDialog?.employee?.id
        }
        onConfirm={() => {
          if (!confirmDialog) return;
          const target = confirmDialog.employee;
          const nextActive = confirmDialog.active;
          setConfirmDialog(null);
          void runSetActive(target, nextActive);
        }}
        onCancel={() => setConfirmDialog(null)}
      />
      {editor && (
        <EmployeeForm
          key={editor === "create" ? "create" : editor.id}
          employee={editor === "create" ? null : editor}
          employees={employees}
          businessAreas={businessAreas}
          onCancel={() => setEditor(null)}
          onSaved={finishEditing}
        />
      )}
      {message && (
        <p
          className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800"
          role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <section className="data-panel">
        <div className="data-panel-top">
          <strong>{employees.length} pegawai terdaftar</strong>
          <button className="primary-button" onClick={startCreate} type="button">
            Tambah akun
          </button>
        </div>
        <div className="statement-table-wrap">
          <table className="statement-table">
            <thead>
              <tr>
                <th>NAMA / NIPP</th>
                <th>JABATAN</th>
                <th>AREA</th>
                <th>ATASAN</th>
                <th>AKUN</th>
                <th>STATUS</th>
                <th>AKSI</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((employee) => (
                <tr key={employee.id}>
                  <td>
                    <strong>{employee.namaLengkap}</strong>
                    <small className="admin-subtext">{employee.nipp}</small>
                  </td>
                  <td>{employee.jabatan}</td>
                  <td>{employee.businessArea.nama}</td>
                  <td>{employee.atasan?.namaLengkap ?? "-"}</td>
                  <td>
                    {employee.user
                      ? employee.user.role.replaceAll("_", " ")
                      : "Belum ada akun"}
                  </td>
                  <td>
                    {!employee.aktif
                      ? "Pegawai nonaktif"
                      : employee.user?.aktif
                        ? "Aktif"
                        : employee.user
                          ? "Akun nonaktif"
                          : "Belum ada akun"}
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-2">
                      <button
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700"
                        onClick={() => startEdit(employee)}
                        type="button">
                        Edit
                      </button>
                      {employee.user && (
                        <button
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-50"
                          disabled={
                            updatingId === employee.id ||
                            employee.id === currentEmployeeId
                          }
                          onClick={() => {
                            const nextActive = !(
                              employee.aktif && employee.user?.aktif
                            );
                            if (nextActive) {
                              void runSetActive(employee, nextActive);
                              return;
                            }
                            setConfirmDialog({ employee, active: nextActive });
                          }}
                          type="button">
                          {updatingId === employee.id
                            ? "Memproses..."
                            : employee.aktif && employee.user.aktif
                              ? "Nonaktifkan"
                              : "Aktifkan"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {employees.length === 0 && (
                <tr>
                  <td className="empty-table" colSpan={7}>
                    Belum ada data pegawai.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="px-5 pb-4 text-xs text-slate-500">
          Akun dinonaktifkan, bukan dihapus permanen, agar riwayat persetujuan
          dan audit tetap utuh.
        </p>
      </section>
    </div>
  );
}
