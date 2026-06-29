export function cleanServerOriginValue(value: string | null | undefined) {
  return (value || "").trim();
}

function isLocalHostname(hostname: string) {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.startsWith("127.") ||
    hostname === "::1" ||
    hostname === "[::1]"
  );
}

export function getPortalSiteUrlStatus() {
  const configuredSiteUrl = cleanServerOriginValue(process.env.NEXT_PUBLIC_SITE_URL);

  if (!configuredSiteUrl) {
    return {
      status: "review" as const,
      detail: "Set NEXT_PUBLIC_SITE_URL to the final HTTPS domain before sending invites or reset emails.",
    };
  }

  try {
    const url = new URL(configuredSiteUrl);
    const isLocal = isLocalHostname(url.hostname);

    if (url.protocol !== "https:" || isLocal) {
      return {
        status: "blocked" as const,
        detail: "NEXT_PUBLIC_SITE_URL must be the public HTTPS domain, not a local or insecure URL.",
      };
    }

    return {
      status: "ready" as const,
      detail: "Invite, reset, packet, and customer document links can use the configured production HTTPS domain.",
    };
  } catch {
    return {
      status: "blocked" as const,
      detail: "NEXT_PUBLIC_SITE_URL is set but is not a valid URL.",
    };
  }
}

export function getTrustedPortalOrigin(requestOrigin: string) {
  const configuredSiteUrl = cleanServerOriginValue(process.env.NEXT_PUBLIC_SITE_URL);
  const originValue = configuredSiteUrl || requestOrigin;
  const url = new URL(originValue);
  const isLocal = isLocalHostname(url.hostname);

  if (process.env.NODE_ENV === "production" && configuredSiteUrl && isLocal) {
    throw new Error("NEXT_PUBLIC_SITE_URL must not be a local URL in production.");
  }

  if (process.env.NODE_ENV === "production" && !isLocal && url.protocol !== "https:") {
    throw new Error("NEXT_PUBLIC_SITE_URL must use HTTPS in production.");
  }

  if (process.env.NODE_ENV === "production" && !configuredSiteUrl && !isLocal) {
    throw new Error("NEXT_PUBLIC_SITE_URL must be configured for production portal URLs.");
  }

  return url.origin;
}
