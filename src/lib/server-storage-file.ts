import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { privateJsonResponse, privateNoStoreHeaders } from "@/lib/server-response";

function sanitizeDownloadFileName(fileName: string | null | undefined) {
  const sanitized = (fileName || "document")
    .replace(/[\r\n"\\/]/g, "")
    .trim();

  return sanitized || "document";
}

export async function privateStorageFileResponse({
  supabase,
  bucket,
  filePath,
  fileName,
  missingMessage,
}: {
  supabase: SupabaseClient;
  bucket: string;
  filePath: string;
  fileName: string | null | undefined;
  missingMessage: string;
}) {
  const { data, error } = await supabase.storage.from(bucket).download(filePath);

  if (error || !data) {
    console.error("Storage document download error:", error);
    return privateJsonResponse({ error: missingMessage }, { status: 500 });
  }

  const bytes = Buffer.from(await data.arrayBuffer());

  return new NextResponse(bytes, {
    headers: privateNoStoreHeaders({
      "Content-Type": data.type || "application/octet-stream",
      "Content-Disposition": `inline; filename="${sanitizeDownloadFileName(fileName)}"`,
    }),
  });
}
