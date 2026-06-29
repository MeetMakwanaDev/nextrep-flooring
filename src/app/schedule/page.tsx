"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import { FeedbackMessage } from "@/components/feedback-state";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import {
  AssignInstallerModal,
  DayAgendaModal,
  ScheduleBoardPanel,
  ScheduleSelectionPanel,
  ScheduleSidebar,
  ScheduleWorkspaceHeader,
} from "@/components/schedule-page-ui";
import { cleanDisplayValue, JOB_STATUS } from "@/lib/job-workflow";
import { isMissingRelationError } from "@/lib/customer-financials";
import { buildJobEventMeta, createJobEvent } from "@/lib/job-events";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { portalCanViewOperations, portalCanWork, usePortalIdentity } from "@/lib/portal-role";
import { supabase } from "@/lib/supabase";
import {
  type JobPoScheduleRow,
  type JobLineItemRow,
  type JobScheduleEntryRow,
  buildOperationalScheduleEntriesFromJobPos,
  enrichOperationalJobs,
  getOperationalArrivalWindow,
  getOperationalInstallerId,
  getOperationalRouteOrder,
  getOperationalScheduleJobIdSet,
  getOperationalScheduleEntries,
  getOperationalTimeBlock,
  mergeOperationalJobsById,
  operationalJobAppliesToDate,
  sortOperationalJobsForRoute,
} from "@/lib/operational-workspace";
import {
  JOB_PO_SCHEDULE_SELECT,
  SCHEDULE_JOB_SELECT,
  UPCOMING_WORK_DAY_COUNT,
  WORK_WEEK_DAY_COUNT,
  addDays,
  addMonths,
  buildAgendaInstallerGroups,
  buildCalendarDays,
  buildDailyScheduleSummary,
  buildOfficeAppointmentsByDate,
  buildProductionDaySummary,
  buildProductionTotals,
  buildScheduleHeaderMetrics,
  buildScheduleInstallerOptions,
  buildScheduleIssueSummary,
  buildUpcomingWorkSummary,
  buildWeekOfficeStaffOptions,
  buildWeekScheduleInstallerOptions,
  buildWeeklyScheduleBoard,
  filterAgendaInstallerGroups,
  filterScheduleJobsByIssue,
  formatWeekRangeCompactLabel,
  getEffectiveScheduleInstallerFilterId,
  getEffectiveScheduleOfficeStaffFilter,
  getMonthForDate,
  getNextWorkDays,
  getScheduleIssueFilterLabel,
  getSelectedDaySummary,
  isSameMonth,
  maxDate,
  minDate,
  parseInitialDate,
  parseInitialScheduleIssueFilter,
  startOfWorkWeekMonday,
  toDateOnly,
  type InstallerRunOption,
  type OfficeScheduleAppointment,
  type OfficeScheduleLead,
  type ScheduleIssueFilter,
  type ScheduleJob,
  type ScheduleMode,
  type ScheduleSelection,
} from "@/lib/schedule-page-helpers";

export default function SchedulePage() {
  return (
    <Suspense fallback={<AuthStateScreen state="loading" />}>
      <SchedulePageContent />
    </Suspense>
  );
}

function SchedulePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [jobs, setJobs] = useState<ScheduleJob[]>([]);
  const [officeAppointments, setOfficeAppointments] = useState<OfficeScheduleAppointment[]>([]);
  const [officeLeads, setOfficeLeads] = useState<OfficeScheduleLead[]>([]);
  const [installerOptions, setInstallerOptions] = useState<InstallerRunOption[]>([]);
  const [supportsOperationalSchedule, setSupportsOperationalSchedule] = useState(false);
  const [selectedDate, setSelectedDate] = useState(() => parseInitialDate(searchParams));
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const initialDate = parseInitialDate(searchParams);
    return getMonthForDate(initialDate);
  });
  const [agendaOpen, setAgendaOpen] = useState(false);
  const [agendaInstallerFilterId, setAgendaInstallerFilterId] = useState("");
  const [assignInstallerJob, setAssignInstallerJob] = useState<ScheduleJob | null>(null);
  const [assignInstallerId, setAssignInstallerId] = useState("");
  const [savingInstallerFor, setSavingInstallerFor] = useState<string | null>(null);
  const [scheduleIssueFilter, setScheduleIssueFilter] = useState<ScheduleIssueFilter>(() =>
    parseInitialScheduleIssueFilter(searchParams)
  );
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>("all");
  const [scheduleInstallerFilterId, setScheduleInstallerFilterId] = useState("");
  const [scheduleOfficeStaffFilter, setScheduleOfficeStaffFilter] = useState("");
  const [selectedScheduleSelection, setSelectedScheduleSelection] = useState<ScheduleSelection | null>(null);
  const portalIdentity = usePortalIdentity();
  const canViewSchedule = useMemo(
    () => portalCanViewOperations(portalIdentity.role, portalIdentity.roleSource),
    [portalIdentity.role, portalIdentity.roleSource]
  );
  const canWork = useMemo(
    () => portalCanWork(portalIdentity.role, portalIdentity.roleSource),
    [portalIdentity.role, portalIdentity.roleSource]
  );

  useEffect(() => {
    if (!portalIdentity.loading && !portalIdentity.authenticated) {
      router.push("/login");
    }
  }, [portalIdentity.authenticated, portalIdentity.loading, router]);

  const normalizedSelectedDate = useMemo(() => {
    if (!selectedDate) return toDateOnly(new Date());
    const day = new Date(`${selectedDate}T00:00:00`).getDay();
    if (day === 0) return addDays(selectedDate, 1);
    return selectedDate;
  }, [selectedDate]);

  const weekStart = useMemo(
    () => startOfWorkWeekMonday(normalizedSelectedDate),
    [normalizedSelectedDate]
  );
  const weekDates = useMemo(
    () => Array.from({ length: WORK_WEEK_DAY_COUNT }, (_, index) => addDays(weekStart, index)),
    [weekStart]
  );
  const calendarDays = useMemo(() => buildCalendarDays(calendarMonth), [calendarMonth]);
  const calendarGridStart = useMemo(
    () => toDateOnly(calendarDays[0]),
    [calendarDays]
  );
  const calendarGridEnd = useMemo(
    () => toDateOnly(calendarDays[calendarDays.length - 1]),
    [calendarDays]
  );

  const loadSchedule = useCallback(async () => {
    setLoading(true);

    try {
      const rangeStart = minDate(addDays(weekStart, -7), addDays(calendarGridStart, -7));
      const scheduleRangeEnd = maxDate(
        addDays(weekStart, 12),
        addDays(normalizedSelectedDate, UPCOMING_WORK_DAY_COUNT)
      );
      const rangeEnd = maxDate(scheduleRangeEnd, calendarGridEnd);

      const { data: installerData, error: installerError } = await withPortalDataTimeout(
        supabase
          .from("installers")
          .select("id, name, company")
          .order("name", { ascending: true }),
        "Schedule installers"
      );

      if (installerError) {
        console.error("Schedule installer load error:", installerError);
        setInstallerOptions([]);
      } else {
        setInstallerOptions(
          ((installerData as Array<{ id: string; name: string | null; company?: string | null }>) ?? []).map(
            (installer) => ({
              id: installer.id,
              name:
                cleanDisplayValue(installer.name) ||
                cleanDisplayValue(installer.company) ||
                "Unnamed Installer",
            })
          )
        );
      }

      const appointmentRangeStart = new Date(`${rangeStart}T00:00:00`).toISOString();
      const appointmentRangeEnd = new Date(`${rangeEnd}T23:59:59`).toISOString();
      const { data: appointmentData, error: appointmentError } = await withPortalDataTimeout(
        supabase
          .from("sales_appointments")
          .select("id, lead_id, salesperson_name, appointment_type, starts_at, status, notes")
          .gte("starts_at", appointmentRangeStart)
          .lte("starts_at", appointmentRangeEnd)
          .neq("status", "Canceled")
          .order("starts_at", { ascending: true }),
        "Office schedule appointments"
      );

      const nextOfficeAppointments = appointmentError
        ? []
        : ((appointmentData as OfficeScheduleAppointment[]) ?? []);

      if (appointmentError && !isMissingRelationError(appointmentError, "sales_appointments")) {
        console.error("Office schedule appointment load error:", appointmentError);
      }

      let nextOfficeLeads: OfficeScheduleLead[] = [];
      const appointmentLeadIds = Array.from(
        new Set(nextOfficeAppointments.map((appointment) => appointment.lead_id).filter(Boolean))
      );

      if (appointmentLeadIds.length > 0) {
        const { data: leadData, error: leadError } = await withPortalDataTimeout(
          supabase
            .from("sales_leads")
            .select("id, lead_name, phone, address_line1, city, state, desired_material_type, status, quoted_amount")
            .in("id", appointmentLeadIds),
          "Office schedule lead details"
        );

        if (leadError) {
          if (!isMissingRelationError(leadError, "sales_leads")) {
            console.error("Office schedule lead load error:", leadError);
          }
        } else {
          nextOfficeLeads = (leadData as OfficeScheduleLead[]) ?? [];
        }
      }

      setOfficeAppointments(nextOfficeAppointments);
      setOfficeLeads(nextOfficeLeads);

      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("jobs")
          .select(SCHEDULE_JOB_SELECT)
          .gte("install_date", rangeStart)
          .lte("install_date", rangeEnd)
          .order("install_date", { ascending: true })
          .order("route_order", { ascending: true })
          .order("time_block", { ascending: true })
          .order("arrival_window", { ascending: true }),
        "Schedule jobs"
      );

      if (error) {
        console.error("Schedule load error:", error);
        setJobs([]);
        setMessage(error.message);
        return;
      }

      const baseJobRows = (data as ScheduleJob[]) ?? [];
      let scheduleEntries: JobScheduleEntryRow[] = [];
      let hydratedScheduleRows: ScheduleJob[] = [];
      let lineItems: JobLineItemRow[] = [];
      let hasOperationalSchedule = false;

      const { data: scheduleData, error: scheduleError } = await withPortalDataTimeout(
        supabase
          .from("job_schedule_entries")
          .select(
            "id, job_id, job_po_id, job_po_visit_id, installer_id, schedule_date, arrival_window, route_order, stop_label, is_active, notes, installers(id, name, email)"
          )
          .gte("schedule_date", rangeStart)
          .lte("schedule_date", rangeEnd),
        "Schedule entries"
      );

      if (scheduleError) {
        if (!isMissingRelationError(scheduleError, "job_schedule_entries")) {
          console.error("Schedule entry load error:", scheduleError);
        }
      } else {
        scheduleEntries = (scheduleData as JobScheduleEntryRow[]) ?? [];
        hasOperationalSchedule = true;
      }

      const { data: poScheduleData, error: poScheduleError } = await withPortalDataTimeout(
        supabase
          .from("job_pos")
          .select(JOB_PO_SCHEDULE_SELECT)
          .gte("schedule_date", rangeStart)
          .lte("schedule_date", rangeEnd),
        "PO schedule entries"
      );

      if (poScheduleError) {
        if (!isMissingRelationError(poScheduleError, "job_pos")) {
          console.error("PO schedule entry load error:", poScheduleError);
        }
      } else {
        scheduleEntries = [
          ...scheduleEntries,
          ...buildOperationalScheduleEntriesFromJobPos((poScheduleData as JobPoScheduleRow[]) ?? []),
        ];
        hasOperationalSchedule = true;
      }

      const scheduleDrivenJobIds = Array.from(getOperationalScheduleJobIdSet(scheduleEntries));
      const knownJobIds = new Set(baseJobRows.map((job) => job.id));
      const missingScheduleJobIds = scheduleDrivenJobIds.filter((jobId) => !knownJobIds.has(jobId));

      if (missingScheduleJobIds.length > 0) {
        const { data: scheduleJobData, error: scheduleJobError } = await withPortalDataTimeout(
          supabase
            .from("jobs")
            .select(SCHEDULE_JOB_SELECT)
            .in("id", missingScheduleJobIds),
          "Schedule job details"
        );

        if (scheduleJobError) {
          console.error("Schedule job hydration error:", scheduleJobError);
        } else {
          hydratedScheduleRows = (scheduleJobData as ScheduleJob[]) ?? [];
        }
      }

      const scheduleJobRows = mergeOperationalJobsById(baseJobRows, hydratedScheduleRows).filter(
        (job) => cleanDisplayValue(job.status) !== JOB_STATUS.CANCELLED
      );
      const jobIds = scheduleJobRows.map((job) => job.id);

      let allScheduleEntries = scheduleEntries;

      if (hasOperationalSchedule && jobIds.length > 0) {
        let fullScheduleEntries = allScheduleEntries;
        const { data: allScheduleData, error: allScheduleError } = await withPortalDataTimeout(
          supabase
            .from("job_schedule_entries")
            .select(
              "id, job_id, job_po_id, job_po_visit_id, installer_id, schedule_date, arrival_window, route_order, stop_label, is_active, notes, installers(id, name, email)"
            )
            .in("job_id", jobIds),
          "Full schedule entries"
        );

        if (allScheduleError) {
          if (!isMissingRelationError(allScheduleError, "job_schedule_entries")) {
            console.error("Full schedule entry load error:", allScheduleError);
          }
        } else {
          fullScheduleEntries = (allScheduleData as JobScheduleEntryRow[]) ?? [];
        }

        const { data: allPoScheduleData, error: allPoScheduleError } = await withPortalDataTimeout(
          supabase
            .from("job_pos")
            .select(JOB_PO_SCHEDULE_SELECT)
            .in("job_id", jobIds),
          "Full PO schedule entries"
        );

        if (allPoScheduleError) {
          if (!isMissingRelationError(allPoScheduleError, "job_pos")) {
            console.error("Full PO schedule entry load error:", allPoScheduleError);
          }
        } else {
          fullScheduleEntries = [
            ...fullScheduleEntries,
            ...buildOperationalScheduleEntriesFromJobPos((allPoScheduleData as JobPoScheduleRow[]) ?? []),
          ];
        }

        allScheduleEntries = fullScheduleEntries;
      }

      if (jobIds.length > 0) {
        const { data: lineItemData, error: lineItemError } = await withPortalDataTimeout(
          supabase
            .from("job_line_items")
            .select(
              "id, job_id, job_po_id, line_order, material_type, material_label, quantity, unit, line_scope, line_details, include_in_packet, is_primary"
            )
            .in("job_id", jobIds),
          "Schedule line items"
        );

        if (lineItemError) {
          if (!isMissingRelationError(lineItemError, "job_line_items")) {
            console.error("Job line item load error:", lineItemError);
          }
        } else {
          lineItems = (lineItemData as JobLineItemRow[]) ?? [];
        }
      }

      const enrichedRows = enrichOperationalJobs(
        scheduleJobRows,
        allScheduleEntries,
        lineItems
      ) as ScheduleJob[];
      setSupportsOperationalSchedule(hasOperationalSchedule);
      setJobs(enrichedRows);
    } catch (error) {
      console.error("Schedule load failure:", error);
      setJobs([]);
      setOfficeAppointments([]);
      setOfficeLeads([]);
      setSupportsOperationalSchedule(false);
      setMessage(getPortalAsyncErrorMessage(error, "Schedule could not be refreshed. Please try again."));
    } finally {
      setLoading(false);
    }
  }, [calendarGridEnd, calendarGridStart, normalizedSelectedDate, weekStart]);

  useEffect(() => {
    if (portalIdentity.loading || !portalIdentity.authenticated || !canViewSchedule) {
      return;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        void loadSchedule();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    canViewSchedule,
    loadSchedule,
    portalIdentity.authenticated,
    portalIdentity.loading,
  ]);

  const jobsForSelectedDate = useMemo(
    () =>
      sortOperationalJobsForRoute(
        jobs.filter((job) => operationalJobAppliesToDate(job, normalizedSelectedDate)),
        normalizedSelectedDate
      ),
    [jobs, normalizedSelectedDate]
  );

  const selectedDayIssueSummary = useMemo(
    () => buildScheduleIssueSummary(jobsForSelectedDate, normalizedSelectedDate),
    [jobsForSelectedDate, normalizedSelectedDate]
  );

  const jobsForSelectedIssueFilter = useMemo(
    () => filterScheduleJobsByIssue(jobsForSelectedDate, normalizedSelectedDate, scheduleIssueFilter),
    [jobsForSelectedDate, normalizedSelectedDate, scheduleIssueFilter]
  );

  const visibleJobsForSelectedDate = jobsForSelectedIssueFilter;

  const officeLeadById = useMemo(() => {
    return new Map(officeLeads.map((lead) => [lead.id, lead]));
  }, [officeLeads]);

  const officeAppointmentsByDate = useMemo(
    () => buildOfficeAppointmentsByDate(officeAppointments),
    [officeAppointments]
  );

  const selectedDayOfficeAppointments = useMemo(
    () => officeAppointmentsByDate.get(normalizedSelectedDate) ?? [],
    [normalizedSelectedDate, officeAppointmentsByDate]
  );

  const selectedInstallerScheduleJob = useMemo(() => {
    if (selectedScheduleSelection?.kind !== "installer") return null;
    const found = jobs.find(
      (job) =>
        job.id === selectedScheduleSelection.id &&
        operationalJobAppliesToDate(job, selectedScheduleSelection.date)
    );
    return found ?? null;
  }, [jobs, selectedScheduleSelection]);

  const selectedOfficeAppointment = useMemo(() => {
    if (selectedScheduleSelection?.kind !== "office") return null;
    return officeAppointments.find((appointment) => appointment.id === selectedScheduleSelection.id) ?? null;
  }, [officeAppointments, selectedScheduleSelection]);

  const selectedOfficeLead = selectedOfficeAppointment
    ? officeLeadById.get(selectedOfficeAppointment.lead_id) ?? null
    : null;

  const agendaFilterActive = scheduleIssueFilter !== "all";
  const agendaEmptyLabel =
    jobsForSelectedDate.length === 0
      ? "No jobs scheduled for this day."
      : scheduleIssueFilter !== "all"
        ? `No scheduled jobs match ${getScheduleIssueFilterLabel(scheduleIssueFilter).toLowerCase()}.`
        : "No scheduled jobs match this view.";

  const dayInstallerOptions = useMemo<InstallerRunOption[]>(
    () => buildScheduleInstallerOptions(jobsForSelectedDate, normalizedSelectedDate),
    [jobsForSelectedDate, normalizedSelectedDate]
  );

  const agendaInstallerGroups = useMemo(
    () => buildAgendaInstallerGroups(visibleJobsForSelectedDate, normalizedSelectedDate),
    [normalizedSelectedDate, visibleJobsForSelectedDate]
  );

  const filteredAgendaInstallerGroups = useMemo(
    () => filterAgendaInstallerGroups(agendaInstallerGroups, agendaInstallerFilterId),
    [agendaInstallerFilterId, agendaInstallerGroups]
  );

  const dailySummary = useMemo(() => buildDailyScheduleSummary(weekDates, jobs), [jobs, weekDates]);

  const currentWeekProductionSummary = useMemo(
    () => weekDates.map((date) => buildProductionDaySummary(date, jobs)),
    [jobs, weekDates]
  );

  const currentWeekProductionTotals = useMemo(
    () => buildProductionTotals(currentWeekProductionSummary),
    [currentWeekProductionSummary]
  );
  const scheduleHeaderMetrics = useMemo(
    () => buildScheduleHeaderMetrics(currentWeekProductionTotals),
    [currentWeekProductionTotals]
  );

  const weeklyScheduleBoard = useMemo(() => buildWeeklyScheduleBoard(weekDates, jobs), [jobs, weekDates]);

  const weekInstallerOptions = useMemo(
    () => buildWeekScheduleInstallerOptions(weeklyScheduleBoard),
    [weeklyScheduleBoard]
  );

  const effectiveScheduleInstallerFilterId = useMemo(
    () => getEffectiveScheduleInstallerFilterId(scheduleInstallerFilterId, weekInstallerOptions),
    [scheduleInstallerFilterId, weekInstallerOptions]
  );

  const weekOfficeStaffOptions = useMemo(
    () => buildWeekOfficeStaffOptions(weekDates, officeAppointmentsByDate),
    [officeAppointmentsByDate, weekDates]
  );

  const effectiveScheduleOfficeStaffFilter = useMemo(
    () => getEffectiveScheduleOfficeStaffFilter(scheduleOfficeStaffFilter, weekOfficeStaffOptions),
    [scheduleOfficeStaffFilter, weekOfficeStaffOptions]
  );

  const upcomingWorkSummary = useMemo(
    () => buildUpcomingWorkSummary(normalizedSelectedDate, jobs),
    [jobs, normalizedSelectedDate]
  );

  const upcomingWorkTotals = useMemo(
    () => buildProductionTotals(upcomingWorkSummary),
    [upcomingWorkSummary]
  );
  const nextWorkDays = useMemo(() => getNextWorkDays(upcomingWorkSummary), [upcomingWorkSummary]);

  const selectedDaySummary = useMemo(
    () =>
      getSelectedDaySummary({
        dailySummary,
        dayInstallerOptions,
        jobsForSelectedDate,
        selectedDate: normalizedSelectedDate,
      }),
    [dailySummary, dayInstallerOptions, jobsForSelectedDate, normalizedSelectedDate]
  );

  const monthJobsByDate = useMemo(() => {
    const rows = new Map<string, ScheduleJob[]>();
    calendarDays.forEach((day) => {
      const date = toDateOnly(day);
      rows.set(
        date,
        sortOperationalJobsForRoute(
          jobs.filter((job) => operationalJobAppliesToDate(job, date)),
          date
        )
      );
    });
    return rows;
  }, [calendarDays, jobs]);

  function openAssignInstallerModal(job: ScheduleJob) {
    setAssignInstallerJob(job);
    setAssignInstallerId(getOperationalInstallerId(job, normalizedSelectedDate) || "");
  }

  async function saveInstallerAssignment() {
    if (!canWork) {
      setMessage("Your role is view-only for schedule updates.");
      return;
    }

    if (!assignInstallerJob) {
      setMessage("Choose a job before assigning an installer.");
      return;
    }

    const cleanedInstallerId = cleanDisplayValue(assignInstallerId);
    if (!cleanedInstallerId) {
      setMessage("Choose an installer before saving.");
      return;
    }

    const previousInstallerId = getOperationalInstallerId(assignInstallerJob, normalizedSelectedDate);
    if (previousInstallerId === cleanedInstallerId) {
      setAssignInstallerJob(null);
      return;
    }

    setSavingInstallerFor(assignInstallerJob.id);
    setMessage("");

    try {
      let error: { message?: string | null } | null = null;

      if (supportsOperationalSchedule) {
        const existingEntry = getOperationalScheduleEntries(assignInstallerJob).find(
          (entry) => entry.schedule_date === normalizedSelectedDate
        );

        if (existingEntry) {
          const response = existingEntry.job_po_id
            ? await withPortalDataTimeout(
                supabase
                  .from("job_pos")
                  .update({ installer_id: cleanedInstallerId })
                  .eq("id", existingEntry.job_po_id),
                "PO installer assignment update"
              )
            : await withPortalDataTimeout(
                supabase
                  .from("job_schedule_entries")
                  .update({ installer_id: cleanedInstallerId })
                  .eq("id", existingEntry.id),
                "Installer assignment update"
              );
          error = response.error;
        } else {
          const response = await withPortalDataTimeout(
            supabase.from("job_schedule_entries").insert({
              job_id: assignInstallerJob.id,
              installer_id: cleanedInstallerId,
              schedule_date: normalizedSelectedDate,
              arrival_window: getOperationalArrivalWindow(assignInstallerJob, normalizedSelectedDate),
              route_order: getOperationalRouteOrder(assignInstallerJob, normalizedSelectedDate),
              stop_label: getOperationalTimeBlock(assignInstallerJob, normalizedSelectedDate),
              is_active: true,
            }),
            "Installer assignment save"
          );
          error = response.error;
        }
      } else {
        const response = await withPortalDataTimeout(
          supabase
            .from("jobs")
            .update({ installer_id: cleanedInstallerId })
            .eq("id", assignInstallerJob.id),
          "Schedule job-level installer assignment"
        );
        error = response.error;
      }

      if (error) {
        console.error("Installer assignment error:", error);
        setMessage(error.message || "Installer could not be assigned.");
        return;
      }

      const eventMeta = buildJobEventMeta(assignInstallerJob);
      const selectedInstaller = installerOptions.find((installer) => installer.id === cleanedInstallerId);
      await createJobEvent({
        jobId: assignInstallerJob.id,
        eventType: "schedule.installer_assigned",
        eventLabel: "Installer assigned from schedule",
        eventPayload: {
          customer_name: eventMeta.customerName,
          job_number: eventMeta.jobNumber,
          scope: eventMeta.scopeLabel,
          schedule_date: normalizedSelectedDate,
          previous_installer_id: previousInstallerId,
          installer_id: cleanedInstallerId,
          installer_name: selectedInstaller?.name || cleanedInstallerId,
        },
      });

      setAssignInstallerJob(null);
      setLoading(true);
      await loadSchedule();
      setMessage("Installer assigned.");
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Installer could not be assigned."));
    } finally {
      setSavingInstallerFor(null);
    }
  }

  function changeSelectedDate(nextDate: string, syncMonth = false) {
    if (!nextDate) return;

    const nextWeekStart = startOfWorkWeekMonday(nextDate);
    const nextMonth = getMonthForDate(nextDate);
    const needsRefresh =
      nextWeekStart !== weekStart || (syncMonth && !isSameMonth(nextMonth, calendarMonth));

    if (needsRefresh) {
      setLoading(true);
    }

    setMessage("");
    setSelectedDate(nextDate);
    setSelectedScheduleSelection(null);
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.set("date", nextDate);
    nextParams.delete("day");
    router.replace(`/schedule?${nextParams.toString()}`, { scroll: false });
    if (syncMonth) {
      setCalendarMonth(nextMonth);
    }
  }

  if (portalIdentity.loading) {
    return <AuthStateScreen state="checking" />;
  }

  if (!portalIdentity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="Schedule" userEmail={portalIdentity.userEmail}>
      <div className="space-y-5">
        {!canViewSchedule ? (
          <RestrictedAccessPanel
            role={portalIdentity.role}
            title="Schedule is not available for your role"
            detail="Operational schedule details stay inside read-only and office portal access."
          />
        ) : (
          <div className="contents">
        {message ? <FeedbackMessage>{message}</FeedbackMessage> : null}

        {agendaOpen ? (
          <DayAgendaModal
            date={normalizedSelectedDate}
            loading={loading}
            totalJobs={jobsForSelectedDate.length}
            visibleJobs={visibleJobsForSelectedDate.length}
            agendaFilterActive={agendaFilterActive}
            agendaEmptyLabel={agendaEmptyLabel}
            issueSummary={selectedDayIssueSummary}
            issueFilter={scheduleIssueFilter}
            onIssueFilterChange={setScheduleIssueFilter}
            installerFilterId={agendaInstallerFilterId}
            onInstallerFilterChange={setAgendaInstallerFilterId}
            groups={agendaInstallerGroups}
            visibleGroups={filteredAgendaInstallerGroups}
            onDateChange={(date) => changeSelectedDate(date, true)}
            onClose={() => setAgendaOpen(false)}
            onAssignInstaller={openAssignInstallerModal}
          />
        ) : null}

        {assignInstallerJob ? (
          <AssignInstallerModal
            job={assignInstallerJob}
            date={normalizedSelectedDate}
            installerOptions={installerOptions}
            selectedInstallerId={assignInstallerId}
            saving={savingInstallerFor === assignInstallerJob.id}
            canWork={canWork}
            onInstallerChange={setAssignInstallerId}
            onClose={() => setAssignInstallerJob(null)}
            onSave={() => void saveInstallerAssignment()}
          />
        ) : null}

        <section className="space-y-4">
          <section className="panel-section overflow-hidden">
            <ScheduleWorkspaceHeader
              dispatchHref={`/dispatch?date=${normalizedSelectedDate}`}
              metrics={scheduleHeaderMetrics}
              onDateChange={(date) => changeSelectedDate(date, true)}
              onNext={() => changeSelectedDate(addDays(normalizedSelectedDate, 1), true)}
              onPrevious={() => changeSelectedDate(addDays(normalizedSelectedDate, -1), true)}
              onToday={() => changeSelectedDate(toDateOnly(new Date()), true)}
              selectedDate={normalizedSelectedDate}
              weekLabel={formatWeekRangeCompactLabel(weekStart)}
            />
            <div className="grid xl:grid-cols-[172px_minmax(0,1fr)_230px]">
              <ScheduleSidebar
                calendarDays={calendarDays}
                calendarMonth={calendarMonth}
                monthJobsByDate={monthJobsByDate}
                normalizedSelectedDate={normalizedSelectedDate}
                officeAppointmentsByDate={officeAppointmentsByDate}
                scheduleMode={scheduleMode}
                onDateChange={(date) => changeSelectedDate(date, true)}
                onModeChange={(mode) => {
                  setScheduleMode(mode);
                  setSelectedScheduleSelection(null);
                }}
                onNextMonth={() => {
                  setLoading(true);
                  setMessage("");
                  setCalendarMonth((current) => addMonths(current, 1));
                }}
                onOpenAgenda={() => {
                  setAgendaInstallerFilterId("");
                  setAgendaOpen(true);
                }}
                onPreviousMonth={() => {
                  setLoading(true);
                  setMessage("");
                  setCalendarMonth((current) => addMonths(current, -1));
                }}
              />

              <ScheduleBoardPanel
                effectiveScheduleInstallerFilterId={effectiveScheduleInstallerFilterId}
                effectiveScheduleOfficeStaffFilter={effectiveScheduleOfficeStaffFilter}
                normalizedSelectedDate={normalizedSelectedDate}
                officeAppointmentsByDate={officeAppointmentsByDate}
                officeLeadById={officeLeadById}
                scheduleMode={scheduleMode}
                weekDates={weekDates}
                weekInstallerOptions={weekInstallerOptions}
                weekOfficeStaffOptions={weekOfficeStaffOptions}
                weekStart={weekStart}
                weeklyScheduleBoard={weeklyScheduleBoard}
                onDateChange={(date) => changeSelectedDate(date, true)}
                onInstallerFilterChange={setScheduleInstallerFilterId}
                onOfficeStaffFilterChange={setScheduleOfficeStaffFilter}
                onOpenAgenda={() => {
                  setAgendaInstallerFilterId("");
                  setAgendaOpen(true);
                }}
                onSelectScheduleSelection={setSelectedScheduleSelection}
              />

              <ScheduleSelectionPanel
                nextWorkDays={nextWorkDays}
                normalizedSelectedDate={normalizedSelectedDate}
                selectedDayOfficeAppointments={selectedDayOfficeAppointments}
                selectedDaySummary={selectedDaySummary}
                selectedInstallerScheduleJob={selectedInstallerScheduleJob}
                selectedOfficeAppointment={selectedOfficeAppointment}
                selectedOfficeLead={selectedOfficeLead}
                selectedScheduleSelection={selectedScheduleSelection}
                upcomingWorkTotals={upcomingWorkTotals}
                onAssignInstaller={openAssignInstallerModal}
                onDateChange={(date) => changeSelectedDate(date, true)}
              />
            </div>
          </section>
        </section>

          </div>
        )}
      </div>
    </AppShell>
  );
}
