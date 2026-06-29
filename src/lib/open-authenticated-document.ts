"use client";

import { supabase } from "@/lib/supabase";
import { withPortalDataTimeout } from "@/lib/portal-async";

async function getErrorMessage(response: Response) {
  const contentType = response.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    const payload = (await response.json().catch(() => null)) as { error?: unknown } | null;
    if (typeof payload?.error === "string" && payload.error.trim()) {
      return payload.error;
    }
  }

  const message = await response.text().catch(() => "");
  return message || `Failed to open document (${response.status}).`;
}

async function fetchAuthenticatedDocumentBlob(url: string) {
  const {
    data: { session },
  } = await withPortalDataTimeout(supabase.auth.getSession(), "Secure document session");

  if (!session?.access_token) {
    throw new Error("Sign in again before opening secure documents.");
  }

  const response = await withPortalDataTimeout(
    fetch(url, {
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
    }),
    "Secure document"
  );

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  return response.blob();
}

function getThrownMessage(error: unknown) {
  return error instanceof Error && error.message.trim()
    ? error.message
    : "The secure document could not be opened.";
}

function writePopupStatus(
  popup: Window,
  state: "loading" | "error",
  message: string,
  detail?: string
) {
  popup.opener = null;
  popup.document.title = state === "error" ? "Document failed to open" : "Opening document...";
  popup.document.body.innerHTML = "";
  popup.document.body.style.margin = "0";
  popup.document.body.style.background = "#f8fafc";
  popup.document.body.style.color = "#111827";
  popup.document.body.style.fontFamily =
    'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  const panel = popup.document.createElement("main");
  panel.style.maxWidth = "620px";
  panel.style.margin = "48px auto";
  panel.style.border = "1px solid #d1d5db";
  panel.style.background = "#ffffff";
  panel.style.padding = "24px";

  const eyebrow = popup.document.createElement("div");
  eyebrow.textContent = state === "error" ? "Document Error" : "Secure Document";
  eyebrow.style.fontSize = "11px";
  eyebrow.style.fontWeight = "700";
  eyebrow.style.letterSpacing = "0.14em";
  eyebrow.style.textTransform = "uppercase";
  eyebrow.style.color = state === "error" ? "#991b1b" : "#64748b";

  const title = popup.document.createElement("h1");
  title.textContent = message;
  title.style.margin = "12px 0 0";
  title.style.fontSize = "20px";
  title.style.lineHeight = "1.35";

  panel.append(eyebrow, title);

  if (detail) {
    const detailEl = popup.document.createElement("p");
    detailEl.textContent = detail;
    detailEl.style.margin = "12px 0 0";
    detailEl.style.fontSize = "14px";
    detailEl.style.lineHeight = "1.6";
    detailEl.style.color = "#475569";
    panel.append(detailEl);
  }

  if (state === "error") {
    const closeButton = popup.document.createElement("button");
    closeButton.type = "button";
    closeButton.textContent = "Close";
    closeButton.style.marginTop = "20px";
    closeButton.style.border = "1px solid #111827";
    closeButton.style.background = "#111827";
    closeButton.style.color = "#ffffff";
    closeButton.style.padding = "10px 14px";
    closeButton.style.fontWeight = "700";
    closeButton.onclick = () => popup.close();
    panel.append(closeButton);
  }

  popup.document.body.append(panel);
}

export async function createAuthenticatedDocumentObjectUrl(url: string) {
  const blob = await fetchAuthenticatedDocumentBlob(url);
  return URL.createObjectURL(blob);
}

export async function openAuthenticatedDocument(
  url: string,
  options?: {
    fileName?: string;
    target?: "_blank" | "_self";
  }
) {
  const target = options?.target ?? "_blank";
  const popup = target === "_blank" ? window.open("", "_blank") : null;
  if (popup) {
    writePopupStatus(popup, "loading", "Opening secure document...");
  }

  let blob: Blob;
  try {
    blob = await fetchAuthenticatedDocumentBlob(url);
  } catch (error) {
    if (popup) {
      writePopupStatus(
        popup,
        "error",
        "This document could not be opened.",
        getThrownMessage(error)
      );
    }
    throw error;
  }
  const objectUrl = URL.createObjectURL(blob);

  if (target === "_self") {
    window.location.assign(objectUrl);
    return;
  } else if (popup) {
    popup.location.assign(objectUrl);
  } else {
    const openedWindow = window.open(objectUrl, "_blank", "noopener,noreferrer");
    if (!openedWindow) {
      window.location.assign(objectUrl);
      return;
    }
  }

  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 60_000);
}
