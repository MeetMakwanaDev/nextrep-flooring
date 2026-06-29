import { getTrustedPortalOrigin } from "@/lib/server-origin";
import { buildSupabaseServiceClient } from "@/lib/server-supabase";

const PORTAL_NAME = "Next Step Flooring";
const PORTAL_LOGIN_PATH = "/login";
const RESEND_API_KEY_ENV = "RESEND_API_KEY";
const PACKET_EMAIL_FROM_ENV = "PACKET_EMAIL_FROM";

function cleanDisplayValue(value: string | null | undefined) {
  const trimmed = (value || "").trim();
  if (!trimmed || trimmed.toLowerCase() === "edit") return "";
  return trimmed;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function getPortalEmailRuntimeStatus(context = "Portal email") {
  const fromEmail = cleanDisplayValue(process.env[PACKET_EMAIL_FROM_ENV]);
  const missingKeys = [
    !process.env[RESEND_API_KEY_ENV]?.trim() ? RESEND_API_KEY_ENV : "",
    !fromEmail ? PACKET_EMAIL_FROM_ENV : "",
  ].filter(Boolean);

  if (missingKeys.length > 0) {
    return {
      ready: false,
      missingKeys,
      provider: "Resend",
      fromEmail,
      detail: `${context} is not configured yet. Add ${missingKeys.join(" and ")} in .env.local for local release, or in the production environment settings.`,
    };
  }

  return {
    ready: true,
    missingKeys,
    provider: "Resend",
    fromEmail,
    detail: "Resend and sender email keys are present for invites, resets, packets, and customer document email.",
  };
}

function getPortalEmailConfig() {
  const resendApiKey = process.env[RESEND_API_KEY_ENV];
  const fromEmail = process.env[PACKET_EMAIL_FROM_ENV];
  const status = getPortalEmailRuntimeStatus();

  if (!status.ready || !resendApiKey || !fromEmail) {
    throw new Error(status.detail);
  }

  return {
    resendApiKey,
    fromEmail,
  };
}

export function buildPortalAdminClient() {
  return buildSupabaseServiceClient();
}

export function getPortalAuthRedirectTo(
  origin: string,
  query?: Record<string, string | null | undefined>
) {
  const redirectOrigin = getTrustedPortalOrigin(origin);
  const url = new URL(PORTAL_LOGIN_PATH, redirectOrigin);

  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value) {
        url.searchParams.set(key, value);
      }
    });
  }

  return url.toString();
}

export async function sendPortalEmail({
  to,
  subject,
  text,
  html,
  attachments,
}: {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments?: Array<{
    filename: string;
    content: string;
  }>;
}) {
  const { resendApiKey, fromEmail } = getPortalEmailConfig();

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [to],
      subject,
      text,
      html,
      ...(attachments && attachments.length > 0 ? { attachments } : {}),
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || "The email request failed.");
  }

  return {
    provider: "Resend",
    fromEmail,
  };
}

function buildAuthEmailBody({
  greetingName,
  intro,
  detail,
  actionLabel,
  actionLink,
  footer,
}: {
  greetingName: string;
  intro: string;
  detail: string;
  actionLabel: string;
  actionLink: string;
  footer: string;
}) {
  const safeGreetingName = escapeHtml(greetingName);
  const safeIntro = escapeHtml(intro);
  const safeDetail = escapeHtml(detail);
  const safeActionLabel = escapeHtml(actionLabel);
  const safeActionLink = escapeHtml(actionLink);
  const safeFooter = escapeHtml(footer);

  return {
    text: [
      `Hi ${greetingName},`,
      "",
      intro,
      detail,
      "",
      `${actionLabel}: ${actionLink}`,
      "",
      footer,
    ].join("\n"),
    html: `
      <div style="font-family: Arial, Helvetica, sans-serif; color: #1f2933; line-height: 1.6;">
        <p>Hi ${safeGreetingName},</p>
        <p>${safeIntro}</p>
        <p>${safeDetail}</p>
        <p style="margin: 28px 0;">
          <a
            href="${safeActionLink}"
            style="display: inline-block; background: #24323d; color: #ffffff; text-decoration: none; padding: 12px 18px; border-radius: 0;"
          >
            ${safeActionLabel}
          </a>
        </p>
        <p>If the button does not open, copy and paste this link into your browser:</p>
        <p><a href="${safeActionLink}">${safeActionLink}</a></p>
        <p>${safeFooter}</p>
      </div>
    `,
  };
}

export function buildInvitePortalEmail({
  email,
  displayName,
  actionLink,
}: {
  email: string;
  displayName?: string | null;
  actionLink: string;
}) {
  const greetingName = cleanDisplayValue(displayName) || email;

  return {
    subject: `${PORTAL_NAME} portal setup`,
    ...buildAuthEmailBody({
      greetingName,
      intro: `Your ${PORTAL_NAME} portal login is ready.`,
      detail: "Use the setup link below to create your password and finish signing in.",
      actionLabel: "Set Password",
      actionLink,
      footer: `${PORTAL_NAME} office operations`,
    }),
  };
}

export function buildPasswordSetupPortalEmail({
  email,
  displayName,
  actionLink,
}: {
  email: string;
  displayName?: string | null;
  actionLink: string;
}) {
  const greetingName = cleanDisplayValue(displayName) || email;

  return {
    subject: `${PORTAL_NAME} password setup`,
    ...buildAuthEmailBody({
      greetingName,
      intro: `Your ${PORTAL_NAME} portal access is ready.`,
      detail: "Use the link below to choose your password and finish signing in.",
      actionLabel: "Set Password",
      actionLink,
      footer: `${PORTAL_NAME} office operations`,
    }),
  };
}

export function buildPasswordResetPortalEmail({
  email,
  displayName,
  actionLink,
}: {
  email: string;
  displayName?: string | null;
  actionLink: string;
}) {
  const greetingName = cleanDisplayValue(displayName) || email;

  return {
    subject: `${PORTAL_NAME} password reset`,
    ...buildAuthEmailBody({
      greetingName,
      intro: `A password reset was requested for your ${PORTAL_NAME} portal account.`,
      detail: "Use the link below to choose a new password.",
      actionLabel: "Reset Password",
      actionLink,
      footer: `${PORTAL_NAME} office operations`,
    }),
  };
}
