import type { FormEvent, ReactNode, RefObject } from "react";
import ConfirmationModal from "@/components/confirmation-modal";
import { getPortalStartPageOptionsForRole } from "@/lib/portal-routes";
import {
  getAccessEmailLabel,
  type TeamMember,
} from "@/lib/admin-page-helpers";
import { getPortalRoleLabel, portalHasMinRole, type PortalRole } from "@/lib/portal-role";

const adminControlClassName =
  "w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2.5 text-sm text-[var(--ink-strong)] outline-none focus:border-[var(--line-strong)] focus:bg-white";

type RoleOption = {
  value: PortalRole;
  label: string;
};

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
        {label}
      </div>
      {children}
    </label>
  );
}

export function AdminInviteUserModal({
  availableRoleOptions,
  displayName,
  email,
  formRef,
  role,
  startPage,
  submitting,
  onCancel,
  onConfirm,
  onDisplayNameChange,
  onEmailChange,
  onRoleChange,
  onStartPageChange,
  onSubmit,
}: {
  availableRoleOptions: RoleOption[];
  displayName: string;
  email: string;
  formRef: RefObject<HTMLFormElement | null>;
  role: PortalRole;
  startPage: string;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  onDisplayNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onRoleChange: (role: PortalRole) => void;
  onStartPageChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
}) {
  return (
    <ConfirmationModal
      title="Add User"
      body={
        <form ref={formRef} id="team-access-form" onSubmit={onSubmit} className="grid gap-4">
          <Field label="Email">
            <input
              type="email"
              value={email}
              onChange={(event) => onEmailChange(event.target.value)}
              className={adminControlClassName}
              placeholder="name@nxtstepflooring.com"
              required
            />
          </Field>
          <Field label="Display Name">
            <input
              value={displayName}
              onChange={(event) => onDisplayNameChange(event.target.value)}
              className={adminControlClassName}
              placeholder="Example: Mike"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Role">
              <select
                value={role}
                onChange={(event) => onRoleChange(event.target.value as PortalRole)}
                className={adminControlClassName}
              >
                {availableRoleOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Start Page">
              <select
                value={startPage}
                onChange={(event) => onStartPageChange(event.target.value)}
                className={adminControlClassName}
              >
                {getPortalStartPageOptionsForRole(role).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </form>
      }
      confirmLabel="Send Setup Link"
      busyLabel="Sending..."
      busy={submitting}
      tone="primary"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

export function AdminEditAccessModal({
  availableRoleOptions,
  displayName,
  editingCurrentUser,
  email,
  role,
  startPage,
  submitting,
  onCancel,
  onConfirm,
  onDisplayNameChange,
  onEmailChange,
  onRoleChange,
  onStartPageChange,
}: {
  availableRoleOptions: RoleOption[];
  displayName: string;
  editingCurrentUser: boolean;
  email: string;
  role: PortalRole;
  startPage: string;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  onDisplayNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onRoleChange: (role: PortalRole) => void;
  onStartPageChange: (value: string) => void;
}) {
  return (
    <ConfirmationModal
      title="Edit Access"
      body={
        <div className="space-y-4">
          <div className="grid gap-4">
            <Field label="Email">
              <input
                type="email"
                value={email}
                onChange={(event) => onEmailChange(event.target.value)}
                className={adminControlClassName}
                required
              />
            </Field>

            <Field label="Display Name">
              <input
                value={displayName}
                onChange={(event) => onDisplayNameChange(event.target.value)}
                className={adminControlClassName}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Role">
                <select
                  value={role}
                  onChange={(event) => onRoleChange(event.target.value as PortalRole)}
                  className={adminControlClassName}
                >
                  {availableRoleOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Start Page">
                <select
                  value={startPage}
                  onChange={(event) => onStartPageChange(event.target.value)}
                  className={adminControlClassName}
                >
                  {getPortalStartPageOptionsForRole(role).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </div>

          {editingCurrentUser && !portalHasMinRole(role, "admin") ? (
            <div className="border border-[#e6c4b5] bg-[#fff4ef] px-4 py-3 text-sm leading-7 text-[#8d3d34]">
              This would lower your own admin access after save.
            </div>
          ) : null}
        </div>
      }
      confirmLabel="Save Access"
      busyLabel="Saving..."
      busy={submitting}
      tone="primary"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

export function AdminAccessEmailModal({
  member,
  sending,
  onCancel,
  onConfirm,
}: {
  member: TeamMember;
  sending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmationModal
      title={getAccessEmailLabel(member)}
      body={
        <div className="space-y-4">
          <p>
            Send a {member.status === "active" ? "reset" : "setup"} email to{" "}
            <span className="font-semibold text-[var(--ink-strong)]">
              {member.email || member.inviteEmail || "this teammate"}
            </span>
            .
          </p>
          <div className="grid gap-3 border border-[var(--line-soft)] bg-[var(--panel-alt)] p-4 text-sm sm:grid-cols-2">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Teammate
              </div>
              <div className="mt-1 font-medium text-[var(--ink-strong)]">
                {member.displayName || "Unnamed teammate"}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Role
              </div>
              <div className="mt-1 font-medium text-[var(--ink-strong)]">{getPortalRoleLabel(member.role)}</div>
            </div>
          </div>
        </div>
      }
      confirmLabel={getAccessEmailLabel(member)}
      busyLabel="Sending..."
      busy={sending}
      tone="primary"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}
