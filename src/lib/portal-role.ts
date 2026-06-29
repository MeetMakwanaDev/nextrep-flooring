"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { cleanDisplayValue } from "@/lib/job-workflow";
import { DEFAULT_PORTAL_START_PAGE, normalizePortalStartPage } from "@/lib/portal-routes";
import { supabase } from "@/lib/supabase";

export type PortalRole = "owner" | "admin" | "office_staff" | "outside_sales" | "sales_rep" | "read_only";
export type PortalRoleSource = "table" | "fallback";

export type PortalIdentity = {
  loading: boolean;
  authenticated: boolean;
  userId: string | null;
  userEmail: string;
  displayName: string;
  defaultStartPage: string;
  role: PortalRole;
  roleSource: PortalRoleSource;
  roleTableReady: boolean;
  roleError: string | null;
};

const ALLOW_DEVELOPMENT_ROLE_FALLBACK = process.env.NODE_ENV !== "production";
const DEVELOPMENT_FALLBACK_ROLE: PortalRole = ALLOW_DEVELOPMENT_ROLE_FALLBACK
  ? "office_staff"
  : "read_only";
const UNASSIGNED_ROLE: PortalRole = "read_only";
const PORTAL_IDENTITY_TIMEOUT_MS = 3500;
const PORTAL_IDENTITY_TIMEOUT = Symbol("portal_identity_timeout");

const ROLE_RANK: Record<PortalRole, number> = {
  outside_sales: 0,
  sales_rep: 0,
  read_only: 1,
  office_staff: 2,
  admin: 3,
  owner: 4,
};

const ROLE_LABELS: Record<PortalRole, string> = {
  owner: "Owner",
  admin: "Admin",
  office_staff: "Office Staff",
  outside_sales: "Outside Sales",
  sales_rep: "Sales Rep",
  read_only: "Read Only",
};

function isPortalRole(value: string | null | undefined): value is PortalRole {
  return (
    value === "owner" ||
    value === "admin" ||
    value === "office_staff" ||
    value === "outside_sales" ||
    value === "sales_rep" ||
    value === "read_only"
  );
}

function getPortalIdentityErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error.trim()) return error.trim();
  return fallback;
}

function isMissingRoleTableError(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  const message = error.message || "";
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /app_user_roles/i.test(message) ||
    /relation .*app_user_roles/i.test(message)
  );
}

function getFallbackRole(roleTableReady: boolean) {
  return roleTableReady ? UNASSIGNED_ROLE : DEVELOPMENT_FALLBACK_ROLE;
}

async function withPortalIdentityTimeout<T>(
  promise: PromiseLike<T>,
  timeoutMessage: string,
  failureMessage: string
): Promise<
  | { ok: true; value: T }
  | { ok: false; message: string; timedOut: boolean }
> {
  let timer: number | null = null;

  try {
    const result = await Promise.race<T | typeof PORTAL_IDENTITY_TIMEOUT>([
      Promise.resolve(promise),
      new Promise<typeof PORTAL_IDENTITY_TIMEOUT>((resolve) => {
        timer = window.setTimeout(() => resolve(PORTAL_IDENTITY_TIMEOUT), PORTAL_IDENTITY_TIMEOUT_MS);
      }),
    ]);

    if (result === PORTAL_IDENTITY_TIMEOUT) {
      return { ok: false, message: timeoutMessage, timedOut: true };
    }

    return { ok: true, value: result };
  } catch (error) {
    return {
      ok: false,
      message: getPortalIdentityErrorMessage(error, failureMessage),
      timedOut: false,
    };
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

function getIdentityFromSession(session: Session | null, fallbackEmail?: string) {
  const email = cleanDisplayValue(session?.user?.email) || cleanDisplayValue(fallbackEmail) || "";
  const metadata = session?.user?.user_metadata ?? {};
  const displayName =
    cleanDisplayValue(metadata.display_name as string | undefined) || (email ? email.split("@")[0] : "User");
  const defaultStartPage = normalizePortalStartPage(
    cleanDisplayValue(metadata.default_start_page as string | undefined)
  );

  return {
    userId: session?.user?.id ?? null,
    userEmail: email,
    displayName,
    defaultStartPage,
  };
}

export function getPortalRoleLabel(role: PortalRole) {
  return ROLE_LABELS[role];
}

export function portalHasMinRole(role: PortalRole, minimumRole: PortalRole) {
  return ROLE_RANK[role] >= ROLE_RANK[minimumRole];
}

export function portalCanWork(
  role: PortalRole,
  roleSource: PortalRoleSource = "table"
) {
  void roleSource;
  return portalHasMinRole(role, "office_staff");
}

export function portalCanViewOperations(
  role: PortalRole,
  roleSource: PortalRoleSource = "table"
) {
  void roleSource;
  return portalHasMinRole(role, "read_only");
}

export function portalCanManageSales(
  role: PortalRole,
  roleSource: PortalRoleSource = "table"
) {
  void roleSource;
  return portalHasMinRole(role, "office_staff");
}

export function portalCanUseSales(
  role: PortalRole,
  roleSource: PortalRoleSource = "table"
) {
  void roleSource;
  return role === "outside_sales" || role === "sales_rep" || portalHasMinRole(role, "office_staff");
}

export function portalCanDelete(
  role: PortalRole,
  roleSource: PortalRoleSource = "table"
) {
  void roleSource;
  return portalHasMinRole(role, "admin");
}

export function usePortalIdentity(fallbackEmail?: string) {
  const [state, setState] = useState<PortalIdentity>({
    loading: true,
    authenticated: false,
    userId: null,
    userEmail: cleanDisplayValue(fallbackEmail) || "",
    displayName: cleanDisplayValue(fallbackEmail)?.split("@")[0] || "User",
    defaultStartPage: DEFAULT_PORTAL_START_PAGE,
    role: DEVELOPMENT_FALLBACK_ROLE,
    roleSource: "fallback",
    roleTableReady: true,
    roleError: null,
  });

  useEffect(() => {
    let active = true;
    let requestId = 0;

    async function resolveIdentity(session: Session | null, sessionError: string | null = null) {
      const currentRequestId = ++requestId;
      const requestActive = () => active && currentRequestId === requestId;
      const base = getIdentityFromSession(session, fallbackEmail);

      if (!requestActive()) return;

      if (!session?.user) {
        setState((current) => ({
          ...current,
          ...base,
          loading: false,
          authenticated: false,
          userId: null,
          role: DEVELOPMENT_FALLBACK_ROLE,
          roleSource: "fallback",
          roleTableReady: true,
          roleError: sessionError,
        }));
        return;
      }

      setState((current) => ({
        ...current,
        ...base,
        loading: true,
        authenticated: true,
        userId: session.user.id,
        roleError: sessionError,
      }));

      const roleResult = await withPortalIdentityTimeout(
        supabase
          .from("app_user_roles")
          .select("role")
          .eq("user_id", session.user.id)
          .maybeSingle(),
        "Portal role lookup timed out.",
        "Portal role lookup failed."
      );

      if (!requestActive()) return;

      if (!roleResult.ok) {
        setState({
          loading: false,
          authenticated: true,
          userId: session.user.id,
          userEmail: base.userEmail,
          displayName: base.displayName,
          defaultStartPage: base.defaultStartPage,
          role: DEVELOPMENT_FALLBACK_ROLE,
          roleSource: "fallback",
          roleTableReady: false,
          roleError: roleResult.message,
        });
        return;
      }

      const { data, error } = roleResult.value;

      const roleTableReady = !isMissingRoleTableError(error);
      const nextRole = isPortalRole(data?.role)
        ? data.role
        : getFallbackRole(roleTableReady);
      const roleSource: PortalRoleSource = isPortalRole(data?.role) ? "table" : "fallback";

      setState({
        loading: false,
        authenticated: true,
        userId: session.user.id,
        userEmail: base.userEmail,
        displayName: base.displayName,
        defaultStartPage: base.defaultStartPage,
        role: nextRole,
        roleSource,
        roleTableReady,
        roleError: error?.message ?? null,
      });
    }

    async function resolveInitialSession() {
      const sessionResult = await withPortalIdentityTimeout(
        supabase.auth.getSession(),
        "Portal session check timed out.",
        "Portal session check failed."
      );

      if (!active || requestId > 0) return;

      if (!sessionResult.ok) {
        setState((current) => ({
          ...current,
          loading: false,
          authenticated: false,
          role: DEVELOPMENT_FALLBACK_ROLE,
          roleSource: "fallback",
          roleTableReady: true,
          roleError: sessionResult.message,
        }));
        return;
      }

      const {
        data: { session },
        error,
      } = sessionResult.value;

      void resolveIdentity(session, error?.message ?? null);
    }

    void resolveInitialSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        void resolveIdentity(session);
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [fallbackEmail]);

  return state;
}
