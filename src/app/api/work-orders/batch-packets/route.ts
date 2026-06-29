import { NextRequest, NextResponse } from "next/server";
import { PDFDocument } from "pdf-lib";
import { validateInstallerPacketReadiness } from "@/lib/server-packet-readiness";
import { requirePortalRequestRole } from "@/lib/server-portal-auth";
import { getTrustedPortalOrigin } from "@/lib/server-origin";
import {
  PRIVATE_NO_STORE_HEADERS,
  privateJsonResponse,
  privateNoStoreHeaders,
} from "@/lib/server-response";

const MAX_BATCH_PACKET_JOBS = 50;
const ERROR_RESPONSE_HEADERS = PRIVATE_NO_STORE_HEADERS;
const PDF_RESPONSE_HEADERS = privateNoStoreHeaders({
  "Content-Type": "application/pdf",
});

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePortalRequestRole(request, "office_staff");

    if (!auth.ok) {
      return privateJsonResponse({ error: auth.error }, { status: auth.status });
    }

    const idsParam = request.nextUrl.searchParams.get("ids") || "";
    const ids = Array.from(
      new Set(
        idsParam
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean)
      )
    );

    if (ids.length === 0) {
      return new NextResponse("No job ids provided.", {
        status: 400,
        headers: ERROR_RESPONSE_HEADERS,
      });
    }

    if (ids.length > MAX_BATCH_PACKET_JOBS) {
      return new NextResponse(`Generate ${MAX_BATCH_PACKET_JOBS} or fewer packets at a time.`, {
        status: 400,
        headers: ERROR_RESPONSE_HEADERS,
      });
    }

    const dispatchDate = request.nextUrl.searchParams.get("dispatchDate")?.trim() || "";
    const readiness = await validateInstallerPacketReadiness(ids, {
      context: "Batch packet generation",
      dispatchDate,
    });

    if (!readiness.ok) {
      return new NextResponse(readiness.error, {
        status: readiness.status,
        headers: ERROR_RESPONSE_HEADERS,
      });
    }

    const mergedPdf = await PDFDocument.create();
    const origin = getTrustedPortalOrigin(request.nextUrl.origin);

    for (const id of ids) {
      const packetUrl = new URL(`/api/work-orders/${id}/packet`, origin);
      if (dispatchDate) packetUrl.searchParams.set("dispatchDate", dispatchDate);

      const res = await fetch(packetUrl, {
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
        },
      });

      if (!res.ok) {
        return new NextResponse(`Failed to load packet for job ${id}.`, {
          status: 500,
          headers: ERROR_RESPONSE_HEADERS,
        });
      }

      const bytes = await res.arrayBuffer();
      const srcPdf = await PDFDocument.load(bytes);
      const copiedPages = await mergedPdf.copyPages(
        srcPdf,
        srcPdf.getPageIndices()
      );

      copiedPages.forEach((page) => mergedPdf.addPage(page));
    }

    const pdfBytes = await mergedPdf.save();

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        ...PDF_RESPONSE_HEADERS,
        "Content-Disposition": `inline; filename="installer-batch-packets.pdf"`,
      },
    });
  } catch (error) {
    console.error(error);
    return new NextResponse("Failed to generate batch packets.", {
      status: 500,
      headers: ERROR_RESPONSE_HEADERS,
    });
  }
}
