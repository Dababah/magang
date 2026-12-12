"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";

type CommandPaletteProps = {
  open: boolean;
  role: string;
  onClose: () => void;
};

const SEARCH_ITEMS = [
  { href: "/", label: "Beranda" },
  { href: "/statements", label: "Pernyataan Saya" },
  { href: "/archive", label: "Daftar Arsip" },
  { href: "/statements/new", label: "Buat Pernyataan" },
  { href: "/approvals", label: "Persetujuan", roles: ["ATASAN", "ADMIN_TI", "SUPER_ADMIN"] },
  { href: "/admin/employees", label: "Data Pegawai", roles: ["SUPER_ADMIN"] },
  { href: "/admin/audit", label: "Audit Aktivitas", roles: ["SUPER_ADMIN"] },
];

export function CommandPalette({ open, role, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setQuery("");
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, open]);

  if (!open) {
    return null;
  }

  const lower = query.toLowerCase();
  const filtered = SEARCH_ITEMS.filter((item) => {
    const roles = "roles" in item ? item.roles : undefined;
    return (
      (!roles || roles.includes(role)) &&
      (item.label.toLowerCase().includes(lower) || item.href.includes(lower))
    );
  });

  return (
    <div
      className="command-palette-overlay open"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Cari halaman"
    >
      <div
        className="command-palette-panel"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="command-palette-header">
          <span>Cari halaman atau pernyataan</span>
          <button
            onClick={onClose}
            aria-label="Tutup"
            type="button">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="command-palette-search">
          <Icon name="search" size={18} />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                const match = filtered[0];
                if (match) {
                  router.push(match.href);
                  setQuery("");
                  onClose();
                }
              }
            }}
            placeholder="Tulis nama halaman atau pernyataan..."
            aria-label="Cari halaman atau pernyataan"
            autoFocus
          />
        </div>
        {filtered.length > 0 ? (
          <div className="command-palette-results">
            {filtered.map((item) => (
              <button
                key={item.href}
                type="button"
                onClick={() => {
                  router.push(item.href);
                  setQuery("");
                  onClose();
                }}>
                <Icon name="check" size={14} />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="command-palette-empty">Tidak ada hasil</p>
        )}
      </div>
    </div>
  );
}