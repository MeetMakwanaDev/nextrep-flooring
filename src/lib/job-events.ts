import { isMissingRelationError } from "@/lib/customer-financials";
import {
  type OperationalJobRecord,
  type OperationalRelatedRow,
  buildOperationalEventLabel,
  getOperationalWorkOrderNumber,
  getOperationalRelatedName,
} from "@/lib/operational-workspace";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { supabase } from "@/lib/supabase";

type JobEventInput = {
  jobId: string;
  eventType: string;
  eventLabel?: string | null;
  eventDate?: string | null;
  eventPayload?: Record<string, unknown>;
};

export function buildJobEventMeta(job: OperationalJobRecord) {
  const customers = (job as OperationalJobRecord & { customers?: OperationalRelatedRow }).customers;
  return {
    customerName: getOperationalRelatedName(customers),
    jobNumber: getOperationalWorkOrderNumber(job),
    scopeLabel: buildOperationalEventLabel(job),
  };
}

export async function createJobEvents(events: JobEventInput[]) {
  if (events.length === 0) return;

  try {
    const { error } = await withPortalDataTimeout(
      supabase.from("job_events").insert(
        events.map((event) => ({
          job_id: event.jobId,
          event_type: event.eventType,
          event_label: event.eventLabel || null,
          event_payload: event.eventPayload || {},
          event_date: event.eventDate || new Date().toISOString(),
        }))
      ),
      "Job event save"
    );

    if (!error) return;
    if (isMissingRelationError(error, "job_events")) return;

    console.error("Job event insert error:", error);
  } catch (error) {
    console.error(getPortalAsyncErrorMessage(error, "Job event could not be saved."));
  }
}

export async function createJobEvent(event: JobEventInput) {
  await createJobEvents([event]);
}
