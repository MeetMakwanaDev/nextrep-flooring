import type { NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

export type PortalRole = "owner" | "admin" | "office_staff" | "outside_sales" | "sales_rep" | "read_only";
export type PortalRoleSource = "table" | "fallback";

type PortalAuthSuccess = {
  ok: true;
  status: 200;
  accessToken: string;
  user: {
    id: string;
    email: string;
  };
  role: PortalRole;
  roleSource: PortalRoleSource;
};

type PortalAuthFailure = {
  ok: false;
  status: 401 | 403 | 500;
  error: string;
};

export type PortalAuthResult = PortalAuthSuccess | PortalAuthFailure;

const ALLOW_DEVELOPMENT_ROLE_FALLBACK = process.env.NODE_ENV !== "production";
const DEVELOPMENT_FALLBACK_ROLE: PortalRole = ALLOW_DEVELOPMENT_ROLE_FALLBACK
  ? "office_staff"
  : "read_only";
const UNASSIGNED_ROLE: PortalRole = "read_only";

const ROLE_RANK: Record<PortalRole, number> = {
  outside_sales: 0,
  sales_rep: 0,
  read_only: 1,
  office_staff: 2,
  admin: 3,
  owner: 4,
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

function portalHasMinRole(role: PortalRole, minimumRole: PortalRole) {
  return ROLE_RANK[role] >= ROLE_RANK[minimumRole];
}

function getBearerToken(request: NextRequest) {
  return (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
}

function isMissingRoleTableError(error: { code?: string; message?: string } | null) {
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

export async function requirePortalRequestRole(
  request: NextRequest,
  minimumRole: PortalRole = "office_staff"
): Promise<PortalAuthResult> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const accessToken = getBearerToken(request);

  if (!supabaseUrl || !supabaseAnonKey) {
    return { ok: false, status: 500, error: "Supabase public credentials are not configured." };
  }

  if (!accessToken) {
    return { ok: false, status: 401, error: "Sign in before completing this action." };
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser(accessToken);

  if (userError || !user) {
    return { ok: false, status: 401, error: "Sign in before completing this action." };
  }

  const { data: roleData, error: roleError } = await supabase
    .from("app_user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (roleError && !isMissingRoleTableError(roleError)) {
    return { ok: false, status: 500, error: "Portal permissions could not be loaded." };
  }

  const roleTableReady = !isMissingRoleTableError(roleError);
  const role = isPortalRole(roleData?.role) ? roleData.role : getFallbackRole(roleTableReady);
  const roleSource: PortalRoleSource = isPortalRole(roleData?.role) ? "table" : "fallback";

  if (!portalHasMinRole(role, minimumRole)) {
    return { ok: false, status: 403, error: "You do not have permission to complete this action." };
  }

  return {
    ok: true,
    status: 200,
    accessToken,
    user: {
      id: user.id,
      email: user.email || "",
    },
    role,
    roleSource,
  };
}
