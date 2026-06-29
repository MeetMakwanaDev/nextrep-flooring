"use client";

import Link from "next/link";
import type { RefObject } from "react";
import type { PortalRole } from "@/lib/portal-role";

export type AppShellQuickAddItem = {
  href: string;
  label: string;
  minRole?: PortalRole;
};

export const appShellQuickAddItems: AppShellQuickAddItem[] = [
  { href: "/sales?newLead=1", label: "New Lead", minRole: "office_staff" },
  { href: "/sales?newQuote=1", label: "New Quote", minRole: "office_staff" },
  { href: "/customers/new", label: "New Customer", minRole: "office_staff" },
  { href: "/jobs/new", label: "New Job", minRole: "office_staff" },
  { href: "/installers/new", label: "New Installer", minRole: "office_staff" },
];

export function getInitials(name: string) {
  const parts = name
    .split(" ")
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 0) return "NS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function AppShellQuickAddMenu({
  containerRef,
  items,
  menuId,
  onClose,
  onToggle,
  open,
}: {
  containerRef: RefObject<HTMLDivElement | null>;
  items: AppShellQuickAddItem[];
  menuId: string;
  onClose: () => void;
  onToggle: () => void;
  open: boolean;
}) {
  if (items.length === 0) return null;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        aria-controls={menuId}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={onToggle}
        className="flex h-9 items-center rounded-[4px] border border-slate-900 bg-slate-900 px-3.5 text-[13px] font-semibold text-white shadow-[0_4px_10px_rgba(23,34,43,0.05)] hover:bg-slate-800"
      >
        + New
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Quick add"
          className="absolute right-0 z-20 mt-3 w-64 rounded-[5px] border border-[var(--line-soft)] bg-white p-2 shadow-[0_18px_48px_rgba(15,23,42,0.14)]"
        >
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              role="menuitem"
              onClick={onClose}
              className="block px-4 py-3 text-sm text-[var(--ink-soft)] transition hover:bg-[var(--panel-alt)] hover:text-[var(--ink-strong)]"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function AppShellAccountMenu({
  accountMenuId,
  containerRef,
  displayLabel,
  displaySubLabel,
  menuOpen,
  onClose,
  onSignOut,
  onToggle,
  roleLabel,
  roleSubLabel,
}: {
  accountMenuId: string;
  containerRef: RefObject<HTMLDivElement | null>;
  displayLabel: string;
  displaySubLabel: string;
  menuOpen: boolean;
  onClose: () => void;
  onSignOut: () => void;
  onToggle: () => void;
  roleLabel: string;
  roleSubLabel: string;
}) {
  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        aria-controls={accountMenuId}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        onClick={onToggle}
        className="flex h-9 items-center gap-2 rounded-[4px] border border-[var(--line-soft)] bg-white px-2.5"
      >
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-dark)] text-[11px] font-semibold text-white">
          {getInitials(displayLabel)}
        </div>

        <div className="hidden text-left sm:block">
          <div className="max-w-32 truncate text-[12px] font-semibold text-[var(--ink-strong)]">
            {displayLabel}
          </div>
          <div className="text-[10px] font-medium uppercase tracking-[0.1em] text-[var(--ink-muted)]">
            {roleLabel}
          </div>
        </div>
      </button>

      {menuOpen && (
        <div
          id={accountMenuId}
          role="menu"
          aria-label="Account"
          className="absolute right-0 z-20 mt-3 w-60 rounded-[5px] border border-[var(--line-soft)] bg-white p-2 shadow-[0_18px_48px_rgba(15,23,42,0.14)]"
        >
          <div className="border-b border-[var(--line-soft)] px-4 py-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              {roleLabel}
            </div>
            <div className="mt-1 truncate text-sm font-semibold text-[var(--ink-strong)]">{displayLabel}</div>
            <div className="mt-0.5 truncate text-xs text-[var(--ink-muted)]">{displaySubLabel}</div>
            <div className="mt-1 text-xs text-[var(--ink-muted)]">{roleSubLabel}</div>
          </div>
          <Link
            href="/settings"
            role="menuitem"
            onClick={onClose}
            className="block px-4 py-3 text-sm text-[var(--ink-soft)] transition hover:bg-[var(--panel-alt)]"
          >
            Settings
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={onSignOut}
            className="block w-full px-4 py-3 text-left text-sm text-[var(--ink-soft)] transition hover:bg-[var(--panel-alt)]"
          >
            Sign Out
          </button>
        </div>
      )}
    </div>
  );
}
