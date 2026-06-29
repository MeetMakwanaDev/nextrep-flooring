"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import {
  DispatchBoardPanel,
  DispatchConfirmModal,
  DispatchRouteDetailsPanel,
  DispatchStatusResetModal,
} from "@/components/dispatch-page-ui";
import { FeedbackMessage } from "@/components/feedback-state";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import { supabase } from "@/lib/supabase";
import { isMissingRelationError } from "@/lib/customer-financials";
import { buildJobEventMeta, createJobEvent, createJobEvents } from "@/lib/job-events";
import { cleanDisplayValue, JOB_STATUS } from "@/lib/job-workflow";
import { openAuthenticatedDocument } from "@/lib/open-authenticated-document";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { portalCanViewOperations, portalCanWork, usePortalIdentity } from "@/lib/portal-role";
import {
  DISPATCH_JOB_SELECT,
  JOB_PO_SCHEDULE_SELECT,
  type DispatchJob,
  type InstallerOption,
  type PacketEmailResponsePayload,
  type PacketEmailRuntime,
  type PacketEmailRuntimePayload,
  type PendingDispatchAction,
  type PendingDispatchStatusReset,
  addDays,
  buildDispatchMarkedJobEvents,
  buildDispatchPacketEmailedJobEvents,
  buildDispatchReadyJobsModel,
  buildDispatchStatusResetJobEvent,
  buildDispatchStatusResetPatch,
  buildDispatchStatusResetSuccessMessage,
  buildPacketEmailSuccessMessage,
  getDispatchInstallerGroups,
  getDispatchInstallerJobCounts,
  getDispatchMissingItems,
  getDispatchPacketEmailTarget,
  getNextBusinessDate,
  getPacketEmailRuntimeError,
  getRouteInputKey,
  isDispatchJobReady,
  normalizePacketEmailRuntime,
} from "@/lib/dispatch-page-helpers";
import {
  type JobPoScheduleRow,
  type JobLineItemRow,
  type JobScheduleEntryRow,
  buildOperationalScheduleEntriesFromJobPos,
  enrichOperationalJobs,
  getOperationalArrivalWindow,
  getOperationalInstallerEmail,
  getOperationalInstallerId,
  getOperationalInstallerName,
  getOperationalRelatedAddress,
  getOperationalRouteOrder,
  getOperationalScheduleJobIdSet,
  getOperationalScheduleEntries,
  mergeOperationalJobsById,
  operationalJobAppliesToDate,
} from "@/lib/operational-workspace";

export default function DispatchPage() {
  return (
    <Suspense fallback={<AuthStateScreen state="loading" />}>
      <DispatchPageContent />
    </Suspense>
  );
}

function DispatchPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedDate = searchParams.get("date") || "";

  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState<DispatchJob[]>([]);
  const [supportsOperationalSchedule, setSupportsOperationalSchedule] = useState(false);
  const [message, setMessage] = useState("");
  const [savingRouteFor, setSavingRouteFor] = useState<string | null>(null);
  const [savingInstallerFor, setSavingInstallerFor] = useState<string | null>(null);
  const [savingArrivalFor, setSavingArrivalFor] = useState<string | null>(null);
  const [savingAddressFor, setSavingAddressFor] = useState<string | null>(null);
  const [routeInputs, setRouteInputs] = useState<Record<string, string>>({});
  const [installerOptions, setInstallerOptions] = useState<InstallerOption[]>([]);
  const [selectedDate, setSelectedDate] = useState(() => requestedDate || getNextBusinessDate());
  const [printingWorkOrdersFor, setPrintingWorkOrdersFor] = useState<string | null>(null);
  const [dispatchingInstaller, setDispatchingInstaller] = useState<string | null>(null);
  const [emailingInstaller, setEmailingInstaller] = useState<string | null>(null);
  const [pendingDispatchAction, setPendingDispatchAction] = useState<PendingDispatchAction>(null);
  const [packetEmailRuntime, setPacketEmailRuntime] = useState<PacketEmailRuntime | null>(null);
  const [packetEmailRuntimeLoading, setPacketEmailRuntimeLoading] = useState(false);
  const [pendingDispatchStatusReset, setPendingDispatchStatusReset] = useState<PendingDispatchStatusReset>(null);
  const [resettingDispatchJob, setResettingDispatchJob] = useState<string | null>(null);
  const portalIdentity = usePortalIdentity();
  const canViewDispatch = portalCanViewOperations(portalIdentity.role, portalIdentity.roleSource);
  const canWork = portalCanWork(portalIdentity.role, portalIdentity.roleSource);

  useEffect(() => {
    if (!requestedDate || requestedDate === selectedDate) return;
    setLoading(true);
    setMessage("");
    setSelectedDate(requestedDate);
  }, [requestedDate, selectedDate]);

  const installerJobCounts = useMemo(() => {
    return getDispatchInstallerJobCounts(jobs, selectedDate);
  }, [jobs, selectedDate]);

  const getMissingDispatchItems = useCallback(
    (job: DispatchJob) => getDispatchMissingItems({ installerJobCounts, job, selectedDate }),
    [installerJobCounts, selectedDate]
  );

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setMessage("");

    try {
      const lookbackStart = addDays(selectedDate, -14);

      const { data: installerData, error: installerError } = await withPortalDataTimeout(
        supabase
          .from("installers")
          .select("id, name, company")
          .order("name", { ascending: true }),
        "Dispatch installer options"
      );

      if (installerError) {
        console.error("Dispatch installer option load error:", installerError);
        setInstallerOptions([]);
      } else {
        setInstallerOptions((installerData as InstallerOption[]) ?? []);
      }

      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("jobs")
          .select(DISPATCH_JOB_SELECT)
          .eq("status", "Scheduled")
          .gte("install_date", lookbackStart)
          .lte("install_date", selectedDate)
          .order("install_date", { ascending: true })
          .order("route_order", { ascending: true })
          .order("arrival_window", { ascending: true }),
        "Dispatch jobs"
      );

      if (error) {
        console.error("Dispatch load error:", error);
        setJobs([]);
        setMessage(error.message ?? "Could not load dispatch jobs.");
        return;
      }

      const baseJobRows = ((data as DispatchJob[]) ?? []).filter((job) =>
        operationalJobAppliesToDate(job, selectedDate)
      );
      let scheduleEntries: JobScheduleEntryRow[] = [];
      let hydratedScheduleRows: DispatchJob[] = [];
      let lineItems: JobLineItemRow[] = [];
      let hasOperationalSchedule = false;

      const { data: scheduleData, error: scheduleError } = await withPortalDataTimeout(
        supabase
          .from("job_schedule_entries")
          .select(
            "id, job_id, job_po_id, job_po_visit_id, installer_id, schedule_date, arrival_window, route_order, stop_label, is_active, notes, installers(id, name, email)"
          )
          .eq("schedule_date", selectedDate),
        "Dispatch schedule entries"
      );

      if (scheduleError) {
        if (!isMissingRelationError(scheduleError, "job_schedule_entries")) {
          console.error("Dispatch schedule entry load error:", scheduleError);
        }
      } else {
        scheduleEntries = (scheduleData as JobScheduleEntryRow[]) ?? [];
        hasOperationalSchedule = true;
      }

      const { data: poScheduleData, error: poScheduleError } = await withPortalDataTimeout(
        supabase
          .from("job_pos")
          .select(JOB_PO_SCHEDULE_SELECT)
          .eq("schedule_date", selectedDate),
        "Dispatch PO schedule entries"
      );

      if (poScheduleError) {
        if (!isMissingRelationError(poScheduleError, "job_pos")) {
          console.error("Dispatch PO schedule entry load error:", poScheduleError);
        }
      } else {
        scheduleEntries = [
          ...scheduleEntries,
          ...buildOperationalScheduleEntriesFromJobPos((poScheduleData as JobPoScheduleRow[]) ?? []),
        ];
        hasOperationalSchedule = true;
      }

      const scheduleDrivenJobIds = Array.from(
        getOperationalScheduleJobIdSet(scheduleEntries)
      );
      const knownJobIds = new Set(baseJobRows.map((job) => job.id));
      const missingScheduleJobIds = scheduleDrivenJobIds.filter((jobId) => !knownJobIds.has(jobId));

      if (missingScheduleJobIds.length > 0) {
        const { data: scheduleJobData, error: scheduleJobError } = await withPortalDataTimeout(
          supabase
            .from("jobs")
            .select(DISPATCH_JOB_SELECT)
            .in("id", missingScheduleJobIds),
          "Dispatch schedule job details"
        );

        if (scheduleJobError) {
          console.error("Dispatch schedule hydration error:", scheduleJobError);
        } else {
          hydratedScheduleRows = (scheduleJobData as DispatchJob[]) ?? [];
        }
      }

      const dispatchJobRows = mergeOperationalJobsById(baseJobRows, hydratedScheduleRows).filter(
        (job) => cleanDisplayValue(job.status) !== JOB_STATUS.CANCELLED
      );
      const jobIds = dispatchJobRows.map((job) => job.id);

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
          "Dispatch full schedule"
        );

        if (allScheduleError) {
          if (!isMissingRelationError(allScheduleError, "job_schedule_entries")) {
            console.error("Dispatch full schedule load error:", allScheduleError);
          }
        } else {
          fullScheduleEntries = (allScheduleData as JobScheduleEntryRow[]) ?? [];
        }

        const { data: allPoScheduleData, error: allPoScheduleError } = await withPortalDataTimeout(
          supabase
            .from("job_pos")
            .select(JOB_PO_SCHEDULE_SELECT)
            .in("job_id", jobIds),
          "Dispatch full PO schedule"
        );

        if (allPoScheduleError) {
          if (!isMissingRelationError(allPoScheduleError, "job_pos")) {
            console.error("Dispatch full PO schedule load error:", allPoScheduleError);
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
          "Dispatch line items"
        );

        if (lineItemError) {
          if (!isMissingRelationError(lineItemError, "job_line_items")) {
            console.error("Dispatch line item load error:", lineItemError);
          }
        } else {
          lineItems = (lineItemData as JobLineItemRow[]) ?? [];
        }
      }

      const rows = enrichOperationalJobs(dispatchJobRows, allScheduleEntries, lineItems).filter((job) =>
        operationalJobAppliesToDate(job, selectedDate)
      ) as DispatchJob[];
      setSupportsOperationalSchedule(hasOperationalSchedule);
      setJobs(rows);

      const nextInputs: Record<string, string> = {};
      rows.forEach((job) => {
        const inputKey = getRouteInputKey(job.id, selectedDate);
        const routeOrder = getOperationalRouteOrder(job, selectedDate);
        nextInputs[inputKey] =
          routeOrder !== null && routeOrder !== undefined ? String(routeOrder) : "";
      });
      setRouteInputs(nextInputs);

    } catch (error) {
      console.error("Dispatch board load error:", error);
      setJobs([]);
      setSupportsOperationalSchedule(false);
      setRouteInputs({});
      setInstallerOptions([]);
      setMessage(getPortalAsyncErrorMessage(error, "Could not load dispatch jobs."));
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    if (!portalIdentity.loading && !portalIdentity.authenticated) {
      router.push("/login");
    }
  }, [portalIdentity.authenticated, portalIdentity.loading, router]);

  useEffect(() => {
    if (portalIdentity.loading || !portalIdentity.authenticated || !canViewDispatch) {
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
    canViewDispatch,
    loadJobs,
    portalIdentity.authenticated,
    portalIdentity.loading,
  ]);

  const isReadyForDispatch = useCallback(
    (job: DispatchJob) => isDispatchJobReady(job, selectedDate, installerJobCounts),
    [installerJobCounts, selectedDate]
  );

  async function saveRouteOrder(jobId: string) {
    if (!canWork) {
      setMessage("Read-only access cannot change dispatch work.");
      return;
    }

    setSavingRouteFor(jobId);
    setMessage("");

    const job = jobs.find((row) => row.id === jobId);
    if (!job) {
      setMessage("Job could not be found.");
      setSavingRouteFor(null);
      return;
    }

    const inputKey = getRouteInputKey(jobId, selectedDate);
    const previousRoute = getOperationalRouteOrder(job, selectedDate);
    const rawInput = routeInputs[inputKey];
    const raw = rawInput === undefined ? (previousRoute ?? "").toString() : rawInput.trim();
    const routeValue = raw ? Number(raw) : null;

    if (raw && Number.isNaN(routeValue)) {
      setMessage("Route order must be a number.");
      setSavingRouteFor(null);
      return;
    }

    if ((previousRoute ?? null) === routeValue) {
      setSavingRouteFor(null);
      return;
    }

    try {
      let error: { message?: string | null } | null = null;

      if (supportsOperationalSchedule) {
        const existingEntry = getOperationalScheduleEntries(job).find(
          (entry) => entry.schedule_date === selectedDate
        );

        if (existingEntry) {
          const response = existingEntry.job_po_id
            ? await withPortalDataTimeout(
                supabase
                  .from("job_pos")
                  .update({ route_order: routeValue })
                  .eq("id", existingEntry.job_po_id),
                "Dispatch PO route update"
              )
            : await withPortalDataTimeout(
                supabase
                  .from("job_schedule_entries")
                  .update({ route_order: routeValue })
                  .eq("id", existingEntry.id),
                "Dispatch route update"
              );
          error = response.error;
        } else {
          const response = await withPortalDataTimeout(
            supabase.from("job_schedule_entries").insert({
              job_id: jobId,
              installer_id: getOperationalInstallerId(job, selectedDate),
              schedule_date: selectedDate,
              arrival_window: getOperationalArrivalWindow(job, selectedDate),
              route_order: routeValue,
              is_active: true,
            }),
            "Dispatch route save"
          );
          error = response.error;
        }
      } else {
        const response = await withPortalDataTimeout(
          supabase.from("jobs").update({ route_order: routeValue }).eq("id", jobId),
          "Dispatch job-level route save"
        );
        error = response.error;
      }

      if (error) {
        setMessage(error.message ?? "Could not save route order.");
        return;
      }

      if (previousRoute !== routeValue) {
        const eventMeta = buildJobEventMeta(job);
        await createJobEvent({
          jobId,
          eventType: "dispatch.route_updated",
          eventLabel: "Dispatch route updated",
          eventPayload: {
            customer_name: eventMeta.customerName,
            job_number: eventMeta.jobNumber,
            scope: eventMeta.scopeLabel,
            schedule_date: selectedDate,
            installer_id: getOperationalInstallerId(job, selectedDate),
            installer_name: getOperationalInstallerName(job, selectedDate),
            previous_route_order: previousRoute,
            route_order: routeValue,
          },
        });
      }

      await loadJobs();
      setMessage("Route order saved.");
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Could not save route order."));
    } finally {
      setSavingRouteFor(null);
    }
  }

  async function saveInstallerAssignment(jobId: string, nextInstallerId: string) {
    if (!canWork) {
      setMessage("Read-only access cannot change dispatch work.");
      return;
    }

    const job = jobs.find((row) => row.id === jobId);
    if (!job) {
      setMessage("Job could not be found.");
      return;
    }

    const cleanedInstallerId = cleanDisplayValue(nextInstallerId) || null;
    const previousInstallerId = getOperationalInstallerId(job, selectedDate);
    if ((previousInstallerId || null) === cleanedInstallerId) return;

    setSavingInstallerFor(jobId);
    setMessage("");

    try {
      let error: { message?: string | null } | null = null;

      if (supportsOperationalSchedule) {
        const existingEntry = getOperationalScheduleEntries(job).find(
          (entry) => entry.schedule_date === selectedDate
        );

        if (existingEntry) {
          const response = existingEntry.job_po_id
            ? await withPortalDataTimeout(
                supabase
                  .from("job_pos")
                  .update({ installer_id: cleanedInstallerId })
                  .eq("id", existingEntry.job_po_id),
                "Dispatch PO installer assignment update"
              )
            : await withPortalDataTimeout(
                supabase
                  .from("job_schedule_entries")
                  .update({ installer_id: cleanedInstallerId })
                  .eq("id", existingEntry.id),
                "Dispatch installer assignment update"
              );
          error = response.error;
        } else {
          const response = await withPortalDataTimeout(
            supabase.from("job_schedule_entries").insert({
              job_id: jobId,
              installer_id: cleanedInstallerId,
              schedule_date: selectedDate,
              arrival_window: getOperationalArrivalWindow(job, selectedDate),
              route_order: getOperationalRouteOrder(job, selectedDate),
              is_active: true,
            }),
            "Dispatch installer assignment save"
          );
          error = response.error;
        }
      } else {
        const response = await withPortalDataTimeout(
          supabase.from("jobs").update({ installer_id: cleanedInstallerId }).eq("id", jobId),
          "Dispatch job-level installer assignment save"
        );
        error = response.error;
      }

      if (error) {
        setMessage(error.message ?? "Could not assign installer.");
        return;
      }

      const eventMeta = buildJobEventMeta(job);
      const nextInstaller = installerOptions.find((option) => option.id === cleanedInstallerId);
      await createJobEvent({
        jobId,
        eventType: "dispatch.installer_updated",
        eventLabel: "Dispatch installer updated",
        eventPayload: {
          customer_name: eventMeta.customerName,
          job_number: eventMeta.jobNumber,
          scope: eventMeta.scopeLabel,
          schedule_date: selectedDate,
          previous_installer_id: previousInstallerId,
          installer_id: cleanedInstallerId,
          installer_name: nextInstaller?.name ?? null,
        },
      });

      await loadJobs();
      setMessage("Installer assignment saved.");
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Could not assign installer."));
    } finally {
      setSavingInstallerFor(null);
    }
  }

  async function saveArrivalWindow(jobId: string, nextWindow: string) {
    if (!canWork) {
      setMessage("Read-only access cannot change dispatch work.");
      return;
    }

    const job = jobs.find((row) => row.id === jobId);
    if (!job) {
      setMessage("Job could not be found.");
      return;
    }

    const cleanedWindow = cleanDisplayValue(nextWindow) || null;
    const previousWindow = getOperationalArrivalWindow(job, selectedDate);
    if ((previousWindow || null) === cleanedWindow) return;

    setSavingArrivalFor(jobId);
    setMessage("");

    try {
      let error: { message?: string | null } | null = null;

      if (supportsOperationalSchedule) {
        const existingEntry = getOperationalScheduleEntries(job).find(
          (entry) => entry.schedule_date === selectedDate
        );

        if (existingEntry) {
          const response = existingEntry.job_po_id
            ? await withPortalDataTimeout(
                supabase
                  .from("job_pos")
                  .update({ arrival_window: cleanedWindow })
                  .eq("id", existingEntry.job_po_id),
                "Dispatch PO arrival update"
              )
            : await withPortalDataTimeout(
                supabase
                  .from("job_schedule_entries")
                  .update({ arrival_window: cleanedWindow })
                  .eq("id", existingEntry.id),
                "Dispatch arrival update"
              );
          error = response.error;
        } else {
          const response = await withPortalDataTimeout(
            supabase.from("job_schedule_entries").insert({
              job_id: jobId,
              installer_id: getOperationalInstallerId(job, selectedDate),
              schedule_date: selectedDate,
              arrival_window: cleanedWindow,
              route_order: getOperationalRouteOrder(job, selectedDate),
              is_active: true,
            }),
            "Dispatch arrival save"
          );
          error = response.error;
        }
      } else {
        const response = await withPortalDataTimeout(
          supabase.from("jobs").update({ arrival_window: cleanedWindow }).eq("id", jobId),
          "Dispatch job-level arrival save"
        );
        error = response.error;
      }

      if (error) {
        setMessage(error.message ?? "Could not save arrival window.");
        return;
      }

      const eventMeta = buildJobEventMeta(job);
      await createJobEvent({
        jobId,
        eventType: "dispatch.arrival_updated",
        eventLabel: "Dispatch arrival updated",
        eventPayload: {
          customer_name: eventMeta.customerName,
          job_number: eventMeta.jobNumber,
          scope: eventMeta.scopeLabel,
          schedule_date: selectedDate,
          installer_id: getOperationalInstallerId(job, selectedDate),
          installer_name: getOperationalInstallerName(job, selectedDate),
          previous_arrival_window: previousWindow,
          arrival_window: cleanedWindow,
        },
      });

      await loadJobs();
      setMessage("Arrival window saved.");
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Could not save arrival window."));
    } finally {
      setSavingArrivalFor(null);
    }
  }

  async function copyCustomerAddressToJob(jobId: string) {
    if (!canWork) {
      setMessage("Read-only access cannot change dispatch work.");
      return;
    }

    const job = jobs.find((row) => row.id === jobId);
    if (!job) {
      setMessage("Job could not be found.");
      return;
    }

    const customerAddress = getOperationalRelatedAddress(job.customers);
    if (!customerAddress) {
      setMessage("No customer address is saved to copy onto this job.");
      return;
    }

    const previousAddress = cleanDisplayValue(job.install_address);
    if (previousAddress === customerAddress) return;

    setSavingAddressFor(jobId);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase.from("jobs").update({ install_address: customerAddress }).eq("id", jobId),
        "Dispatch job address save"
      );

      if (error) {
        setMessage(error.message || "Could not save job address.");
        return;
      }

      const eventMeta = buildJobEventMeta(job);
      await createJobEvent({
        jobId,
        eventType: "dispatch.install_address_from_customer",
        eventLabel: "Job address set from customer profile",
        eventPayload: {
          customer_name: eventMeta.customerName,
          job_number: eventMeta.jobNumber,
          scope: eventMeta.scopeLabel,
          schedule_date: selectedDate,
          previous_install_address: previousAddress || null,
          install_address: customerAddress,
        },
      });

      await loadJobs();
      setMessage("Job address saved from the customer profile.");
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Could not save job address."));
    } finally {
      setSavingAddressFor(null);
    }
  }

  async function printWorkOrdersForJobs(label: string, targetJobs: DispatchJob[]) {
    if (targetJobs.length === 0) {
      setMessage("No jobs are available to print.");
      return;
    }

    setPrintingWorkOrdersFor(label);
    setMessage("");

    const ids = targetJobs.map((job) => job.id).join(",");

    try {
      await openAuthenticatedDocument(
        `/api/work-orders/batch-work-orders?ids=${encodeURIComponent(ids)}&dispatchDate=${encodeURIComponent(selectedDate)}`
      );
      setMessage(`Opened work orders for ${label}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not open work orders.");
    } finally {
      setPrintingWorkOrdersFor(null);
    }
  }

  async function openPacketForJob(jobId: string) {
    try {
      await openAuthenticatedDocument(
        `/api/work-orders/${jobId}/packet?dispatchDate=${encodeURIComponent(selectedDate)}`
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not open packet.");
    }
  }

  async function getDispatchAccessToken(label: string) {
    const {
      data: { session },
    } = await withPortalDataTimeout(supabase.auth.getSession(), label);

    if (!session?.access_token) {
      throw new Error("Sign in again before dispatch actions.");
    }

    return session.access_token;
  }

  async function loadPacketEmailRuntime() {
    setPacketEmailRuntimeLoading(true);
    setPacketEmailRuntime(null);

    try {
      const accessToken = await getDispatchAccessToken("Packet email status session");
      const response = await withPortalDataTimeout(
        fetch("/api/work-orders/batch-packets/email", {
          method: "GET",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }),
        "Packet email status"
      );
      const payload = (await withPortalDataTimeout(
        response.json().catch(() => ({})),
        "Packet email status response"
      )) as PacketEmailRuntimePayload;

      if (!response.ok) {
        setPacketEmailRuntime(getPacketEmailRuntimeError(payload.error || "Packet email status could not be checked."));
        return;
      }

      setPacketEmailRuntime(normalizePacketEmailRuntime(payload));
    } catch (error) {
      setPacketEmailRuntime(
        getPacketEmailRuntimeError(getPortalAsyncErrorMessage(error, "Packet email status could not be checked."))
      );
    } finally {
      setPacketEmailRuntimeLoading(false);
    }
  }

  async function markInstallerDispatched(installerName: string, installerJobs: DispatchJob[]) {
    if (!canWork) {
      setMessage("Read-only access cannot change dispatch work.");
      return;
    }

    const readyModel = buildDispatchReadyJobsModel({
      actionType: "dispatch",
      installerJobCounts,
      installerName,
      jobs: installerJobs,
      selectedDate,
    });
    if (readyModel.message) {
      setMessage(readyModel.message);
      return;
    }
    const readyJobs = readyModel.readyJobs;

    setDispatchingInstaller(installerName);
    setMessage("");

    try {
      const accessToken = await getDispatchAccessToken("Dispatch session");

      const response = await withPortalDataTimeout(
        fetch("/api/work-orders/mark-dispatched", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            ids: readyJobs.map((job) => job.id),
            dispatchDate: selectedDate,
          }),
        }),
        "Mark work reviewed/dispatched"
      );

      const payload = (await withPortalDataTimeout(
        response.json().catch(() => ({})),
        "Mark reviewed/dispatched response"
      )) as { error?: string };

      if (!response.ok) {
        setMessage(payload.error || "Could not mark work reviewed/dispatched.");
        return;
      }

      await createJobEvents(buildDispatchMarkedJobEvents({ installerName, jobs: readyJobs, selectedDate }));

      await loadJobs();
      setMessage(`${installerName} work marked reviewed/dispatched.`);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Could not mark work reviewed/dispatched."));
    } finally {
      setDispatchingInstaller(null);
    }
  }

  async function emailPacketsToInstaller(installerName: string, installerJobs: DispatchJob[]) {
    if (!canWork) {
      setMessage("Read-only access cannot change dispatch work.");
      return;
    }

    const readyModel = buildDispatchReadyJobsModel({
      actionType: "email",
      installerJobCounts,
      installerName,
      jobs: installerJobs,
      selectedDate,
    });
    if (readyModel.message) {
      setMessage(readyModel.message);
      return;
    }
    const readyJobs = readyModel.readyJobs;
    const { installerEmail, installerId } = getDispatchPacketEmailTarget({
      jobs: installerJobs,
      readyJobs,
      selectedDate,
    });

    if (!installerEmail) {
      if (installerId) {
        router.push(`/installers/${installerId}?focus=email`);
      } else {
        setMessage(`No installer email is saved for ${installerName}.`);
      }
      return;
    }

    setEmailingInstaller(installerName);
    setMessage("");

    try {
      const accessToken = await getDispatchAccessToken("Packet email session");

      const response = await withPortalDataTimeout(
        fetch("/api/work-orders/batch-packets/email", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            ids: readyJobs.map((job) => job.id),
            dispatchDate: selectedDate,
          }),
        }),
        "Packet email"
      );

      const payload = (await withPortalDataTimeout(
        response.json().catch(() => ({})),
        "Packet email response"
      )) as PacketEmailResponsePayload;

      if (!response.ok) {
        setMessage(payload.error || `Could not email packets to ${installerName}.`);
        return;
      }

      await createJobEvents(
        buildDispatchPacketEmailedJobEvents({ installerEmail, installerName, jobs: readyJobs, selectedDate })
      );

      setMessage(buildPacketEmailSuccessMessage({ installerEmail, installerName, payload }));
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, `Could not email packets to ${installerName}.`));
    } finally {
      setEmailingInstaller(null);
    }
  }

  async function confirmDispatchAction() {
    const action = pendingDispatchAction;
    if (!action) return;

    setPendingDispatchAction(null);

    if (action.type === "email") {
      await emailPacketsToInstaller(action.installerName, action.jobs);
      return;
    }

    await markInstallerDispatched(action.installerName, action.jobs);
  }

  async function resetDispatchStatusMarker() {
    const reset = pendingDispatchStatusReset;
    if (!reset) return;

    if (!canWork) {
      setMessage("Read-only access cannot change dispatch work.");
      return;
    }

    const { job } = reset;
    const patch = buildDispatchStatusResetPatch(job);

    setResettingDispatchJob(job.id);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase.from("jobs").update(patch).eq("id", job.id),
        "Dispatch status reset"
      );

      if (error) {
        setMessage(error.message || "Could not reset dispatch status.");
        return;
      }

      const visitResetQuery = supabase
        .from("job_po_visits")
        .update({ status: "ready_for_dispatch" })
        .eq("job_id", job.id)
        .eq("status", "dispatched");
      const { error: visitError } = await withPortalDataTimeout(
        selectedDate ? visitResetQuery.eq("schedule_date", selectedDate) : visitResetQuery,
        "Dispatch PO visit status reset"
      );

      if (visitError && !isMissingRelationError(visitError, "job_po_visits")) {
        setMessage(visitError.message || "PO visit dispatch status could not be reset.");
        return;
      }

      const poResetQuery = supabase
        .from("job_pos")
        .update({ status: "ready_for_dispatch", dispatched_at: null })
        .eq("job_id", job.id)
        .eq("status", "dispatched");
      const { error: poError } = await withPortalDataTimeout(
        selectedDate ? poResetQuery.eq("schedule_date", selectedDate) : poResetQuery,
        "Dispatch PO status reset"
      );

      if (poError && !isMissingRelationError(poError, "job_pos")) {
        setMessage(poError.message || "PO dispatch status could not be reset.");
        return;
      }

      await createJobEvent(buildDispatchStatusResetJobEvent({ job, selectedDate }));

      await loadJobs();
      setPendingDispatchStatusReset(null);
      setMessage(buildDispatchStatusResetSuccessMessage(job, selectedDate));
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Could not reset dispatch status."));
    } finally {
      setResettingDispatchJob(null);
    }
  }

  const filteredJobs = jobs;

  const installerGroups = useMemo(() => {
    return getDispatchInstallerGroups({ installerJobCounts, jobs: filteredJobs, selectedDate });
  }, [filteredJobs, installerJobCounts, selectedDate]);

  const allWorkOrderJobs = useMemo(
    () => installerGroups.flatMap((group) => group.jobs),
    [installerGroups]
  );

  function changeDispatchDate(nextDate: string) {
    if (!nextDate) return;

    setLoading(true);
    setMessage("");
    setSelectedDate(nextDate);
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.set("date", nextDate);
    router.replace(`/dispatch?${nextParams.toString()}`, { scroll: false });
  }

  if (portalIdentity.loading) {
    return <AuthStateScreen state="checking" />;
  }

  if (!portalIdentity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="Dispatch" userEmail={portalIdentity.userEmail}>
      <div className="space-y-5">
        {!canViewDispatch ? (
          <RestrictedAccessPanel
            role={portalIdentity.role}
            title="Dispatch is not available for your role"
            detail="Installer routing, packets, and dispatch actions stay inside read-only and office portal access."
          />
        ) : (
          <>
        {message ? <FeedbackMessage>{message}</FeedbackMessage> : null}

        <DispatchBoardPanel
          loading={loading}
          selectedDate={selectedDate}
          installerGroups={installerGroups}
          allWorkOrderJobs={allWorkOrderJobs}
          printingWorkOrdersFor={printingWorkOrdersFor}
          dispatchingInstaller={dispatchingInstaller}
          canWork={canWork}
          isReadyForDispatch={isReadyForDispatch}
          onDateChange={changeDispatchDate}
          onNextBusinessDay={() => changeDispatchDate(getNextBusinessDate())}
          onOpenSchedule={() => router.push(`/schedule?date=${selectedDate}`)}
          onPrintAllWorkOrders={() => void printWorkOrdersForJobs("all work orders", allWorkOrderJobs)}
          onOpenPacket={(jobId) => void openPacketForJob(jobId)}
          onDispatchGroup={(installerName, groupJobs) =>
            setPendingDispatchAction({
              type: "dispatch",
              installerName,
              jobs: groupJobs,
            })
          }
        />

        <DispatchRouteDetailsPanel
          loading={loading}
          selectedDate={selectedDate}
          installerGroups={installerGroups}
          installerOptions={installerOptions}
          routeInputs={routeInputs}
          savingRouteFor={savingRouteFor}
          savingInstallerFor={savingInstallerFor}
          savingArrivalFor={savingArrivalFor}
          savingAddressFor={savingAddressFor}
          emailingInstaller={emailingInstaller}
          dispatchingInstaller={dispatchingInstaller}
          resettingDispatchJob={resettingDispatchJob}
          canWork={canWork}
          isReadyForDispatch={isReadyForDispatch}
          getMissingDispatchItems={getMissingDispatchItems}
          onRouteInputChange={(inputKey, value) =>
            setRouteInputs((prev) => ({
              ...prev,
              [inputKey]: value,
            }))
          }
          onSaveRouteOrder={(jobId) => void saveRouteOrder(jobId)}
          onSaveInstallerAssignment={(jobId, installerId) => void saveInstallerAssignment(jobId, installerId)}
          onSaveArrivalWindow={(jobId, arrivalWindow) => void saveArrivalWindow(jobId, arrivalWindow)}
          onCopyCustomerAddressToJob={(jobId) => void copyCustomerAddressToJob(jobId)}
          onOpenPacket={(jobId) => void openPacketForJob(jobId)}
          onDispatchGroup={(installerName, groupJobs) =>
            setPendingDispatchAction({
              type: "dispatch",
              installerName,
              jobs: groupJobs,
            })
          }
          onEmailGroup={(installerName, groupJobs) => {
            setPendingDispatchAction({
              type: "email",
              installerName,
              jobs: groupJobs,
            });
            void loadPacketEmailRuntime();
          }}
          onResetDispatchStatus={(job) => setPendingDispatchStatusReset({ type: "dispatch", job })}
        />

        {pendingDispatchAction && (
          <DispatchConfirmModal
            action={pendingDispatchAction}
            selectedDate={selectedDate}
            readyJobs={pendingDispatchAction.jobs.filter((job) => isReadyForDispatch(job))}
            blockedJobs={pendingDispatchAction.jobs.filter((job) => !isReadyForDispatch(job))}
            emailRuntime={pendingDispatchAction.type === "email" ? packetEmailRuntime : null}
            emailRuntimeLoading={pendingDispatchAction.type === "email" && packetEmailRuntimeLoading}
            getMissingDispatchItems={getMissingDispatchItems}
            getInstallerEmail={(job) => getOperationalInstallerEmail(job, selectedDate)}
            getInstallerId={(job) => getOperationalInstallerId(job, selectedDate)}
            onCancel={() => {
              setPendingDispatchAction(null);
              setPacketEmailRuntime(null);
            }}
            onConfirm={() => void confirmDispatchAction()}
          />
        )}
        {pendingDispatchStatusReset && (
          <DispatchStatusResetModal
            reset={pendingDispatchStatusReset}
            busy={resettingDispatchJob === pendingDispatchStatusReset.job.id}
            onCancel={() => {
              if (!resettingDispatchJob) setPendingDispatchStatusReset(null);
            }}
            onConfirm={() => void resetDispatchStatusMarker()}
          />
        )}
          </>
        )}
      </div>
    </AppShell>
  );
}
