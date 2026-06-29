import {
  getPortalStartPageLabel,
} from "@/lib/portal-routes";
import type { PortalRole } from "@/lib/portal-role";

export const ROLE_OPTIONS: Array<{ value: PortalRole; label: string }> = [
  { value: "owner", label: "Owner" },
  { value: "admin", label: "Admin" },
  { value: "office_staff", label: "Office Staff" },
  { value: "sales_rep", label: "Sales Rep" },
  { value: "read_only", label: "Read Only" },
];

export type TeamMemberStatus = "active" | "invited" | "unassigned";

export type TeamMember = {
  userId: string;
  email: string;
  inviteEmail: string | null;
  displayName: string;
  role: PortalRole;
  roleSource: "table" | "fallback";
  status: TeamMemberStatus;
  defaultStartPage: string;
  invitedAt: string | null;
  createdAt: string | null;
  emailConfirmedAt: string | null;
  lastSignInAt: string | null;
  updatedAt: string | null;
};

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "--";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "--";
  return parsed.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function getTeamActivity(member: TeamMember) {
  if (member.lastSignInAt) {
    return { at: member.lastSignInAt, label: "Last sign in" };
  }

  if (member.emailConfirmedAt) {
    return { at: member.emailConfirmedAt, label: "Setup completed" };
  }

  if (member.updatedAt) {
    return { at: member.updatedAt, label: "Access updated" };
  }

  return { at: member.createdAt, label: member.status === "invited" ? "Invited" : "Created" };
}

export function getStatusLabel(status: TeamMemberStatus) {
  if (status === "active") return "Active";
  if (status === "invited") return "Invite pending";
  return "Needs access";
}

export function getStartPageLabel(value: string) {
  return getPortalStartPageLabel(value);
}

export function getAccessEmailLabel(member: TeamMember) {
  return member.status === "active" ? "Reset Login" : "Send Setup";
}

export function getAccessEmailModeLabel(member: TeamMember) {
  return member.status === "active" ? "password reset" : "account setup";
}

export function isPrivilegedRole(role: PortalRole) {
  return role === "owner" || role === "admin";
}
