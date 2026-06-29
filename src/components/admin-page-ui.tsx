import { EmptyPanel, LoadingPanel } from "@/components/feedback-state";
import {
  formatDateTime,
  getAccessEmailLabel,
  getStartPageLabel,
  getStatusLabel,
  isPrivilegedRole,
  type TeamMember,
  type TeamMemberStatus,
} from "@/lib/admin-page-helpers";
import { getPortalRoleLabel, type PortalRole } from "@/lib/portal-role";

export { AdminAccessEmailModal, AdminEditAccessModal, AdminInviteUserModal } from "@/components/admin-access-modals";

const statusBadgeClassName: Record<TeamMemberStatus, string> = {
  active: "border-[#b9dfc7] bg-[#eefbf2] text-[#14733d]",
  invited: "border-[#e5d2a6] bg-[#fff8e8] text-[#8a5a12]",
  unassigned: "border-[var(--line-soft)] bg-[var(--panel-alt)] text-[var(--ink-soft)]",
};

export function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-[var(--line-soft)] bg-white px-3 py-2.5">
      <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">{label}</div>
      <div className="mt-1 text-lg font-semibold tracking-tight text-[var(--ink-strong)]">{value}</div>
    </div>
  );
}

export function AdminSettingCard({ title, rows }: { title: string; rows: Array<[string, string]> }) {
  return (
    <section className="panel-section p-4">
      <h3 className="text-sm font-semibold tracking-tight text-[var(--ink-strong)]">{title}</h3>
      <div className="mt-3 space-y-2">
        {rows.map(([label, value]) => (
          <div key={`${title}-${label}`} className="flex items-center justify-between gap-4 text-sm">
            <span className="text-[var(--ink-muted)]">{label}</span>
            <span className="text-right font-medium text-[var(--ink-strong)]">{value}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function AdminHeaderPanel({
  active,
  invited,
  role,
  total,
}: {
  active: number;
  invited: number;
  role: PortalRole;
  total: number;
}) {
  return (
    <section className="panel-section p-3 lg:p-3.5">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Team Access
          </div>
          <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-[var(--ink-strong)]">
            Manage portal users
          </h2>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Your Role" value={getPortalRoleLabel(role)} />
          <MetricCard label="Team Users" value={String(total)} />
          <MetricCard label="Active" value={String(active)} />
          <MetricCard label="Pending" value={String(invited)} />
        </div>
      </div>
    </section>
  );
}

export function AdminRestrictedPanel() {
  return (
    <section className="panel-section p-6">
      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
        Restricted Access
      </div>
      <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
        Admin is limited for your role
      </h3>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--ink-soft)]">
        Owners and admins can manage team invites, access recovery, roles, and landing pages.
      </p>
    </section>
  );
}

export function AdminSettingsGrid({
  active,
  admins,
  defaultPageLabel,
  invited,
}: {
  active: number;
  admins: number;
  defaultPageLabel: string;
  invited: number;
}) {
  return (
    <section className="grid gap-3 md:grid-cols-3">
      <AdminSettingCard
        title="General Settings"
        rows={[
          ["Company", "Next Step Flooring"],
          ["Default page", defaultPageLabel],
          ["Active users", String(active)],
        ]}
      />
      <AdminSettingCard
        title="Notifications"
        rows={[
          ["New lead assigned", "On"],
          ["Job status change", "On"],
          ["Customer updates", "On"],
        ]}
      />
      <AdminSettingCard
        title="Security"
        rows={[
          ["Owner/admin guard", "Enabled"],
          ["Privileged users", String(admins)],
          ["Pending setup", String(invited)],
        ]}
      />
    </section>
  );
}

export function StatusBadge({ status }: { status: TeamMemberStatus }) {
  return (
    <div
      className={`inline-flex border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] ${statusBadgeClassName[status]}`}
    >
      {getStatusLabel(status)}
    </div>
  );
}

export function AdminUsersPanel({
  activeCount,
  canManagePrivilegedAccess,
  currentUserId,
  loading,
  members,
  sendingAccessEmailFor,
  totalCount,
  onAddUser,
  onEditMember,
  onSendAccessEmail,
}: {
  activeCount: number;
  canManagePrivilegedAccess: boolean;
  currentUserId: string | null;
  loading: boolean;
  members: TeamMember[];
  sendingAccessEmailFor: string | null;
  totalCount: number;
  onAddUser: () => void;
  onEditMember: (member: TeamMember) => void;
  onSendAccessEmail: (member: TeamMember) => void;
}) {
  return (
    <section className="panel-section overflow-hidden p-0">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--line-soft)] px-4 py-3">
        <div>
          <h3 className="text-base font-semibold tracking-tight text-[var(--ink-strong)]">Users</h3>
          <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
            {totalCount} team member{totalCount === 1 ? "" : "s"} / {activeCount} active
          </div>
        </div>
        <button
          type="button"
          onClick={onAddUser}
          className="ops-primary-action px-3.5 py-2 text-sm font-semibold"
        >
          Add User
        </button>
      </div>

      <div className="overflow-x-auto">
        {loading ? (
          <LoadingPanel label="Loading team access..." />
        ) : members.length === 0 ? (
          <EmptyPanel label="No portal users have been loaded yet." />
        ) : (
          <table className="ops-table min-w-[820px]">
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Last Sign In</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => {
                const isCurrentUser = member.userId === currentUserId;
                const protectedPrivilegedMember =
                  !canManagePrivilegedAccess && isPrivilegedRole(member.role);

                return (
                  <tr key={`simple-admin-${member.userId}`}>
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                          {(member.displayName || member.email || "?").slice(0, 2).toUpperCase()}
                        </span>
                        <div>
                          <div className="font-semibold text-[var(--ink-strong)]">
                            {member.displayName || "Team member"}
                            {isCurrentUser ? (
                              <span className="ml-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                                You
                              </span>
                            ) : null}
                          </div>
                          <div className="text-xs text-[var(--ink-muted)]">
                            {getStartPageLabel(member.defaultStartPage)}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>{member.email || member.inviteEmail || "--"}</td>
                    <td>
                      <span className="inline-flex rounded-[4px] border border-[var(--line-soft)] bg-white px-2 py-1 text-xs font-semibold text-[var(--ink-soft)]">
                        {getPortalRoleLabel(member.role)}
                      </span>
                    </td>
                    <td>
                      <StatusBadge status={member.status} />
                    </td>
                    <td>{formatDateTime(member.lastSignInAt || member.emailConfirmedAt)}</td>
                    <td>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onSendAccessEmail(member)}
                          disabled={sendingAccessEmailFor === member.userId || protectedPrivilegedMember}
                          title={protectedPrivilegedMember ? "Owner access required" : undefined}
                          aria-label={`${getAccessEmailLabel(member)} for ${
                            member.displayName || member.email || member.inviteEmail || "team member"
                          }`}
                          className="ops-action-link px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                        >
                          {sendingAccessEmailFor === member.userId ? "Sending..." : getAccessEmailLabel(member)}
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditMember(member)}
                          disabled={protectedPrivilegedMember}
                          title={protectedPrivilegedMember ? "Owner access required" : undefined}
                          aria-label={`Edit ${member.displayName || member.email || member.inviteEmail || "team member"}`}
                          className="ops-action-link px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                        >
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

export type AdminActivityRow = {
  member: TeamMember;
  activity: {
    at: string | null;
    label: string;
  };
};

export function AdminRecentActivityPanel({
  loading,
  rows,
  onRefresh,
}: {
  loading: boolean;
  rows: AdminActivityRow[];
  onRefresh: () => void;
}) {
  return (
    <section className="panel-section p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold tracking-tight text-[var(--ink-strong)]">Recent Activity</h3>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="ops-action-link px-3 py-2 text-xs font-semibold disabled:opacity-50"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>
      <div className="mt-3 divide-y divide-[var(--line-soft)] text-sm">
        {rows.map(({ member, activity }) => (
          <div key={`admin-activity-${member.userId}`} className="grid gap-2 py-2.5 md:grid-cols-[150px_minmax(0,1fr)_180px]">
            <span className="text-xs text-[var(--ink-muted)]">
              {formatDateTime(activity.at)}
            </span>
            <span className="font-medium text-[var(--ink-strong)]">{member.displayName || member.email}</span>
            <span className="text-xs text-[var(--ink-muted)]">{activity.label}</span>
          </div>
        ))}
        {rows.length === 0 ? <div className="py-2 text-sm text-[var(--ink-muted)]">No team activity loaded.</div> : null}
      </div>
    </section>
  );
}
