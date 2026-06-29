import type { User } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import {
  normalizePortalStartPage,
  normalizePortalStartPageForRole,
} from "@/lib/portal-routes";
import { requirePortalRequestRole, type PortalRole } from "@/lib/server-portal-auth";
import {
  buildInvitePortalEmail,
  buildPasswordResetPortalEmail,
  buildPasswordSetupPortalEmail,
  buildPortalAdminClient,
  getPortalAuthRedirectTo,
  getPortalEmailRuntimeStatus,
  sendPortalEmail,
} from "@/lib/server-auth-email";
import {
  formatPortalAuthRetryAfter,
  getPortalAuthEmailThrottle,
  markPortalAuthEmailSent,
} from "@/lib/server-auth-rate-limit";
import { privateJsonResponse } from "@/lib/server-response";

export const runtime = "nodejs";

const MAX_EMAIL_LENGTH = 254;
const MAX_DISPLAY_NAME_LENGTH = 80;

type TeamRoleRow = {
  user_id: string;
  role: string;
  invite_email: string | null;
  created_at: string;
  updated_at: string;
};

type InviteUserPayload = {
  action?: "upsert" | "send_access_email";
  userId?: string;
  mode?: "setup" | "reset";
  email?: string;
  role?: string;
  displayName?: string;
  defaultStartPage?: string;
};

type TeamMemberStatus = "active" | "invited" | "unassigned";

function cleanDisplayValue(value: string | null | undefined) {
  const trimmed = (value || "").trim();
  if (!trimmed || trimmed.toLowerCase() === "edit") return "";
  return trimmed;
}

function isLikelyEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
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

function getRoleRank(role: PortalRole) {
  switch (role) {
    case "owner":
      return 4;
    case "admin":
      return 3;
    case "office_staff":
      return 2;
    case "read_only":
      return 1;
    case "outside_sales":
    case "sales_rep":
      return 0;
    default:
      return 0;
  }
}

function isPrivilegedRole(role: PortalRole | null | undefined) {
  return role === "owner" || role === "admin";
}

function getRoleFromRows(rolesByUserId: Map<string, TeamRoleRow>, userId: string) {
  const role = rolesByUserId.get(userId)?.role;
  return isPortalRole(role) ? role : null;
}

function canManagePrivilegedAccess(actorRole: PortalRole) {
  return actorRole === "owner";
}

async function listAllUsers(adminClient: ReturnType<typeof buildPortalAdminClient>) {
  const perPage = 200;
  const users: User[] = [];
  let page = 1;

  while (true) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage });

    if (error) {
      throw error;
    }

    users.push(...data.users);

    if (data.users.length < perPage) {
      break;
    }

    page += 1;
  }

  return users;
}

function getDisplayName(user: User) {
  const metadata = (user.user_metadata as Record<string, unknown> | undefined) ?? {};
  return cleanDisplayValue(metadata.display_name as string | undefined) || cleanDisplayValue(user.email) || "User";
}

function getDefaultStartPage(user: User) {
  const metadata = (user.user_metadata as Record<string, unknown> | undefined) ?? {};
  const value = cleanDisplayValue(metadata.default_start_page as string | undefined);
  return normalizePortalStartPage(value);
}

function getTeamMemberStatus(user: User, roleSource: "table" | "fallback"): TeamMemberStatus {
  if (roleSource === "fallback") {
    return "unassigned";
  }

  if (user.email_confirmed_at || user.last_sign_in_at) {
    return "active";
  }

  return "invited";
}

function toTeamMember(user: User, roleRow?: TeamRoleRow) {
  const role = isPortalRole(roleRow?.role) ? roleRow.role : "read_only";
  const roleSource = isPortalRole(roleRow?.role) ? "table" : "fallback";

  return {
    userId: user.id,
    email: cleanDisplayValue(user.email) || cleanDisplayValue(roleRow?.invite_email) || "",
    inviteEmail: cleanDisplayValue(roleRow?.invite_email) || null,
    displayName: getDisplayName(user),
    role,
    roleSource,
    status: getTeamMemberStatus(user, roleSource),
    defaultStartPage: getDefaultStartPage(user),
    invitedAt: user.invited_at ?? null,
    createdAt: user.created_at ?? null,
    emailConfirmedAt: user.email_confirmed_at ?? null,
    lastSignInAt: user.last_sign_in_at ?? null,
    updatedAt: roleRow?.updated_at ?? null,
  };
}

function getInviteMessage(mode: "invited" | "updated", email: string) {
  if (mode === "invited") {
    return `Invite sent to ${email}. They can accept it from their email and finish setup in the portal.`;
  }

  return `Access updated for ${email}. If they need help getting in, use the roster action to send a fresh setup or reset email.`;
}

function getAccessEmailMode(user: User, requestedMode?: "setup" | "reset") {
  if (requestedMode === "setup" || requestedMode === "reset") {
    return requestedMode;
  }

  if (user.email_confirmed_at || user.last_sign_in_at) {
    return "reset";
  }

  return "setup";
}

function getEmailRuntimeError(context: string) {
  const emailRuntime = getPortalEmailRuntimeStatus(context);
  return emailRuntime.ready ? "" : emailRuntime.detail;
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePortalRequestRole(request, "admin");
    if (!auth.ok) {
      return privateJsonResponse({ error: auth.error }, { status: auth.status });
    }

    const adminClient = buildPortalAdminClient();
    const [users, rolesResult] = await Promise.all([
      listAllUsers(adminClient),
      adminClient
        .from("app_user_roles")
        .select("user_id, role, invite_email, created_at, updated_at")
        .order("created_at", { ascending: true }),
    ]);

    if (rolesResult.error) {
      return privateJsonResponse({ error: "Team roles could not be loaded." }, { status: 500 });
    }

    const rolesByUserId = new Map(
      ((rolesResult.data as TeamRoleRow[] | null) ?? []).map((row) => [row.user_id, row])
    );

    const members = users
      .map((user) => toTeamMember(user, rolesByUserId.get(user.id)))
      .sort((left, right) => {
        const rankDelta = getRoleRank(right.role) - getRoleRank(left.role);
        if (rankDelta !== 0) return rankDelta;

        const statusOrder = { active: 0, invited: 1, unassigned: 2 };
        const statusDelta = statusOrder[left.status] - statusOrder[right.status];
        if (statusDelta !== 0) return statusDelta;

        return left.displayName.localeCompare(right.displayName);
      });

    return privateJsonResponse({ members });
  } catch (error) {
    console.error("Admin team GET route error:", error);
    return privateJsonResponse({ error: "Failed to load team access." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePortalRequestRole(request, "admin");
    if (!auth.ok) {
      return privateJsonResponse({ error: auth.error }, { status: auth.status });
    }

    const payload = (await request.json().catch(() => ({}))) as InviteUserPayload;
    const action = payload.action === "send_access_email" ? "send_access_email" : "upsert";
    const adminClient = buildPortalAdminClient();
    const users = await listAllUsers(adminClient);
    const { data: roleRows, error: roleRowsError } = await adminClient
      .from("app_user_roles")
      .select("user_id, role, invite_email, created_at, updated_at");

    if (roleRowsError) {
      console.error("Admin invite role preload error:", roleRowsError);
      return privateJsonResponse({ error: "Team roles could not be checked." }, { status: 500 });
    }

    const allRoleRows = (roleRows as TeamRoleRow[] | null) ?? [];
    const rolesByUserId = new Map(allRoleRows.map((row) => [row.user_id, row]));

    if (action === "send_access_email") {
      const targetUserId = cleanDisplayValue(payload.userId);

      if (!targetUserId) {
        return privateJsonResponse({ error: "A user is required before sending access email." }, { status: 400 });
      }

      const targetUser = users.find((user) => user.id === targetUserId);

      if (!targetUser) {
        return privateJsonResponse({ error: "That user could not be found anymore." }, { status: 404 });
      }

      const targetEmail = cleanDisplayValue(targetUser.email);
      if (!targetEmail) {
        return privateJsonResponse({ error: "That user does not have an email address on file." }, { status: 400 });
      }

      const targetRole = getRoleFromRows(rolesByUserId, targetUser.id);
      if (isPrivilegedRole(targetRole) && !canManagePrivilegedAccess(auth.role)) {
        return privateJsonResponse(
          { error: "Only owners can send access emails for owner or admin accounts." },
          { status: 403 }
        );
      }

      const accessMode = getAccessEmailMode(targetUser, payload.mode);
      const emailRuntimeError = getEmailRuntimeError(
        accessMode === "setup" ? "Portal setup email" : "Portal reset email"
      );
      if (emailRuntimeError) {
        return privateJsonResponse({ error: emailRuntimeError }, { status: 503 });
      }

      const throttle = getPortalAuthEmailThrottle(targetUser, "password_link");

      if (!throttle.allowed) {
        return privateJsonResponse({
          ok: true,
          mode: accessMode,
          message: `A recent ${accessMode === "setup" ? "setup" : "reset"} email is already active for ${targetEmail}. Ask them to check email again or wait ${formatPortalAuthRetryAfter(throttle.retryAfterSeconds)}.`,
        });
      }

      const { data, error } = await adminClient.auth.admin.generateLink({
        type: "recovery",
        email: targetEmail,
        options: {
          redirectTo: getPortalAuthRedirectTo(request.nextUrl.origin, {
            mode: accessMode,
          }),
        },
      });

      if (error || !data.user) {
        console.error("Admin access email link generation error:", error);
        return privateJsonResponse(
          { error: error?.message || "The access email could not be created." },
          { status: 500 }
        );
      }

      try {
        const displayName =
          typeof data.user.user_metadata?.display_name === "string"
            ? data.user.user_metadata.display_name
            : null;
        const authEmail =
          accessMode === "setup"
            ? buildPasswordSetupPortalEmail({
                email: targetEmail,
                displayName,
                actionLink: data.properties.action_link,
              })
            : buildPasswordResetPortalEmail({
                email: targetEmail,
                displayName,
                actionLink: data.properties.action_link,
              });

        await sendPortalEmail({
          to: targetEmail,
          subject: authEmail.subject,
          text: authEmail.text,
          html: authEmail.html,
        });

        await markPortalAuthEmailSent({
          adminClient,
          user: data.user,
          action: "password_link",
        });
      } catch (sendError) {
        console.error("Admin access email send error:", sendError);
        return privateJsonResponse(
          {
            error:
              sendError instanceof Error
                ? sendError.message
                : "The access email could not be sent. Check Resend email configuration.",
          },
          { status: 500 }
        );
      }

      return privateJsonResponse({
        ok: true,
        mode: accessMode,
        message:
          accessMode === "setup"
            ? `Setup email sent to ${targetEmail}.`
            : `Password reset email sent to ${targetEmail}.`,
      });
    }

    const email = cleanDisplayValue(payload.email).toLowerCase();
    const displayName = cleanDisplayValue(payload.displayName);
    const role = isPortalRole(payload.role) ? payload.role : "office_staff";
    const cleanStartPage = cleanDisplayValue(payload.defaultStartPage);
    const defaultStartPage = normalizePortalStartPageForRole(cleanStartPage, role);

    if (!email) {
      return privateJsonResponse({ error: "Email is required." }, { status: 400 });
    }

    if (email.length > MAX_EMAIL_LENGTH || !isLikelyEmail(email)) {
      return privateJsonResponse({ error: "Enter a valid email address." }, { status: 400 });
    }

    if (displayName.length > MAX_DISPLAY_NAME_LENGTH) {
      return privateJsonResponse(
        { error: `Display name must be ${MAX_DISPLAY_NAME_LENGTH} characters or less.` },
        { status: 400 }
      );
    }

    const existingUser = users.find((user) => cleanDisplayValue(user.email).toLowerCase() === email);
    const metadataPatch: Record<string, unknown> = {
      default_start_page: defaultStartPage,
    };

    if (displayName) {
      metadataPatch.display_name = displayName;
    }

    let userId = existingUser?.id || "";
    let mode: "invited" | "updated" = existingUser ? "updated" : "invited";
    let pendingInviteEmail: ReturnType<typeof buildInvitePortalEmail> | null = null;
    const existingRole = existingUser ? getRoleFromRows(rolesByUserId, existingUser.id) : null;
    const ownerCount = allRoleRows.filter((row) => row.role === "owner").length;
    const privilegedCount = allRoleRows.filter((row) => row.role === "owner" || row.role === "admin").length;

    if ((isPrivilegedRole(existingRole) || isPrivilegedRole(role)) && !canManagePrivilegedAccess(auth.role)) {
      return privateJsonResponse(
        { error: "Only owners can assign or change owner/admin access." },
        { status: 403 }
      );
    }

    if (existingRole === "owner" && role !== "owner" && ownerCount <= 1) {
      return privateJsonResponse(
        { error: "Keep at least one owner assigned before changing this role." },
        { status: 400 }
      );
    }

    if (isPrivilegedRole(existingRole) && !isPrivilegedRole(role) && privilegedCount <= 1) {
      return privateJsonResponse(
        { error: "Keep at least one owner or admin assigned before lowering this role." },
        { status: 400 }
      );
    }

    if (existingUser) {
      const nextMetadata = {
        ...(((existingUser.user_metadata as Record<string, unknown> | undefined) ?? {})),
        ...metadataPatch,
      };

      const { error: updateError } = await adminClient.auth.admin.updateUserById(existingUser.id, {
        user_metadata: nextMetadata,
      });

      if (updateError) {
        console.error("Admin invite update user error:", updateError);
        return privateJsonResponse({ error: "The existing user could not be updated." }, { status: 500 });
      }
    } else {
      const emailRuntimeError = getEmailRuntimeError("Portal invite email");
      if (emailRuntimeError) {
        return privateJsonResponse({ error: emailRuntimeError }, { status: 503 });
      }

      const { data: inviteData, error: inviteError } = await adminClient.auth.admin.generateLink({
        type: "invite",
        email,
        options: {
          data: metadataPatch,
          redirectTo: getPortalAuthRedirectTo(request.nextUrl.origin, { mode: "setup" }),
        },
      });

      if (inviteError || !inviteData.user) {
        console.error("Admin invite user error:", inviteError);
        return privateJsonResponse({ error: inviteError?.message || "The invite could not be sent." }, { status: 500 });
      }

      userId = inviteData.user.id;
      mode = "invited";
      pendingInviteEmail = buildInvitePortalEmail({
        email,
        displayName,
        actionLink: inviteData.properties.action_link,
      });
    }

    const { error: roleError } = await adminClient.from("app_user_roles").upsert(
      {
        user_id: userId,
        role,
        invite_email: email,
      },
      { onConflict: "user_id" }
    );

    if (roleError) {
      console.error("Admin invite role upsert error:", roleError);
      return privateJsonResponse({ error: "The user role could not be saved." }, { status: 500 });
    }

    if (pendingInviteEmail) {
      try {
        await sendPortalEmail({
          to: email,
          subject: pendingInviteEmail.subject,
          text: pendingInviteEmail.text,
          html: pendingInviteEmail.html,
        });
      } catch (sendError) {
        console.error("Admin invite email send error:", sendError);
        return privateJsonResponse(
          {
            error:
              sendError instanceof Error
                ? sendError.message
                : "The setup email could not be sent. Check Resend email configuration.",
          },
          { status: 500 }
        );
      }
    }

    return privateJsonResponse({
      ok: true,
      mode,
      message: getInviteMessage(mode, email),
    });
  } catch (error) {
    console.error("Admin team POST route error:", error);
    return privateJsonResponse({ error: "Failed to invite the user." }, { status: 500 });
  }
}
