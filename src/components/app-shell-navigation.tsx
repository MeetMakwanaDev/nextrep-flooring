"use client";

import Link from "next/link";
import type { RefObject } from "react";
import type { PortalRole } from "@/lib/portal-role";

export type AppShellNavItem = {
  href: string;
  label: string;
  minRole?: PortalRole;
  allowedRoles?: PortalRole[];
  hideFromSidebar?: boolean;
  activePaths?: string[];
};

export type AppShellNavSection = {
  label: string;
  items: AppShellNavItem[];
};

export const appShellNavSections: AppShellNavSection[] = [
  {
    label: "Command",
    items: [{ href: "/", label: "Command Center" }],
  },
  {
    label: "Daily Work",
    items: [
      {
        href: "/sales",
        label: "Leads & Quotes",
        allowedRoles: ["owner", "admin", "office_staff", "outside_sales", "sales_rep"],
      },
      { href: "/customers", label: "Customers" },
      { href: "/calls", label: "Calls", activePaths: ["/closeout"] },
      { href: "/schedule", label: "Schedule" },
      { href: "/dispatch", label: "Dispatch" },
      { href: "/jobs", label: "Jobs" },
    ],
  },
  {
    label: "Support",
    items: [
      { href: "/documents", label: "Documents", minRole: "office_staff" },
      { href: "/installers", label: "Installers" },
      { href: "/installer-pay", label: "Installer Pay" },
      { href: "/financials", label: "Financials" },
      { href: "/reports", label: "Reports" },
    ],
  },
  {
    label: "Admin",
    items: [
      { href: "/admin", label: "Admin", minRole: "admin", activePaths: ["/settings"] },
      { href: "/closeout", label: "Closeout", hideFromSidebar: true },
      { href: "/purchase-orders", label: "Purchase Orders", minRole: "office_staff", hideFromSidebar: true },
      { href: "/settings", label: "Settings", hideFromSidebar: true },
    ],
  },
];

function NavSectionsList({
  sections,
  isActive,
  onNavigate,
  mobile = false,
}: {
  sections: AppShellNavSection[];
  isActive: (item: AppShellNavItem) => boolean;
  onNavigate?: () => void;
  mobile?: boolean;
}) {
  return (
    <>
      {sections.map((section) => (
        <div key={section.label} className={mobile ? "py-2 first:pt-0 last:pb-0" : undefined}>
          <div
            className={
              mobile
                ? "px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]"
                : "px-2 text-[10px] uppercase tracking-[0.17em] text-white/35"
            }
          >
            {section.label}
          </div>
          <div className={mobile ? "mt-1 space-y-1" : "mt-1.5 space-y-1"}>
            {section.items.map((item) => {
              const active = isActive(item);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={onNavigate}
                  className={
                    mobile
                      ? `block rounded-[4px] border px-3 py-2 text-[14px] font-medium transition ${
                          active
                            ? "border-slate-300 bg-slate-100 text-[var(--ink-strong)]"
                            : "border-transparent text-[var(--ink-soft)] hover:border-[var(--line-soft)] hover:bg-[var(--panel-alt)] hover:text-[var(--ink-strong)]"
                        }`
                      : `block rounded-[4px] border px-3 py-1.5 text-[13px] transition ${
                          active
                            ? "border-white/20 bg-white/12 text-white"
                            : "border-transparent text-white/72 hover:border-white/10 hover:bg-white/5 hover:text-white"
                        }`
                  }
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );
}

export function AppShellSidebar({
  displayLabel,
  isActive,
  onSignOut,
  roleLabel,
  sections,
}: {
  displayLabel: string;
  isActive: (item: AppShellNavItem) => boolean;
  onSignOut: () => void;
  roleLabel: string;
  sections: AppShellNavSection[];
}) {
  return (
    <aside className="hidden w-[218px] shrink-0 border-r border-white/10 bg-[#07111f] text-white lg:block">
      <div className="sticky top-0 flex min-h-screen flex-col">
        <div className="border-b border-white/10 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-[4px] border border-white/15 bg-white/10 text-sm font-semibold text-white">
              NS
            </div>
            <div>
              <div className="text-[12px] font-semibold uppercase tracking-[0.12em]">Next Step</div>
              <div className="mt-0.5 text-[10px] uppercase tracking-[0.2em] text-white/45">
                Flooring Portal
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3">
          <nav className="space-y-4">
            <NavSectionsList sections={sections} isActive={isActive} />
          </nav>
        </div>

        <div className="border-t border-white/10 p-3">
          <div className="px-2">
            <div className="text-[10px] uppercase tracking-[0.16em] text-white/40">{roleLabel}</div>
            <div className="mt-1 truncate text-[13px] font-medium text-white">{displayLabel}</div>
            <div className="mt-2 flex gap-2">
              <Link href="/settings" className="text-[11px] font-medium text-white/55 hover:text-white">
                Settings
              </Link>
              <button
                type="button"
                onClick={onSignOut}
                className="text-[11px] font-medium text-white/55 hover:text-white"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}

export function AppShellMobileNavigation({
  containerRef,
  isActive,
  onClose,
  onToggle,
  open,
  sections,
}: {
  containerRef: RefObject<HTMLDivElement | null>;
  isActive: (item: AppShellNavItem) => boolean;
  onClose: () => void;
  onToggle: () => void;
  open: boolean;
  sections: AppShellNavSection[];
}) {
  return (
    <div className="relative lg:hidden" ref={containerRef}>
      <button
        type="button"
        aria-controls="compact-navigation"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={onToggle}
        className="flex h-8 items-center rounded-[4px] border border-[var(--line-soft)] bg-white px-3 text-[12px] font-semibold uppercase tracking-[0.1em] text-[var(--ink-soft)]"
      >
        Menu
      </button>

      {open && (
        <div
          id="compact-navigation"
          className="absolute left-0 z-50 mt-3 w-[min(20rem,calc(100vw-2rem))] rounded-[5px] border border-[var(--line-soft)] bg-white p-3 shadow-[0_18px_48px_rgba(15,23,42,0.14)]"
        >
          <nav aria-label="Main navigation" className="max-h-[calc(100vh-8rem)] overflow-y-auto">
            <NavSectionsList sections={sections} isActive={isActive} onNavigate={onClose} mobile />
          </nav>
        </div>
      )}
    </div>
  );
}
