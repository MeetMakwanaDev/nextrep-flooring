"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  buildJobCloseoutFollowUpItems,
  buildLeadFollowUpAttemptSummaries,
  buildLeadFollowUpItems,
  getCloseoutFollowUpJobs,
  getCloseoutCallJobs,
  getVisibleFollowUpItems,
  type CallJob,
  type FollowUpActionRow,
  type JobEventRow,
} from "@/lib/calls-page-helpers";
import { isMissingRelationError } from "@/lib/customer-financials";
import { cleanDisplayValue, toDateOnly } from "@/lib/job-workflow";
import { withPortalDataTimeout } from "@/lib/portal-async";
import type { SalesAppointment, SalesLead, SalesLeadActivity, SalesQuoteLine } from "@/lib/sales-workspace";
import { supabase } from "@/lib/supabase";

const FOLLOW_UP_COUNT_CACHE_KEY = "portal:follow-up-count";

function getCachedFollowUpCount() {
  if (typeof window === "undefined") return 0;
  const cached = Number(window.localStorage.getItem(FOLLOW_UP_COUNT_CACHE_KEY));
  return Number.isFinite(cached) && cached > 0 ? cached : 0;
}

export default function FollowUpAlertLink({
  enabled = true,
  countOverride,
}: {
  enabled?: boolean;
  countOverride?: number;
}) {
  const normalizedCountOverride =
    typeof countOverride === "number" && Number.isFinite(countOverride) ? Math.max(0, countOverride) : null;
  const [count, setCount] = useState(getCachedFollowUpCount);
  const [liveCount, setLiveCount] = useState<number | null>(null);
  const displayCount = normalizedCountOverride ?? liveCount ?? count;

  useEffect(() => {
    if (normalizedCountOverride === null) return;
    window.localStorage.setItem(FOLLOW_UP_COUNT_CACHE_KEY, String(normalizedCountOverride));
  }, [normalizedCountOverride]);

  useEffect(() => {
    function handleFollowUpCount(event: Event) {
      const nextCount = Number((event as CustomEvent<{ count?: number }>).detail?.count);
      if (!Number.isFinite(nextCount)) return;
      const normalizedNextCount = Math.max(0, nextCount);
      setCount(normalizedNextCount);
      setLiveCount(normalizedNextCount);
    }

    function handleStorage(event: StorageEvent) {
      if (event.key !== FOLLOW_UP_COUNT_CACHE_KEY) return;
      const cachedCount = getCachedFollowUpCount();
      setCount(cachedCount);
      setLiveCount(cachedCount);
    }

    window.addEventListener("portal:follow-up-count", handleFollowUpCount);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("portal:follow-up-count", handleFollowUpCount);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  useEffect(() => {
    if (!enabled || normalizedCountOverride !== null) {
      return;
    }

    let active = true;

    async function loadCount() {
      const [
        leadsResult,
        appointmentsResult,
        quoteLinesResult,
        leadActivityResult,
        jobsResult,
        jobEventsResult,
        followUpActionsResult,
      ] = await withPortalDataTimeout(
        Promise.all([
          supabase
            .from("sales_leads")
            .select(
              "id, created_by, customer_id, job_id, salesperson_user_id, salesperson_name, salesperson_email, lead_name, phone, email, address_line1, city, state, desired_material_type, status, quoted_amount, commission_amount, sold_amount, quote_number, converted_invoice_number, quote_ready_at, sold_at, office_approved_at, notes, created_at, updated_at"
            )
            .order("updated_at", { ascending: false })
            .limit(150),
          supabase
            .from("sales_appointments")
            .select("lead_id, status, starts_at, appointment_type")
            .order("starts_at", { ascending: false })
            .limit(300),
          supabase
            .from("sales_quote_lines")
            .select("*")
            .order("updated_at", { ascending: false })
            .limit(500),
          supabase
            .from("sales_lead_activity")
            .select("id, lead_id, created_by, created_by_email, activity_type, activity_date, summary, notes, created_at")
            .order("activity_date", { ascending: false })
            .limit(500),
          supabase
            .from("jobs")
            .select(
              "id, job_number, job_type, status, job_phase, material_type, material_details, quantity, unit, install_date, final_install_date, arrival_window, closeout_state, closed_out_at, completion_date, customer_not_ready_until, material_received, completion_waiver_signed, completion_spoke_to_customer, completion_no_waiver_reason, customers(id, name, phone, email, address, city, state), installers(id, name)"
            )
            .order("job_number", { ascending: false }),
          supabase
            .from("job_events")
            .select("id, job_id, event_type, event_label, event_payload, event_date")
            .eq("event_type", "closeout.customer_no_contact")
            .order("event_date", { ascending: false })
            .limit(500),
          supabase
            .from("follow_up_actions")
            .select("id, follow_up_key, snoozed_until, dismissed_at, updated_at")
            .order("updated_at", { ascending: false })
            .limit(500),
        ]),
        "Follow-up alert count"
      );

      const loadError =
        leadsResult.error || appointmentsResult.error || quoteLinesResult.error || jobsResult.error;

      if (loadError) {
        if (!isMissingRelationError(loadError, "sales_leads")) {
          console.warn("Follow-up alert count load error:", loadError);
        }
        if (active) setCount(0);
        return;
      }

      const leadFollowUps = buildLeadFollowUpItems(
        (leadsResult.data as SalesLead[] | null) ?? [],
        (appointmentsResult.data as SalesAppointment[] | null) ?? [],
        (quoteLinesResult.data as SalesQuoteLine[] | null) ?? [],
        buildLeadFollowUpAttemptSummaries(
          leadActivityResult.error ? [] : ((leadActivityResult.data as SalesLeadActivity[] | null) ?? [])
        )
      );
      const noContactAttempts = new Map<string, { count: number; reason: string; lastAt: string }>();
      if (!jobEventsResult.error) {
        ((jobEventsResult.data as JobEventRow[] | null) ?? []).forEach((event) => {
          const current = noContactAttempts.get(event.job_id) ?? { count: 0, reason: "", lastAt: "" };
          const eventDate = cleanDisplayValue(event.event_date);
          const payload = event.event_payload ?? {};
          const isNewer = Boolean(eventDate) && (!current.lastAt || eventDate > current.lastAt);
          const attemptReason = cleanDisplayValue(
            String(payload.outcome_label || payload.reason || payload.no_contact_reason || "")
          );

          noContactAttempts.set(event.job_id, {
            count: current.count + 1,
            reason: isNewer || !current.reason ? attemptReason || current.reason : current.reason,
            lastAt: isNewer || !current.lastAt ? eventDate || current.lastAt : current.lastAt,
          });
        });
      }
      const closeoutJobs = ((jobsResult.data as unknown as CallJob[] | null) ?? []).map((job) => {
        const attempts = noContactAttempts.get(job.id);
        return {
          ...job,
          no_contact_attempt_count: attempts?.count ?? 0,
          last_no_contact_reason: attempts?.reason ?? "",
          last_no_contact_at: attempts?.lastAt ?? "",
        };
      });
      const closeoutFollowUps = buildJobCloseoutFollowUpItems(
        getCloseoutFollowUpJobs(getCloseoutCallJobs(closeoutJobs))
      );
      const followUpActions = followUpActionsResult.error
        ? {}
        : Object.fromEntries(
            ((followUpActionsResult.data as FollowUpActionRow[] | null) ?? []).map((action) => [
              action.follow_up_key,
              action,
            ])
          );
      const nextCount = getVisibleFollowUpItems(
        [...leadFollowUps, ...closeoutFollowUps],
        followUpActions,
        toDateOnly(new Date())
      ).length;

      if (active) {
        window.localStorage.setItem(FOLLOW_UP_COUNT_CACHE_KEY, String(Math.max(0, nextCount)));
        setCount(Math.max(0, nextCount));
        setLiveCount(null);
      }
    }

    void loadCount();
    let refreshTimer: number | null = null;
    function scheduleLoadCount() {
      if (refreshTimer !== null) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        refreshTimer = null;
        void loadCount();
      }, 250);
    }

    const channel = supabase
      .channel("follow-up-alert-count")
      .on("postgres_changes", { event: "*", schema: "public", table: "sales_leads" }, scheduleLoadCount)
      .on("postgres_changes", { event: "*", schema: "public", table: "sales_appointments" }, scheduleLoadCount)
      .on("postgres_changes", { event: "*", schema: "public", table: "sales_quote_lines" }, scheduleLoadCount)
      .on("postgres_changes", { event: "*", schema: "public", table: "sales_lead_activity" }, scheduleLoadCount)
      .on("postgres_changes", { event: "*", schema: "public", table: "jobs" }, scheduleLoadCount)
      .on("postgres_changes", { event: "*", schema: "public", table: "job_events" }, scheduleLoadCount)
      .on("postgres_changes", { event: "*", schema: "public", table: "follow_up_actions" }, scheduleLoadCount)
      .subscribe();
    const interval = window.setInterval(() => void loadCount(), 60_000);
    return () => {
      active = false;
      if (refreshTimer !== null) window.clearTimeout(refreshTimer);
      void supabase.removeChannel(channel);
      window.clearInterval(interval);
    };
  }, [normalizedCountOverride, enabled]);

  if (!enabled) return null;

  return (
    <Link
      href="/calls?tab=followups"
      aria-label={`${displayCount} follow-ups need attention`}
      title={`${displayCount} follow-ups`}
      className="relative flex h-9 w-9 items-center justify-center rounded-[4px] border border-[var(--line-soft)] bg-white text-[var(--ink-soft)] transition hover:border-[var(--line-strong)] hover:text-[var(--ink-strong)]"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none">
        <path
          d="M15 17H9m9-2.5V11a6 6 0 0 0-12 0v3.5L4.8 17h14.4L18 14.5ZM10 20h4"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {displayCount > 0 && (
        <span className="absolute -right-1.5 -top-1.5 min-w-5 rounded-full border border-white bg-slate-900 px-1.5 py-0.5 text-center text-[10px] font-semibold leading-none text-white">
          {displayCount > 99 ? "99+" : displayCount}
        </span>
      )}
    </Link>
  );
}
