"use client";

import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  AppShellAccountMenu,
  AppShellQuickAddMenu,
  appShellQuickAddItems,
} from "@/components/app-shell-menus";
import {
  AppShellMobileNavigation,
  AppShellSidebar,
  appShellNavSections,
  type AppShellNavItem,
} from "@/components/app-shell-navigation";
import FollowUpAlertLink from "@/components/follow-up-alert-link";
import GlobalPortalSearch from "@/components/global-portal-search";
import { supabase } from "@/lib/supabase";
import {
  getPortalRoleLabel,
  portalCanUseSales,
  portalCanWork,
  portalHasMinRole,
  usePortalIdentity,
} from "@/lib/portal-role";

type AppShellProps = {
  title: string;
  userEmail?: string;
  followUpCount?: number;
  children: ReactNode;
};

export default function AppShell({ title, userEmail, followUpCount, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const identity = usePortalIdentity(userEmail);

  const [menuOpen, setMenuOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const quickAddRef = useRef<HTMLDivElement | null>(null);
  const mobileNavRef = useRef<HTMLDivElement | null>(null);
  const quickAddMenuId = "app-shell-quick-add-menu";
  const accountMenuId = "app-shell-account-menu";

  const pathMatches = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const isActive = (item: AppShellNavItem) => {
    return pathMatches(item.href) || Boolean(item.activePaths?.some((href) => pathMatches(href)));
  };

  const currentRoute = useMemo(() => {
    if (typeof window === "undefined") return pathname;
    return `${window.location.pathname}${window.location.search}`;
  }, [pathname]);

  const showBackButton = useMemo(() => {
    return pathname !== "/";
  }, [pathname]);

  const formattedToday = useMemo(() => {
    return new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    }).format(new Date());
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
      if (quickAddRef.current && !quickAddRef.current.contains(event.target as Node)) {
        setQuickAddOpen(false);
      }
      if (mobileNavRef.current && !mobileNavRef.current.contains(event.target as Node)) {
        setMobileNavOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      setQuickAddOpen(false);
      setMobileNavOpen(false);
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const lastRoute = window.sessionStorage.getItem("portal:current-route");

    if (lastRoute && lastRoute !== currentRoute) {
      window.sessionStorage.setItem("portal:previous-route", lastRoute);
    }

    window.sessionStorage.setItem("portal:current-route", currentRoute);
  }, [currentRoute]);

  useEffect(() => {
    const routeCloseTimer = window.setTimeout(() => {
      setMenuOpen(false);
      setQuickAddOpen(false);
      setMobileNavOpen(false);
    }, 0);

    return () => window.clearTimeout(routeCloseTimer);
  }, [pathname]);

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  function handleBack() {
    if (typeof window !== "undefined") {
      const storedRoute = window.sessionStorage.getItem("portal:previous-route");
      if (storedRoute && storedRoute !== currentRoute) {
        router.push(storedRoute);
        return;
      }

      if (window.history.length > 1) {
        router.back();
        return;
      }
    }

    router.push("/");
  }

  const displayLabel = useMemo(() => {
    return identity.displayName || "User";
  }, [identity.displayName]);

  const displaySubLabel = useMemo(() => {
    return identity.userEmail || "Signed in";
  }, [identity.userEmail]);

  const canViewAdminCenter = useMemo(() => {
    return portalHasMinRole(identity.role, "admin");
  }, [identity.role]);

  const canWork = useMemo(() => {
    return portalCanWork(identity.role, identity.roleSource);
  }, [identity.role, identity.roleSource]);

  const canUseSales = useMemo(() => {
    return portalCanUseSales(identity.role, identity.roleSource);
  }, [identity.role, identity.roleSource]);

  const visibleNavSections = useMemo(() => {
    return appShellNavSections
      .map((section) => ({
        ...section,
        items: section.items.filter((item) => {
          if (item.hideFromSidebar) return false;
          if ((identity.role === "outside_sales" || identity.role === "sales_rep") && item.href !== "/sales") {
            return false;
          }
          if (item.allowedRoles) {
            return item.allowedRoles.includes(identity.role) && (item.href !== "/sales" || canUseSales);
          }
          if (!item.minRole) return true;
          if (item.href === "/admin") return canViewAdminCenter;
          return portalHasMinRole(identity.role, item.minRole);
        }),
      }))
      .filter((section) => section.items.length > 0);
  }, [canUseSales, canViewAdminCenter, identity.role]);

  const visibleQuickAddItems = useMemo(() => {
    return appShellQuickAddItems.filter((item) => {
      if (!item.minRole) return true;
      return canWork && portalHasMinRole(identity.role, item.minRole);
    });
  }, [canWork, identity.role]);

  const roleLabel = useMemo(() => {
    return getPortalRoleLabel(identity.role);
  }, [identity.role]);

  const roleSubLabel = useMemo(() => {
    if (!identity.roleTableReady) return "Role setup pending";
    if (identity.roleSource === "fallback") return "Role not assigned";
    return "Access enforced";
  }, [identity.roleSource, identity.roleTableReady]);

  return (
    <div className="min-h-screen bg-[var(--app-bg)] text-[var(--ink-strong)]">
      <div className="flex min-h-screen">
        <AppShellSidebar
          displayLabel={displayLabel}
          isActive={isActive}
          onSignOut={handleSignOut}
          roleLabel={roleLabel}
          sections={visibleNavSections}
        />

        <main className="min-w-0 flex-1">
          <div className="min-h-screen">
            <header className="sticky top-0 z-30 border-b border-[var(--line-soft)] bg-white/95 backdrop-blur-xl">
              <div className="mx-auto grid max-w-[1680px] items-center gap-3 px-4 py-2.5 lg:grid-cols-[minmax(220px,0.7fr)_minmax(320px,1fr)_auto] lg:px-6">
                <div className="flex min-w-0 items-center gap-2.5">
                  {showBackButton && (
                    <button
                      type="button"
                      onClick={handleBack}
                      className="flex h-8 items-center rounded-[4px] border border-[var(--line-soft)] bg-white px-2.5 text-[12px] font-semibold text-[var(--ink-soft)] transition hover:border-[var(--line-strong)] hover:text-[var(--ink-strong)]"
                    >
                      Back
                    </button>
                  )}

                  <AppShellMobileNavigation
                    containerRef={mobileNavRef}
                    isActive={isActive}
                    onClose={() => setMobileNavOpen(false)}
                    onToggle={() => setMobileNavOpen((prev) => !prev)}
                    open={mobileNavOpen}
                    sections={visibleNavSections}
                  />

                  <div className="min-w-0">
                    <h1 className="truncate text-[20px] font-semibold tracking-tight text-[var(--ink-strong)] lg:text-[21px]">
                      {title}
                    </h1>
                    <div className="mt-0.5 text-[11px] font-medium text-[var(--ink-muted)]">{formattedToday}</div>
                  </div>
                </div>

                <GlobalPortalSearch className="order-last lg:order-none" />

                <div className="flex shrink-0 items-center justify-end gap-2.5">
                  <FollowUpAlertLink enabled={identity.authenticated} countOverride={followUpCount} />

                  <AppShellQuickAddMenu
                    containerRef={quickAddRef}
                    items={visibleQuickAddItems}
                    menuId={quickAddMenuId}
                    onClose={() => setQuickAddOpen(false)}
                    onToggle={() => setQuickAddOpen((prev) => !prev)}
                    open={quickAddOpen}
                  />

                  <AppShellAccountMenu
                    accountMenuId={accountMenuId}
                    containerRef={menuRef}
                    displayLabel={displayLabel}
                    displaySubLabel={displaySubLabel}
                    menuOpen={menuOpen}
                    onClose={() => setMenuOpen(false)}
                    onSignOut={handleSignOut}
                    onToggle={() => setMenuOpen((prev) => !prev)}
                    roleLabel={roleLabel}
                    roleSubLabel={roleSubLabel}
                  />
                </div>
              </div>
            </header>

            <div className="relative mx-auto max-w-[1680px] px-4 py-4 lg:px-6">
              {children}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
