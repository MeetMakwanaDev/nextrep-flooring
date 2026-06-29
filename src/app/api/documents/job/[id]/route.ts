import { NextRequest } from "next/server";
import { requirePortalRequestRole } from "@/lib/server-portal-auth";
import { privateJsonResponse } from "@/lib/server-response";
import { buildSupabaseServiceClient, getSupabaseServiceRuntimeStatus } from "@/lib/server-supabase";
import { privateStorageFileResponse } from "@/lib/server-storage-file";
import { getJobDocumentStoragePrefix, isStoragePathWithinPrefix } from "@/lib/storage-path-policy";

export const runtime = "nodejs";

type JobDocumentRow = {
  id: string;
  job_id: string;
  file_name: string | null;
  file_path: string | null;
};

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePortalRequestRole(request, "read_only");

  if (!auth.ok) {
    return privateJsonResponse({ error: auth.error }, { status: auth.status });
  }

  const supabaseRuntime = getSupabaseServiceRuntimeStatus("Secure job document access");

  if (!supabaseRuntime.ready) {
    return privateJsonResponse({ error: supabaseRuntime.detail }, { status: 500 });
  }

  const { id } = await context.params;
  const supabase = buildSupabaseServiceClient();
  const { data, error } = await supabase
    .from("job_documents")
    .select("id, job_id, file_name, file_path")
    .eq("id", id)
    .maybeSingle<JobDocumentRow>();

  if (error) {
    console.error("Job document lookup error:", error);
    return privateJsonResponse({ error: "Job document could not be loaded." }, { status: 500 });
  }

  if (!data) {
    return privateJsonResponse({ error: "Job document was not found." }, { status: 404 });
  }

  if (!isStoragePathWithinPrefix(data.file_path, getJobDocumentStoragePrefix(data.job_id))) {
    return privateJsonResponse(
      { error: "Job document storage path needs review before it can be opened." },
      { status: 409 }
    );
  }

  return privateStorageFileResponse({
    supabase,
    bucket: "job-documents",
    filePath: data.file_path || "",
    fileName: data.file_name,
    missingMessage: "Job document file could not be opened.",
  });
}
