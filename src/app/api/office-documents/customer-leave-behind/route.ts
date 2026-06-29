import { NextRequest, NextResponse } from "next/server";
import { generateCustomerLeaveBehindPdf } from "@/lib/customer-leave-behind-pdf";
import { requirePortalRequestRole } from "@/lib/server-portal-auth";
import { privateJsonResponse, privateNoStoreHeaders } from "@/lib/server-response";

export const runtime = "nodejs";

const PDF_RESPONSE_HEADERS = privateNoStoreHeaders({
  "Content-Type": "application/pdf",
  "Content-Disposition": `inline; filename="next-step-customer-leave-behind.pdf"`,
});

export async function GET(request: NextRequest) {
  const auth = await requirePortalRequestRole(request, "office_staff");

  if (!auth.ok) {
    return privateJsonResponse({ error: auth.error }, { status: auth.status });
  }

  const bytes = await generateCustomerLeaveBehindPdf({ variant: "color" });

  return new NextResponse(bytes, {
    headers: PDF_RESPONSE_HEADERS,
  });
}
