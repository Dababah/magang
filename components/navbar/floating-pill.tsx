"use client";

import { Icon } from "@/components/icon";

type FloatingPillNavProps = {
  onOpenSearch: () => void;
};

export function FloatingPillNav({ onOpenSearch }: FloatingPillNavProps) {
  return (
    <div className="floating-pill-nav">
      <button
        type="button"
        onClick={onOpenSearch}
        className="floating-pill-search-button"
        aria-label="Cari halaman, Ctrl+K atau Command+K"
        title="Cari halaman (Ctrl+K / ⌘K)"
      >
        <Icon name="search" size={18} />
        <span>Cari halaman</span>
        <kbd>Ctrl/⌘ K</kbd>
      </button>
    </div>
  );
}
