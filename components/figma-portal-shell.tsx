"use client";

import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Icon } from "@/components/icon";
import { BottomTabBar } from "@/components/navbar/bottom-tab-bar";
import { CommandPalette } from "@/components/navbar/command-palette";
import { FloatingPillNav } from "@/components/navbar/floating-pill";

gsap.registerPlugin(ScrollTrigger);

type PortalShellProps = {
  children: ReactNode;
  employee: { namaLengkap: string; nipp: string; businessArea: string };
  role: string;
  pendingCount: number;
};

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function FigmaPortalShell({
  children,
  employee,
  role,
  pendingCount,
}: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const closeCommandPalette = useCallback(
    () => setCommandPaletteOpen(false),
    [],
  );

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({ autoRaf: false });
    const updateScrollTrigger = () => ScrollTrigger.update();
    const updateLenis = (time: number) => lenis.raf(time * 1000);

    lenis.on("scroll", updateScrollTrigger);
    gsap.ticker.add(updateLenis);

    return () => {
      gsap.ticker.remove(updateLenis);
      lenis.off("scroll", updateScrollTrigger);
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandPaletteOpen((open) => !open);
      }
      if (event.key === "Escape") setMobileSidebarOpen(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const items = [
    { href: "/", label: "Ringkasan", icon: "grid" },
    {
      href: "/statements",
      label: role === "PEKERJA" ? "Pernyataan Saya" : "Kelola Pernyataan",
      icon: "file",
    },
    ...(role !== "PEKERJA"
      ? [{ href: "/approvals", label: role === "ADMIN_TI" ? "Verifikasi TI" : "Persetujuan", icon: "check" }]
      : []),
    { href: "/archive", label: "Daftar Arsip", icon: "archive" },
    ...(role === "SUPER_ADMIN"
      ? [
          { href: "/admin/employees", label: "Data Pegawai", icon: "file" },
          { href: "/admin/audit", label: "Audit Aktivitas", icon: "archive" },
        ]
      : []),
  ];
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  async function logout() {
    setMobileSidebarOpen(false);
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (!response.ok) {
      throw new Error("Gagal keluar dari portal.");
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <div
      className={`portal-shell${sidebarCollapsed ? " sidebar-is-collapsed" : ""}${mobileSidebarOpen ? " mobile-sidebar-open" : ""}`}
    >
      {mobileSidebarOpen && (
        <button
          className="sidebar-backdrop"
          onClick={() => setMobileSidebarOpen(false)}
          aria-label="Tutup menu navigasi"
          type="button"
        />
      )}
      <aside className="sidebar" id="portal-sidebar" aria-label="Menu utama">
        <div className="sidebar-header">
          <Link className="brand brand-light" href="/" aria-label="Portal Pernyataan KAI">
            <Image
              src="/assets/kai-logo-official.png"
              alt=""
              width={74}
              height={38}
              priority
            />
            <span>
              <strong>PORTAL</strong> PERNYATAAN
            </span>
          </Link>
          <button
            className="sidebar-collapse-toggle"
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            aria-label={sidebarCollapsed ? "Buka sidebar" : "Ciutkan sidebar"}
            title={sidebarCollapsed ? "Buka sidebar" : "Ciutkan sidebar"}
            type="button"
          >
            <Icon name="chevron" size={17} />
          </button>
        </div>
        <nav className="sidebar-links" aria-label="Navigasi portal">
          <span className="nav-label">MENU UTAMA</span>
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={isActive(item.href) ? "active" : ""}
              aria-current={isActive(item.href) ? "page" : undefined}
              title={item.label}
              onClick={() => setMobileSidebarOpen(false)}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
              {role !== "PEKERJA" &&
                ["/statements", "/approvals"].includes(item.href) &&
                pendingCount > 0 && <b>{pendingCount}</b>}
            </Link>
          ))}
        </nav>
        <div className="sidebar-user">
          <div className="avatar">{initials(employee.namaLengkap)}</div>
          <div>
            <strong>{employee.namaLengkap}</strong>
            <span>{role.replaceAll("_", " ")}</span>
            <small>NIPP {employee.nipp}</small>
          </div>
          <button onClick={logout} title="Keluar" aria-label="Keluar" type="button">
            <Icon name="logout" size={18} />
          </button>
        </div>
      </aside>
      <div className="portal-main">
        <header className="topbar">
          <button
            className="sidebar-mobile-toggle"
            onClick={() => setMobileSidebarOpen((open) => !open)}
            aria-label={mobileSidebarOpen ? "Tutup menu" : "Buka menu"}
            aria-expanded={mobileSidebarOpen}
            aria-controls="portal-sidebar"
            type="button"
          >
            <Icon name={mobileSidebarOpen ? "close" : "menu"} size={20} />
          </button>
          <Link className="portal-header-brand" href="/" aria-label="Portal Pernyataan KAI">
            <span className="portal-header-mark">
              <Icon name="grid" size={19} />
            </span>
            <span>
              <strong>PORTAL</strong>
              <small>PERNYATAAN KAI</small>
            </span>
          </Link>
          <form className="topbar-search" action="/statements">
            <Icon name="search" size={18} />
            <input
              name="search"
              placeholder="Cari nomor pernyataan..."
              aria-label="Cari nomor pernyataan"
            />
          </form>
          <div className="topbar-right">
            <div className="location">
              <span>AREA KERJA</span>
              <strong>{employee.businessArea}</strong>
            </div>
            {role !== "PEKERJA" && (
              <Link
                className="notification"
                href="/approvals"
                aria-label={`Kotak ${role === "ADMIN_TI" ? "verifikasi TI" : "persetujuan"}, ${pendingCount} menunggu`}
              >
                <Icon name="bell" size={20} />
                {pendingCount > 0 && <i />}
              </Link>
            )}
            <div className="top-avatar" title={employee.namaLengkap}>
              {initials(employee.namaLengkap)}
            </div>
            <button
              className="portal-logout"
              onClick={logout}
              title="Keluar"
              aria-label="Keluar"
              type="button"
            >
              <Icon name="logout" size={18} />
            </button>
          </div>
        </header>
        <main className="page-content">
          {children}
          <footer className="portal-footer">
            <span>© PT Kereta Api Indonesia (Persero)</span>
            <span>Portal Pernyataan · Internal Use Only</span>
          </footer>
        </main>
      </div>
      <FloatingPillNav
        onOpenSearch={() => setCommandPaletteOpen(true)}
      />
      <BottomTabBar
        pathname={pathname}
        role={role}
        onOpenSearch={() => setCommandPaletteOpen(true)}
      />
      <CommandPalette
        open={commandPaletteOpen}
        role={role}
        onClose={closeCommandPalette}
      />
    </div>
  );
}
