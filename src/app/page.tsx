"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import {
  CommandActionPanel,
  CommandFeedItem,
  CommandQuickAction,
  CommandScheduleVisitRow,
  CommandStatTile,
  CommandTaskRow,
} from "@/components/command-center-page-ui";
import { EmptyPanel, FeedbackMessage, LoadingPanel } from "@/components/feedback-state";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import {
  EMPTY_BALANCE_SNAPSHOT,
  addDays,
  buildBalanceSnapshot,
  formatCurrency,
  getCommandCenterInstallerPayAmount,
  getCommandCenterInstallerPayLabel,
  getCommandCenterInstallerPayName,
  getNextBusinessDate,
  isQuietCommandCenterCloseout,
  needsArrivalWindow,
  needsAssignedInstaller,
  needsInstallAddress,
  needsOptionalFloorPlanAttachment,
  needsRouteOrder,
  sortCallQueueJobs,
  toDateOnly,
  type BalanceSnapshot,
  type BalanceSnapshotRow,
  type CommandFeedItemData,
  type CommandTaskRowData,
  type CommandCenterInstallerPayRow,
  type CommandCenterJob,
  type CommandCenterJobPoRow,
  type CommandCenterSalesLead,
  type CommandCenterWorkspaceJob,
} from "@/lib/command-center-page-helpers";
import { isMissingRelationError } from "@/lib/customer-financials";
import {
  cleanDisplayValue,
  deriveJobPhase,
  matchesJobWorkspaceView,
} from "@/lib/job-workflow";
import {
  buildOperationalScheduleEntriesFromJobPos,
  type JobLineItemRow,
  type JobScheduleEntryRow,
  enrichOperationalJobs,
  getOperationalInstallerId,
  getOperationalInstallerName,
  getOperationalRelatedName,
  getOperationalSummaryDate,
  getOperationalWorkOrderNumber,
  operationalJobAppliesToDate,
  sortOperationalJobsForRoute,
} from "@/lib/operational-workspace";
import { isServicePoLike } from "@/lib/job-po";
import { isMissingOptionalRelation } from "@/lib/optional-data";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { portalCanViewOperations, usePortalIdentity } from "@/lib/portal-role";
import { supabase } from "@/lib/supabase";

export default function CommandCenterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState<CommandCenterJob[]>([]);
  const [jobPos, setJobPos] = useState<CommandCenterJobPoRow[]>([]);
  const [salesLeads, setSalesLeads] = useState<CommandCenterSalesLead[]>([]);
  const [installerPayRows, setInstallerPayRows] = useState<CommandCenterInstallerPayRow[]>([]);
  const [floorPlanDocIdsByJob, setFloorPlanDocIdsByJob] = useState<Record<string, string[]>>({});
  const [floorPlanIncludedByJob, setFloorPlanIncludedByJob] = useState<Record<string, boolean>>({});
  const [balanceSnapshot, setBalanceSnapshot] = useState<BalanceSnapshot>(EMPTY_BALANCE_SNAPSHOT);
  const [message, setMessage] = useState("");
  const identity = usePortalIdentity();
  const canViewCommandCenter = portalCanViewOperations(identity.role, identity.roleSource);

  const todayString = useMemo(() => toDateOnly(new Date()), []);
  const nextBusinessDate = useMemo(() => getNextBusinessDate(new Date()), []);
  const todaysDateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
      }).format(new Date()),
    []
  );

  const loadCommandCenter = useCallback(async () => {
    setLoading(true);
    setMessage("");

    try {
      const lookbackDate = addDays(todayString, -30);

      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("jobs")
          .select(
            "id, job_number, job_type, material_type, material_details, quantity, unit, install_date, final_install_date, install_address, arrival_window, status, job_phase, installer_id, route_order, material_received, customer_not_ready_until, last_contact_at, closeout_state, closed_out_at, dispatch_state, packet_printed_at, dispatched_at, archived_at, is_multi_day, multi_day_count, customers(id, name, phone, address, city, state, email), installers(id, name, email)"
          )
          .or(`closed_out_at.is.null,install_date.gte.${lookbackDate},customer_not_ready_until.gte.${todayString}`)
          .order("install_date", { ascending: true, nullsFirst: false })
          .order("job_number", { ascending: false }),
        "Command Center jobs"
      );

      if (error) {
        console.error("Command Center load error:", error);
        setJobs([]);
        setMessage(error.message ?? "Could not load Command Center.");
        return;
      }

      const baseRows = (((data as CommandCenterJob[]) ?? []).filter((job) => !job.archived_at)) as CommandCenterJob[];
      const jobIds = baseRows.map((job) => job.id);
      let scheduleEntries: JobScheduleEntryRow[] = [];
      let lineItems: JobLineItemRow[] = [];
      let nextJobPos: CommandCenterJobPoRow[] = [];
      const nextFloorPlanDocIdsByJob: Record<string, string[]> = {};
      const nextFloorPlanIncludedByJob: Record<string, boolean> = {};
      let nextBalanceSnapshot = EMPTY_BALANCE_SNAPSHOT;

      if (jobIds.length > 0) {
        const [
          { data: scheduleData, error: scheduleError },
          { data: poScheduleData, error: poScheduleError },
          { data: lineItemData, error: lineItemError },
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
              .from("job_pos")
              .select(
                "id, job_id, po_number, po_type, material_type, material_label, status, installer_id, schedule_date, arrival_window, route_order, include_in_packet, notes, installers(id, name, email)"
              )
              .in("job_id", jobIds),
            supabase
              .from("job_line_items")
              .select(
                "id, job_id, line_order, material_type, material_label, quantity, unit, line_scope, line_details, include_in_packet, is_primary"
              )
              .in("job_id", jobIds),
            supabase
              .from("job_documents")
              .select("id, job_id, document_type, include_on_work_order")
              .in("job_id", jobIds),
          ]),
          "Command Center readiness details"
        );

        if (scheduleError) {
          if (!isMissingRelationError(scheduleError, "job_schedule_entries")) {
            console.error("Command Center schedule entry load error:", scheduleError);
          }
        } else {
          scheduleEntries = (scheduleData as JobScheduleEntryRow[]) ?? [];
        }

        if (poScheduleError) {
          if (!isMissingRelationError(poScheduleError, "job_pos")) {
            console.error("Command Center PO schedule load error:", poScheduleError);
          }
        } else {
          nextJobPos = (poScheduleData as CommandCenterJobPoRow[]) ?? [];
          scheduleEntries = [
            ...scheduleEntries,
            ...buildOperationalScheduleEntriesFromJobPos(nextJobPos),
          ];
        }

        if (lineItemError) {
          if (!isMissingRelationError(lineItemError, "job_line_items")) {
            console.error("Command Center line item load error:", lineItemError);
          }
        } else {
          lineItems = (lineItemData as JobLineItemRow[]) ?? [];
        }

        if (documentError) {
          if (!isMissingRelationError(documentError, "job_documents")) {
            console.error("Command Center document load error:", documentError);
          }
        } else {
          (documentData ?? []).forEach((row) => {
            const documentType = String(row.document_type || "").toLowerCase();
            if (documentType !== "floor plan") return;

            const jobId = String(row.job_id);
            nextFloorPlanDocIdsByJob[jobId] = [...(nextFloorPlanDocIdsByJob[jobId] || []), String(row.id)];
            if (row.include_on_work_order) {
              nextFloorPlanIncludedByJob[jobId] = true;
            }
          });
        }
      }

      const { data: balanceData, error: balanceError } = await withPortalDataTimeout(
        supabase
          .from("customer_financials")
          .select("balance_due, customers(name)")
          .limit(500),
        "Command Center balance snapshot"
      );

      if (balanceError) {
        if (isMissingRelationError(balanceError, "customer_financials")) {
          nextBalanceSnapshot = { ...EMPTY_BALANCE_SNAPSHOT, available: false };
        } else {
          console.error("Command Center balance snapshot load error:", balanceError);
        }
      } else {
        nextBalanceSnapshot = buildBalanceSnapshot((balanceData as BalanceSnapshotRow[]) ?? []);
      }

      const { data: salesLeadData, error: salesLeadError } = await withPortalDataTimeout(
        supabase
          .from("sales_leads")
          .select(
            "id, lead_name, phone, email, status, desired_material_type, quoted_amount, sold_amount, customer_id, job_id, created_at, updated_at"
          )
          .order("updated_at", { ascending: false })
          .limit(40),
        "Command Center sales action"
      );

      if (salesLeadError) {
        if (!isMissingOptionalRelation(salesLeadError)) {
          console.error("Command Center sales lead load error:", salesLeadError);
        }
        setSalesLeads([]);
      } else {
        setSalesLeads((salesLeadData as CommandCenterSalesLead[]) ?? []);
      }

      const { data: installerPayData, error: installerPayError } = await withPortalDataTimeout(
        supabase
          .from("installer_pay_reviews")
          .select(
            "id, job_id, installer_id, work_date, status, estimated_pay, approved_pay, review_notes, jobs(id, job_number, customers(name)), installers(id, name, company)"
          )
          .neq("status", "exported")
          .order("work_date", { ascending: false, nullsFirst: false })
          .limit(40),
        "Command Center installer pay"
      );

      if (installerPayError) {
        if (!isMissingOptionalRelation(installerPayError)) {
          console.error("Command Center installer pay load error:", installerPayError);
        }
        setInstallerPayRows([]);
      } else {
        setInstallerPayRows((installerPayData as CommandCenterInstallerPayRow[]) ?? []);
      }

    setFloorPlanDocIdsByJob(nextFloorPlanDocIdsByJob);
    setFloorPlanIncludedByJob(nextFloorPlanIncludedByJob);
    setJobPos(nextJobPos);
    setBalanceSnapshot(nextBalanceSnapshot);
    setJobs(enrichOperationalJobs(baseRows, scheduleEntries, lineItems) as CommandCenterJob[]);
    } catch (error) {
      console.error("Command Center load error:", error);
      setJobs([]);
      setJobPos([]);
      setSalesLeads([]);
      setInstallerPayRows([]);
      setMessage(getPortalAsyncErrorMessage(error, "Could not load Command Center."));
    } finally {
      setLoading(false);
    }
  }, [todayString]);

  useEffect(() => {
    if (!identity.loading && !identity.authenticated) {
      router.push("/login");
    }
  }, [identity.authenticated, identity.loading, router]);

  useEffect(() => {
    if (identity.loading || !identity.authenticated || !canViewCommandCenter) {
      return;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        void loadCommandCenter();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [canViewCommandCenter, identity.authenticated, identity.loading, loadCommandCenter]);

  const workspaceJobs = useMemo<CommandCenterWorkspaceJob[]>(
    () =>
      jobs.map((job) => ({
        ...job,
        derivedPhase: deriveJobPhase(job),
      })),
    [jobs]
  );

  const openJobs = useMemo(
    () => workspaceJobs.filter((job) => matchesJobWorkspaceView(job, "open")),
    [workspaceJobs]
  );

  const todayBoard = useMemo(
    () =>
      sortOperationalJobsForRoute(
        openJobs.filter((job) => operationalJobAppliesToDate(job, todayString)),
        todayString
      ),
    [openJobs, todayString]
  );

  const nextBusinessBoard = useMemo(
    () =>
      sortOperationalJobsForRoute(
        openJobs.filter((job) => operationalJobAppliesToDate(job, nextBusinessDate)),
        nextBusinessDate
      ),
    [openJobs, nextBusinessDate]
  );

  const callQueueJobs = useMemo(
    () =>
      workspaceJobs
        .filter((job) => matchesJobWorkspaceView(job, "needs-contact"))
        .sort(sortCallQueueJobs),
    [workspaceJobs]
  );

  const commandCloseoutJobs = useMemo(
    () =>
      workspaceJobs
        .filter((job) => matchesJobWorkspaceView(job, "closeout"))
        .filter((job) => !isQuietCommandCenterCloseout(job, todayString)),
    [todayString, workspaceJobs]
  );

  const nextBusinessInstallerJobCounts = useMemo(() => {
    const counts = new Map<string, number>();
    nextBusinessBoard.forEach((job) => {
      const installerKey =
        getOperationalInstallerId(job, nextBusinessDate) ||
        getOperationalInstallerName(job, nextBusinessDate);
      if (!installerKey || installerKey === "--") return;
      counts.set(installerKey, (counts.get(installerKey) || 0) + 1);
    });
    return counts;
  }, [nextBusinessBoard, nextBusinessDate]);

  const counts = useMemo(() => {
    const awaitingMaterial = workspaceJobs.filter((job) =>
      matchesJobWorkspaceView(job, "awaiting-material")
    ).length;
    const closeoutNeeded = commandCloseoutJobs.length;
    const unassigned = workspaceJobs.filter((job) =>
      matchesJobWorkspaceView(job, "unassigned")
    ).length;
    const nextBusinessMissingInstaller = nextBusinessBoard.filter((job) =>
      needsAssignedInstaller(job, nextBusinessDate)
    ).length;
    const nextBusinessMissingArrival = nextBusinessBoard.filter((job) =>
      needsArrivalWindow(job, nextBusinessDate)
    ).length;
    const nextBusinessMissingAddress = nextBusinessBoard.filter(needsInstallAddress).length;
    const nextBusinessFloorPlanReview = nextBusinessBoard.filter((job) =>
      needsOptionalFloorPlanAttachment(job, floorPlanDocIdsByJob, floorPlanIncludedByJob)
    ).length;
    const nextBusinessMissingRoute = nextBusinessBoard.filter((job) =>
      needsRouteOrder(job, nextBusinessDate, nextBusinessInstallerJobCounts)
    ).length;
    const readyForDispatch = nextBusinessBoard.filter(
      (job) => {
        const routeMissing = needsRouteOrder(job, nextBusinessDate, nextBusinessInstallerJobCounts);

        return (
          !needsAssignedInstaller(job, nextBusinessDate) &&
          !needsArrivalWindow(job, nextBusinessDate) &&
          !needsInstallAddress(job) &&
          !routeMissing
        );
      }
    ).length;

    return {
      openJobs: openJobs.length,
      jobsToday: todayBoard.length,
      nextBusinessJobs: nextBusinessBoard.length,
      callQueue: callQueueJobs.length,
      awaitingMaterial,
      closeoutNeeded,
      unassigned,
      nextBusinessMissingInstaller,
      nextBusinessMissingArrival,
      nextBusinessMissingAddress,
      nextBusinessFloorPlanReview,
      nextBusinessMissingRoute,
      readyForDispatch,
    };
  }, [
    callQueueJobs.length,
    commandCloseoutJobs.length,
    floorPlanDocIdsByJob,
    floorPlanIncludedByJob,
    nextBusinessBoard,
    nextBusinessDate,
    nextBusinessInstallerJobCounts,
    openJobs.length,
    todayBoard.length,
    workspaceJobs,
  ]);

  const jobById = useMemo(
    () => new Map(workspaceJobs.map((job) => [job.id, job])),
    [workspaceJobs]
  );

  const jobsNeedingSchedule = useMemo(
    () =>
      openJobs
        .filter((job) => !getOperationalSummaryDate(job))
        .sort((left, right) => (right.job_number ?? 0) - (left.job_number ?? 0))
        .slice(0, 8),
    [openJobs]
  );

  const servicePosNeedingSchedule = useMemo(
    () =>
      jobPos
        .filter((po) => po.include_in_packet !== false)
        .filter((po) => cleanDisplayValue(po.status).toLowerCase() !== "cancelled")
        .filter((po) => isServicePoLike(po))
        .filter((po) => !cleanDisplayValue(po.schedule_date))
        .filter((po) => {
          const job = jobById.get(po.job_id);
          return Boolean(job && matchesJobWorkspaceView(job, "open"));
        })
        .sort((left, right) => {
          const leftJob = jobById.get(left.job_id);
          const rightJob = jobById.get(right.job_id);
          return (rightJob?.job_number ?? 0) - (leftJob?.job_number ?? 0);
        })
        .slice(0, 8),
    [jobById, jobPos]
  );

  const salesLeadsNeedingAction = useMemo(
    () =>
      salesLeads
        .filter((lead) => ["New Lead", "Appointment Set", "Measured"].includes(cleanDisplayValue(lead.status)))
        .slice(0, 6),
    [salesLeads]
  );

  const quotesNeedingFollowUp = useMemo(
    () =>
      salesLeads
        .filter((lead) => ["Quote Ready", "Quote Given", "Sold Pending Review"].includes(cleanDisplayValue(lead.status)))
        .slice(0, 6),
    [salesLeads]
  );

  const payBlockers = useMemo(
    () =>
      installerPayRows
        .filter((row) => {
          const status = cleanDisplayValue(row.status).toLowerCase();
          const amount = getCommandCenterInstallerPayAmount(row);
          return !row.installer_id || amount <= 0 || status === "draft" || status === "";
        })
        .slice(0, 6),
    [installerPayRows]
  );

  const commandFirstName = useMemo(() => {
    const displayName = cleanDisplayValue(identity.displayName);
    return displayName.split(/\s+/)[0] || "there";
  }, [identity.displayName]);

  const openTaskCount =
    salesLeadsNeedingAction.length +
    quotesNeedingFollowUp.length +
    jobsNeedingSchedule.length +
    servicePosNeedingSchedule.length +
    commandCloseoutJobs.length +
    payBlockers.length;

  const commandTaskRows = useMemo<CommandTaskRowData[]>(() => {
    const rows: CommandTaskRowData[] = [];
    const firstLead = salesLeadsNeedingAction[0];
    const firstQuote = quotesNeedingFollowUp[0];
    const firstUnscheduledJob = jobsNeedingSchedule[0];
    const firstServicePo = servicePosNeedingSchedule[0];
    const firstCloseout = commandCloseoutJobs[0];
    const firstPayBlocker = payBlockers[0];

    if (firstLead) {
      rows.push({
        title: "Follow up with lead",
        subject: firstLead.lead_name,
        due: "Due today",
        href: `/sales?leadId=${firstLead.id}`,
      });
    }

    if (firstQuote) {
      rows.push({
        title: "Review quote",
        subject: firstQuote.lead_name,
        due: "Due today",
        href: `/sales?leadId=${firstQuote.id}&workspace=quote`,
      });
    }

    if (firstUnscheduledJob) {
      rows.push({
        title: "Schedule job",
        subject: `${getOperationalWorkOrderNumber(firstUnscheduledJob)} ${getOperationalRelatedName(firstUnscheduledJob.customers)}`,
        due: "Due today",
        href: `/jobs/${firstUnscheduledJob.id}?tab=schedule&focus=install_date`,
      });
    }

    if (firstServicePo) {
      const job = jobById.get(firstServicePo.job_id);
      rows.push({
        title: "Schedule service",
        subject: cleanDisplayValue(firstServicePo.po_number) || (job ? getOperationalWorkOrderNumber(job) : "Service PO"),
        due: "Due today",
        href: job ? `/jobs/${job.id}?tab=schedule&focus=service` : "/jobs?view=open",
      });
    }

    if (firstCloseout) {
      rows.push({
        title: "Closeout review",
        subject: `${getOperationalWorkOrderNumber(firstCloseout)} ${getOperationalRelatedName(firstCloseout.customers)}`,
        due: "Due today",
        href: `/jobs/${firstCloseout.id}?tab=closeout`,
      });
    }

    if (firstPayBlocker) {
      rows.push({
        title: "Resolve pay blocker",
        subject: `${getCommandCenterInstallerPayName(firstPayBlocker)} / ${getCommandCenterInstallerPayLabel(firstPayBlocker)}`,
        due: "Due this week",
        href: "/installer-pay",
      });
    }

    return rows.slice(0, 5);
  }, [
    commandCloseoutJobs,
    jobById,
    jobsNeedingSchedule,
    payBlockers,
    quotesNeedingFollowUp,
    salesLeadsNeedingAction,
    servicePosNeedingSchedule,
  ]);

  const commandActivityItems = useMemo<CommandFeedItemData[]>(
    () => [
      {
        title: salesLeadsNeedingAction[0] ? "New lead needs action" : "Sales queue clear",
        detail: salesLeadsNeedingAction[0]?.lead_name || `${salesLeadsNeedingAction.length} leads waiting`,
        href: salesLeadsNeedingAction[0] ? `/sales?leadId=${salesLeadsNeedingAction[0].id}` : "/sales",
        tone: "purple",
      },
      {
        title: quotesNeedingFollowUp[0] ? "Quote needs follow-up" : "Quotes up to date",
        detail: quotesNeedingFollowUp[0]?.lead_name || `${quotesNeedingFollowUp.length} quotes waiting`,
        href: quotesNeedingFollowUp[0] ? `/sales?leadId=${quotesNeedingFollowUp[0].id}&workspace=quote` : "/sales",
        tone: "blue",
      },
      {
        title: commandCloseoutJobs[0] ? "Closeout waiting" : "No closeout blockers",
        detail: commandCloseoutJobs[0]
          ? `${getOperationalWorkOrderNumber(commandCloseoutJobs[0])} / ${getOperationalRelatedName(commandCloseoutJobs[0].customers)}`
          : `${commandCloseoutJobs.length} closeouts`,
        href: commandCloseoutJobs[0] ? `/jobs/${commandCloseoutJobs[0].id}?tab=closeout` : "/calls?tab=closeout",
        tone: "green",
      },
      {
        title: balanceSnapshot.openTotal > 0 ? "Open balance review" : "Balances current",
        detail: balanceSnapshot.available
          ? `${formatCurrency(balanceSnapshot.openTotal)} across ${balanceSnapshot.openCount} account${balanceSnapshot.openCount === 1 ? "" : "s"}`
          : "Financial snapshot unavailable",
        href: "/financials",
        tone: "cyan",
      },
    ],
    [balanceSnapshot, commandCloseoutJobs, quotesNeedingFollowUp, salesLeadsNeedingAction]
  );

  if (identity.loading) {
    return <AuthStateScreen state="checking" />;
  }

  if (!identity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="Command Center" userEmail={identity.userEmail}>
      <div className="space-y-6">
        {!canViewCommandCenter ? (
          <RestrictedAccessPanel
            role={identity.role}
            title="Command Center is not available for your role"
            detail="Operational jobs, dispatch queues, and customer contact work stay inside read-only and office portal access."
          />
        ) : (
          <>
            <section className="command-center-simple space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-[24px] font-semibold leading-tight tracking-tight text-[var(--ink-strong)]">
                    Good morning, {commandFirstName}!
                  </h2>
                  <p className="mt-1 text-sm font-medium text-[var(--ink-muted)]">
                    Here&apos;s your snapshot for today.
                  </p>
                </div>
                <Link
                  href={`/schedule?date=${todayString}`}
                  className="inline-flex h-9 items-center justify-center border border-[var(--line-soft)] bg-white px-3 text-xs font-semibold text-[var(--ink-soft)] shadow-[0_8px_24px_rgba(15,23,42,0.04)] hover:border-[var(--line-strong)]"
                >
                  {todaysDateLabel}
                </Link>
              </div>

              <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <CommandStatTile
                  label="New Leads"
                  value={String(salesLeadsNeedingAction.length)}
                  detail="Need action"
                  trend={`${salesLeads.length} active`}
                  href="/sales?filter=new"
                />
                <CommandStatTile
                  label="Jobs Today"
                  value={String(counts.jobsToday)}
                  detail="On schedule"
                  trend={`${counts.readyForDispatch} ready`}
                  href={`/schedule?date=${todayString}`}
                />
                <CommandStatTile
                  label="Open Balances"
                  value={balanceSnapshot.available ? formatCurrency(balanceSnapshot.openTotal) : "--"}
                  detail={`${balanceSnapshot.openCount} account${balanceSnapshot.openCount === 1 ? "" : "s"}`}
                  trend={balanceSnapshot.largestCustomer || "Financials"}
                  href="/financials"
                />
                <CommandStatTile
                  label="Open Tasks"
                  value={String(openTaskCount)}
                  detail="Due today"
                  trend={`${commandTaskRows.length} shown`}
                  href="/calls?tab=followups"
                />
              </section>

              <section className="grid gap-4 xl:grid-cols-[minmax(0,1.05fr)_0.78fr_0.92fr]">
                <CommandActionPanel
                  eyebrow=""
                  title="Today's Schedule"
                  href={`/schedule?date=${todayString}`}
                  action="View full schedule"
                >
                  <div className="divide-y divide-[var(--line-soft)]">
                    {loading ? (
                      <LoadingPanel label="Loading today's schedule..." />
                    ) : todayBoard.length === 0 ? (
                      <EmptyPanel label="No work scheduled for today." />
                    ) : (
                      todayBoard.slice(0, 4).map((job) => (
                        <CommandScheduleVisitRow key={job.id} job={job} date={todayString} />
                      ))
                    )}
                  </div>
                </CommandActionPanel>

                <CommandActionPanel eyebrow="" title="Quick Actions" href="/jobs/new" action="">
                  <div className="grid grid-cols-2 gap-3">
                    <CommandQuickAction href="/sales?newLead=1" label="New Lead" icon="L" />
                    <CommandQuickAction href="/sales?newQuote=1" label="New Quote" icon="Q" />
                    <CommandQuickAction href={`/schedule?date=${todayString}`} label="Schedule Board" icon="S" />
                    <CommandQuickAction href="/financials" label="Financial Review" icon="$" />
                    <CommandQuickAction href="/customers/new" label="Add Customer" icon="C" />
                    <CommandQuickAction href={`/dispatch?date=${nextBusinessDate}`} label="Dispatch Board" icon="D" />
                  </div>
                </CommandActionPanel>

                <CommandActionPanel eyebrow="" title="My Tasks" href="/calls?tab=followups" action="View all">
                  <div className="divide-y divide-[var(--line-soft)]">
                    {loading ? (
                      <LoadingPanel label="Loading tasks..." />
                    ) : commandTaskRows.length === 0 ? (
                      <EmptyPanel label="No open tasks are visible." />
                    ) : (
                      commandTaskRows.map((task) => <CommandTaskRow key={`${task.title}-${task.subject}`} task={task} />)
                    )}
                  </div>
                </CommandActionPanel>
              </section>

              <CommandActionPanel eyebrow="" title="Activity Feed" href="/reports" action="">
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                  {commandActivityItems.map((item) => (
                    <CommandFeedItem
                      key={item.title}
                      title={item.title}
                      detail={item.detail}
                      href={item.href}
                      tone={item.tone}
                    />
                  ))}
                </div>
              </CommandActionPanel>
            </section>

            {message ? <FeedbackMessage tone="warning">{message}</FeedbackMessage> : null}
          </>
        )}
      </div>
    </AppShell>
  );
}
