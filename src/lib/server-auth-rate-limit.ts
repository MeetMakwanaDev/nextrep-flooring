import type { User } from "@supabase/supabase-js";

export type PortalAuthEmailAction = "password_link";

type PortalAuthEmailMeta = {
  password_link_sent_at?: string | null;
};

type AdminUpdateUserClient = {
  auth: {
    admin: {
      updateUserById: (
        userId: string,
        attributes: { app_metadata: Record<string, unknown> }
      ) => Promise<{ error: { message?: string | null } | null }>;
    };
  };
};

const PORTAL_AUTH_EMAIL_KEY = "portal_auth_email";
const ACTION_WINDOW_MS: Record<PortalAuthEmailAction, number> = {
  password_link: 5 * 60 * 1000,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function readPortalAuthEmailMeta(user: User): PortalAuthEmailMeta {
  const appMetadata = isRecord(user.app_metadata) ? user.app_metadata : {};
  const portalMetadata = appMetadata[PORTAL_AUTH_EMAIL_KEY];
  return isRecord(portalMetadata) ? (portalMetadata as PortalAuthEmailMeta) : {};
}

function getLastSentAt(user: User, action: PortalAuthEmailAction) {
  const metadata = readPortalAuthEmailMeta(user);
  if (action === "password_link") {
    return metadata.password_link_sent_at || null;
  }

  return null;
}

export function getPortalAuthEmailThrottle(user: User, action: PortalAuthEmailAction) {
  const lastSentAt = getLastSentAt(user, action);
  if (!lastSentAt) {
    return {
      allowed: true,
      retryAfterSeconds: 0,
    };
  }

  const previousTimestamp = new Date(lastSentAt).getTime();
  const windowMs = ACTION_WINDOW_MS[action];
  const retryAfterMs = previousTimestamp + windowMs - Date.now();

  if (Number.isNaN(previousTimestamp) || retryAfterMs <= 0) {
    return {
      allowed: true,
      retryAfterSeconds: 0,
    };
  }

  return {
    allowed: false,
    retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
  };
}

export function formatPortalAuthRetryAfter(retryAfterSeconds: number) {
  if (retryAfterSeconds < 60) {
    return `${retryAfterSeconds} second${retryAfterSeconds === 1 ? "" : "s"}`;
  }

  const retryAfterMinutes = Math.ceil(retryAfterSeconds / 60);
  return `${retryAfterMinutes} minute${retryAfterMinutes === 1 ? "" : "s"}`;
}

export async function markPortalAuthEmailSent({
  adminClient,
  user,
  action,
}: {
  adminClient: AdminUpdateUserClient;
  user: User;
  action: PortalAuthEmailAction;
}) {
  const appMetadata = isRecord(user.app_metadata) ? { ...user.app_metadata } : {};
  const portalMetadata = readPortalAuthEmailMeta(user);
  const nextPortalMetadata: PortalAuthEmailMeta = {
    ...portalMetadata,
  };

  if (action === "password_link") {
    nextPortalMetadata.password_link_sent_at = new Date().toISOString();
  }

  appMetadata[PORTAL_AUTH_EMAIL_KEY] = nextPortalMetadata;

  const { error } = await adminClient.auth.admin.updateUserById(user.id, {
    app_metadata: appMetadata,
  });

  if (error) {
    console.error("Auth email throttle metadata update error:", error);
  }
}
