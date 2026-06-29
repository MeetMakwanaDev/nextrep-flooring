"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import {
  CloseoutQueueTable,
  CloseoutStat,
  type CloseoutQueueJob,
} from "@/components/closeout-page-ui";
import { FeedbackMessage } from "@/components/feedback-state";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import {
  deriveJobPhase,
  getCloseoutReadiness,
  matchesJobWorkspaceView,
} from "@/lib/job-workflow";
import { isMissingRelationError } from "@/lib/customer-financials";
import {
  buildOperationalScheduleEntriesFromJobPos,
  type JobLineItemRow,
  type JobPoScheduleRow,
  type JobScheduleEntryRow,
  enrichOperationalJobs,
  getOperationalSummaryDate,
} from "@/lib/operational-workspace";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { portalCanViewOperations, usePortalIdentity } from "@/lib/portal-role";
import { supabase } from "@/lib/supabase";

export default function CloseoutPage() {
  const router = useRouter();
  const identity = usePortalIdentity();
  const canViewCloseout = portalCanViewOperations(identity.role, identity.roleSource);
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState<CloseoutQueueJob[]>([]);
  const [message, setMessage] = useState("");

  const loadCloseout = useCallback(async () => {
    setLoading(true);
    setMessage("");

    try {
      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("jobs")
          .select(
            "id, job_number, status, job_phase, material_type, material_details, quantity, unit, install_date, final_install_date, arrival_window, closeout_state, closed_out_at, completion_waiver_signed, completion_spoke_to_customer, completion_no_waiver_reason, installer_id, is_multi_day, multi_day_count, customers(id, name, phone, address, city, state), installers(id, name)"
          )
          .order("install_date", { ascending: true, nullsFirst: false })
          .order("job_number", { ascending: false }),
        "Closeout jobs"
      );

      if (error) {
        setJobs([]);
        setMessage(error.message ?? "Closeout queue could not be loaded.");
        return;
      }

      const baseRows = ((data ?? []) as unknown as CloseoutQueueJob[]).filter((job) =>
        matchesJobWorkspaceView(
          {
            ...job,
            job_phase: deriveJobPhase(job),
          },
          "closeout"
        )
      );
      const jobIds = baseRows.map((job) => job.id);
      let scheduleEntries: JobScheduleEntryRow[] = [];
      let lineItems: JobLineItemRow[] = [];
      const waiverCounts = new Map<string, number>();

      if (jobIds.length > 0) {
        const [
          { data: scheduleData, error: scheduleError },
          { data: lineItemData, error: lineItemError },
          { data: poScheduleData, error: poScheduleError },
          { data: documentData, error: documentError },
        ] = await withPortalDataTimeout(
          Promise.all([
            supabase
              .from("job_schedule_entries")
              .select(
                "id, job_id, installer_id, schedule_date, arrival_window, route_order, stop_label, is_active, notes, installers(id, name, email)"
              )
              .in("job_id", jobIds),
            supabase
              .from("job_line_items")
              .select(
                "id, job_id, job_po_id, line_order, material_type, material_label, quantity, unit, line_scope, line_details, include_in_packet, is_primary"
              )
              .in("job_id", jobIds),
            supabase
              .from("job_pos")
              .select(
                "id, job_id, po_number, po_type, material_type, material_label, status, installer_id, schedule_date, arrival_window, route_order, include_in_packet, notes, installers(id, name, email)"
              )
              .in("job_id", jobIds),
            supabase
              .from("job_documents")
              .select("id, job_id, document_type")
              .in("job_id", jobIds),
          ]),
          "Closeout readiness details"
        );

        if (scheduleError) {
          if (!isMissingRelationError(scheduleError, "job_schedule_entries")) {
            console.error("Closeout schedule load error:", scheduleError);
          }
        } else {
          scheduleEntries = (scheduleData as JobScheduleEntryRow[]) ?? [];
        }

        if (lineItemError) {
          if (!isMissingRelationError(lineItemError, "job_line_items")) {
            console.error("Closeout line item load error:", lineItemError);
          }
        } else {
          lineItems = (lineItemData as JobLineItemRow[]) ?? [];
        }

        if (poScheduleError) {
          if (!isMissingRelationError(poScheduleError, "job_pos")) {
            console.error("Closeout PO schedule load error:", poScheduleError);
          }
        } else {
          scheduleEntries = [
            ...scheduleEntries,
            ...buildOperationalScheduleEntriesFromJobPos((poScheduleData as JobPoScheduleRow[]) ?? []),
          ];
        }

        if (documentError) {
          console.error("Closeout document load error:", documentError);
        } else {
          ((documentData as Array<{ job_id: string; document_type: string | null }>) ?? []).forEach((doc) => {
            if (!String(doc.document_type || "").toLowerCase().includes("waiver")) return;
            waiverCounts.set(doc.job_id, (waiverCounts.get(doc.job_id) ?? 0) + 1);
          });
        }
      }

      const enriched = enrichOperationalJobs(baseRows, scheduleEntries, lineItems).map((job) => ({
        ...job,
        waiver_document_count: waiverCounts.get(job.id) ?? 0,
      })) as CloseoutQueueJob[];

      setJobs(
        enriched.sort((left, right) => {
          const leftReady = getCloseoutReadiness(left).ready ? 0 : 1;
          const rightReady = getCloseoutReadiness(right).ready ? 0 : 1;
          if (leftReady !== rightReady) return leftReady - rightReady;
          const leftDate = getOperationalSummaryDate(left) || "9999-12-31";
          const rightDate = getOperationalSummaryDate(right) || "9999-12-31";
          if (leftDate !== rightDate) return leftDate.localeCompare(rightDate);
          return (left.job_number ?? 0) - (right.job_number ?? 0);
        })
      );
    } catch (error) {
      console.error("Closeout load failure:", error);
      setJobs([]);
      setMessage(getPortalAsyncErrorMessage(error, "Closeout queue could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!identity.loading && !identity.authenticated) {
      router.push("/login");
    }
  }, [identity.authenticated, identity.loading, router]);

  useEffect(() => {
    if (identity.loading || !identity.authenticated || !canViewCloseout) return;
    void loadCloseout();
  }, [canViewCloseout, identity.authenticated, identity.loading, loadCloseout]);

  const summary = useMemo(() => {
    return jobs.reduce(
      (acc, job) => {
        const readiness = getCloseoutReadiness(job);
        acc.total += 1;
        if (readiness.ready) acc.ready += 1;
        if (!readiness.spokeIndicated) acc.needContact += 1;
        if (!readiness.waiverIndicated || !readiness.waiverDocumentReady || !readiness.noWaiverReasonFilled) {
          acc.needWaiver += 1;
        }
        return acc;
      },
      { total: 0, ready: 0, needContact: 0, needWaiver: 0 }
    );
  }, [jobs]);

  if (identity.loading) return <AuthStateScreen state="checking" />;
  if (!identity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="Closeout" userEmail={identity.userEmail}>
      <div className="space-y-6">
        {!canViewCloseout ? (
          <RestrictedAccessPanel
            role={identity.role}
            title="Closeout is not available for your role"
            detail="Closeout work stays inside read-only and office portal access."
          />
        ) : (
          <>
            <section className="panel-shell p-6 lg:p-7">
              <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
                <div>
                  <div className="inline-block border border-[var(--line-soft)] bg-white/75 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                    Closeout Queue
                  </div>
                  <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[var(--ink-strong)]">
                    Finish installed jobs
                  </h2>
                  <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--ink-soft)]">
                    Work this list after installation. Open each job to record waiver status, customer contact, and final closeout.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/jobs?view=closeout"
                    className="border border-[var(--line-soft)] bg-white px-4 py-3 text-sm font-semibold text-[var(--ink-soft)]"
                  >
                    Open Jobs View
                  </Link>
                  <button
                    type="button"
                    onClick={() => void loadCloseout()}
                    disabled={loading}
                    className="ops-primary-action px-4 py-3 text-sm font-semibold disabled:opacity-50"
                  >
                    {loading ? "Refreshing..." : "Refresh"}
                  </button>
                </div>
              </div>
            </section>

            {message ? <FeedbackMessage>{message}</FeedbackMessage> : null}

            <section className="grid gap-3 md:grid-cols-4">
              <CloseoutStat label="Total" value={summary.total} />
              <CloseoutStat label="Ready" value={summary.ready} />
              <CloseoutStat label="Need Contact" value={summary.needContact} />
              <CloseoutStat label="Need Waiver" value={summary.needWaiver} />
            </section>

            <section className="panel-section p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                    Office Follow-Up
                  </div>
                  <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
                    Jobs needing closeout
                  </h3>
                </div>
                <Link
                  href="/financials"
                  className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)]"
                >
                  Open Financials
                </Link>
              </div>

              <CloseoutQueueTable jobs={jobs} loading={loading} />
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
