import { NextRequest } from "next/server";
import { validateInstallerPacketReadiness } from "@/lib/server-packet-readiness";
import { requirePortalRequestRole } from "@/lib/server-portal-auth";
import { withPortalDataTimeout } from "@/lib/portal-async";
import { privateJsonResponse } from "@/lib/server-response";
import { buildSupabaseServiceClient } from "@/lib/server-supabase";

export const runtime = "nodejs";

const MAX_DISPATCH_JOBS = 50;

type MarkDispatchedPayload = {
  ids?: string[];
  dispatchDate?: string;
};

function isMissingRelationError(error: { code?: string; message?: string } | null, relationName: string) {
  if (!error) return false;
  const message = error.message || "";
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    message.includes(relationName) ||
    /relation .* does not exist/i.test(message) ||
    /Could not find the table/i.test(message)
  );
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePortalRequestRole(request, "office_staff");
    if (!auth.ok) {
      return privateJsonResponse({ error: auth.error }, { status: auth.status });
    }

    const payload = (await request.json().catch(() => ({}))) as MarkDispatchedPayload;
    const requestedIds = Array.isArray(payload.ids) ? payload.ids : [];
    const ids = Array.from(new Set(requestedIds.map((value) => value.trim()).filter(Boolean)));
    const dispatchDate = payload.dispatchDate?.trim() || "";

    if (ids.length === 0) {
      return privateJsonResponse({ error: "No dispatch-ready jobs were provided." }, { status: 400 });
    }

    if (ids.length > MAX_DISPATCH_JOBS) {
      return privateJsonResponse(
        { error: `Mark ${MAX_DISPATCH_JOBS} or fewer jobs dispatched at a time.` },
        { status: 400 }
      );
    }

    const readiness = await validateInstallerPacketReadiness(ids, {
      context: "Dispatch validation",
      dispatchDate,
    });

    if (!readiness.ok) {
      return privateJsonResponse({ error: readiness.error }, { status: readiness.status });
    }

    const supabase = buildSupabaseServiceClient();
    const dispatchedAt = new Date().toISOString();
    const { data, error } = await withPortalDataTimeout(
      supabase
        .from("jobs")
        .update({ dispatched_at: dispatchedAt, dispatch_state: "dispatched" })
        .in("id", ids)
        .select("id"),
      "Dispatch status save"
    );

    if (error) {
      return privateJsonResponse({ error: "Dispatch status could not be saved." }, { status: 500 });
    }

    const visitQuery = supabase
      .from("job_po_visits")
      .update({ status: "dispatched" })
      .in("job_id", ids);
    const { error: visitError } = await withPortalDataTimeout(
      dispatchDate ? visitQuery.eq("schedule_date", dispatchDate) : visitQuery,
      "Dispatch PO visit status save"
    );

    if (visitError && !isMissingRelationError(visitError, "job_po_visits")) {
      return privateJsonResponse({ error: "Dispatch PO visits could not be saved." }, { status: 500 });
    }

    const poQuery = supabase
      .from("job_pos")
      .update({ status: "dispatched", dispatched_at: dispatchedAt })
      .in("job_id", ids);
    const { error: poError } = await withPortalDataTimeout(
      dispatchDate ? poQuery.eq("schedule_date", dispatchDate) : poQuery,
      "Dispatch PO status save"
    );

    if (poError && !isMissingRelationError(poError, "job_pos")) {
      return privateJsonResponse({ error: "Dispatch PO status could not be saved." }, { status: 500 });
    }

    return privateJsonResponse({
      ok: true,
      dispatchedCount: data?.length ?? ids.length,
      installerName: readiness.installerName,
      jobs: readiness.jobs,
    });
  } catch (error) {
    console.error("Mark dispatched route error:", error);
    return privateJsonResponse({ error: "Failed to mark jobs dispatched." }, { status: 500 });
  }
}
