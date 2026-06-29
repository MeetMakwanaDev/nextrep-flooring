import { NextRequest, NextResponse } from "next/server";
import { PDFDocument } from "pdf-lib";
import { requirePortalRequestRole } from "@/lib/server-portal-auth";
import { getTrustedPortalOrigin } from "@/lib/server-origin";
import {
  PRIVATE_NO_STORE_HEADERS,
  privateJsonResponse,
  privateNoStoreHeaders,
} from "@/lib/server-response";

const MAX_BATCH_WORK_ORDER_JOBS = 75;
const ERROR_RESPONSE_HEADERS = PRIVATE_NO_STORE_HEADERS;
const PDF_RESPONSE_HEADERS = privateNoStoreHeaders({
  "Content-Type": "application/pdf",
});

function parseJobIds(value: string) {
  return Array.from(
    new Set(
      value
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    )
  );
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePortalRequestRole(request, "office_staff");

    if (!auth.ok) {
      return privateJsonResponse({ error: auth.error }, { status: auth.status });
    }

    const ids = parseJobIds(request.nextUrl.searchParams.get("ids") || "");

    if (ids.length === 0) {
      return new NextResponse("No job ids provided.", {
        status: 400,
        headers: ERROR_RESPONSE_HEADERS,
      });
    }

    if (ids.length > MAX_BATCH_WORK_ORDER_JOBS) {
      return new NextResponse(`Generate ${MAX_BATCH_WORK_ORDER_JOBS} or fewer work orders at a time.`, {
        status: 400,
        headers: ERROR_RESPONSE_HEADERS,
      });
    }

    const dispatchDate = request.nextUrl.searchParams.get("dispatchDate")?.trim() || "";
    const mergedPdf = await PDFDocument.create();
    const origin = getTrustedPortalOrigin(request.nextUrl.origin);

    for (const id of ids) {
      const workOrderUrl = new URL(`/api/work-orders/${id}/packet`, origin);
      workOrderUrl.searchParams.set("mode", "work-order");
      if (dispatchDate) workOrderUrl.searchParams.set("dispatchDate", dispatchDate);

      const res = await fetch(workOrderUrl, {
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
        },
      });

      if (!res.ok) {
        return new NextResponse(`Failed to load work order for job ${id}.`, {
          status: 500,
          headers: ERROR_RESPONSE_HEADERS,
        });
      }

      const bytes = await res.arrayBuffer();
      const srcPdf = await PDFDocument.load(bytes);
      const copiedPages = await mergedPdf.copyPages(srcPdf, srcPdf.getPageIndices());

      copiedPages.forEach((page) => mergedPdf.addPage(page));
    }

    const pdfBytes = await mergedPdf.save();
    const fileDate = dispatchDate || "selected";

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        ...PDF_RESPONSE_HEADERS,
        "Content-Disposition": `inline; filename="work-orders-${fileDate}.pdf"`,
      },
    });
  } catch (error) {
    console.error(error);
    return new NextResponse("Failed to generate work orders.", {
      status: 500,
      headers: ERROR_RESPONSE_HEADERS,
    });
  }
}
