import { NextRequest } from "next/server";
import { getPortalEmailRuntimeStatus, sendPortalEmail } from "@/lib/server-auth-email";
import { validateInstallerPacketReadiness } from "@/lib/server-packet-readiness";
import { requirePortalRequestRole } from "@/lib/server-portal-auth";
import { getTrustedPortalOrigin } from "@/lib/server-origin";
import { privateJsonResponse } from "@/lib/server-response";

export const runtime = "nodejs";
const MAX_PACKET_EMAIL_JOBS = 50;

type PacketEmailPayload = {
  ids?: string[];
  dispatchDate?: string;
};

function sanitizeFileNamePart(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePortalRequestRole(request, "office_staff");
    if (!auth.ok) {
      return privateJsonResponse({ error: auth.error }, { status: auth.status });
    }

    const payload = (await request.json().catch(() => ({}))) as PacketEmailPayload;
    const requestedIds = Array.isArray(payload.ids) ? payload.ids : [];
    const ids = Array.from(new Set(requestedIds.map((value) => value.trim()).filter(Boolean)));
    const dispatchDate = payload.dispatchDate?.trim() || "";

    if (ids.length === 0) {
      return privateJsonResponse({ error: "No packet-ready jobs were provided." }, { status: 400 });
    }

    if (ids.length > MAX_PACKET_EMAIL_JOBS) {
      return privateJsonResponse(
        { error: `Send ${MAX_PACKET_EMAIL_JOBS} or fewer packet jobs at a time.` },
        { status: 400 }
      );
    }

    const recipient = await validateInstallerPacketReadiness(ids, {
      context: "Packet email validation",
      dispatchDate,
      requireInstallerEmail: true,
    });
    if (!recipient.ok) {
      return privateJsonResponse({ error: recipient.error }, { status: recipient.status });
    }

    const installerName = recipient.installerName;
    const installerEmail = recipient.installerEmail;
    const safeInstallerName = escapeHtml(installerName);
    const safeDispatchDate = escapeHtml(dispatchDate || "the scheduled dispatch date");

    if (!installerEmail) {
      return privateJsonResponse({ error: "No installer email is saved on this profile." }, { status: 400 });
    }

    const emailRuntime = getPortalEmailRuntimeStatus("Packet email");

    if (!emailRuntime.ready) {
      return privateJsonResponse(
        { error: emailRuntime.detail },
        { status: 500 }
      );
    }

    const packetUrl = new URL("/api/work-orders/batch-packets", getTrustedPortalOrigin(request.nextUrl.origin));
    packetUrl.searchParams.set("ids", ids.join(","));
    if (dispatchDate) packetUrl.searchParams.set("dispatchDate", dispatchDate);

    const packetResponse = await fetch(packetUrl, {
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${auth.accessToken}`,
      },
    });
    if (!packetResponse.ok) {
      const packetError = await packetResponse.text().catch(() => "");
      return privateJsonResponse(
        { error: packetError || "The combined packet PDF could not be generated." },
        { status: packetResponse.status >= 400 && packetResponse.status < 500 ? packetResponse.status : 500 }
      );
    }

    const packetBuffer = Buffer.from(await packetResponse.arrayBuffer());
    const attachmentNameParts = [
      sanitizeFileNamePart(installerName) || "installer",
      sanitizeFileNamePart(dispatchDate) || "dispatch",
    ];
    const attachmentName = `${attachmentNameParts.join("-")}-packets.pdf`;

    const textBody = [
      `Hi ${installerName},`,
      "",
      `Attached are your Next Step Flooring packet(s) for ${dispatchDate || "the scheduled dispatch date"}.`,
      "",
      "Please review the packet before heading out and contact the office if anything is missing.",
      "",
      "Thank you,",
      "Next Step Flooring",
    ].join("\n");

    const sentEmail = await sendPortalEmail({
      to: installerEmail,
      subject: `Installer packets for ${dispatchDate || "your scheduled jobs"}`,
      text: textBody,
      html: `
        <div style="font-family: Arial, Helvetica, sans-serif; color: #1f2933; line-height: 1.5;">
          <p>Hi ${safeInstallerName},</p>
          <p>Attached are your Next Step Flooring packet(s) for <strong>${safeDispatchDate}</strong>.</p>
          <p>Please review the packet before heading out and contact the office if anything is missing.</p>
          <p>Thank you,<br />Next Step Flooring</p>
        </div>
      `,
      attachments: [
        {
          filename: attachmentName,
          content: packetBuffer.toString("base64"),
        },
      ],
    });

    return privateJsonResponse({
      ok: true,
      provider: sentEmail.provider,
      from: sentEmail.fromEmail,
      to: installerEmail,
      attachmentName,
    });
  } catch (error) {
    console.error("Packet email route error:", error);
    return privateJsonResponse({ error: "Failed to send installer packet email." }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const auth = await requirePortalRequestRole(request, "office_staff");
  if (!auth.ok) {
    return privateJsonResponse({ error: auth.error }, { status: auth.status });
  }

  const emailRuntime = getPortalEmailRuntimeStatus("Packet email");

  return privateJsonResponse({
    ready: emailRuntime.ready,
    provider: emailRuntime.provider,
    fromEmail: emailRuntime.fromEmail,
    missingKeys: emailRuntime.missingKeys,
    detail: emailRuntime.detail,
  });
}
