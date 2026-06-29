import type { User } from "@supabase/supabase-js";
import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { isMissingOptionalRelation } from "@/lib/optional-data";
import { requirePortalRequestRole, type PortalRole } from "@/lib/server-portal-auth";

export const runtime = "nodejs";

type TeamRoleRow = {
  user_id: string;
  role: PortalRole | string;
  invite_email: string | null;
};

type CommissionRateRow = {
  id: string;
  salesperson_user_id: string | null;
  salesperson_email: string | null;
  commission_rate: number;
  is_active: boolean;
  effective_start: string | null;
  effective_end: string | null;
  updated_at: string | null;
};

type SalespersonApiProfile = {
  userId: string;
  email: string;
  displayName: string;
  role: PortalRole;
  defaultCommissionRate: number | null;
  commissionRateId: string | null;
};

const SALES_VISIBLE_ROLES = new Set<PortalRole>(["owner", "admin", "office_staff", "outside_sales", "sales_rep"]);

function cleanDisplayValue(value: string | null | undefined) {
  const trimmed = (value || "").trim();
  if (!trimmed || trimmed.toLowerCase() === "edit") return "";
  return trimmed;
}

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

function canUseSales(role: PortalRole) {
  return SALES_VISIBLE_ROLES.has(role);
}

function canManageSales(role: PortalRole) {
  return role === "owner" || role === "admin" || role === "office_staff";
}

function buildServiceClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Supabase service credentials are not configured.");
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

async function listAllUsers(adminClient: ReturnType<typeof buildServiceClient>) {
  const perPage = 200;
  const users: User[] = [];
  let page = 1;

  while (true) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage });

    if (error) throw error;

    users.push(...data.users);

    if (data.users.length < perPage) break;

    page += 1;
  }

  return users;
}

function getDisplayName(user: User) {
  const metadata = (user.user_metadata as Record<string, unknown> | undefined) ?? {};
  const metadataName =
    cleanDisplayValue(metadata.display_name as string | undefined) ||
    cleanDisplayValue(metadata.full_name as string | undefined) ||
    cleanDisplayValue(metadata.name as string | undefined);

  return metadataName || cleanDisplayValue(user.email)?.split("@")[0] || "User";
}

function rateSortValue(row: CommissionRateRow) {
  return new Date(row.updated_at || row.effective_start || 0).getTime();
}

function isSalespersonProfile(value: SalespersonApiProfile | null): value is SalespersonApiProfile {
  return value !== null;
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePortalRequestRole(request, "outside_sales");
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    if (!canUseSales(auth.role)) {
      return NextResponse.json({ error: "You do not have sales access." }, { status: 403 });
    }

    const adminClient = buildServiceClient();

    const [users, rolesResult, commissionResult] = await Promise.all([
      listAllUsers(adminClient),
      adminClient.from("app_user_roles").select("user_id, role, invite_email"),
      adminClient
        .from("sales_commission_rates")
        .select("id, salesperson_user_id, salesperson_email, commission_rate, is_active, effective_start, effective_end, updated_at")
        .eq("is_active", true)
        .order("updated_at", { ascending: false }),
    ]);

    if (rolesResult.error && !isMissingOptionalRelation(rolesResult.error)) {
      return NextResponse.json({ error: "Salespeople could not be loaded." }, { status: 500 });
    }

    if (commissionResult.error && !isMissingOptionalRelation(commissionResult.error)) {
      return NextResponse.json({ error: "Commission rates could not be loaded." }, { status: 500 });
    }

    const rolesByUserId = new Map(
      ((rolesResult.data as TeamRoleRow[] | null) ?? []).map((row) => [row.user_id, row])
    );

    const ratesByUserId = new Map<string, CommissionRateRow>();
    const ratesByEmail = new Map<string, CommissionRateRow>();

    ((commissionResult.data as CommissionRateRow[] | null) ?? [])
      .slice()
      .sort((left, right) => rateSortValue(right) - rateSortValue(left))
      .forEach((row) => {
        if (row.salesperson_user_id && !ratesByUserId.has(row.salesperson_user_id)) {
          ratesByUserId.set(row.salesperson_user_id, row);
        }

        const email = cleanDisplayValue(row.salesperson_email).toLowerCase();
        if (email && !ratesByEmail.has(email)) {
          ratesByEmail.set(email, row);
        }
      });

    const people = users
      .map((user) => {
        const roleRow = rolesByUserId.get(user.id);
        const role = isPortalRole(roleRow?.role) ? roleRow.role : "read_only";
        const email = cleanDisplayValue(user.email) || cleanDisplayValue(roleRow?.invite_email);

        if (!email || !SALES_VISIBLE_ROLES.has(role)) return null;
        if (!canManageSales(auth.role) && user.id !== auth.user.id && email.toLowerCase() !== auth.user.email.toLowerCase()) {
          return null;
        }

        const rate = ratesByUserId.get(user.id) ?? ratesByEmail.get(email.toLowerCase()) ?? null;

        return {
          userId: user.id,
          email,
          displayName: getDisplayName(user),
          role,
          defaultCommissionRate: rate?.commission_rate ?? null,
          commissionRateId: rate?.id ?? null,
        };
      })
      .filter(isSalespersonProfile)
      .sort((left, right) => {
        return left.displayName.localeCompare(right.displayName);
      });

    return NextResponse.json({ people });
  } catch (error) {
    console.error("Sales people route error:", error);
    return NextResponse.json({ error: "Failed to load salespeople." }, { status: 500 });
  }
}
