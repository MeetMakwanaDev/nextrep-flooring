"use client";

import { FormEvent, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import { FeedbackMessage } from "@/components/feedback-state";
import {
  AdminAccessEmailModal,
  AdminEditAccessModal,
  AdminHeaderPanel,
  AdminInviteUserModal,
  AdminRecentActivityPanel,
  AdminRestrictedPanel,
  AdminSettingsGrid,
  AdminUsersPanel,
} from "@/components/admin-page-ui";
import {
  DEFAULT_PORTAL_START_PAGE,
  OUTSIDE_SALES_START_PAGE,
} from "@/lib/portal-routes";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import {
  portalHasMinRole,
  type PortalRole,
  usePortalIdentity,
} from "@/lib/portal-role";
import {
  ROLE_OPTIONS,
  getStartPageLabel,
  getTeamActivity,
  isPrivilegedRole,
  type TeamMember,
} from "@/lib/admin-page-helpers";
import { supabase } from "@/lib/supabase";

export default function AdminPage() {
  return (
    <Suspense fallback={<AuthStateScreen state="checking" />}>
      <AdminPageContent />
    </Suspense>
  );
}
function AdminPageContent() {
  const router = useRouter();
  const identity = usePortalIdentity();
  const formRef = useRef<HTMLFormElement | null>(null);

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loadingTeam, setLoadingTeam] = useState(true);
  const [submittingInvite, setSubmittingInvite] = useState(false);
  const [message, setMessage] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteDisplayName, setInviteDisplayName] = useState("");
  const [inviteRole, setInviteRole] = useState<PortalRole>("office_staff");
  const [inviteStartPage, setInviteStartPage] = useState(DEFAULT_PORTAL_START_PAGE);
  const [invitePanelOpen, setInvitePanelOpen] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editEmail, setEditEmail] = useState("");
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editRole, setEditRole] = useState<PortalRole>("office_staff");
  const [editStartPage, setEditStartPage] = useState(DEFAULT_PORTAL_START_PAGE);
  const [sendingAccessEmailFor, setSendingAccessEmailFor] = useState<string | null>(null);
  const [accessEmailPendingMember, setAccessEmailPendingMember] = useState<TeamMember | null>(null);

  const canManageAdmin = useMemo(() => portalHasMinRole(identity.role, "admin"), [identity.role]);
  const canManagePrivilegedAccess = identity.role === "owner";
  const availableRoleOptions = useMemo(
    () =>
      canManagePrivilegedAccess
        ? ROLE_OPTIONS
        : ROLE_OPTIONS.filter((option) => !isPrivilegedRole(option.value)),
    [canManagePrivilegedAccess]
  );
  const editingMember = useMemo(
    () => members.find((member) => member.userId === editingMemberId) ?? null,
    [editingMemberId, members]
  );
  const editingCurrentUser = editingMember?.userId === identity.userId;

  const fetchWithAccessToken = useCallback(async (input: string, init?: RequestInit, label = "Portal request") => {
    const {
      data: { session },
    } = await withPortalDataTimeout(supabase.auth.getSession(), `${label} session`);

    const headers = new Headers(init?.headers);
    if (session?.access_token) {
      headers.set("Authorization", `Bearer ${session.access_token}`);
    }

    return withPortalDataTimeout(
      fetch(input, {
        ...init,
        headers,
      }),
      label
    );
  }, []);

  const loadMembers = useCallback(async () => {
    if (!canManageAdmin) {
      setLoadingTeam(false);
      return;
    }

    setLoadingTeam(true);
    setMessage("");

    try {
      const response = await fetchWithAccessToken("/api/admin/team", undefined, "Team access");
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        members?: TeamMember[];
      };

      if (!response.ok) {
        setMembers([]);
        setMessage(payload.error || "Team access could not be loaded.");
        return;
      }

      setMembers(payload.members ?? []);
    } catch (error) {
      setMembers([]);
      setMessage(getPortalAsyncErrorMessage(error, "Team access could not be loaded."));
    } finally {
      setLoadingTeam(false);
    }
  }, [canManageAdmin, fetchWithAccessToken]);

  useEffect(() => {
    if (!identity.loading && !identity.authenticated) {
      router.push("/login");
    }
  }, [identity.authenticated, identity.loading, router]);

  useEffect(() => {
    if (!identity.loading && identity.authenticated) {
      void loadMembers();
    }
  }, [identity.authenticated, identity.loading, loadMembers]);

  useEffect(() => {
    if (!canManagePrivilegedAccess && isPrivilegedRole(inviteRole)) {
      setInviteRole("office_staff");
      if (inviteStartPage === "/admin") {
        setInviteStartPage(DEFAULT_PORTAL_START_PAGE);
      }
    }

    if (!canManagePrivilegedAccess && isPrivilegedRole(editRole)) {
      setEditRole("office_staff");
      if (editStartPage === "/admin") {
        setEditStartPage(DEFAULT_PORTAL_START_PAGE);
      }
    }
  }, [canManagePrivilegedAccess, editRole, editStartPage, inviteRole, inviteStartPage]);

  const stats = useMemo(() => {
    const active = members.filter((member) => member.status === "active").length;
    const invited = members.filter((member) => member.status === "invited").length;
    const admins = members.filter((member) => member.role === "owner" || member.role === "admin").length;

    return {
      total: members.length,
      active,
      invited,
      admins,
    };
  }, [members]);

  const recentActivity = useMemo(() => {
    return members
      .map((member) => ({
        member,
        activity: getTeamActivity(member),
      }))
      .sort((left, right) => {
        const leftTime = left.activity.at ? new Date(left.activity.at).getTime() : 0;
        const rightTime = right.activity.at ? new Date(right.activity.at).getTime() : 0;
        return rightTime - leftTime;
      })
      .slice(0, 4);
  }, [members]);

  async function handleInviteSubmit(e: FormEvent) {
    e.preventDefault();

    if (!canManageAdmin) {
      setMessage("Only owners and admins can invite users.");
      return;
    }

    if (!inviteEmail.trim()) {
      setMessage("Email is required.");
      return;
    }

    if (
      !canManagePrivilegedAccess &&
      isPrivilegedRole(inviteRole)
    ) {
      setMessage("Only owners can assign or change owner/admin access.");
      return;
    }

    setSubmittingInvite(true);
    setMessage("");

    try {
      const response = await fetchWithAccessToken(
        "/api/admin/team",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: inviteEmail,
            role: inviteRole,
            displayName: inviteDisplayName,
            defaultStartPage: inviteStartPage,
          }),
        },
        "Team invite"
      );

      const payload = (await withPortalDataTimeout(
        response.json().catch(() => ({})),
        "Team invite response"
      )) as {
        error?: string;
        message?: string;
      };

      if (!response.ok) {
        setMessage(payload.error || "The invite could not be sent.");
        return;
      }

      resetInviteForm();
      setInvitePanelOpen(false);
      setMessage(payload.message || "Access saved.");
      await loadMembers();
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "The invite could not be sent."));
    } finally {
      setSubmittingInvite(false);
    }
  }

  async function handleEditAccessSubmit() {
    if (!editingMember) return;

    if (!canManageAdmin) {
      setMessage("Only owners and admins can update users.");
      return;
    }

    if (!editEmail.trim()) {
      setMessage("Email is required.");
      return;
    }

    if (
      !canManagePrivilegedAccess &&
      (isPrivilegedRole(editRole) || isPrivilegedRole(editingMember.role))
    ) {
      setMessage("Only owners can assign or change owner/admin access.");
      return;
    }

    setSubmittingInvite(true);
    setMessage("");

    try {
      const response = await fetchWithAccessToken(
        "/api/admin/team",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: editEmail,
            role: editRole,
            displayName: editDisplayName,
            defaultStartPage: editStartPage,
          }),
        },
        "Team access update"
      );

      const payload = (await withPortalDataTimeout(
        response.json().catch(() => ({})),
        "Team access update response"
      )) as {
        error?: string;
        message?: string;
      };

      if (!response.ok) {
        setMessage(payload.error || "The user access could not be saved.");
        return;
      }

      resetEditForm();
      setMessage(payload.message || "Access saved.");
      await loadMembers();
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "The user access could not be saved."));
    } finally {
      setSubmittingInvite(false);
    }
  }

  async function handleSendAccessEmail(member: TeamMember) {
    if (!canManageAdmin) {
      setMessage("Only owners and admins can send access email.");
      return;
    }

    if (!canManagePrivilegedAccess && isPrivilegedRole(member.role)) {
      setMessage("Only owners can send access email for owner/admin accounts.");
      return;
    }

    setSendingAccessEmailFor(member.userId);
    setMessage("");

    try {
      const response = await fetchWithAccessToken(
        "/api/admin/team",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            action: "send_access_email",
            userId: member.userId,
            mode: member.status === "active" ? "reset" : "setup",
          }),
        },
        "Access email"
      );

      const payload = (await withPortalDataTimeout(
        response.json().catch(() => ({})),
        "Access email response"
      )) as {
        error?: string;
        message?: string;
      };

      if (!response.ok) {
        setMessage(payload.error || "The access email could not be sent.");
        return;
      }

      setMessage(payload.message || "Access email sent.");
      setAccessEmailPendingMember(null);
      await loadMembers();
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "The access email could not be sent."));
    } finally {
      setSendingAccessEmailFor(null);
    }
  }

  function resetInviteForm() {
    setInviteEmail("");
    setInviteDisplayName("");
    setInviteRole("office_staff");
    setInviteStartPage(DEFAULT_PORTAL_START_PAGE);
  }

  function resetEditForm() {
    setEditingMemberId(null);
    setEditEmail("");
    setEditDisplayName("");
    setEditRole("office_staff");
    setEditStartPage(DEFAULT_PORTAL_START_PAGE);
  }

  function startEditingMember(member: TeamMember) {
    if (!canManagePrivilegedAccess && isPrivilegedRole(member.role)) {
      setMessage("Only owners can change owner/admin access.");
      return;
    }

    const nextRole = member.role === "outside_sales" ? "sales_rep" : member.role;
    setEditEmail(member.email || member.inviteEmail || "");
    setEditDisplayName(member.displayName);
    setEditRole(nextRole);
    setEditStartPage(
      nextRole === "sales_rep"
        ? OUTSIDE_SALES_START_PAGE
        : member.defaultStartPage || DEFAULT_PORTAL_START_PAGE
    );
    setEditingMemberId(member.userId);
    setMessage("");
  }

  function handleInviteRoleChange(nextRole: PortalRole) {
    setInviteRole(nextRole);
    if (nextRole === "sales_rep") {
      setInviteStartPage(OUTSIDE_SALES_START_PAGE);
    }
    if (inviteStartPage === "/admin" && nextRole !== "admin" && nextRole !== "owner") {
      setInviteStartPage(DEFAULT_PORTAL_START_PAGE);
    }
  }

  function handleEditRoleChange(nextRole: PortalRole) {
    setEditRole(nextRole);
    if (nextRole === "sales_rep") {
      setEditStartPage(OUTSIDE_SALES_START_PAGE);
    }
    if (editStartPage === "/admin" && nextRole !== "admin" && nextRole !== "owner") {
      setEditStartPage(DEFAULT_PORTAL_START_PAGE);
    }
  }

  if (identity.loading) return <AuthStateScreen state="checking" />;

  if (!identity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="Admin" userEmail={identity.userEmail}>
      <div className="space-y-4">
        <AdminHeaderPanel
          active={stats.active}
          invited={stats.invited}
          role={identity.role}
          total={stats.total}
        />

        {!canManageAdmin ? (
          <AdminRestrictedPanel />
        ) : (
          <>
            {message ? <FeedbackMessage>{message}</FeedbackMessage> : null}

            <AdminUsersPanel
              activeCount={stats.active}
              canManagePrivilegedAccess={canManagePrivilegedAccess}
              currentUserId={identity.userId}
              loading={loadingTeam}
              members={members}
              sendingAccessEmailFor={sendingAccessEmailFor}
              totalCount={stats.total}
              onAddUser={() => setInvitePanelOpen(true)}
              onEditMember={startEditingMember}
              onSendAccessEmail={setAccessEmailPendingMember}
            />

            <AdminSettingsGrid
              active={stats.active}
              admins={stats.admins}
              defaultPageLabel={getStartPageLabel(DEFAULT_PORTAL_START_PAGE)}
              invited={stats.invited}
            />

            <AdminRecentActivityPanel
              loading={loadingTeam}
              rows={recentActivity}
              onRefresh={() => void loadMembers()}
            />

          </>
        )}

        {invitePanelOpen && (
          <AdminInviteUserModal
            availableRoleOptions={availableRoleOptions}
            displayName={inviteDisplayName}
            email={inviteEmail}
            formRef={formRef}
            role={inviteRole}
            startPage={inviteStartPage}
            submitting={submittingInvite}
            onCancel={() => {
              if (!submittingInvite) setInvitePanelOpen(false);
            }}
            onDisplayNameChange={setInviteDisplayName}
            onEmailChange={setInviteEmail}
            onRoleChange={handleInviteRoleChange}
            onConfirm={() => formRef.current?.requestSubmit()}
            onStartPageChange={setInviteStartPage}
            onSubmit={handleInviteSubmit}
          />
        )}

        {editingMember && (
          <AdminEditAccessModal
            availableRoleOptions={availableRoleOptions}
            displayName={editDisplayName}
            editingCurrentUser={editingCurrentUser}
            email={editEmail}
            role={editRole}
            startPage={editStartPage}
            submitting={submittingInvite}
            onCancel={() => {
              if (!submittingInvite) resetEditForm();
            }}
            onDisplayNameChange={setEditDisplayName}
            onEmailChange={setEditEmail}
            onRoleChange={handleEditRoleChange}
            onConfirm={() => void handleEditAccessSubmit()}
            onStartPageChange={setEditStartPage}
          />
        )}

        {accessEmailPendingMember && (
          <AdminAccessEmailModal
            member={accessEmailPendingMember}
            sending={sendingAccessEmailFor === accessEmailPendingMember.userId}
            onCancel={() => setAccessEmailPendingMember(null)}
            onConfirm={() => void handleSendAccessEmail(accessEmailPendingMember)}
          />
        )}
      </div>
    </AppShell>
  );
}
