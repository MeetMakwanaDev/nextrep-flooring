import path from "path";
import { NextRequest } from "next/server";
import { requirePortalRequestRole } from "@/lib/server-portal-auth";
import { privateJsonResponse } from "@/lib/server-response";
import { buildSupabaseServiceClient, getSupabaseServiceRuntimeStatus } from "@/lib/server-supabase";
import { privateStorageFileResponse } from "@/lib/server-storage-file";
import {
  getOfficeDocumentStoragePrefix,
  isStoragePathWithinPrefix,
} from "@/lib/storage-path-policy";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await requirePortalRequestRole(request, "office_staff");

  if (!auth.ok) {
    return privateJsonResponse({ error: auth.error }, { status: auth.status });
  }

  const supabaseRuntime = getSupabaseServiceRuntimeStatus("Secure office document access");

  if (!supabaseRuntime.ready) {
    return privateJsonResponse({ error: supabaseRuntime.detail }, { status: 500 });
  }

  const filePath = request.nextUrl.searchParams.get("path") || "";
  const prefix = getOfficeDocumentStoragePrefix();

  if (!isStoragePathWithinPrefix(filePath, prefix) || filePath.endsWith("/")) {
    return privateJsonResponse(
      { error: "Office document storage path needs review before it can be opened." },
      { status: 409 }
    );
  }

  const supabase = buildSupabaseServiceClient();
  return privateStorageFileResponse({
    supabase,
    bucket: "job-documents",
    filePath,
    fileName: path.basename(filePath),
    missingMessage: "Office document file could not be opened.",
  });
}
