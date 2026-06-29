import { readFile } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { requirePortalRequestRole } from "@/lib/server-portal-auth";
import { privateJsonResponse, privateNoStoreHeaders } from "@/lib/server-response";

export const runtime = "nodejs";

const AGREEMENT_PATH = path.join(
  process.cwd(),
  "private",
  "office-documents",
  "subcontractor-agreement-final.pdf"
);

const PDF_RESPONSE_HEADERS = privateNoStoreHeaders({
  "Content-Type": "application/pdf",
  "Content-Disposition": `inline; filename="next-step-subcontractor-agreement.pdf"`,
});

export async function GET(request: NextRequest) {
  const auth = await requirePortalRequestRole(request, "office_staff");

  if (!auth.ok) {
    return privateJsonResponse({ error: auth.error }, { status: auth.status });
  }

  try {
    const bytes = await readFile(AGREEMENT_PATH);
    return new NextResponse(bytes, {
      headers: PDF_RESPONSE_HEADERS,
    });
  } catch (error) {
    console.error("Subcontractor agreement PDF load error:", error);
    return privateJsonResponse(
      { error: "Subcontractor agreement could not be loaded." },
      { status: 500 }
    );
  }
}
