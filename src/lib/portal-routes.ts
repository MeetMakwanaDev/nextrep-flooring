export type PortalRouteRole = "owner" | "admin" | "office_staff" | "outside_sales" | "sales_rep" | "read_only";

export type PortalStartPageOption = {
  value: string;
  label: string;
  minRole?: PortalRouteRole;
  salesAccess?: boolean;
};

const PORTAL_ROUTE_ROLE_RANK: Record<PortalRouteRole, number> = {
  outside_sales: 0,
  sales_rep: 0,
  read_only: 1,
  office_staff: 2,
  admin: 3,
  owner: 4,
};

export const DEFAULT_PORTAL_START_PAGE = "/";
export const SALES_START_PAGE = "/sales";
export const OUTSIDE_SALES_START_PAGE = SALES_START_PAGE;
const RETIRED_PORTAL_START_PAGE_REDIRECTS: Record<string, string> = {
  "/estimates": SALES_START_PAGE,
  "/work-tomorrow": "/dispatch",
  "/installer-ops": "/installers",
  "/open-balances": "/financials",
};

export const PORTAL_START_PAGE_OPTIONS: PortalStartPageOption[] = [
  { value: "/", label: "Command Center", minRole: "read_only" },
  { value: "/customers", label: "Customers", minRole: "read_only" },
  { value: "/jobs", label: "Jobs", minRole: "read_only" },
  { value: "/closeout", label: "Closeout", minRole: "read_only" },
  { value: "/schedule", label: "Schedule", minRole: "read_only" },
  { value: "/dispatch", label: "Dispatch", minRole: "read_only" },
  { value: SALES_START_PAGE, label: "Leads & Quotes", salesAccess: true },
  { value: "/installers", label: "Installers", minRole: "read_only" },
  { value: "/installer-pay", label: "Installer Pay", minRole: "read_only" },
  { value: "/financials", label: "Financials", minRole: "read_only" },
  { value: "/reports", label: "Reports", minRole: "read_only" },
  { value: "/documents", label: "Documents", minRole: "office_staff" },
  { value: "/admin", label: "Admin", minRole: "admin" },
];

const PORTAL_START_PAGE_VALUES = new Set(PORTAL_START_PAGE_OPTIONS.map((option) => option.value));

export function isAllowedPortalStartPage(value: string | null | undefined): value is string {
  return Boolean(value && PORTAL_START_PAGE_VALUES.has(value));
}

export function normalizePortalStartPage(value: string | null | undefined): string {
  const retiredRedirect = value ? RETIRED_PORTAL_START_PAGE_REDIRECTS[value] : null;
  if (retiredRedirect) return retiredRedirect;

  return isAllowedPortalStartPage(value) ? value : DEFAULT_PORTAL_START_PAGE;
}

export function portalRouteHasMinRole(role: PortalRouteRole, minimumRole: PortalRouteRole) {
  return PORTAL_ROUTE_ROLE_RANK[role] >= PORTAL_ROUTE_ROLE_RANK[minimumRole];
}

export function canUsePortalStartPage(
  option: PortalStartPageOption,
  role: PortalRouteRole
) {
  if (option.salesAccess) {
    return role === "outside_sales" || role === "sales_rep" || portalRouteHasMinRole(role, "office_staff");
  }

  if (option.minRole) {
    return portalRouteHasMinRole(role, option.minRole);
  }

  return true;
}

export function getPortalStartPageOptionsForRole(role: PortalRouteRole) {
  return PORTAL_START_PAGE_OPTIONS.filter((option) => canUsePortalStartPage(option, role));
}

export function normalizePortalStartPageForRole(
  value: string | null | undefined,
  role: PortalRouteRole
) {
  const normalized = normalizePortalStartPage(value);
  const option = PORTAL_START_PAGE_OPTIONS.find((entry) => entry.value === normalized);
  if (option && canUsePortalStartPage(option, role)) {
    return normalized;
  }

  if (role === "outside_sales" || role === "sales_rep") {
    return OUTSIDE_SALES_START_PAGE;
  }

  return DEFAULT_PORTAL_START_PAGE;
}

export function getPortalStartPageLabel(value: string) {
  return (
    PORTAL_START_PAGE_OPTIONS.find((option) => option.value === value)?.label ||
    value ||
    "Command Center"
  );
}
