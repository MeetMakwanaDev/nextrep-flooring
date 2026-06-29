"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import {
  CallDetailPanel,
  CallsQueuePanel,
} from "@/components/calls-page-ui";
import {
  CallsFollowUpContactModal,
  CallsScheduleModal,
  CallsSurveyModal,
  CallsWaiverModal,
} from "@/components/calls-workflow-modals";
import { FeedbackMessage } from "@/components/feedback-state";
import type { QueueFilterStripItem } from "@/components/queue-filter-strip";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import { isMissingRelationError } from "@/lib/customer-financials";
import { buildStorageFileName, validateDocumentUpload } from "@/lib/document-upload-policy";
import { createJobEvent } from "@/lib/job-events";
import {
  JOB_PHASE,
  JOB_STATUS,
  cleanDisplayValue,
  computeCloseoutState,
  getCloseoutReadiness,
  hasReadyMaterialDate,
  toDateOnly,
} from "@/lib/job-workflow";
import type { SalesAppointment, SalesLead, SalesLeadActivity, SalesQuoteLine } from "@/lib/sales-workspace";
import {
  type JobLineItemRow,
  type JobScheduleEntryRow,
  enrichOperationalJobs,
  getOperationalRelatedName,
} from "@/lib/operational-workspace";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { portalCanViewOperations, portalCanWork, usePortalIdentity } from "@/lib/portal-role";
import { getJobDocumentStoragePrefix } from "@/lib/storage-path-policy";
import {
  NO_CONTACT_REASONS,
  type CallJob,
  type CloseoutUpdateResult,
  type CloseoutUpdateValues,
  type FollowUpActionType,
  type FollowUpActionRow,
  type FollowUpContactModalState,
  type FollowUpContactOutcome,
  type FollowUpQueueDisposition,
  type FollowUpQueueItem,
  type InstallerOption,
  type JobDocumentRow,
  type JobEventRow,
  type JobPoCallRow,
  type ScheduleModalState,
  type SurveyModalState,
  type WaiverModalState,
  buildCallScheduleEntrySyncModel,
  buildClosedOutEvent,
  buildClosedOutUpdate,
  buildFollowUpActionRow,
  buildJobCloseoutFollowUpItems,
  buildLeadFollowUpAttemptSummaries,
  buildLeadFollowUpItems,
  formatDateLabel,
  getCallWorkOrderNumber,
  getCloseoutCallJobs,
  getCloseoutFollowUpJobs,
  getDefaultSelectedCallKey,
  getFollowUpActionMessage,
  getFollowUpContactOutcomeLabel,
  getFollowUpTarget,
  getScheduleCallWorkOrderNumber,
  getScheduleModalSelectedPo,
  getScheduleCallJobs,
  getSelectedCallDetail,
  getUnscheduledServicePoRows,
  getVisibleFollowUpItems,
  hasSelectedCallKey,
  isClosedOutJob,
  isNoContactFollowUpOutcome,
  isWaiverDocumentType,
  normalizeTab,
} from "@/lib/calls-page-helpers";
import { supabase } from "@/lib/supabase";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";

export default function CallsPage() {
  return (
    <Suspense fallback={<AuthStateScreen state="loading" />}>
      <CallsPageContent />
    </Suspense>
  );
}

function CallsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const identity = usePortalIdentity();
  const canViewCalls = portalCanViewOperations(identity.role, identity.roleSource);
  const canWork = portalCanWork(identity.role, identity.roleSource);
  const currentTab = normalizeTab(searchParams.get("tab"));

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [jobs, setJobs] = useState<CallJob[]>([]);
  const [installers, setInstallers] = useState<InstallerOption[]>([]);
  const [leadFollowUps, setLeadFollowUps] = useState<FollowUpQueueItem[]>([]);
  const [followUpActions, setFollowUpActions] = useState<Record<string, FollowUpActionRow>>({});
  const [supportsFollowUpActions, setSupportsFollowUpActions] = useState(true);
  const [selectedCallKey, setSelectedCallKey] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [scheduleModal, setScheduleModal] = useState<ScheduleModalState | null>(null);
  const [surveyModal, setSurveyModal] = useState<SurveyModalState | null>(null);
  const [waiverModal, setWaiverModal] = useState<WaiverModalState | null>(null);
  const [followUpContactModal, setFollowUpContactModal] = useState<FollowUpContactModalState | null>(null);
  useBodyScrollLock(Boolean(scheduleModal || surveyModal || waiverModal || followUpContactModal));

  const loadCalls = useCallback(async () => {
    setLoading(true);
    setMessage("");

    try {
      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("jobs")
          .select(
            "id, job_number, job_type, status, job_phase, material_type, material_details, quantity, unit, install_date, final_install_date, arrival_window, closeout_state, closed_out_at, completion_date, customer_not_ready_until, material_received, completion_waiver_signed, completion_spoke_to_customer, completion_no_waiver_reason, customers(id, name, phone, email, address, city, state), installers(id, name)"
          )
          .order("job_number", { ascending: false }),
        "Calls jobs"
      );

      if (error) {
        setJobs([]);
        setLeadFollowUps([]);
        setMessage(error.message ?? "Calls could not be loaded.");
        return;
      }

      const baseRows = ((data ?? []) as unknown as CallJob[]) ?? [];

      const { data: installerData, error: installerError } = await withPortalDataTimeout(
        supabase
          .from("installers")
          .select("id, name, email")
          .order("name", { ascending: true }),
        "Calls installers"
      );

      if (installerError) {
        if (!isMissingRelationError(installerError, "installers")) {
          console.warn("Calls installer load error:", installerError);
        }
        setInstallers([]);
      } else {
        setInstallers((installerData as InstallerOption[]) ?? []);
      }

      const jobIds = baseRows.map((job) => job.id);
      let scheduleEntries: JobScheduleEntryRow[] = [];
      let lineItems: JobLineItemRow[] = [];
      let servicePos: JobPoCallRow[] = [];
      const waiverCounts = new Map<string, number>();
      const noContactAttempts = new Map<string, { count: number; reason: string; lastAt: string }>();
      const serviceCreatedPoNumbersByJobId = new Map<string, string[]>();

      if (jobIds.length > 0) {
        const [
          { data: scheduleData, error: scheduleError },
          { data: lineItemData, error: lineItemError },
          { data: jobPoData, error: jobPoError },
          { data: documentData, error: documentError },
          { data: eventData, error: eventError },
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
                "id, job_id, job_po_id, line_order, material_type, material_label, received_date, quantity, unit, line_scope, line_details, include_in_packet, is_primary"
              )
              .in("job_id", jobIds),
            supabase
              .from("job_pos")
              .select(
                "id, job_id, po_number, po_type, material_type, material_label, installer_id, schedule_date, status, closed_out_at, include_in_packet"
              )
              .in("job_id", jobIds),
            supabase
              .from("job_documents")
              .select("job_id, document_type")
              .in("job_id", jobIds),
            supabase
              .from("job_events")
              .select("id, job_id, event_type, event_label, event_payload, event_date")
              .in("job_id", jobIds)
              .order("event_date", { ascending: false }),
          ]),
          "Calls job details"
        );

        if (scheduleError) {
          if (!isMissingRelationError(scheduleError, "job_schedule_entries")) {
            console.error("Calls schedule load error:", scheduleError);
          }
        } else {
          scheduleEntries = (scheduleData as JobScheduleEntryRow[]) ?? [];
        }

        if (lineItemError) {
          if (!isMissingRelationError(lineItemError, "job_line_items")) {
            console.error("Calls line item load error:", lineItemError);
          }
        } else {
          lineItems = (lineItemData as JobLineItemRow[]) ?? [];
        }

        if (jobPoError) {
          if (!isMissingRelationError(jobPoError, "job_pos")) {
            console.error("Calls job PO load error:", jobPoError);
          }
        } else {
          servicePos = ((jobPoData as JobPoCallRow[]) ?? []).filter((po) => {
            const poType = cleanDisplayValue(po.po_type).toLowerCase();
            const material = cleanDisplayValue(po.material_type || po.material_label).toLowerCase();
            return poType === "service" || material === "service";
          });
        }

        if (documentError) {
          if (!isMissingRelationError(documentError, "job_documents")) {
            console.error("Calls document load error:", documentError);
          }
        } else {
          ((documentData as JobDocumentRow[]) ?? []).forEach((doc) => {
            if (!isWaiverDocumentType(doc.document_type)) return;
            waiverCounts.set(doc.job_id, (waiverCounts.get(doc.job_id) ?? 0) + 1);
          });
        }

        if (eventError) {
          if (!isMissingRelationError(eventError, "job_events")) {
            console.error("Calls event load error:", eventError);
          }
        } else {
          ((eventData as JobEventRow[]) ?? []).forEach((event) => {
            const payload = event.event_payload ?? {};
            if (event.event_type === "job.service_line_created") {
              const servicePo = cleanDisplayValue(String(payload.service_po ?? ""));
              if (!servicePo) return;
              const current = serviceCreatedPoNumbersByJobId.get(event.job_id) ?? [];
              current.push(servicePo);
              serviceCreatedPoNumbersByJobId.set(event.job_id, current);
              return;
            }
            if (event.event_type === "closeout.customer_no_contact") {
              const current = noContactAttempts.get(event.job_id) ?? { count: 0, reason: "", lastAt: "" };
              const eventDate = cleanDisplayValue(event.event_date);
              const isNewer = Boolean(eventDate) && (!current.lastAt || eventDate > current.lastAt);
              const attemptReason = cleanDisplayValue(
                String(payload.outcome_label || payload.reason || payload.no_contact_reason || "")
              );
              noContactAttempts.set(event.job_id, {
                count: current.count + 1,
                reason: isNewer || !current.reason ? attemptReason || current.reason : current.reason,
                lastAt: isNewer || !current.lastAt ? eventDate || current.lastAt : current.lastAt,
              });
            }
          });
        }
      }

      const servicePosByJobId = new Map<string, JobPoCallRow[]>();
      servicePos.forEach((po) => {
        const current = servicePosByJobId.get(po.job_id) ?? [];
        current.push(po);
        servicePosByJobId.set(po.job_id, current);
      });
      const enriched = enrichOperationalJobs(baseRows, scheduleEntries, lineItems).map((job) => {
        const attempts = noContactAttempts.get(job.id);
        return {
          ...job,
          material_received: Boolean(job.material_received) || hasReadyMaterialDate(job.line_items ?? []),
          service_pos: servicePosByJobId.get(job.id) ?? [],
          service_created_po_numbers: serviceCreatedPoNumbersByJobId.get(job.id) ?? [],
          waiver_document_count: waiverCounts.get(job.id) ?? 0,
          no_contact_attempt_count: attempts?.count ?? 0,
          last_no_contact_reason: attempts?.reason ?? "",
          last_no_contact_at: attempts?.lastAt ?? "",
        };
      }) as CallJob[];

      setJobs(enriched);

      const [leadsResult, appointmentsResult, quoteLinesResult, leadActivityResult] = await withPortalDataTimeout(
        Promise.all([
          supabase
            .from("sales_leads")
            .select("*")
            .order("updated_at", { ascending: false })
            .limit(150),
          supabase
            .from("sales_appointments")
            .select("*")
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
        ]),
        "Calls lead follow-ups"
      );

      const leadFollowUpError = leadsResult.error || appointmentsResult.error || quoteLinesResult.error;
      if (leadFollowUpError) {
        if (!isMissingRelationError(leadFollowUpError, "sales_leads")) {
          console.warn("Calls lead follow-up load error:", leadFollowUpError);
        }
        setLeadFollowUps([]);
      } else {
        setLeadFollowUps(
          buildLeadFollowUpItems(
            (leadsResult.data as SalesLead[] | null) ?? [],
            (appointmentsResult.data as SalesAppointment[] | null) ?? [],
            (quoteLinesResult.data as SalesQuoteLine[] | null) ?? [],
            buildLeadFollowUpAttemptSummaries(
              leadActivityResult.error
                ? []
                : ((leadActivityResult.data as SalesLeadActivity[] | null) ?? [])
            )
          )
        );
        if (leadActivityResult.error && !isMissingRelationError(leadActivityResult.error, "sales_lead_activity")) {
          console.warn("Calls lead activity load error:", leadActivityResult.error);
        }
      }

      const { data: followUpActionData, error: followUpActionError } = await withPortalDataTimeout(
        supabase
          .from("follow_up_actions")
          .select("id, follow_up_key, snoozed_until, dismissed_at, updated_at")
          .order("updated_at", { ascending: false })
          .limit(500),
        "Follow-up actions"
      );

      if (followUpActionError) {
        if (isMissingRelationError(followUpActionError, "follow_up_actions")) {
          setSupportsFollowUpActions(false);
        } else {
          console.warn("Follow-up action load error:", followUpActionError);
        }
        setFollowUpActions({});
      } else {
        setSupportsFollowUpActions(true);
        setFollowUpActions(
          Object.fromEntries(
            ((followUpActionData as FollowUpActionRow[] | null) ?? []).map((action) => [
              action.follow_up_key,
              action,
            ])
          )
        );
      }
    } catch (error) {
      console.error("Calls load failure:", error);
      setJobs([]);
      setLeadFollowUps([]);
      setMessage(getPortalAsyncErrorMessage(error, "Calls could not be loaded."));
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
    if (identity.loading || !identity.authenticated || !canViewCalls) return;
    void loadCalls();
  }, [canViewCalls, identity.authenticated, identity.loading, loadCalls]);

  const scheduleJobs = useMemo(() => getScheduleCallJobs(jobs), [jobs]);
  const closeoutJobs = useMemo(() => getCloseoutCallJobs(jobs), [jobs]);
  const closeoutFollowUpJobs = useMemo(() => getCloseoutFollowUpJobs(closeoutJobs), [closeoutJobs]);
  const jobCloseoutFollowUps = useMemo(
    () => buildJobCloseoutFollowUpItems(closeoutFollowUpJobs),
    [closeoutFollowUpJobs]
  );
  const followUpItems = useMemo(
    () => [...leadFollowUps, ...jobCloseoutFollowUps],
    [jobCloseoutFollowUps, leadFollowUps]
  );
  const todayDate = toDateOnly(new Date());
  const visibleFollowUpItems = useMemo(
    () => getVisibleFollowUpItems(followUpItems, followUpActions, todayDate),
    [followUpActions, followUpItems, todayDate]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const count = visibleFollowUpItems.length;
    window.localStorage.setItem("portal:follow-up-count", String(count));
    window.dispatchEvent(new CustomEvent("portal:follow-up-count", { detail: { count } }));
  }, [visibleFollowUpItems.length]);

  const visibleJobs = currentTab === "schedule" ? scheduleJobs : closeoutJobs;
  const selectedDetail = getSelectedCallDetail({
    currentTab,
    selectedCallKey,
    visibleJobs,
    visibleFollowUpItems,
  });
  const selectedScheduleJob = selectedDetail?.type === "schedule" ? selectedDetail.job : null;
  const selectedCloseoutJob = selectedDetail?.type === "closeout" ? selectedDetail.job : null;
  const selectedFollowUpItem = selectedDetail?.type === "followup" ? selectedDetail.item : null;
  const scheduleServiceCallCount = scheduleJobs.filter((job) => getUnscheduledServicePoRows(job).length > 0).length;
  const closeoutAttemptCount = closeoutJobs.reduce(
    (total, job) => total + (job.no_contact_attempt_count ?? 0),
    0
  );
  const visibleFollowUpOverdueCount = visibleFollowUpItems.filter((item) =>
    item.dueLabel.toLowerCase().includes("overdue")
  ).length;
  const visibleFollowUpAttemptedCount = visibleFollowUpItems.filter((item) => (item.attemptCount ?? 0) > 0).length;
  const callQueueItems: QueueFilterStripItem[] = [
    {
      id: "schedule",
      label: "Jobs to Schedule",
      value: scheduleJobs.length,
      title:
        scheduleJobs.length > 0
          ? `${scheduleJobs.length} ready to call${scheduleServiceCallCount > 0 ? ` / ${scheduleServiceCallCount} service PO` : ""}`
          : "No scheduling calls",
      ariaLabel: `Show Jobs to Schedule: ${scheduleJobs.length}. ${
        scheduleJobs.length > 0
          ? `${scheduleJobs.length} ready to call${scheduleServiceCallCount > 0 ? `, ${scheduleServiceCallCount} service PO` : ""}.`
          : "No scheduling calls."
      }`,
      active: currentTab === "schedule",
      href: "/calls?tab=schedule",
    },
    {
      id: "closeout",
      label: "Closeout Needed",
      value: closeoutJobs.length,
      title:
        closeoutJobs.length > 0
          ? `${closeoutAttemptCount} logged attempt${closeoutAttemptCount === 1 ? "" : "s"}`
          : "No closeout calls",
      ariaLabel: `Show Closeout Needed: ${closeoutJobs.length}. ${closeoutAttemptCount} logged attempt${
        closeoutAttemptCount === 1 ? "" : "s"
      }.`,
      active: currentTab === "closeout",
      href: "/calls?tab=closeout",
    },
    {
      id: "followups",
      label: "Follow-Up Calls",
      value: visibleFollowUpItems.length,
      title: `${visibleFollowUpOverdueCount} overdue / ${visibleFollowUpAttemptedCount} attempted`,
      ariaLabel: `Show Follow-Up Calls: ${visibleFollowUpItems.length}. ${visibleFollowUpOverdueCount} overdue. ${visibleFollowUpAttemptedCount} with logged attempts.`,
      active: currentTab === "followups",
      href: "/calls?tab=followups",
    },
  ].filter((item) => item.id === "schedule" || Number(item.value) > 0 || item.active);

  useEffect(() => {
    const nextDefaultKey = getDefaultSelectedCallKey(currentTab, visibleJobs, visibleFollowUpItems);
    const currentExists = hasSelectedCallKey(currentTab, selectedCallKey, visibleJobs, visibleFollowUpItems);

    if (!currentExists) {
      setSelectedCallKey(nextDefaultKey);
    }
  }, [currentTab, selectedCallKey, visibleFollowUpItems, visibleJobs]);

  useEffect(() => {
    if (loading || searchParams.get("tab")) return;
    if (scheduleJobs.length > 0) return;

    if (visibleFollowUpItems.length > 0) {
      router.replace("/calls?tab=followups");
      return;
    }

    if (closeoutJobs.length > 0) {
      router.replace("/calls?tab=closeout");
    }
  }, [closeoutJobs.length, loading, router, scheduleJobs.length, searchParams, visibleFollowUpItems.length]);

  async function saveFollowUpAction(
    item: FollowUpQueueItem,
    action: FollowUpActionType,
    options: { manageSaving?: boolean; showMessage?: boolean } = {}
  ): Promise<boolean> {
    const manageSaving = options.manageSaving ?? true;
    const showMessage = options.showMessage ?? true;
    const nextAction = buildFollowUpActionRow(item, action);

    setFollowUpActions((current) => ({
      ...current,
      [item.id]: nextAction,
    }));

    if (showMessage) setMessage(getFollowUpActionMessage(action));

    if (!supportsFollowUpActions) return true;

    if (manageSaving) setSaving(true);

    try {
      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("follow_up_actions")
          .upsert(
            {
              follow_up_key: item.id,
              snoozed_until: nextAction.snoozed_until,
              dismissed_at: nextAction.dismissed_at,
            },
            { onConflict: "follow_up_key" }
          )
          .select("id, follow_up_key, snoozed_until, dismissed_at, updated_at")
          .single(),
        "Follow-up action save"
      );

      if (error) {
        if (isMissingRelationError(error, "follow_up_actions")) {
          setSupportsFollowUpActions(false);
          return true;
        }

        setMessage(error.message || "Follow-up action could not be saved.");
        return false;
      }

      if (data) {
        setFollowUpActions((current) => ({
          ...current,
          [item.id]: data as FollowUpActionRow,
        }));
      }

      return true;
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Follow-up action could not be saved."));
      return false;
    } finally {
      if (manageSaving) setSaving(false);
    }
  }

  function openFollowUpContact(item: FollowUpQueueItem) {
    setFollowUpContactModal({
      item,
      notes: "",
      outcome: "left_voicemail",
      queueDisposition: "snooze",
    });
  }

  async function saveFollowUpContactActivity(modal: FollowUpContactModalState) {
    const target = getFollowUpTarget(modal.item);
    if (!target) throw new Error("This follow-up target could not be identified.");

    const outcomeLabel = getFollowUpContactOutcomeLabel(modal.outcome);
    const notes = modal.notes.trim();
    const detailLines = [
      `Calls follow-up: ${modal.item.category}`,
      `Reason: ${modal.item.detail}`,
      `Outcome: ${outcomeLabel}`,
      `Contact: ${modal.item.contact || "No contact on file"}`,
      notes ? `Notes: ${notes}` : "",
    ].filter(Boolean);

    if (target.type === "lead") {
      const activityType = modal.outcome === "sent_email" || modal.outcome === "sent_text" ? "Follow Up" : "Call";
      const { error } = await withPortalDataTimeout(
        supabase.from("sales_lead_activity").insert({
          lead_id: target.id,
          created_by_email: identity.userEmail || identity.displayName || null,
          activity_type: activityType,
          activity_date: new Date().toISOString(),
          summary: `Follow-up contact: ${outcomeLabel}`,
          notes: detailLines.join("\n"),
        }),
        "Follow-up contact activity"
      );

      if (error) throw error;
      return;
    }

    await createJobEvent({
      jobId: target.id,
      eventType: isNoContactFollowUpOutcome(modal.outcome)
        ? "closeout.customer_no_contact"
        : "calls.follow_up_contact",
      eventLabel: `Follow-up contact: ${outcomeLabel}`,
      eventPayload: {
        category: modal.item.category,
        contact: modal.item.contact || null,
        customer_name: modal.item.title,
        outcome: modal.outcome,
        outcome_label: outcomeLabel,
        reason: modal.item.detail,
        source: "calls_followups",
        notes: notes || null,
        recorded_by: identity.userEmail || identity.displayName || null,
      },
    });
  }

  async function handleSaveFollowUpContact() {
    if (!followUpContactModal) return;
    if (!canWork) {
      setMessage("Read-only access cannot log follow-up contact.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const queueDisposition = followUpContactModal.queueDisposition;
      await saveFollowUpContactActivity(followUpContactModal);

      if (queueDisposition !== "keep") {
        const queueSaved = await saveFollowUpAction(followUpContactModal.item, queueDisposition, {
          manageSaving: false,
          showMessage: false,
        });
        if (!queueSaved) return;
      }

      await loadCalls();
      setFollowUpContactModal(null);
      setMessage(
        queueDisposition === "keep"
          ? "Contact attempt saved. Follow-up remains in Calls."
          : queueDisposition === "snooze"
            ? "Contact attempt saved. Follow-up snoozed."
            : "Contact attempt saved. Follow-up cleared from Calls."
      );
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Follow-up contact could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  function openScheduleModal(job: CallJob) {
    const poRows = getUnscheduledServicePoRows(job);
    const firstPo = poRows[0] ?? null;

    setScheduleModal({
      job,
      poRows,
      selectedPoId: firstPo?.id ?? "",
      scheduleDate: "",
      installerId: cleanDisplayValue(firstPo?.installer_id) || cleanDisplayValue(job.installer_id) || "",
    });
  }

  async function syncCallScheduleEntry(args: {
    job: CallJob;
    scheduleDate: string;
    installerId: string | null;
    poNumber?: string | null;
  }) {
    const syncModel = buildCallScheduleEntrySyncModel({
      installerId: args.installerId,
      job: args.job,
      poNumber: args.poNumber,
      scheduleDate: args.scheduleDate,
    });

    if (syncModel.existingEntry) {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("job_schedule_entries")
          .update(syncModel.schedulePayload)
          .eq("id", syncModel.existingEntry.id),
        "Calls schedule sync"
      );

      if (error) {
        if (isMissingRelationError(error, "job_schedule_entries")) return;
        throw error;
      }
    } else {
      const { error } = await withPortalDataTimeout(
        supabase.from("job_schedule_entries").insert({
          job_id: args.job.id,
          ...syncModel.schedulePayload,
        }),
        "Calls schedule insert"
      );

      if (error) {
        if (isMissingRelationError(error, "job_schedule_entries")) return;
        throw error;
      }
    }

    if (syncModel.staleEntryIds.length > 0) {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("job_schedule_entries")
          .update({ is_active: false })
          .in("id", syncModel.staleEntryIds),
        "Calls stale schedule cleanup"
      );

      if (error && !isMissingRelationError(error, "job_schedule_entries")) {
        throw error;
      }
    }
  }

  async function handleSaveScheduleCall() {
    if (!scheduleModal) return;

    if (!canWork) {
      setMessage("Read-only access cannot schedule work.");
      return;
    }

    const scheduleDate = scheduleModal.scheduleDate;
    if (!scheduleDate) {
      setMessage("Choose a schedule date.");
      return;
    }

    const installerId = scheduleModal.installerId || null;
    const selectedPo = getScheduleModalSelectedPo(scheduleModal);

    setSaving(true);
    setMessage("");

    try {
      if (selectedPo) {
        const { error: poError } = await withPortalDataTimeout(
          supabase
            .from("job_pos")
            .update({
              schedule_date: scheduleDate,
              installer_id: installerId,
              status: "ready_for_dispatch",
            })
            .eq("id", selectedPo.id),
          "Service PO schedule"
        );

        if (poError) {
          throw poError;
        }

        await syncCallScheduleEntry({
          job: scheduleModal.job,
          scheduleDate,
          installerId,
          poNumber: selectedPo.po_number,
        });

        await createJobEvent({
          jobId: scheduleModal.job.id,
          eventType: "job.po_schedule_updated",
          eventLabel: "PO schedule updated",
          eventPayload: {
            job_number: selectedPo.po_number,
            po_number: selectedPo.po_number,
            schedule_date: scheduleDate,
            installer_id: installerId,
            source: "calls",
          },
        });
      } else {
        const { error: jobError } = await withPortalDataTimeout(
          supabase
            .from("jobs")
            .update({
              install_date: scheduleDate,
              final_install_date: scheduleDate,
              installer_id: installerId,
              status: JOB_STATUS.SCHEDULED,
              job_phase: JOB_PHASE.SCHEDULED,
              phase_updated_at: new Date().toISOString(),
            })
            .eq("id", scheduleModal.job.id),
          "Calls job schedule"
        );

        if (jobError) {
          throw jobError;
        }

        await syncCallScheduleEntry({
          job: scheduleModal.job,
          scheduleDate,
          installerId,
        });

        await createJobEvent({
          jobId: scheduleModal.job.id,
          eventType: "job.schedule_updated",
          eventLabel: "Job schedule updated",
          eventPayload: {
            job_number: getScheduleCallWorkOrderNumber(scheduleModal.job),
            schedule_date: scheduleDate,
            installer_id: installerId,
            source: "calls",
          },
        });
      }

      const label = selectedPo?.po_number || getScheduleCallWorkOrderNumber(scheduleModal.job);
      setScheduleModal(null);
      await loadCalls();
      setMessage(`${label} scheduled for ${formatDateLabel(scheduleDate)}.`);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Schedule could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  async function updateCloseoutJob(
    job: CallJob,
    values: CloseoutUpdateValues,
    waiverDocumentCountOverride?: number
  ): Promise<CloseoutUpdateResult> {
    const nextJob = {
      ...job,
      ...values,
      waiver_document_count: waiverDocumentCountOverride ?? job.waiver_document_count ?? 0,
    };
    const shouldCloseOut = !isClosedOutJob(nextJob) && getCloseoutReadiness(nextJob).ready;
    const closedOutAt = shouldCloseOut ? new Date().toISOString() : nextJob.closed_out_at ?? null;
    const workflowUpdate =
      shouldCloseOut && closedOutAt ? buildClosedOutUpdate(nextJob, closedOutAt) : null;
    const closeout_state = workflowUpdate?.closeout_state ?? computeCloseoutState(nextJob);

    const { error } = await withPortalDataTimeout(
      supabase
        .from("jobs")
        .update({
          ...values,
          closeout_state,
          ...(workflowUpdate ?? {}),
        })
        .eq("id", job.id),
      "Closeout call update"
    );

    if (error) {
      setMessage(error.message || "Could not save closeout call.");
      return {
        ok: false,
        closedOut: false,
        closedOutAt: null,
        job: null,
      };
    }

    return {
      ok: true,
      closedOut: shouldCloseOut,
      closedOutAt,
      job: {
        ...nextJob,
        closeout_state,
        ...(workflowUpdate ?? {}),
      },
    };
  }

  async function handleSaveSurvey() {
    if (!surveyModal) return;
    if (!canWork) {
      setMessage("Read-only access cannot update closeout calls.");
      return;
    }

    const issueNote = surveyModal.issueNote.trim();
    if (surveyModal.spoke === "yes" && surveyModal.hadIssue === "yes" && !issueNote) {
      setMessage("Add an issue note before saving the customer survey.");
      return;
    }

    if (surveyModal.spoke === "no" && !surveyModal.noContactReason) {
      setMessage("Choose why the customer was not reached.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const nextAttemptCount =
        surveyModal.spoke === "no" ? (surveyModal.job.no_contact_attempt_count ?? 0) + 1 : surveyModal.job.no_contact_attempt_count ?? 0;
      const surveyComplete = surveyModal.spoke === "yes" || nextAttemptCount >= 2;
      const saved = await updateCloseoutJob(surveyModal.job, {
        completion_spoke_to_customer: surveyComplete,
      });

      if (!saved.ok) return;

      await createJobEvent({
        jobId: surveyModal.job.id,
        eventType:
          surveyModal.spoke === "yes"
            ? "closeout.customer_survey_completed"
            : "closeout.customer_no_contact",
        eventLabel:
          surveyModal.spoke === "yes"
            ? "Customer survey recorded"
            : surveyComplete
              ? "Closeout call attempts completed"
              : "Customer follow-up attempt",
        eventPayload: {
          customer_name: getOperationalRelatedName(surveyModal.job.customers),
          job_number: getCallWorkOrderNumber(surveyModal.job),
          spoke_to_customer: surveyModal.spoke === "yes",
          issue_reported: surveyModal.spoke === "yes" && surveyModal.hadIssue === "yes",
          issue_note: issueNote || null,
          reason: surveyModal.spoke === "no" ? surveyModal.noContactReason : null,
          attempt_count: nextAttemptCount,
          auto_completed_after_attempts: surveyModal.spoke === "no" && surveyComplete,
        },
      });

      if (saved.closedOut && saved.job && saved.closedOutAt) {
        await createJobEvent(
          buildClosedOutEvent(
            saved.job,
            saved.closedOutAt,
            identity.userEmail || identity.displayName || "Office"
          )
        );
      }

      await loadCalls();
      setSurveyModal(null);
      setMessage(
        saved.closedOut
          ? "Customer survey step saved. Job closed out and removed from the queue."
          : surveyComplete
            ? "Customer survey step saved."
            : "Follow-up attempt saved."
      );
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Customer survey could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  async function uploadWaiverDocument(job: CallJob, file: File) {
    const validation = validateDocumentUpload(file);
    if (!validation.ok) {
      setMessage(validation.message);
      return false;
    }

    const safeName = buildStorageFileName(file);
    const filePath = `${getJobDocumentStoragePrefix(job.id)}${safeName}`;

    const { error: uploadError } = await withPortalDataTimeout(
      supabase.storage.from("job-documents").upload(filePath, file, { upsert: false }),
      "Waiver upload"
    );

    if (uploadError) {
      setMessage(uploadError.message || "Waiver could not be uploaded.");
      return false;
    }

    const { error: insertError } = await withPortalDataTimeout(
      supabase.from("job_documents").insert({
        job_id: job.id,
        file_name: file.name,
        file_path: filePath,
        document_type: "Waiver",
        include_on_work_order: false,
      }),
      "Waiver document record"
    );

    if (insertError) {
      await withPortalDataTimeout(
        supabase.storage.from("job-documents").remove([filePath]),
        "Waiver upload cleanup"
      ).catch((error) => console.warn("Waiver cleanup warning:", error));
      setMessage(insertError.message || "Waiver record could not be saved.");
      return false;
    }

    return true;
  }

  async function handleSaveWaiver() {
    if (!waiverModal) return;
    if (!canWork) {
      setMessage("Read-only access cannot update waiver status.");
      return;
    }

    if (waiverModal.mode === "upload" && !waiverModal.file) {
      setMessage("Choose the signed waiver before saving.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      let nextWaiverCount = waiverModal.job.waiver_document_count ?? 0;

      if (waiverModal.mode === "upload" && waiverModal.file) {
        const uploaded = await uploadWaiverDocument(waiverModal.job, waiverModal.file);
        if (!uploaded) return;
        nextWaiverCount += 1;
      }

      const noWaiverReason = waiverModal.mode === "no-waiver"
        ? waiverModal.note.trim() || "No waiver collected"
        : null;
      const saved = await updateCloseoutJob(
        {
          ...waiverModal.job,
          waiver_document_count: nextWaiverCount,
        },
        {
          completion_waiver_signed: waiverModal.mode === "upload",
          completion_no_waiver_reason: noWaiverReason,
        },
        nextWaiverCount
      );

      if (!saved.ok) return;

      await createJobEvent({
        jobId: waiverModal.job.id,
        eventType: waiverModal.mode === "upload" ? "closeout.waiver_uploaded" : "closeout.no_waiver_recorded",
        eventLabel: waiverModal.mode === "upload" ? "Waiver uploaded" : "No waiver recorded",
        eventPayload: {
          customer_name: getOperationalRelatedName(waiverModal.job.customers),
          job_number: getCallWorkOrderNumber(waiverModal.job),
          file_name: waiverModal.file?.name ?? null,
          note: waiverModal.note.trim() || null,
        },
      });

      if (saved.closedOut && saved.job && saved.closedOutAt) {
        await createJobEvent(
          buildClosedOutEvent(
            saved.job,
            saved.closedOutAt,
            identity.userEmail || identity.displayName || "Office"
          )
        );
      }

      await loadCalls();
      setWaiverModal(null);
      setMessage(
        saved.closedOut
          ? "Waiver step saved. Job closed out and removed from the queue."
          : "Waiver step saved."
      );
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Waiver status could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  async function handleCloseReadyJob(job: CallJob) {
    if (!canWork) {
      setMessage("Read-only access cannot close out jobs.");
      return;
    }

    if (!getCloseoutReadiness(job).ready) {
      setMessage("Finish the survey and waiver steps before closing out this job.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const saved = await updateCloseoutJob(job, {});
      if (!saved.ok) return;

      if (saved.closedOut && saved.job && saved.closedOutAt) {
        await createJobEvent(
          buildClosedOutEvent(
            saved.job,
            saved.closedOutAt,
            identity.userEmail || identity.displayName || "Office"
          )
        );
      }

      await loadCalls();
      setMessage("Job closed out and removed from the queue.");
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Job could not be closed out."));
    } finally {
      setSaving(false);
    }
  }

  function openSurveyForJob(job: CallJob) {
    setSurveyModal({
      job,
      spoke: "yes",
      hadIssue: "no",
      issueNote: "",
      noContactReason: NO_CONTACT_REASONS[0],
    });
  }

  function openWaiverForJob(job: CallJob) {
    setWaiverModal({
      job,
      mode: "upload",
      file: null,
      note: "",
    });
  }

  if (identity.loading) return <AuthStateScreen state="checking" />;
  if (!identity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="Calls" userEmail={identity.userEmail} followUpCount={visibleFollowUpItems.length}>
      <div className="space-y-6">
        {!canViewCalls ? (
          <RestrictedAccessPanel
            role={identity.role}
            title="Calls are not available for your role"
            detail="Scheduling and closeout call lists stay inside office and operational access."
          />
        ) : (
          <>
            {message ? <FeedbackMessage>{message}</FeedbackMessage> : null}

            <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
            <CallsQueuePanel
              currentTab={currentTab}
              queueItems={callQueueItems}
              visibleJobs={visibleJobs}
              visibleFollowUpItems={visibleFollowUpItems}
              loading={loading}
              canWork={canWork}
              selectedScheduleJobId={selectedScheduleJob?.id ?? null}
              selectedCloseoutJobId={selectedCloseoutJob?.id ?? null}
              selectedFollowUpItemId={selectedFollowUpItem?.id ?? null}
              onRefresh={() => void loadCalls()}
              onSchedule={openScheduleModal}
              onSelectJob={(job) => setSelectedCallKey(`job:${job.id}`)}
              onSelectFollowUp={(item) => setSelectedCallKey(`follow:${item.id}`)}
            />

            <CallDetailPanel
              detail={selectedDetail}
              loading={loading}
              canWork={canWork}
              saving={saving}
              onSchedule={openScheduleModal}
              onSurvey={openSurveyForJob}
              onWaiver={openWaiverForJob}
              onCloseOut={(job) => void handleCloseReadyJob(job)}
              onLogFollowUpContact={openFollowUpContact}
            />
            </section>

            {scheduleModal ? (
              <CallsScheduleModal
                installers={installers}
                modal={scheduleModal}
                saving={saving}
                onCancel={() => setScheduleModal(null)}
                onInstallerChange={(installerId) =>
                  setScheduleModal((current) => (current ? { ...current, installerId } : current))
                }
                onPoChange={(poId) =>
                  setScheduleModal((current) => {
                    if (!current) return current;
                    const nextPo = current.poRows.find((po) => po.id === poId);
                    return {
                      ...current,
                      selectedPoId: poId,
                      installerId:
                        cleanDisplayValue(nextPo?.installer_id) ||
                        cleanDisplayValue(current.job.installer_id) ||
                        current.installerId,
                    };
                  })
                }
                onSave={() => void handleSaveScheduleCall()}
                onScheduleDateChange={(scheduleDate) =>
                  setScheduleModal((current) => (current ? { ...current, scheduleDate } : current))
                }
              />
            ) : null}

            {surveyModal ? (
              <CallsSurveyModal
                modal={surveyModal}
                saving={saving}
                onCancel={() => setSurveyModal(null)}
                onHadIssueChange={(hadIssue) =>
                  setSurveyModal((current) => (current ? { ...current, hadIssue } : current))
                }
                onIssueNoteChange={(issueNote) =>
                  setSurveyModal((current) => (current ? { ...current, issueNote } : current))
                }
                onNoContactReasonChange={(noContactReason) =>
                  setSurveyModal((current) => (current ? { ...current, noContactReason } : current))
                }
                onSave={() => void handleSaveSurvey()}
                onSpokeChange={(spoke) =>
                  setSurveyModal((current) => (current ? { ...current, spoke } : current))
                }
              />
            ) : null}

            {waiverModal ? (
              <CallsWaiverModal
                modal={waiverModal}
                saving={saving}
                onCancel={() => setWaiverModal(null)}
                onFileChange={(file) =>
                  setWaiverModal((current) => (current ? { ...current, file } : current))
                }
                onModeChange={(mode) =>
                  setWaiverModal((current) => (current ? { ...current, mode } : current))
                }
                onNoteChange={(note) =>
                  setWaiverModal((current) => (current ? { ...current, note } : current))
                }
                onSave={() => void handleSaveWaiver()}
              />
            ) : null}

            {followUpContactModal ? (
              <CallsFollowUpContactModal
                modal={followUpContactModal}
                saving={saving}
                onCancel={() => setFollowUpContactModal(null)}
                onNotesChange={(notes) =>
                  setFollowUpContactModal((current) => (current ? { ...current, notes } : current))
                }
                onOutcomeChange={(outcome: FollowUpContactOutcome) =>
                  setFollowUpContactModal((current) => (current ? { ...current, outcome } : current))
                }
                onQueueDispositionChange={(queueDisposition: FollowUpQueueDisposition) =>
                  setFollowUpContactModal((current) => (current ? { ...current, queueDisposition } : current))
                }
                onSave={() => void handleSaveFollowUpContact()}
              />
            ) : null}
          </>
        )}
      </div>
    </AppShell>
  );
}
