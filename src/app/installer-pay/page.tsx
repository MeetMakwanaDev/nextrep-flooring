"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import {
  InstallerPayAssignmentModal,
  InstallerPayStatusConfirmModal,
} from "@/components/installer-pay-dialogs";
import { InstallerPayGroupModal, InstallerPayWorkspacePanel } from "@/components/installer-pay-page-ui";
import {
  INSTALLER_PAY_RATE_SELECT,
  INSTALLER_PAY_STATUS,
  INSTALLER_PAY_STATUS_SELECT,
  INSTALLER_PAY_STATUS_WITH_LINES_SELECT,
  formatWeekEndingReference,
  getInstallerPayStatusLabel,
  isMissingInstallerPayLineColumns,
  normalizeInstallerPayLineNotes,
  normalizeInstallerPayLineSnapshot,
  stripInstallerPayLineColumns,
  type InstallerPayJobStatus,
  type InstallerPayRate,
} from "@/lib/installer-pay";
import { isMissingRelationError } from "@/lib/customer-financials";
import {
  cleanDisplayValue,
  isJobClosed,
  toDateOnly,
} from "@/lib/job-workflow";
import {
  buildOperationalScheduleEntriesFromJobPos,
  enrichOperationalJobs,
  getOperationalInstallerId,
  type JobPoScheduleRow,
  type JobLineItemRow,
  type JobScheduleEntryRow,
} from "@/lib/operational-workspace";
import {
  getOptionalFeatureMessage,
  isMissingOptionalRelation,
} from "@/lib/optional-data";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { printHtmlDocument } from "@/lib/print-html-document";
import { portalCanWork, usePortalIdentity } from "@/lib/portal-role";
import { supabase } from "@/lib/supabase";
import {
  JOB_PO_SCHEDULE_SELECT,
  JOB_SELECT,
  addDays,
  buildInstallerPayAssignmentSaveModel,
  buildInstallerPayBillPrintHtml,
  buildInstallerPayStatusPayload,
  buildInstallerPayWeeklySubmitModel,
  buildInstallerGroupSummaryMap,
  buildInstallerPayPageSummary,
  buildInstallerPayStatusConfirmReview,
  buildInstallerPaySuggestionMap,
  buildInstallerPayWeekTeamSummary,
  formatAmountInput,
  getDefaultPeriod,
  getFilteredInstallerPayJobs,
  getInstallerPayJobsMatchingView,
  getInstallerPaySuggestedAmount,
  getInstallerPayWorkOrderNumber,
  getPayDate,
  getSelectedInstallerGroup,
  getStatusRecord,
  getWeekEnd,
  getWeekStart,
  groupInstallerPayJobsByInstaller,
  normalizeStatus,
  type InstallerGroup,
  type InstallerPayLineNoteInputs,
  type InstallerOption,
  type PayJob,
  type PayStatusConfirmAction,
  type PayView,
} from "@/lib/installer-pay-page-helpers";

export default function InstallerPayPage() {
  return (
    <Suspense fallback={<AuthStateScreen state="checking" />}>
      <InstallerPayPageContent />
    </Suspense>
  );
}

function InstallerPayPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const defaultPeriod = useMemo(() => getDefaultPeriod(), []);
  const requestedPeriodEnd = searchParams.get("periodEnd") || "";
  const requestedSearch = searchParams.get("search") || "";
  const requestedView = searchParams.get("view") || "";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [trackingReady, setTrackingReady] = useState(true);

  const portalIdentity = usePortalIdentity();
  const canWork = useMemo(
    () => portalCanWork(portalIdentity.role, portalIdentity.roleSource),
    [portalIdentity.role, portalIdentity.roleSource]
  );

  const [periodStart, setPeriodStart] = useState(defaultPeriod.start);
  const [periodEnd, setPeriodEnd] = useState(defaultPeriod.end);
  const [view, setView] = useState<PayView>("review");
  const [search, setSearch] = useState("");
  const [selectedInstallerKey, setSelectedInstallerKey] = useState<string | null>(null);
  const handledRequestedSearchRef = useRef("");
  const selectedWeekStart = useMemo(
    () => (periodStart ? getWeekStart(periodStart) : defaultPeriod.start),
    [defaultPeriod.start, periodStart]
  );

  const [jobs, setJobs] = useState<PayJob[]>([]);
  const [installers, setInstallers] = useState<InstallerOption[]>([]);
  const [payStatuses, setPayStatuses] = useState<InstallerPayJobStatus[]>([]);
  const [rates, setRates] = useState<InstallerPayRate[]>([]);
  const [statusInputs, setStatusInputs] = useState<Record<string, string>>({});
  const [amountInputs, setAmountInputs] = useState<Record<string, string>>({});
  const [lineNoteInputs, setLineNoteInputs] = useState<InstallerPayLineNoteInputs>({});
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [rowSaveMessages, setRowSaveMessages] = useState<Record<string, string>>({});
  const [payStatusConfirmAction, setPayStatusConfirmAction] = useState<PayStatusConfirmAction>(null);
  const [installerAssignmentJob, setInstallerAssignmentJob] = useState<PayJob | null>(null);
  const [installerAssignmentId, setInstallerAssignmentId] = useState("");
  const [installerAssignmentDate, setInstallerAssignmentDate] = useState("");

  const installerById = useMemo(() => {
    return new Map(installers.map((installer) => [installer.id, installer]));
  }, [installers]);

  const statusesByJobId = useMemo(() => {
    return new Map(payStatuses.map((status) => [status.job_id, status]));
  }, [payStatuses]);

  const reference = useMemo(() => formatWeekEndingReference(periodEnd), [periodEnd]);

  function updatePayPeriod(nextPeriodEnd: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextPeriodEnd)) return;

    const nextStart = getWeekStart(nextPeriodEnd);
    const nextEnd = getWeekEnd(nextStart);
    setPeriodStart(nextStart);
    setPeriodEnd(nextEnd);
    setRowSaveMessages({});
    setSelectedInstallerKey(null);

    const params = new URLSearchParams(searchParams.toString());
    params.set("periodEnd", nextEnd);
    if (view) params.set("view", view);
    if (search) params.set("search", search);
    else params.delete("search");
    router.push(`/installer-pay?${params.toString()}`);
  }

  function shiftPayPeriod(dayOffset: number) {
    updatePayPeriod(addDays(periodEnd, dayOffset));
  }

  function useCurrentPayWeek() {
    updatePayPeriod(getWeekEnd(getWeekStart(toDateOnly(new Date()))));
  }

  useEffect(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(requestedPeriodEnd)) return;

    const requestedStart = getWeekStart(requestedPeriodEnd);
    const requestedEnd = getWeekEnd(requestedStart);
    if (requestedStart === periodStart && requestedEnd === periodEnd) return;

    setPeriodStart(requestedStart);
    setPeriodEnd(requestedEnd);
    setRowSaveMessages({});
  }, [periodEnd, periodStart, requestedPeriodEnd]);

  useEffect(() => {
    if (!requestedSearch || handledRequestedSearchRef.current === requestedSearch) return;
    handledRequestedSearchRef.current = requestedSearch;
    const decodedSearch = cleanDisplayValue(requestedSearch);
    if (!decodedSearch || decodedSearch === search) return;
    setSearch(decodedSearch);
  }, [requestedSearch, search]);

  useEffect(() => {
    if (!["review", "xero", "paid", "all"].includes(requestedView)) return;
    if (requestedView === view) return;
    setView(requestedView as PayView);
  }, [requestedView, view]);

  const loadPageData = useCallback(async () => {
    setLoading(true);
    setMessage("");

    try {
      const [
        { data: installerData, error: installerError },
        { data: jobData, error: jobError },
        { data: periodPoData, error: periodPoError },
      ] =
        await withPortalDataTimeout(
          Promise.all([
            supabase
              .from("installers")
              .select("id, name, company, email")
              .order("name", { ascending: true }),
            supabase
              .from("jobs")
              .select(JOB_SELECT)
              .or(
                `completion_date.gte.${periodStart},final_install_date.gte.${periodStart},install_date.gte.${periodStart},closed_out_at.gte.${periodStart}T00:00:00`
              )
              .limit(1000),
            supabase
              .from("job_pos")
              .select(JOB_PO_SCHEDULE_SELECT)
              .gte("schedule_date", periodStart)
              .lte("schedule_date", periodEnd)
              .not("installer_id", "is", null),
          ]),
          "Installer pay jobs"
        );

    if (installerError) {
      setMessage(installerError.message);
      setInstallers([]);
    } else {
      setInstallers((installerData as InstallerOption[]) ?? []);
    }

    if (jobError) {
      setMessage((current) => current || jobError.message);
      setJobs([]);
      setLoading(false);
      return;
    }

    const periodPoRows =
      periodPoError && isMissingRelationError(periodPoError, "job_pos")
        ? []
        : ((periodPoData as JobPoScheduleRow[]) ?? []);
    if (periodPoError && !isMissingRelationError(periodPoError, "job_pos")) {
      console.error("Installer pay period PO lookup error:", periodPoError);
    }
    const periodPoPayDateByJobId = new Map<string, string>();
    periodPoRows.forEach((row) => {
      const jobId = cleanDisplayValue(row.job_id);
      const scheduleDate = cleanDisplayValue(row.schedule_date);
      if (!jobId || !scheduleDate || scheduleDate < periodStart || scheduleDate > periodEnd) return;
      const current = periodPoPayDateByJobId.get(jobId);
      if (!current || scheduleDate < current) {
        periodPoPayDateByJobId.set(jobId, scheduleDate);
      }
    });
    const loadedJobIds = new Set(((jobData as unknown as PayJob[]) ?? []).map((job) => job.id));
    const additionalJobIds = Array.from(periodPoPayDateByJobId.keys()).filter((jobId) => !loadedJobIds.has(jobId));
    let additionalJobs: PayJob[] = [];
    if (additionalJobIds.length > 0) {
      const { data: additionalJobData, error: additionalJobError } = await withPortalDataTimeout(
        supabase.from("jobs").select(JOB_SELECT).in("id", additionalJobIds),
        "Installer pay activity jobs"
      );

      if (additionalJobError) {
        console.error("Installer pay activity job load error:", additionalJobError);
      } else {
        additionalJobs = (additionalJobData as unknown as PayJob[]) ?? [];
      }
    }
    const candidateJobs = [...((jobData as unknown as PayJob[]) ?? []), ...additionalJobs];
    const rawJobs = candidateJobs.flatMap((job) => {
      const payDate = getPayDate(job);
      const payDateInPeriod = Boolean(payDate && payDate >= periodStart && payDate <= periodEnd);
      const activityPayDate = periodPoPayDateByJobId.get(job.id) ?? "";
      if (!payDateInPeriod && !activityPayDate) return [];
      if (!isJobClosed(job)) return [];
      return [
        {
          ...job,
          pay_date_override: payDateInPeriod ? null : activityPayDate,
        },
      ];
    });
    const jobIds = rawJobs.map((job) => job.id);

    let lineItems: JobLineItemRow[] = [];
    let scheduleEntries: JobScheduleEntryRow[] = [];

    if (jobIds.length > 0) {
      const [
        { data: lineData, error: lineError },
        { data: scheduleData, error: scheduleError },
        { data: poScheduleData, error: poScheduleError },
      ] =
        await withPortalDataTimeout(
          Promise.all([
            supabase
              .from("job_line_items")
              .select(
                "id, job_id, job_po_id, line_order, material_type, material_label, quantity, unit, line_scope, line_details, include_in_packet, is_primary"
              )
              .in("job_id", jobIds)
              .order("line_order", { ascending: true }),
            supabase
              .from("job_schedule_entries")
              .select(
                "id, job_id, job_po_id, job_po_visit_id, installer_id, schedule_date, arrival_window, route_order, stop_label, is_active, notes, installers(id, name, email)"
              )
              .in("job_id", jobIds)
              .order("schedule_date", { ascending: true }),
            supabase
              .from("job_pos")
              .select(JOB_PO_SCHEDULE_SELECT)
              .in("job_id", jobIds)
              .order("schedule_date", { ascending: true, nullsFirst: false }),
          ]),
          "Installer pay job details"
        );

      if (lineError && !isMissingRelationError(lineError, "job_line_items")) {
        console.error("Installer pay line item load error:", lineError);
      } else {
        lineItems = (lineData as JobLineItemRow[]) ?? [];
      }

      if (scheduleError && !isMissingRelationError(scheduleError, "job_schedule_entries")) {
        console.error("Installer pay schedule entry load error:", scheduleError);
      } else {
        scheduleEntries = (scheduleData as JobScheduleEntryRow[]) ?? [];
      }

      if (poScheduleError && !isMissingRelationError(poScheduleError, "job_pos")) {
        console.error("Installer pay PO schedule load error:", poScheduleError);
      } else {
        scheduleEntries = [
          ...scheduleEntries,
          ...buildOperationalScheduleEntriesFromJobPos((poScheduleData as JobPoScheduleRow[]) ?? []),
        ];
      }
    }

    const enrichedJobs = enrichOperationalJobs(rawJobs, scheduleEntries, lineItems) as PayJob[];
    setJobs(
      enrichedJobs.sort((left, right) => {
        const dateDiff = (getPayDate(right) || "").localeCompare(getPayDate(left) || "");
        if (dateDiff !== 0) return dateDiff;
        return (right.job_number ?? 0) - (left.job_number ?? 0);
      })
    );

    if (jobIds.length === 0) {
      setPayStatuses([]);
      setLineNoteInputs({});
      setLoading(false);
      return;
    }

    const loadPayStatuses = async () => {
      const withLineData = await supabase
        .from("installer_pay_reviews")
        .select(INSTALLER_PAY_STATUS_WITH_LINES_SELECT)
        .in("job_id", jobIds)
        .gte("work_date", periodStart)
        .lte("work_date", periodEnd);

      if (withLineData.error && isMissingInstallerPayLineColumns(withLineData.error)) {
        return supabase
          .from("installer_pay_reviews")
          .select(INSTALLER_PAY_STATUS_SELECT)
          .in("job_id", jobIds)
          .gte("work_date", periodStart)
          .lte("work_date", periodEnd);
      }

      return withLineData;
    };

    const [{ data: statusData, error: statusError }, { data: rateData, error: rateError }] =
      await withPortalDataTimeout(
        Promise.all([
          loadPayStatuses(),
          supabase
            .from("installer_pay_rules")
            .select(INSTALLER_PAY_RATE_SELECT)
            .eq("is_active", true)
            .order("sort_order", { ascending: true })
            .order("material_label", { ascending: true }),
        ]),
        "Installer pay tracking"
      );

    const activeRates =
      rateError && !isMissingOptionalRelation(rateError) ? [] : ((rateData as InstallerPayRate[]) ?? []);
    const suggestedAmountInputs = enrichedJobs.reduce<Record<string, string>>((result, job) => {
      const suggestion = getInstallerPaySuggestedAmount(job, activeRates);
      if (suggestion.amount !== null) {
        result[job.id] = formatAmountInput(suggestion.amount);
      }
      return result;
    }, {});

    if (statusError) {
      if (isMissingOptionalRelation(statusError)) {
        setTrackingReady(false);
        setPayStatuses([]);
        setAmountInputs(suggestedAmountInputs);
        setLineNoteInputs({});
      } else {
        setMessage((current) => current || statusError.message);
      }
    } else {
      setTrackingReady(true);
      const rows = (statusData as InstallerPayJobStatus[]) ?? [];
      setPayStatuses(rows);
      setStatusInputs(
        rows.reduce<Record<string, string>>((result, row) => {
          result[row.job_id] = normalizeStatus(row.status);
          return result;
        }, {})
      );
      setAmountInputs(
        rows.reduce<Record<string, string>>((result, row) => {
          const approvedAmount = formatAmountInput(row.approved_pay);
          if (approvedAmount) {
            result[row.job_id] = approvedAmount;
          }
          return result;
        }, { ...suggestedAmountInputs })
      );
      setNoteInputs(
        rows.reduce<Record<string, string>>((result, row) => {
          result[row.job_id] = cleanDisplayValue(row.review_notes);
          return result;
        }, {})
      );
      setLineNoteInputs(
        rows.reduce<InstallerPayLineNoteInputs>((result, row) => {
          const snapshotNotes = normalizeInstallerPayLineSnapshot(row.pay_line_snapshot).reduce<Record<string, string>>(
            (notes, line) => {
              if (line.note) notes[line.id] = line.note;
              return notes;
            },
            {}
          );
          result[row.job_id] = {
            ...snapshotNotes,
            ...normalizeInstallerPayLineNotes(row.pay_line_notes),
          };
          return result;
        }, {})
      );
    }

    if (rateError) {
      if (!isMissingOptionalRelation(rateError)) {
        console.error("Installer pay rule load error:", rateError);
      }
      setRates([]);
    } else {
      setRates(activeRates);
    }

    } catch (error) {
      console.error("Installer pay load error:", error);
      setMessage(getPortalAsyncErrorMessage(error, "Installer pay data could not be loaded."));
      setJobs([]);
      setPayStatuses([]);
    } finally {
      setLoading(false);
    }
  }, [periodEnd, periodStart]);

  useEffect(() => {
    if (!portalIdentity.loading && !portalIdentity.authenticated) {
      router.push("/login");
    }
  }, [portalIdentity.authenticated, portalIdentity.loading, router]);

  useEffect(() => {
    if (portalIdentity.loading || !portalIdentity.authenticated) return;
    void loadPageData();
  }, [loadPageData, portalIdentity.authenticated, portalIdentity.loading]);

  const jobsMatchingPayControls = useMemo(() => {
    return getInstallerPayJobsMatchingView({ jobs, statusInputs, statusesByJobId, view });
  }, [jobs, statusInputs, statusesByJobId, view]);

  const filteredJobs = useMemo(() => {
    return getFilteredInstallerPayJobs({
      installerById,
      jobs: jobsMatchingPayControls,
      search,
      statusInputs,
      statusesByJobId,
    });
  }, [installerById, jobsMatchingPayControls, search, statusInputs, statusesByJobId]);

  const groupedJobs = useMemo<InstallerGroup[]>(() => {
    return groupInstallerPayJobsByInstaller({ installerById, jobs: filteredJobs });
  }, [filteredJobs, installerById]);

  const suggestedPayByJobId = useMemo(() => {
    return buildInstallerPaySuggestionMap(jobs, rates);
  }, [jobs, rates]);

  const groupSummaries = useMemo(() => {
    return buildInstallerGroupSummaryMap({
      amountInputs,
      groupedJobs,
      statusInputs,
      statusesByJobId,
      suggestedPayByJobId,
    });
  }, [amountInputs, groupedJobs, statusInputs, statusesByJobId, suggestedPayByJobId]);

  const selectedGroup = useMemo(() => {
    return getSelectedInstallerGroup(groupedJobs, selectedInstallerKey);
  }, [groupedJobs, selectedInstallerKey]);

  const selectedGroupSummary = selectedGroup ? groupSummaries.get(selectedGroup.key) ?? null : null;

  const weekTeamSummary = useMemo(() => {
    return buildInstallerPayWeekTeamSummary(groupedJobs, groupSummaries);
  }, [groupSummaries, groupedJobs]);

  useEffect(() => {
    if (selectedInstallerKey && !groupedJobs.some((group) => group.key === selectedInstallerKey)) {
      setSelectedInstallerKey(null);
    }
  }, [groupedJobs, selectedInstallerKey]);

  const summary = useMemo(() => {
    return buildInstallerPayPageSummary({
      amountInputs,
      filteredJobs,
      statusInputs,
      statusesByJobId,
      suggestedPayByJobId,
    });
  }, [amountInputs, filteredJobs, statusInputs, statusesByJobId, suggestedPayByJobId]);
  const payStatusConfirmReview = useMemo(() => {
    return buildInstallerPayStatusConfirmReview({
      amountInputs,
      canWork,
      lineNoteInputs,
      noteInputs,
      payStatusConfirmAction,
      statusInputs,
      statusesByJobId,
      suggestedPayByJobId,
      trackingReady,
    });
  }, [
    amountInputs,
    canWork,
    lineNoteInputs,
    noteInputs,
    payStatusConfirmAction,
    statusInputs,
    statusesByJobId,
    suggestedPayByJobId,
    trackingReady,
  ]);

  function buildStatusPayload(job: PayJob, status: string) {
    return buildInstallerPayStatusPayload({
      amountInputs,
      job,
      lineNoteInputs,
      noteInputs,
      rates,
      status,
      suggestedPayByJobId,
    });
  }

  function openInstallerAssignment(job: PayJob) {
    const payDate = getPayDate(job) || selectedWeekStart;
    setInstallerAssignmentJob(job);
    setInstallerAssignmentDate(payDate);
    setInstallerAssignmentId(getOperationalInstallerId(job, payDate) || "");
    setMessage("");
  }

  async function saveInstallerAssignment() {
    if (!installerAssignmentJob) return;
    if (!canWork) {
      setMessage("Your role is view-only for installer pay.");
      return;
    }

    const assignmentModel = buildInstallerPayAssignmentSaveModel({
      installerId: installerAssignmentId,
      job: installerAssignmentJob,
      workDate: installerAssignmentDate,
    });

    if (!assignmentModel.ok) {
      setMessage(assignmentModel.error);
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      if (assignmentModel.scheduleEntryId) {
        const { error: scheduleError } = await withPortalDataTimeout(
          supabase
            .from("job_schedule_entries")
            .update(assignmentModel.schedulePayload)
            .eq("id", assignmentModel.scheduleEntryId),
          "Installer pay schedule assignment"
        );

        if (scheduleError && !isMissingRelationError(scheduleError, "job_schedule_entries")) {
          setMessage(scheduleError.message || "Installer could not be assigned.");
          return;
        }
      }

      const { error: jobError } = await withPortalDataTimeout(
        supabase
          .from("jobs")
          .update(assignmentModel.jobPayload)
          .eq("id", installerAssignmentJob.id),
        "Installer pay job assignment"
      );

      if (jobError) {
        setMessage(jobError.message || "Installer could not be assigned.");
        return;
      }

      setInstallerAssignmentJob(null);
      setMessage(`Installer assigned to ${getInstallerPayWorkOrderNumber(installerAssignmentJob)}.`);
      await loadPageData();
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Installer could not be assigned."));
    } finally {
      setSaving(false);
    }
  }

  function requestSaveJobStatus(job: PayJob) {
    const status = normalizeStatus(
      statusInputs[job.id] || getStatusRecord(statusesByJobId, job.id)?.status || INSTALLER_PAY_STATUS.DRAFT
    );

    if (status === INSTALLER_PAY_STATUS.APPROVED || status === INSTALLER_PAY_STATUS.EXPORTED) {
      setPayStatusConfirmAction({ mode: "job", job, status });
      setMessage("");
      return;
    }

    void saveJobStatus(job);
  }

  async function saveJobStatus(job: PayJob) {
    if (!canWork) {
      setMessage("Your role is view-only for installer pay.");
      return;
    }

    if (!trackingReady) {
      setMessage(getOptionalFeatureMessage("Installer Pay tracking"));
      return;
    }

    const status = statusInputs[job.id] || INSTALLER_PAY_STATUS.DRAFT;
    const payload = buildStatusPayload(job, status);
    if (!payload) {
      setMessage("Confirm the job has an installer, pay date, valid pay, and an adjustment note when pay differs from the rate book or has no rate match.");
      setRowSaveMessages((current) => ({
        ...current,
        [job.id]: "Needs installer, date, amount, and any required adjustment note before saving.",
      }));
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      let savedWithoutLineSnapshot = false;
      let { error } = await withPortalDataTimeout(
        supabase
          .from("installer_pay_reviews")
          .upsert(payload, { onConflict: "job_id,installer_id,work_date" }),
        "Save installer pay status"
      );

      if (error && isMissingInstallerPayLineColumns(error)) {
        savedWithoutLineSnapshot = true;
        const strippedPayload = stripInstallerPayLineColumns(payload);
        const fallbackResult = await withPortalDataTimeout(
          supabase
            .from("installer_pay_reviews")
            .upsert(strippedPayload, { onConflict: "job_id,installer_id,work_date" }),
          "Save installer pay status"
        );
        error = fallbackResult.error;
      }

      if (error) {
        throw error;
      }

      await loadPageData();
      setPayStatusConfirmAction(null);
      const savedLabel = getInstallerPayStatusLabel(status);
      setRowSaveMessages((current) => ({
        ...current,
        [job.id]: `${savedLabel} saved. Continue with the next row.`,
      }));
      setMessage(
        savedWithoutLineSnapshot
          ? `Saved ${getInstallerPayWorkOrderNumber(job)} as ${savedLabel}. Run the installer pay line snapshot SQL so pay-line notes and printable bill lines persist.`
          : `Saved ${getInstallerPayWorkOrderNumber(job)} as ${savedLabel}. Submit the weekly bill once every row is reviewed.`
      );
    } catch (error) {
      console.error("Installer pay status save failed:", error);
      setMessage(getPortalAsyncErrorMessage(error, "Installer pay status could not be saved."));
      setRowSaveMessages((current) => ({
        ...current,
        [job.id]: "Save failed. Try again.",
      }));
    } finally {
      setSaving(false);
    }
  }

  function requestSubmitInstallerBill(group: InstallerGroup) {
    const jobsToSubmit = group.jobs.filter((job) => {
      const savedStatus = normalizeStatus(getStatusRecord(statusesByJobId, job.id)?.status);
      return savedStatus !== INSTALLER_PAY_STATUS.EXPORTED;
    });

    setPayStatusConfirmAction({
      mode: "weekly-submit",
      jobs: jobsToSubmit,
      installerName: group.installerName,
      status: INSTALLER_PAY_STATUS.EXPORTED,
    });
    setMessage("");
  }

  async function submitInstallerBill(jobsToSubmit: PayJob[]) {
    if (!canWork) {
      setMessage("Your role is view-only for installer pay.");
      return;
    }

    if (!trackingReady) {
      setMessage(getOptionalFeatureMessage("Installer Pay tracking"));
      return;
    }

    const submitModel = buildInstallerPayWeeklySubmitModel({
      amountInputs,
      jobsToSubmit,
      lineNoteInputs,
      noteInputs,
      rates,
      statusInputs,
      statusesByJobId,
      suggestedPayByJobId,
    });

    if (!submitModel.ok) {
      setMessage(submitModel.error);
      return;
    }
    const { payloads, weeklyScopes } = submitModel;

    setSaving(true);
    setMessage("");

    try {
      for (const scope of weeklyScopes) {
        const { data: duplicateRows, error: duplicateError } = await withPortalDataTimeout(
          supabase
            .from("installer_pay_reviews")
            .select("id")
            .eq("installer_id", scope.installerId)
            .gte("work_date", scope.weekStart)
            .lte("work_date", scope.weekEnd)
            .eq("status", INSTALLER_PAY_STATUS.EXPORTED)
            .limit(1),
          "Check installer weekly bill"
        );

        if (duplicateError) throw duplicateError;

        if ((duplicateRows ?? []).length > 0) {
          setMessage(
            `${formatWeekEndingReference(scope.weekEnd)} already has an exported weekly bill for this installer. Reopen that weekly bill before adding another check for the same week.`
          );
          return;
        }
      }

      let exportedWithoutLineSnapshot = false;
      let { error } = await withPortalDataTimeout(
        supabase
          .from("installer_pay_reviews")
          .upsert(payloads, { onConflict: "job_id,installer_id,work_date" }),
        "Submit installer weekly bill"
      );

      if (error && isMissingInstallerPayLineColumns(error)) {
        exportedWithoutLineSnapshot = true;
        const strippedPayloads = payloads.map(stripInstallerPayLineColumns);
        const fallbackResult = await withPortalDataTimeout(
          supabase
            .from("installer_pay_reviews")
            .upsert(strippedPayloads, { onConflict: "job_id,installer_id,work_date" }),
          "Submit installer weekly bill"
        );
        error = fallbackResult.error;
      }

      if (error) throw error;

      await loadPageData();
      setPayStatusConfirmAction(null);
      setMessage(
        exportedWithoutLineSnapshot
          ? `${jobsToSubmit.length} job(s) exported, but pay-line snapshots could not be stored until the installer pay SQL is applied.`
          : `${jobsToSubmit.length} job(s) exported to installer financials.`
      );
    } catch (error) {
      console.error("Installer weekly bill export failed:", error);
      setMessage(getPortalAsyncErrorMessage(error, "Installer weekly bill could not be exported."));
    } finally {
      setSaving(false);
    }
  }

  function printInstallerBill(group: InstallerGroup) {
    const billHtml = buildInstallerPayBillPrintHtml({
      group,
      reference,
      periodStart,
      periodEnd,
      amountInputs,
      noteInputs,
      statusInputs,
      statusesByJobId,
      suggestedPayByJobId,
      lineNoteInputs,
    });

    printHtmlDocument(billHtml, () => {
      setMessage("Printable preview could not open in this browser.");
    });
  }

  const payViewStatusLabel =
    view === "all"
      ? "All Rows"
      : view === "paid"
        ? "Exported"
        : view === "xero"
          ? "Ready / Approved"
          : weekTeamSummary.reviewableJobs > 0 &&
              weekTeamSummary.reviewedJobs === weekTeamSummary.reviewableJobs &&
              weekTeamSummary.missingAmountJobs === 0
            ? "Ready to Pay"
            : "Active Review";
  const paySummaryMessage =
    summary.needsReview + summary.needsAmount === 0
      ? view === "review"
        ? "All visible installer bills are ready to be paid."
        : "No visible installer bill rows need review."
      : `${summary.needsReview + summary.needsAmount} visible row(s) still need review.`;

  if (portalIdentity.loading) return <AuthStateScreen state="checking" />;

  if (!portalIdentity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="Installer Pay" userEmail={portalIdentity.userEmail}>
      <div className="space-y-5">
        {(message || !trackingReady || !canWork) && (
          <section className="panel-section px-4 py-3 text-sm text-[var(--ink-soft)]">
            {message || (!trackingReady ? getOptionalFeatureMessage("Installer Pay tracking") : "")}
            {!canWork && (
              <div className="mt-1 text-[var(--ink-muted)]">
                View-only mode: installer pay review is disabled for your role.
              </div>
            )}
          </section>
        )}

        <InstallerPayWorkspacePanel
          periodStart={periodStart}
          periodEnd={periodEnd}
          groupedJobs={groupedJobs}
          groupSummaries={groupSummaries}
          summary={summary}
          weekTeamSummary={weekTeamSummary}
          loading={loading}
          payViewStatusLabel={payViewStatusLabel}
          paySummaryMessage={paySummaryMessage}
          onReviewFirstGroup={() => {
            const firstGroup = groupedJobs.find((group) => group.installerId) ?? groupedJobs[0];
            if (firstGroup) setSelectedInstallerKey(firstGroup.key);
          }}
          onPeriodEndChange={updatePayPeriod}
          onSelectGroup={setSelectedInstallerKey}
          onShiftWeek={shiftPayPeriod}
          onUseCurrentWeek={useCurrentPayWeek}
        />

      </div>

      {selectedGroup ? (
        <InstallerPayGroupModal
          group={selectedGroup}
          groupSummary={selectedGroupSummary}
          periodEnd={periodEnd}
          canWork={canWork}
          saving={saving}
          statusesByJobId={statusesByJobId}
          statusInputs={statusInputs}
          amountInputs={amountInputs}
          lineNoteInputs={lineNoteInputs}
          noteInputs={noteInputs}
          rowSaveMessages={rowSaveMessages}
          suggestedPayByJobId={suggestedPayByJobId}
          onClose={() => setSelectedInstallerKey(null)}
          onStatusChange={(jobId, value) => {
            setStatusInputs((current) => ({ ...current, [jobId]: value }));
            setRowSaveMessages((current) => {
              const next = { ...current };
              delete next[jobId];
              return next;
            });
          }}
          onAmountChange={(jobId, value) => {
            setAmountInputs((current) => ({ ...current, [jobId]: value }));
            setRowSaveMessages((current) => {
              const next = { ...current };
              delete next[jobId];
              return next;
            });
          }}
          onLineNoteChange={(jobId, lineId, value) => {
            setLineNoteInputs((current) => ({
              ...current,
              [jobId]: {
                ...(current[jobId] ?? {}),
                [lineId]: value,
              },
            }));
            setRowSaveMessages((current) => {
              const next = { ...current };
              delete next[jobId];
              return next;
            });
          }}
          onNoteChange={(jobId, value) => {
            setNoteInputs((current) => ({ ...current, [jobId]: value }));
            setRowSaveMessages((current) => {
              const next = { ...current };
              delete next[jobId];
              return next;
            });
          }}
          onSave={requestSaveJobStatus}
          onAssignInstaller={openInstallerAssignment}
          onSubmitWeek={() => requestSubmitInstallerBill(selectedGroup)}
          onPrint={() => printInstallerBill(selectedGroup)}
        />
      ) : null}

      {installerAssignmentJob ? (
        <InstallerPayAssignmentModal
          job={installerAssignmentJob}
          installers={installers}
          workDate={installerAssignmentDate}
          installerId={installerAssignmentId}
          saving={saving}
          onWorkDateChange={setInstallerAssignmentDate}
          onInstallerIdChange={setInstallerAssignmentId}
          onClose={() => {
            if (!saving) setInstallerAssignmentJob(null);
          }}
          onConfirm={() => void saveInstallerAssignment()}
        />
      ) : null}

      {payStatusConfirmAction && payStatusConfirmReview ? (
        <InstallerPayStatusConfirmModal
          action={payStatusConfirmAction}
          review={payStatusConfirmReview}
          saving={saving}
          amountInputs={amountInputs}
          suggestedPayByJobId={suggestedPayByJobId}
          onRepairClick={() => setPayStatusConfirmAction(null)}
          onCancel={() => {
            if (!saving) setPayStatusConfirmAction(null);
          }}
          onConfirm={() => {
            if (payStatusConfirmAction.mode === "job") {
              void saveJobStatus(payStatusConfirmAction.job);
              return;
            }
            if (payStatusConfirmAction.mode === "weekly-submit") {
              void submitInstallerBill(payStatusConfirmAction.jobs);
            }
          }}
        />
      ) : null}
    </AppShell>
  );
}
