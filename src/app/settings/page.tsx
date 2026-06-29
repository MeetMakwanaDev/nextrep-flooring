"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import {
  SettingsWorkspace,
  cleanSettingsDisplayValue,
  type SettingsProfileDraft,
} from "@/components/settings-page-ui";
import {
  getPortalRoleLabel,
  usePortalIdentity,
} from "@/lib/portal-role";
import {
  getPortalStartPageOptionsForRole,
  normalizePortalStartPageForRole,
} from "@/lib/portal-routes";
import { supabase } from "@/lib/supabase";

export default function SettingsPage() {
  const router = useRouter();
  const identity = usePortalIdentity();

  const [saving, setSaving] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [securityMessage, setSecurityMessage] = useState("");
  const [profileDraft, setProfileDraft] = useState<SettingsProfileDraft | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    if (!identity.loading && !identity.authenticated) {
      router.push("/login");
    }
  }, [identity.authenticated, identity.loading, router]);

  const identityProfile = useMemo<SettingsProfileDraft>(
    () => ({
      userEmail: identity.userEmail,
      displayName: identity.displayName,
      defaultStartPage: normalizePortalStartPageForRole(identity.defaultStartPage, identity.role),
    }),
    [identity.defaultStartPage, identity.displayName, identity.role, identity.userEmail]
  );
  const effectiveProfile =
    profileDraft && profileDraft.userEmail === identity.userEmail
      ? profileDraft
      : identityProfile;
  const displayName = effectiveProfile.displayName;
  const defaultStartPage = effectiveProfile.defaultStartPage;
  const userEmail = effectiveProfile.userEmail;

  function updateProfileDraft(patch: Partial<SettingsProfileDraft>) {
    setProfileDraft((current) => ({
      ...(current && current.userEmail === identity.userEmail ? current : identityProfile),
      ...patch,
    }));
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setProfileMessage("");

    const nextDisplayName = displayName.trim();
    if (!nextDisplayName) {
      setProfileMessage("Display name is required.");
      setSaving(false);
      return;
    }

    const nextStartPage = normalizePortalStartPageForRole(effectiveProfile.defaultStartPage, identity.role);
    const { error } = await supabase.auth.updateUser({
      data: {
        display_name: nextDisplayName,
        default_start_page: nextStartPage,
      },
    });

    setSaving(false);

    if (error) {
      setProfileMessage(error.message);
      return;
    }

    setProfileDraft({
      userEmail: effectiveProfile.userEmail,
      displayName: nextDisplayName,
      defaultStartPage: nextStartPage,
    });
    setProfileMessage("Settings updated.");
  }

  async function handlePasswordChange(e: FormEvent) {
    e.preventDefault();
    setSavingPassword(true);
    setSecurityMessage("");

    if (newPassword.length < 8) {
      setSecurityMessage("Use at least 8 characters for the new password.");
      setSavingPassword(false);
      return;
    }

    if (newPassword !== confirmPassword) {
      setSecurityMessage("The password confirmation does not match.");
      setSavingPassword(false);
      return;
    }

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    setSavingPassword(false);

    if (error) {
      setSecurityMessage(error.message);
      return;
    }

    setNewPassword("");
    setConfirmPassword("");
    setSecurityMessage("Password updated.");
  }

  const previewName = useMemo(() => cleanSettingsDisplayValue(displayName) || "User", [displayName]);

  const startPageOptions = useMemo(() => {
    return getPortalStartPageOptionsForRole(identity.role);
  }, [identity.role]);

  const roleLabel = useMemo(() => getPortalRoleLabel(identity.role), [identity.role]);

  if (identity.loading) return <AuthStateScreen state="checking" />;

  if (!identity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="Settings" userEmail={identity.userEmail}>
      <SettingsWorkspace
        previewName={previewName}
        userEmail={userEmail}
        roleLabel={roleLabel}
        roleSource={identity.roleSource}
        roleTableReady={identity.roleTableReady}
        displayName={displayName}
        defaultStartPage={defaultStartPage}
        startPageOptions={startPageOptions}
        profileMessage={profileMessage}
        securityMessage={securityMessage}
        saving={saving}
        savingPassword={savingPassword}
        newPassword={newPassword}
        confirmPassword={confirmPassword}
        onProfileSubmit={handleSaveProfile}
        onPasswordSubmit={handlePasswordChange}
        onProfileDraftChange={updateProfileDraft}
        onNewPasswordChange={setNewPassword}
        onConfirmPasswordChange={setConfirmPassword}
      />
    </AppShell>
  );
}
