"use client";

import { FormEvent, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import {
  JobCloseoutModal,
  JobDeleteConfirmationModal,
  JobMaterialReceiveModal,
  JobQuickActionModal,
  JobsSummarySidebar,
  JobsWorkspacePanel,
} from "@/components/jobs-page-ui";
import type { QueueFilterStripItem } from "@/components/queue-filter-strip";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import {
  cleanDisplayValue,
  CLOSEOUT_STATE,
  deriveJobPhase,
  deriveJobStatus,
  formatJobNumber,
  JOB_PHASE,
  JOB_STATUS,
  getJobPhaseLabel,
  hasReadyMaterialDate,
  isMaterialDateReady,
  toDateOnly,
} from "@/lib/job-workflow";
import {
  getJobWorkspaceViewMeta,
  normalizeJobWorkspaceView,
} from "@/lib/job-views";
import { isLaborLineItem, normalizeMaterialUnit } from "@/lib/job-material-lines";
import { isMissingRelationError } from "@/lib/customer-financials";
import { buildJobEventMeta, createJobEvent } from "@/lib/job-events";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";
import {
  DEFAULT_JOB_SORT,
  type CustomerContactRow,
  type InstallerOption,
  type JobDocumentRow,
  type JobQuickAction,
  type JobRow,
  type JobSortKey,
  type JobSortState,
  type JobWorkspaceRow,
  applyPrimaryContactsToJobs,
  buildPrimaryContactMap,
  getJobQueueCountSource,
  getJobCustomerId,
  getJobsScheduledOnDate,
  getJobsMatchingSearchControls,
  getJobsMatchingSearchTerm,
  getJobsMatchingWorkspaceView,
  getJobPrimaryLineItem,
  getJobQuantityDraft,
  getJobSearchSuggestions,
  getJobWorkspaceQueueGroups,
  getJobWorkspaceSummaryCounts,
  getJobWorkspaceViewCounts,
  getJobUnitDraft,
  getTodayDateString,
  sortJobWorkspaceRows,
} from "@/lib/jobs-page-helpers";
import {
  buildOperationalScheduleEntriesFromJobPos,
  type JobLineItemRow,
  type JobPoScheduleRow,
  type JobScheduleEntryRow,
  enrichOperationalJobs,
  formatOperationalQty,
  getOperationalArrivalWindow,
  getOperationalInstallerId,
  getOperationalMaterialSummary,
  getOperationalRelatedId,
  getOperationalRelatedName,
  getOperationalSummaryDate,
  getOperationalWorkOrderNumber,
} from "@/lib/operational-workspace";
import { portalCanDelete, portalCanViewOperations, portalCanWork, usePortalIdentity } from "@/lib/portal-role";
import { supabase } from "@/lib/supabase";

export default function JobsPage() {
  return (
    <Suspense fallback={<AuthStateScreen state="loading" />}>
      <JobsPageContent />
    </Suspense>
  );
}

function JobsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [installerOptions, setInstallerOptions] = useState<InstallerOption[]>([]);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [jobPendingDelete, setJobPendingDelete] = useState<JobRow | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [materialReceiveJob, setMaterialReceiveJob] = useState<JobWorkspaceRow | null>(null);
  const [materialReceiveDate, setMaterialReceiveDate] = useState("");
  const [receivingMaterialId, setReceivingMaterialId] = useState<string | null>(null);
  const [closeoutJob, setCloseoutJob] = useState<JobWorkspaceRow | null>(null);
  const [closeoutWaiverSigned, setCloseoutWaiverSigned] = useState("");
  const [closeoutNoWaiverReason, setCloseoutNoWaiverReason] = useState("");
  const [closeoutCustomerContacted, setCloseoutCustomerContacted] = useState(false);
  const [closingOutId, setClosingOutId] = useState<string | null>(null);
  const [quickActionJob, setQuickActionJob] = useState<JobWorkspaceRow | null>(null);
  const [quickActionMode, setQuickActionMode] = useState<JobQuickAction | null>(null);
  const [quickInstallDate, setQuickInstallDate] = useState("");
  const [quickInstallerId, setQuickInstallerId] = useState("");
  const [quickArrivalWindow, setQuickArrivalWindow] = useState("");
  const [quickQuantity, setQuickQuantity] = useState("");
  const [quickUnit, setQuickUnit] = useState("SF");
  const [savingQuickAction, setSavingQuickAction] = useState(false);
  const [jobSort, setJobSort] = useState<JobSortState>(DEFAULT_JOB_SORT);
  useBodyScrollLock(Boolean((quickActionJob && quickActionMode) || materialReceiveJob || closeoutJob));
  const portalIdentity = usePortalIdentity();
  const canViewJobs = portalCanViewOperations(portalIdentity.role, portalIdentity.roleSource);
  const canWork = portalCanWork(portalIdentity.role, portalIdentity.roleSource);
  const canDelete = portalCanDelete(portalIdentity.role, portalIdentity.roleSource);

  const currentView = useMemo(
    () =>
      normalizeJobWorkspaceView(
        searchParams.get("view") ?? searchParams.get("jobView")
      ),
    [searchParams]
  );
  const selectedCustomerId = useMemo(
    () => searchParams.get("customerId") ?? "",
    [searchParams]
  );

  useEffect(() => {
    setSearch(searchParams.get("search") ?? "");
  }, [searchParams]);

  const currentViewMeta = useMemo(
    () => getJobWorkspaceViewMeta(currentView),
    [currentView]
  );
  const [statusFilterState, setStatusFilterState] = useState(() => ({
    view: currentView,
    value: "all",
  }));
  const statusFilter =
    statusFilterState.view === currentView ? statusFilterState.value : "all";

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setMessage("");

    try {
      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("jobs")
          .select(
            "id, job_number, job_type, material_type, quantity, unit, install_date, final_install_date, arrival_window, install_address, customer_not_ready_until, status, job_phase, material_location, dispatch_state, packet_printed_at, dispatched_at, closeout_state, installer_id, material_received, closed_out_at, completion_date, completion_waiver_signed, completion_spoke_to_customer, completion_no_waiver_reason, customers(id, name, phone, address, city, state), installers(id, name)"
          )
          .order("job_number", { ascending: false }),
        "Jobs list"
      );

      if (error) {
        setJobs([]);
        setMessage(error.message);
      } else {
        const baseRows = ((data ?? []) as unknown as JobRow[]) ?? [];
        const customerIds = Array.from(
          new Set(
            baseRows
              .map((job) => getOperationalRelatedId(job.customers))
              .filter((customerId): customerId is string => Boolean(customerId))
          )
        );
        let primaryContactByCustomerId = new Map<string, string>();

        if (customerIds.length > 0) {
          const { data: contactData, error: contactError } = await withPortalDataTimeout(
            supabase
              .from("customer_contacts")
              .select("customer_id, full_name, is_primary, created_at")
              .in("customer_id", customerIds)
              .order("is_primary", { ascending: false })
              .order("created_at", { ascending: true }),
            "Jobs customer primary contacts"
          );

          if (contactError) {
            if (!isMissingRelationError(contactError, "customer_contacts")) {
              console.error("Jobs customer contact load error:", contactError);
            }
          } else {
            primaryContactByCustomerId = buildPrimaryContactMap((contactData as CustomerContactRow[]) ?? []);
          }
        }

        const baseRowsWithContacts = applyPrimaryContactsToJobs(baseRows, primaryContactByCustomerId);
        const jobIds = baseRows.map((job) => job.id);
        let scheduleEntries: JobScheduleEntryRow[] = [];
        let lineItems: JobLineItemRow[] = [];

        if (jobIds.length > 0) {
          const [
            { data: scheduleData, error: scheduleError },
            { data: lineItemData, error: lineItemError },
            { data: poScheduleData, error: poScheduleError },
          ] =
            await withPortalDataTimeout(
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
                    "id, job_id, job_po_id, line_order, material_type, material_label, material_location, received_date, quantity, unit, line_scope, line_details, include_in_packet, is_primary"
                  )
                  .in("job_id", jobIds),
                supabase
                  .from("job_pos")
                  .select(
                    "id, job_id, po_number, po_type, material_type, material_label, status, installer_id, schedule_date, arrival_window, route_order, include_in_packet, notes, installers(id, name, email)"
                  )
                  .in("job_id", jobIds),
              ]),
              "Jobs readiness details"
            );

          if (scheduleError) {
            if (!isMissingRelationError(scheduleError, "job_schedule_entries")) {
              console.error("Jobs schedule entry load error:", scheduleError);
            }
          } else {
            scheduleEntries = (scheduleData as JobScheduleEntryRow[]) ?? [];
          }

          if (lineItemError) {
            if (!isMissingRelationError(lineItemError, "job_line_items")) {
              console.error("Jobs line item load error:", lineItemError);
            }
          } else {
            lineItems = (lineItemData as JobLineItemRow[]) ?? [];
          }

          if (poScheduleError) {
            if (!isMissingRelationError(poScheduleError, "job_pos")) {
              console.error("Jobs PO schedule load error:", poScheduleError);
            }
          } else {
            scheduleEntries = [
              ...scheduleEntries,
              ...buildOperationalScheduleEntriesFromJobPos((poScheduleData as JobPoScheduleRow[]) ?? []),
            ];
          }
        }

        setJobs(
          enrichOperationalJobs(baseRowsWithContacts, scheduleEntries, lineItems).map((job) => ({
            ...job,
            material_received: Boolean(job.material_received) || hasReadyMaterialDate(job.line_items ?? []),
          })) as JobRow[]
        );
      }

      const { data: installerData, error: installerError } = await withPortalDataTimeout(
        supabase.from("installers").select("id, name, company").order("name", { ascending: true }),
        "Job installer options"
      );

      if (installerError) {
        console.error("Job installer option load error:", installerError);
        setInstallerOptions([]);
      } else {
        setInstallerOptions((installerData as InstallerOption[]) ?? []);
      }
    } catch (error) {
      console.error("Jobs list load failure:", error);
      setJobs([]);
      setMessage(getPortalAsyncErrorMessage(error, "Jobs could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, []);

  const jobsWithDerived = useMemo<JobWorkspaceRow[]>(
    () =>
      jobs.map((job) => ({
        ...job,
        derivedStatus: deriveJobStatus(job),
        derivedPhase: deriveJobPhase(job),
      })),
    [jobs]
  );

  useEffect(() => {
    if (!portalIdentity.loading && !portalIdentity.authenticated) {
      router.push("/login");
    }
  }, [portalIdentity.authenticated, portalIdentity.loading, router]);

  useEffect(() => {
    if (portalIdentity.loading || !portalIdentity.authenticated || !canViewJobs) {
      return;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        void loadJobs();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    canViewJobs,
    loadJobs,
    portalIdentity.authenticated,
    portalIdentity.loading,
  ]);

  async function handleDeleteJob(job: JobRow) {
    if (!canDelete) {
      setMessage("Only admins can delete jobs.");
      return;
    }

    setDeletingId(job.id);
    setMessage("");

    try {
      const { data: docsData, error: docsLoadError } = await withPortalDataTimeout(
        supabase
          .from("job_documents")
          .select("id, job_id, file_path")
          .eq("job_id", job.id),
        "Job document delete review"
      );

      if (docsLoadError) {
        setMessage(docsLoadError.message);
        return;
      }

      const docs = (docsData as JobDocumentRow[]) ?? [];

      if (docs.length > 0) {
        const paths = docs.map((doc) => doc.file_path).filter(Boolean);
        if (paths.length > 0) {
          await withPortalDataTimeout(
            supabase.storage.from("job-documents").remove(paths),
            "Job document files delete"
          ).catch((error) => {
            console.warn("Job document storage delete warning:", error);
          });
        }

        const { error: docsDeleteError } = await withPortalDataTimeout(
          supabase
            .from("job_documents")
            .delete()
            .eq("job_id", job.id),
          "Job document records delete"
        );
        if (docsDeleteError) {
          setMessage(docsDeleteError.message);
          return;
        }
      }

      const { error: jobDeleteError } = await withPortalDataTimeout(
        supabase
          .from("jobs")
          .delete()
          .eq("id", job.id),
        "Job delete"
      );
      if (jobDeleteError) {
        setMessage(jobDeleteError.message);
        return;
      }

      await loadJobs();
      setJobPendingDelete(null);
      setDeleteConfirmText("");
      setMessage(`Job #${formatJobNumber(job.job_number)} deleted.`);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Job could not be deleted."));
    } finally {
      setDeletingId(null);
    }
  }

  const jobsByView = useMemo(() => {
    return getJobsMatchingWorkspaceView({ jobs: jobsWithDerived, view: currentView });
  }, [jobsWithDerived, currentView]);
  const normalizedSearch = search.toLowerCase().trim();

  const selectedCustomerName = useMemo(() => {
    if (!selectedCustomerId) return "";
    const matchingJob = jobsWithDerived.find(
      (job) => getJobCustomerId(job) === selectedCustomerId
    );
    return matchingJob ? getOperationalRelatedName(matchingJob.customers) : "";
  }, [jobsWithDerived, selectedCustomerId]);

  const jobsSearchScope = normalizedSearch ? jobsWithDerived : jobsByView;

  const jobsMatchingSearchControls = useMemo(() => {
    return getJobsMatchingSearchControls({
      jobs: jobsSearchScope,
      selectedCustomerId,
      statusFilter,
    });
  }, [jobsSearchScope, selectedCustomerId, statusFilter]);

  const jobSearchSuggestions = useMemo(
    () =>
      getJobSearchSuggestions({
        jobs: jobsMatchingSearchControls,
        search,
      }),
    [jobsMatchingSearchControls, search]
  );

  const filteredJobs = useMemo(() => {
    return getJobsMatchingSearchTerm({
      jobs: jobsMatchingSearchControls,
      search,
    });
  }, [jobsMatchingSearchControls, search]);

  const sortedJobs = useMemo(() => {
    return sortJobWorkspaceRows({
      jobs: filteredJobs,
      sort: jobSort,
    });
  }, [filteredJobs, jobSort]);

  const queueCountSource = useMemo(() => {
    return getJobQueueCountSource({
      jobs: jobsWithDerived,
      search,
      selectedCustomerId,
      statusFilter,
    });
  }, [jobsWithDerived, search, selectedCustomerId, statusFilter]);

  const viewQueueCounts = useMemo(
    () => getJobWorkspaceViewCounts(queueCountSource),
    [queueCountSource]
  );
  const { workQueueCounts, historyQueueCounts } = useMemo(
    () => getJobWorkspaceQueueGroups({ currentView, viewCounts: viewQueueCounts }),
    [currentView, viewQueueCounts]
  );
  const workQueueItems: QueueFilterStripItem[] = workQueueCounts.map((view) => ({
    id: view.id,
    label: view.label,
    value: loading ? "--" : view.count,
    active: currentView === view.id,
    href: getViewHref(view.id),
    title: view.description,
  }));
  const historyQueueItems: QueueFilterStripItem[] = historyQueueCounts.map((view) => ({
    id: view.id,
    label: view.label,
    value: loading ? "--" : view.count,
    active: currentView === view.id,
    href: getViewHref(view.id),
    title: view.description,
  }));

  const resultHeading = normalizedSearch ? "Search Results" : currentViewMeta.label;
  const summaryJobs = queueCountSource;
  const summaryIsFiltered = Boolean(normalizedSearch || selectedCustomerId || statusFilter !== "all");
  const {
    openJobsCount,
    scheduledJobsCount,
    closeoutJobsCount,
    closedJobsCount,
  } = useMemo(() => getJobWorkspaceSummaryCounts(summaryJobs), [summaryJobs]);
  const todayDateString = useMemo(() => getTodayDateString(), []);
  const todayInstallJobs = useMemo(
    () => getJobsScheduledOnDate(summaryJobs, todayDateString),
    [summaryJobs, todayDateString]
  );

  function getViewHref(viewId: string) {
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.set("view", viewId);
    nextParams.delete("jobView");
    const query = nextParams.toString();
    return query ? `/jobs?${query}` : "/jobs";
  }

  function getJobsHrefWithoutCustomerFilter() {
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("customerId");
    const query = nextParams.toString();
    return query ? `/jobs?${query}` : "/jobs";
  }

  function toggleJobSort(sortKey: JobSortKey) {
    setJobSort((current) => {
      if (current.key === sortKey) {
        return {
          key: sortKey,
          direction: current.direction === "asc" ? "desc" : "asc",
        };
      }

      return {
        key: sortKey,
        direction: sortKey === "workOrder" ? "desc" : "asc",
      };
    });
  }

  function openJobQuickAction(job: JobWorkspaceRow, mode: JobQuickAction) {
    if (!canWork) {
      setMessage("Your role is view-only for job updates.");
      return;
    }

    setQuickActionJob(job);
    setQuickActionMode(mode);
    setQuickInstallDate(getOperationalSummaryDate(job) || "");
    setQuickInstallerId(getOperationalInstallerId(job) || "");
    setQuickArrivalWindow(getOperationalArrivalWindow(job) || "");
    setQuickQuantity(getJobQuantityDraft(job));
    setQuickUnit(getJobUnitDraft(job));
  }

  function openReceiveMaterialModal(job: JobWorkspaceRow) {
    if (!canWork) {
      setMessage("Your role is view-only for job updates.");
      return;
    }

    const existingMaterialDate =
      (job.line_items ?? [])
        .filter((item) => !isLaborLineItem(item))
        .map((item) => cleanDisplayValue(item.received_date))
        .find(Boolean) || "";

    setMaterialReceiveDate(existingMaterialDate || toDateOnly(new Date()));
    setMaterialReceiveJob(job);
  }

  function closeReceiveMaterialModal() {
    if (receivingMaterialId) return;
    setMaterialReceiveJob(null);
    setMaterialReceiveDate("");
  }

  function openCloseoutModal(job: JobWorkspaceRow) {
    if (!canWork) {
      setMessage("Your role is view-only for job closeout.");
      return;
    }

    setCloseoutJob(job);
    setCloseoutWaiverSigned(
      job.completion_waiver_signed === null || job.completion_waiver_signed === undefined
        ? ""
        : job.completion_waiver_signed
          ? "yes"
          : "no"
    );
    setCloseoutNoWaiverReason(job.completion_no_waiver_reason ?? "");
    setCloseoutCustomerContacted(Boolean(job.completion_spoke_to_customer));
    setMessage("");
  }

  function closeCloseoutModal() {
    if (closingOutId) return;
    setCloseoutJob(null);
    setCloseoutWaiverSigned("");
    setCloseoutNoWaiverReason("");
    setCloseoutCustomerContacted(false);
  }

  function closeJobQuickAction() {
    if (savingQuickAction) return;
    setQuickActionJob(null);
    setQuickActionMode(null);
    setQuickInstallDate("");
    setQuickInstallerId("");
    setQuickArrivalWindow("");
    setQuickQuantity("");
    setQuickUnit("SF");
  }

  async function handleReceiveMaterial(job: JobWorkspaceRow) {
    if (!canWork) {
      setMessage("Your role is view-only for job updates.");
      return;
    }

    const receivedDate = cleanDisplayValue(materialReceiveDate);
    if (!receivedDate) {
      setMessage("Choose the received or expected material date before saving.");
      return;
    }

    const materialIsReady = isMaterialDateReady(receivedDate);
    const nextJob = { ...job, material_received: materialIsReady };
    const nextStatus = deriveJobStatus(nextJob);
    const nextPhase = deriveJobPhase(nextJob);
    const previousStatus = job.derivedStatus || deriveJobStatus(job);
    const previousPhase = job.derivedPhase || deriveJobPhase(job);
    const materialLineIds = (job.line_items ?? [])
      .filter((item) => !isLaborLineItem(item))
      .map((item) => item.id)
      .filter(Boolean);

    if (!materialIsReady && materialLineIds.length === 0) {
      setMessage("Add a material line before saving a future expected date.");
      return;
    }

    setReceivingMaterialId(job.id);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("jobs")
          .update({
            material_received: materialIsReady,
            status: nextStatus,
            job_phase: nextPhase,
            phase_updated_at: new Date().toISOString(),
          })
          .eq("id", job.id),
        "Receive job material"
      );

      if (error) {
        console.error("Receive job material error:", error);
        setMessage(error.message || "Material could not be marked received.");
        return;
      }

      if (materialLineIds.length > 0) {
        const { error: lineUpdateError } = await withPortalDataTimeout(
          supabase
            .from("job_line_items")
            .update({ received_date: receivedDate })
            .in("id", materialLineIds),
          "Receive job material lines"
        );

        if (lineUpdateError) {
          if (isMissingRelationError(lineUpdateError, "job_line_items") || isMissingRelationError(lineUpdateError, "received_date")) {
            console.warn("Material line receipt date update skipped:", lineUpdateError);
          } else {
            console.error("Receive job material lines error:", lineUpdateError);
            setMessage(
              `${getOperationalWorkOrderNumber(
                job,
                getOperationalSummaryDate(job)
              )} was marked received, but material line dates could not be updated.`
            );
            return;
          }
        }
      }

      await createJobEvent({
        jobId: job.id,
        eventType: "job.material_received",
        eventLabel: "Material received",
        eventPayload: {
          ...buildJobEventMeta(job),
          workOrderNumber: getOperationalWorkOrderNumber(job, getOperationalSummaryDate(job)),
          material: getOperationalMaterialSummary(job),
          quantity: formatOperationalQty(job),
          received_date: receivedDate,
          material_line_count: materialLineIds.length,
          previous_status: previousStatus,
          next_status: nextStatus,
          previous_phase: getJobPhaseLabel(previousPhase),
          next_phase: getJobPhaseLabel(nextPhase),
        },
      });

      setMaterialReceiveJob(null);
      setMaterialReceiveDate("");
      await loadJobs();
      setMessage(
        materialIsReady
          ? `${getOperationalWorkOrderNumber(job, getOperationalSummaryDate(job))} material received and ready for scheduling.`
          : `${getOperationalWorkOrderNumber(job, getOperationalSummaryDate(job))} expected material date saved.`
      );
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Material could not be marked received."));
    } finally {
      setReceivingMaterialId(null);
    }
  }

  async function handleCloseoutJob(job: JobWorkspaceRow) {
    if (!canWork) {
      setMessage("Your role is view-only for job closeout.");
      return;
    }

    const waiverSigned = closeoutWaiverSigned === "yes";
    const noWaiverReason = cleanDisplayValue(closeoutNoWaiverReason);

    if (!closeoutWaiverSigned || !closeoutCustomerContacted || (!waiverSigned && !noWaiverReason)) {
      setMessage("Choose a waiver option, confirm customer contact, and add a no-waiver reason when needed.");
      return;
    }

    const closeoutTimestamp = job.closed_out_at || new Date().toISOString();
    const finalInstallDate =
      getOperationalSummaryDate(job) ||
      cleanDisplayValue(job.final_install_date) ||
      cleanDisplayValue(job.install_date) ||
      toDateOnly(new Date());
    const previousStatus = job.derivedStatus || deriveJobStatus(job);
    const previousPhase = job.derivedPhase || deriveJobPhase(job);
    const workOrderNumber = getOperationalWorkOrderNumber(job, getOperationalSummaryDate(job));

    setClosingOutId(job.id);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("jobs")
          .update({
            status: JOB_STATUS.COMPLETE,
            job_phase: JOB_PHASE.CLOSED,
            closeout_state: CLOSEOUT_STATE.CLOSED_OUT,
            closed_out_at: closeoutTimestamp,
            completion_date: job.completion_date || finalInstallDate,
            completion_waiver_signed: waiverSigned,
            completion_spoke_to_customer: closeoutCustomerContacted,
            completion_no_waiver_reason: waiverSigned ? null : noWaiverReason,
            phase_updated_at: closeoutTimestamp,
          })
          .eq("id", job.id),
        "Jobs list closeout"
      );

      if (error) {
        console.error("Jobs list closeout error:", error);
        setMessage(error.message || "Job could not be closed out.");
        return;
      }

      const { error: visitCloseoutError } = await withPortalDataTimeout(
        supabase
          .from("job_po_visits")
          .update({ status: "closed_out" })
          .eq("job_id", job.id)
          .neq("status", "cancelled"),
        "Jobs list PO visit closeout"
      );

      if (visitCloseoutError && !isMissingRelationError(visitCloseoutError, "job_po_visits")) {
        console.error("Jobs list PO visit closeout error:", visitCloseoutError);
        setMessage(visitCloseoutError.message || "PO visits could not be closed out.");
        return;
      }

      const { error: poCloseoutError } = await withPortalDataTimeout(
        supabase
          .from("job_pos")
          .update({ status: "closed_out", closed_out_at: closeoutTimestamp })
          .eq("job_id", job.id)
          .neq("status", "cancelled"),
        "Jobs list PO closeout"
      );

      if (poCloseoutError && !isMissingRelationError(poCloseoutError, "job_pos")) {
        console.error("Jobs list PO closeout error:", poCloseoutError);
        setMessage(poCloseoutError.message || "POs could not be closed out.");
        return;
      }

      await createJobEvent({
        jobId: job.id,
        eventType: "job.closed_out",
        eventLabel: "Job closed out",
        eventPayload: {
          ...buildJobEventMeta(job),
          workOrderNumber,
          closed_out_at: closeoutTimestamp,
          closed_out_by: portalIdentity.userEmail || "Office",
          completion_date: job.completion_date || finalInstallDate,
          completion_waiver_signed: waiverSigned,
          completion_spoke_to_customer: closeoutCustomerContacted,
          completion_no_waiver_reason: waiverSigned ? null : noWaiverReason,
          previous_status: previousStatus,
          next_status: JOB_STATUS.COMPLETE,
          previous_phase: getJobPhaseLabel(previousPhase),
          next_phase: getJobPhaseLabel(JOB_PHASE.CLOSED),
        },
      });

      setCloseoutJob(null);
      setCloseoutWaiverSigned("");
      setCloseoutNoWaiverReason("");
      setCloseoutCustomerContacted(false);
      await loadJobs();
      setMessage(`${workOrderNumber} closed out. Installer pay will include it for its install week.`);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Job could not be closed out."));
    } finally {
      setClosingOutId(null);
    }
  }

  async function saveJobQuickAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!quickActionJob || !quickActionMode) return;

    if (!canWork) {
      setMessage("Your role is view-only for job updates.");
      return;
    }

    const updates: Partial<Pick<JobRow, "install_date" | "final_install_date" | "installer_id" | "arrival_window" | "quantity" | "unit">> = {};
    let successMessage = "Job updated.";
    let primaryLineQuantityUpdate: { id: string; quantity: number; unit: string } | null = null;

    if (quickActionMode === "install_date") {
      const nextDate = cleanDisplayValue(quickInstallDate);
      if (!nextDate) {
        setMessage("Choose an install date before saving.");
        return;
      }
      updates.install_date = nextDate;
      updates.final_install_date = nextDate;
      successMessage = "Install date updated.";
    }

    if (quickActionMode === "installer") {
      const nextInstallerId = cleanDisplayValue(quickInstallerId);
      if (!nextInstallerId) {
        setMessage("Choose an installer before saving.");
        return;
      }
      updates.installer_id = nextInstallerId;
      successMessage = "Installer assigned.";
    }

    if (quickActionMode === "arrival_window") {
      const nextArrivalWindow = cleanDisplayValue(quickArrivalWindow);
      if (!nextArrivalWindow) {
        setMessage("Enter an arrival window before saving.");
        return;
      }
      updates.arrival_window = nextArrivalWindow;
      successMessage = "Arrival window updated.";
    }

    if (quickActionMode === "quantity") {
      const quantityText = cleanDisplayValue(quickQuantity).replace(/,/g, "");
      const parsedQuantity = quantityText ? Number.parseFloat(quantityText) : Number.NaN;
      const normalizedUnit = normalizeMaterialUnit(quickUnit) || "SF";

      if (!quantityText) {
        setMessage("Enter a quantity before saving.");
        return;
      }

      if (!Number.isFinite(parsedQuantity) || parsedQuantity <= 0) {
        setMessage("Quantity must be a positive number.");
        return;
      }

      updates.quantity = parsedQuantity;
      updates.unit = normalizedUnit;
      const primaryLine = getJobPrimaryLineItem(quickActionJob);
      if (primaryLine?.id) {
        primaryLineQuantityUpdate = {
          id: primaryLine.id,
          quantity: parsedQuantity,
          unit: normalizedUnit,
        };
      }
      successMessage = "Quantity updated.";
    }

    setSavingQuickAction(true);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase.from("jobs").update(updates).eq("id", quickActionJob.id),
        "Job quick update"
      );

      if (error) {
        console.error("Job quick update error:", error);
        setMessage(error.message || "Job could not be updated.");
        return;
      }

      if (primaryLineQuantityUpdate) {
        const { error: lineItemError } = await withPortalDataTimeout(
          supabase
            .from("job_line_items")
            .update({
              quantity: primaryLineQuantityUpdate.quantity,
              unit: primaryLineQuantityUpdate.unit,
            })
            .eq("id", primaryLineQuantityUpdate.id),
          "Job quick quantity line update"
        );

        if (lineItemError && !isMissingRelationError(lineItemError, "job_line_items")) {
          console.error("Job quick quantity line update error:", lineItemError);
          setMessage(lineItemError.message || "Job line quantity could not be updated.");
          return;
        }
      }

      setQuickActionJob(null);
      setQuickActionMode(null);
      setQuickInstallDate("");
      setQuickInstallerId("");
      setQuickArrivalWindow("");
      setQuickQuantity("");
      setQuickUnit("SF");
      await loadJobs();
      setMessage(successMessage);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Job could not be updated."));
    } finally {
      setSavingQuickAction(false);
    }
  }

  const deleteJobPhrase = jobPendingDelete
    ? `DELETE ${formatJobNumber(jobPendingDelete.job_number)}`
    : "DELETE JOB";

  if (portalIdentity.loading) return <AuthStateScreen state="checking" />;

  if (!portalIdentity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="Jobs" userEmail={portalIdentity.userEmail}>
      <div className="space-y-4">
        {!canViewJobs ? (
          <RestrictedAccessPanel
            role={portalIdentity.role}
            title="Jobs are not available for your role"
            detail="Job operations, schedules, and closeout data stay inside read-only and office portal access."
          />
        ) : (
          <>
        <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_220px]">
          <JobsWorkspacePanel
            canDelete={canDelete}
            canWork={canWork}
            deletingId={deletingId}
            filteredCount={filteredJobs.length}
            historyQueueItems={historyQueueItems}
            jobSearchSuggestions={jobSearchSuggestions}
            jobSort={jobSort}
            loading={loading}
            message={message}
            receivingMaterialId={receivingMaterialId}
            resultHeading={resultHeading}
            search={search}
            selectedCustomerId={selectedCustomerId}
            selectedCustomerName={selectedCustomerName}
            sortedJobs={sortedJobs}
            statusFilter={statusFilter}
            workQueueItems={workQueueItems}
            clearCustomerHref={getJobsHrefWithoutCustomerFilter()}
            onDeleteJob={(job) => {
              setDeleteConfirmText("");
              setJobPendingDelete(job);
            }}
            onOpenCloseout={openCloseoutModal}
            onOpenQuickAction={openJobQuickAction}
            onReceiveMaterial={openReceiveMaterialModal}
            onSearchChange={setSearch}
            onSort={toggleJobSort}
            onStatusFilterChange={(value) =>
              setStatusFilterState({
                view: currentView,
                value,
              })
            }
          />

          <JobsSummarySidebar
            summaryIsFiltered={summaryIsFiltered}
            openJobsCount={openJobsCount}
            scheduledJobsCount={scheduledJobsCount}
            closeoutJobsCount={closeoutJobsCount}
            closedJobsCount={closedJobsCount}
            visibleJobsCount={filteredJobs.length}
            todayInstallJobs={todayInstallJobs}
          />
        </section>

        {quickActionJob && quickActionMode ? (
          <JobQuickActionModal
            job={quickActionJob}
            mode={quickActionMode}
            installerOptions={installerOptions}
            saving={savingQuickAction}
            installDate={quickInstallDate}
            installerId={quickInstallerId}
            arrivalWindow={quickArrivalWindow}
            quantity={quickQuantity}
            unit={quickUnit}
            onClose={closeJobQuickAction}
            onSubmit={saveJobQuickAction}
            onInstallDateChange={setQuickInstallDate}
            onInstallerIdChange={setQuickInstallerId}
            onArrivalWindowChange={setQuickArrivalWindow}
            onQuantityChange={setQuickQuantity}
            onUnitChange={setQuickUnit}
          />
        ) : null}

        {materialReceiveJob ? (
          <JobMaterialReceiveModal
            job={materialReceiveJob}
            busy={receivingMaterialId === materialReceiveJob.id}
            receivedDate={materialReceiveDate}
            onCancel={closeReceiveMaterialModal}
            onConfirm={() => void handleReceiveMaterial(materialReceiveJob)}
            onReceivedDateChange={setMaterialReceiveDate}
          />
        ) : null}

        {closeoutJob ? (
          <JobCloseoutModal
            job={closeoutJob}
            busy={closingOutId === closeoutJob.id}
            waiverSigned={closeoutWaiverSigned}
            noWaiverReason={closeoutNoWaiverReason}
            customerContacted={closeoutCustomerContacted}
            onCancel={closeCloseoutModal}
            onConfirm={() => void handleCloseoutJob(closeoutJob)}
            onWaiverSignedChange={setCloseoutWaiverSigned}
            onNoWaiverReasonChange={setCloseoutNoWaiverReason}
            onCustomerContactedChange={setCloseoutCustomerContacted}
          />
        ) : null}

        {jobPendingDelete && (
          <JobDeleteConfirmationModal
            job={jobPendingDelete}
            confirmPhrase={deleteJobPhrase}
            confirmText={deleteConfirmText}
            busy={deletingId === jobPendingDelete.id}
            onConfirmTextChange={setDeleteConfirmText}
            onCancel={() => {
              if (deletingId) return;
              setDeleteConfirmText("");
              setJobPendingDelete(null);
            }}
            onConfirm={() => void handleDeleteJob(jobPendingDelete)}
          />
        )}
          </>
        )}
      </div>
    </AppShell>
  );
}
