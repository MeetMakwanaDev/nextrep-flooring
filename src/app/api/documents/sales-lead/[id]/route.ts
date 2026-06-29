import { NextRequest } from "next/server";
import { requirePortalRequestRole } from "@/lib/server-portal-auth";
import { privateJsonResponse } from "@/lib/server-response";
import { buildSupabaseServiceClient, getSupabaseServiceRuntimeStatus } from "@/lib/server-supabase";
import { privateStorageFileResponse } from "@/lib/server-storage-file";
import { getLeadDocumentStoragePrefix, isStoragePathWithinPrefix } from "@/lib/storage-path-policy";

export const runtime = "nodejs";

type SalesLeadDocumentRow = {
  id: string;
  lead_id: string;
  file_name: string | null;
  file_path: string | null;
};

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePortalRequestRole(request, "outside_sales");

  if (!auth.ok) {
    return privateJsonResponse({ error: auth.error }, { status: auth.status });
  }

  const supabaseRuntime = getSupabaseServiceRuntimeStatus("Secure sales lead document access");

  if (!supabaseRuntime.ready) {
    return privateJsonResponse({ error: supabaseRuntime.detail }, { status: 500 });
  }

  const { id } = await context.params;
  const supabase = buildSupabaseServiceClient();
  const { data, error } = await supabase
    .from("sales_lead_documents")
    .select("id, lead_id, file_name, file_path")
    .eq("id", id)
    .maybeSingle<SalesLeadDocumentRow>();

  if (error) {
    console.error("Sales lead document lookup error:", error);
    return privateJsonResponse({ error: "Sales lead document could not be loaded." }, { status: 500 });
  }

  if (!data) {
    return privateJsonResponse({ error: "Sales lead document was not found." }, { status: 404 });
  }

  if (!isStoragePathWithinPrefix(data.file_path, getLeadDocumentStoragePrefix(data.lead_id))) {
    return privateJsonResponse(
      { error: "Sales lead document storage path needs review before it can be opened." },
      { status: 409 }
    );
  }

  return privateStorageFileResponse({
    supabase,
    bucket: "job-documents",
    filePath: data.file_path || "",
    fileName: data.file_name,
    missingMessage: "Sales lead document file could not be opened.",
  });
}
