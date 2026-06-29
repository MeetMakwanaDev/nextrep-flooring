import { NextRequest } from "next/server";
import type { User } from "@supabase/supabase-js";
import {
  buildPasswordResetPortalEmail,
  buildPortalAdminClient,
  getPortalAuthRedirectTo,
  getPortalEmailRuntimeStatus,
  sendPortalEmail,
} from "@/lib/server-auth-email";
import {
  getPortalAuthEmailThrottle,
  markPortalAuthEmailSent,
} from "@/lib/server-auth-rate-limit";
import { privateJsonResponse } from "@/lib/server-response";

export const runtime = "nodejs";

type PasswordResetPayload = {
  email?: string;
};

const GENERIC_RESET_MESSAGE = "If that account exists, a reset link is on its way.";
const RESET_REQUEST_WINDOW_MS = 10 * 60 * 1000;
const MAX_RESET_REQUESTS_PER_IP_WINDOW = 20;
const MAX_RESET_REQUESTS_PER_EMAIL_WINDOW = 5;
const resetRequestAttempts = new Map<string, { count: number; resetAt: number }>();

function cleanDisplayValue(value: string | null | undefined) {
  return (value || "").trim();
}

function isLikelyEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function genericResetResponse() {
  return privateJsonResponse({
    ok: true,
    message: GENERIC_RESET_MESSAGE,
  });
}

function consumeResetRequest(key: string, limit: number) {
  const now = Date.now();
  const current = resetRequestAttempts.get(key);

  if (!current || current.resetAt <= now) {
    resetRequestAttempts.set(key, {
      count: 1,
      resetAt: now + RESET_REQUEST_WINDOW_MS,
    });
    return true;
  }

  if (current.count >= limit) {
    return false;
  }

  current.count += 1;
  resetRequestAttempts.set(key, current);
  return true;
}

function getRequestIp(request: NextRequest) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

async function findUserByEmail(
  adminClient: ReturnType<typeof buildPortalAdminClient>,
  email: string
) {
  const perPage = 200;
  let page = 1;

  while (true) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage });

    if (error) {
      throw error;
    }

    const user = data.users.find(
      (entry: User) => cleanDisplayValue(entry.email).toLowerCase() === email
    );

    if (user) return user;
    if (data.users.length < perPage) return null;

    page += 1;
  }
}

export async function POST(request: NextRequest) {
  try {
    const payload = (await request.json().catch(() => ({}))) as PasswordResetPayload;
    const email = cleanDisplayValue(payload.email).toLowerCase();
    const requestIp = getRequestIp(request);

    if (!email) {
      return privateJsonResponse({ error: "Email is required." }, { status: 400 });
    }

    const ipAllowed = consumeResetRequest(`ip:${requestIp}`, MAX_RESET_REQUESTS_PER_IP_WINDOW);
    const emailAllowed = consumeResetRequest(`email:${email}`, MAX_RESET_REQUESTS_PER_EMAIL_WINDOW);
    if (!ipAllowed || !emailAllowed) {
      return genericResetResponse();
    }

    if (!isLikelyEmail(email)) {
      return genericResetResponse();
    }

    const emailRuntime = getPortalEmailRuntimeStatus("Portal reset email");
    if (!emailRuntime.ready) {
      return genericResetResponse();
    }

    const adminClient = buildPortalAdminClient();
    const existingUser = await findUserByEmail(adminClient, email);

    if (!existingUser) {
      return genericResetResponse();
    }

    const throttle = getPortalAuthEmailThrottle(existingUser, "password_link");
    if (!throttle.allowed) {
      return genericResetResponse();
    }

    const { data, error } = await adminClient.auth.admin.generateLink({
      type: "recovery",
      email,
      options: {
        redirectTo: getPortalAuthRedirectTo(request.nextUrl.origin, { mode: "reset" }),
      },
    });

    if (error || !data.user) {
      console.error("Password reset link generation error:", error);
      return genericResetResponse();
    }

    try {
      const resetEmail = buildPasswordResetPortalEmail({
        email,
        displayName:
          typeof data.user.user_metadata?.display_name === "string"
            ? data.user.user_metadata.display_name
            : null,
        actionLink: data.properties.action_link,
      });

      await sendPortalEmail({
        to: email,
        subject: resetEmail.subject,
        text: resetEmail.text,
        html: resetEmail.html,
      });

      await markPortalAuthEmailSent({
        adminClient,
        user: data.user,
        action: "password_link",
      });
    } catch (sendError) {
      console.error("Password reset email send error:", sendError);
      return genericResetResponse();
    }

    return genericResetResponse();
  } catch (error) {
    console.error("Password reset route error:", error);
    return genericResetResponse();
  }
}
