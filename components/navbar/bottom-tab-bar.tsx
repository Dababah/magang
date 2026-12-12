"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";

type BottomTabBarProps = {
  pathname: string;
  role: string;
  onOpenSearch: () => void;
};

function isActive(href: string, pathname: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function BottomTabBar({ pathname, role, onOpenSearch }: BottomTabBarProps) {
  const items = [
    { href: "/", label: "Beranda", icon: "grid" },
    ...(role === "PEKERJA"
      ? [{ href: "/statements", label: "Pernyataan Saya", icon: "file" }]
      : [{ href: "/statements", label: "Kelola Pernyataan", icon: "file" }]),
    ...(role !== "PEKERJA"
      ? [{ href: "/approvals", label: "Persetujuan", icon: "check" }]
      : []),
    { href: "/archive", label: "Daftar Arsip", icon: "archive" },
  ];

  return (
    <nav
      className="bottom-tab-bar flex md:hidden bg-white/80 backdrop-blur-md border border-gray-200/60 shadow-lg rounded-full px-2 py-1.5"
      aria-label="Navigasi utama"
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`bottom-tab-item${isActive(item.href, pathname) ? " active" : ""}`}
          aria-current={isActive(item.href, pathname) ? "page" : undefined}
          title={item.label}
        >
          <Icon name={item.icon} size={20} />
          <span className="bottom-tab-label">
            {item.href === "/statements"
              ? "Pernyataan"
              : item.href === "/approvals"
                ? role === "ADMIN_TI"
                  ? "Verifikasi TI"
                  : "Setuju"
                : item.href === "/archive"
                  ? "Arsip"
                  : item.label}
          </span>
        </Link>
      ))}
      <button
        type="button"
        onClick={onOpenSearch}
        className="bottom-tab-search"
        aria-label="Cari halaman (Ctrl+K)"
        title="Cari (Ctrl+K)"
      >
        <Icon name="search" size={20} />
        <span className="bottom-tab-label">Cari</span>
      </button>
    </nav>
  );
}