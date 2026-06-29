"use client";

import type { FormEventHandler, ReactNode } from "react";
import { FeedbackMessage } from "@/components/feedback-state";
import {
  FieldLabel,
  fieldControlClassName,
  primaryButtonClassName,
} from "@/components/form-ui";
import type { PortalRoleSource } from "@/lib/portal-role";
import type { PortalStartPageOption } from "@/lib/portal-routes";

export type SettingsProfileDraft = {
  userEmail: string;
  displayName: string;
  defaultStartPage: string;
};

export function cleanSettingsDisplayValue(value: string | null | undefined) {
  const trimmed = (value || "").trim();
  if (!trimmed || trimmed.toLowerCase() === "edit") return null;
  return trimmed;
}

type SettingsWorkspaceProps = {
  previewName: string;
  userEmail: string;
  roleLabel: string;
  roleSource: PortalRoleSource;
  roleTableReady: boolean;
  displayName: string;
  defaultStartPage: string;
  startPageOptions: PortalStartPageOption[];
  profileMessage: string;
  securityMessage: string;
  saving: boolean;
  savingPassword: boolean;
  newPassword: string;
  confirmPassword: string;
  onProfileSubmit: FormEventHandler<HTMLFormElement>;
  onPasswordSubmit: FormEventHandler<HTMLFormElement>;
  onProfileDraftChange: (patch: Partial<SettingsProfileDraft>) => void;
  onNewPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
};

export function SettingsWorkspace({
  previewName,
  userEmail,
  roleLabel,
  roleSource,
  roleTableReady,
  displayName,
  defaultStartPage,
  startPageOptions,
  profileMessage,
  securityMessage,
  saving,
  savingPassword,
  newPassword,
  confirmPassword,
  onProfileSubmit,
  onPasswordSubmit,
  onProfileDraftChange,
  onNewPasswordChange,
  onConfirmPasswordChange,
}: SettingsWorkspaceProps) {
  return (
    <div className="space-y-6">
      <section className="panel-shell p-6 lg:p-8">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <div className="inline-block border border-[var(--line-soft)] bg-white/75 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Account Settings
            </div>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[var(--ink-strong)]">
              Identity and workspace defaults
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <MetricCard label="Display Name" value={previewName} />
            <MetricCard label="Account Email" value={userEmail} />
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <MetricCard label="Portal Role" value={roleLabel} />
        <MetricCard label="Role Source" value={roleSource === "table" ? "Role Table" : "Fallback"} />
        <MetricCard label="Access Mode" value={roleSource === "table" ? "Enforced" : "Setup Pending"} />
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <ProfileSettingsForm
          displayName={displayName}
          userEmail={userEmail}
          defaultStartPage={defaultStartPage}
          startPageOptions={startPageOptions}
          profileMessage={profileMessage}
          saving={saving}
          onSubmit={onProfileSubmit}
          onDraftChange={onProfileDraftChange}
        />

        <div className="space-y-6">
          <WorkspaceIdentityPreview previewName={previewName} userEmail={userEmail} />
          <SecuritySettingsPanel
            roleSource={roleSource}
            roleTableReady={roleTableReady}
            newPassword={newPassword}
            confirmPassword={confirmPassword}
            savingPassword={savingPassword}
            securityMessage={securityMessage}
            onSubmit={onPasswordSubmit}
            onNewPasswordChange={onNewPasswordChange}
            onConfirmPasswordChange={onConfirmPasswordChange}
          />
        </div>
      </section>
    </div>
  );
}

function ProfileSettingsForm({
  displayName,
  userEmail,
  defaultStartPage,
  startPageOptions,
  profileMessage,
  saving,
  onSubmit,
  onDraftChange,
}: {
  displayName: string;
  userEmail: string;
  defaultStartPage: string;
  startPageOptions: PortalStartPageOption[];
  profileMessage: string;
  saving: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onDraftChange: (patch: Partial<SettingsProfileDraft>) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="panel-section p-6">
      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
        Profile
      </div>
      <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
        Account defaults
      </h3>

      <div className="mt-6 grid gap-5">
        <Field label="Display Name">
          <input
            value={displayName}
            onChange={(event) => onDraftChange({ displayName: event.target.value })}
            className={fieldControlClassName}
            placeholder="Example: Chris"
          />
        </Field>

        <Field label="Account Email">
          <input
            value={userEmail}
            disabled
            className={`${fieldControlClassName} text-[var(--ink-muted)]`}
          />
        </Field>

        <Field label="Default Start Page">
          <select
            value={defaultStartPage}
            onChange={(event) => onDraftChange({ defaultStartPage: event.target.value })}
            className={fieldControlClassName}
          >
            {startPageOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {profileMessage ? <FeedbackMessage className="mt-5">{profileMessage}</FeedbackMessage> : null}

      <div className="mt-6 flex justify-end">
        <button type="submit" disabled={saving} className={primaryButtonClassName}>
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>
    </form>
  );
}

function WorkspaceIdentityPreview({
  previewName,
  userEmail,
}: {
  previewName: string;
  userEmail: string;
}) {
  return (
    <section className="panel-section p-6">
      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
        Preview
      </div>
      <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
        Workspace identity
      </h3>

      <div className="mt-5 border border-[var(--line-soft)] bg-[var(--panel-alt)] p-5">
        <div className="text-sm text-[var(--ink-muted)]">Signed-in name</div>
        <div className="mt-2 text-2xl font-semibold text-[var(--ink-strong)]">{previewName}</div>
        <div className="mt-1 text-sm text-[var(--ink-muted)]">{userEmail}</div>
      </div>
    </section>
  );
}

function SecuritySettingsPanel({
  roleSource,
  roleTableReady,
  newPassword,
  confirmPassword,
  savingPassword,
  securityMessage,
  onSubmit,
  onNewPasswordChange,
  onConfirmPasswordChange,
}: {
  roleSource: PortalRoleSource;
  roleTableReady: boolean;
  newPassword: string;
  confirmPassword: string;
  savingPassword: boolean;
  securityMessage: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onNewPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
}) {
  return (
    <section className="panel-section p-6">
      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
        Security
      </div>
      <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
        Account protection
      </h3>

      <div className="mt-5 space-y-4 text-sm text-[var(--ink-soft)]">
        <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-4">
          Use a strong unique password and keep staff access managed from the admin workspace.
        </div>
        {roleSource !== "table" && (
          <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-4">
            {!roleTableReady ? (
              <>Role-aware security is still pending. Ask an owner or admin to finish staff access setup.</>
            ) : (
              <>
                This account is currently unassigned and falling back to{" "}
                <span className="font-medium text-[var(--ink-strong)]">read only</span>. Ask an owner or admin to
                assign the staff role.
              </>
            )}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4 border border-[var(--line-soft)] bg-white p-4">
          <Field label="New Password">
            <input
              type="password"
              value={newPassword}
              onChange={(event) => onNewPasswordChange(event.target.value)}
              className={fieldControlClassName}
            />
          </Field>

          <Field label="Confirm Password">
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => onConfirmPasswordChange(event.target.value)}
              className={fieldControlClassName}
            />
          </Field>

          <button type="submit" disabled={savingPassword} className={primaryButtonClassName}>
            {savingPassword ? "Updating..." : "Update Password"}
          </button>
        </form>

        {securityMessage ? <FeedbackMessage>{securityMessage}</FeedbackMessage> : null}
      </div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      {children}
    </div>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-[var(--line-soft)] bg-white/88 p-4 shadow-[0_10px_28px_rgba(15,23,42,0.05)]">
      <div className="text-sm text-[var(--ink-muted)]">{label}</div>
      <div className="mt-2 break-all text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">{value}</div>
    </div>
  );
}
