import Link from "next/link";
import { EmptyPanel, LoadingPanel } from "@/components/feedback-state";
import type { DispatchJob } from "@/lib/dispatch-page-helpers";
import { cleanDisplayValue } from "@/lib/job-workflow";
import {
  getOperationalCompactTimeWindow,
  getOperationalRelatedAddress,
  getOperationalRelatedName,
  getOperationalWorkOrderNumber,
} from "@/lib/operational-workspace";

function DispatchCountCard({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: string;
  tone?: "neutral" | "green" | "amber";
}) {
  const toneClass =
    tone === "green" ? "text-green-700" : tone === "amber" ? "text-amber-700" : "text-[var(--ink-strong)]";

  return (
    <div className="min-w-[72px] border border-[var(--line-soft)] bg-white px-3 py-2">
      <div className={`text-base font-semibold leading-none ${toneClass}`}>{value}</div>
      <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">{label}</div>
    </div>
  );
}

export function DispatchBoardPanel({
  loading,
  selectedDate,
  installerGroups,
  allWorkOrderJobs,
  printingWorkOrdersFor,
  dispatchingInstaller,
  canWork,
  isReadyForDispatch,
  onDateChange,
  onNextBusinessDay,
  onOpenSchedule,
  onPrintAllWorkOrders,
  onOpenPacket,
  onDispatchGroup,
}: {
  loading: boolean;
  selectedDate: string;
  installerGroups: Array<{
    installerName: string;
    jobs: DispatchJob[];
    readyCount: number;
  }>;
  allWorkOrderJobs: DispatchJob[];
  printingWorkOrdersFor: string | null;
  dispatchingInstaller: string | null;
  canWork: boolean;
  isReadyForDispatch: (job: DispatchJob) => boolean;
  onDateChange: (date: string) => void;
  onNextBusinessDay: () => void;
  onOpenSchedule: () => void;
  onPrintAllWorkOrders: () => void;
  onOpenPacket: (jobId: string) => void;
  onDispatchGroup: (installerName: string, jobs: DispatchJob[]) => void;
}) {
  const readyCount = allWorkOrderJobs.filter((job) => isReadyForDispatch(job)).length;
  const blockedCount = allWorkOrderJobs.length - readyCount;

  return (
    <section className="panel-section overflow-hidden p-0">
      <div className="flex flex-col gap-3 border-b border-[var(--line-soft)] px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="dispatch-date-simple">
            Dispatch Date
          </label>
          <input
            id="dispatch-date-simple"
            type="date"
            value={selectedDate}
            onChange={(event) => onDateChange(event.target.value)}
            className="w-[165px] rounded-[4px] border border-[var(--line-soft)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)]"
          />
          <button
            type="button"
            onClick={onNextBusinessDay}
            className="ops-action-link px-3 py-2 text-xs font-semibold"
          >
            Next Business Day
          </button>
          <button
            type="button"
            onClick={onOpenSchedule}
            className="ops-action-link px-3 py-2 text-xs font-semibold"
          >
            Open Schedule
          </button>
          <button
            type="button"
            onClick={onPrintAllWorkOrders}
            disabled={loading || allWorkOrderJobs.length === 0 || printingWorkOrdersFor === "all work orders"}
            className="ops-primary-action px-3 py-2 text-xs font-semibold disabled:opacity-50"
          >
            {printingWorkOrdersFor === "all work orders" ? "Opening..." : "Preview Work Orders"}
          </button>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          <DispatchCountCard
            label="Crews"
            value={String(installerGroups.filter((group) => group.installerName !== "--").length)}
          />
          <DispatchCountCard label="Jobs" value={String(allWorkOrderJobs.length)} />
          <DispatchCountCard label="Ready" value={String(readyCount)} tone="green" />
          <DispatchCountCard label="Blocked" value={String(blockedCount)} tone="amber" />
        </div>
      </div>

      {loading ? (
        <LoadingPanel label="Loading dispatch work..." />
      ) : installerGroups.length === 0 ? (
        <EmptyPanel label="No jobs scheduled for this dispatch date." />
      ) : (
        <div className="overflow-x-auto">
          <table className="ops-table min-w-[920px]">
            <thead>
              <tr>
                <th>Crew</th>
                <th>Status</th>
                <th>Current Location</th>
                <th>Next Work Order</th>
                <th>ETA</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {installerGroups.map((group) => {
                const readyJobs = group.jobs.filter((job) => isReadyForDispatch(job));
                const nextJob = group.jobs[0];
                const groupReviewedDispatched =
                  readyJobs.length > 0 &&
                  readyJobs.every((job) => job.dispatched_at || job.dispatch_state === "dispatched");
                const location =
                  cleanDisplayValue(nextJob?.install_address) ||
                  (nextJob ? getOperationalRelatedAddress(nextJob.customers) : "") ||
                  "--";
                const statusLabel =
                  group.installerName === "--"
                    ? "Unassigned"
                    : groupReviewedDispatched
                      ? "Reviewed"
                      : readyJobs.length === group.jobs.length
                        ? "Ready"
                        : "Needs Info";

                return (
                  <tr key={`dispatch-simple-${group.installerName}`}>
                    <td>
                      <div className="font-semibold text-[var(--ink-strong)]">
                        {group.installerName === "--" ? "Unassigned" : group.installerName}
                      </div>
                      <div className="text-xs text-[var(--ink-muted)]">
                        {group.jobs.length} work order{group.jobs.length === 1 ? "" : "s"}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`inline-flex rounded-[4px] border px-2 py-1 text-xs font-semibold ${
                          statusLabel === "Ready" || statusLabel === "Reviewed"
                            ? "border-green-200 bg-green-50 text-green-700"
                            : statusLabel === "Unassigned"
                              ? "border-slate-200 bg-slate-50 text-slate-600"
                              : "border-amber-200 bg-amber-50 text-amber-700"
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </td>
                    <td>
                      <div className="max-w-[260px] truncate text-[var(--ink-soft)]">{location}</div>
                    </td>
                    <td>
                      {nextJob ? (
                        <Link
                          href={`/jobs/${nextJob.id}`}
                          className="font-semibold text-[var(--accent-dark)] underline-offset-2 hover:underline"
                        >
                          {getOperationalWorkOrderNumber(nextJob, selectedDate)}
                        </Link>
                      ) : (
                        "--"
                      )}
                      <div className="text-xs text-[var(--ink-muted)]">
                        {nextJob ? getOperationalRelatedName(nextJob.customers) : "--"}
                      </div>
                    </td>
                    <td>{nextJob ? getOperationalCompactTimeWindow(nextJob, selectedDate) : "--"}</td>
                    <td>
                      <div className="flex justify-end gap-2">
                        {nextJob ? (
                          <button
                            type="button"
                            onClick={() => onOpenPacket(nextJob.id)}
                            className="ops-action-link px-2.5 py-1.5 text-xs font-semibold"
                          >
                            Preview Packet
                          </button>
                        ) : null}
                        {group.installerName !== "--" ? (
                          <button
                            type="button"
                            onClick={() => onDispatchGroup(group.installerName, group.jobs)}
                            disabled={!canWork || readyJobs.length === 0 || dispatchingInstaller === group.installerName}
                            className="ops-primary-action px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                          >
                            {dispatchingInstaller === group.installerName ? "Saving..." : "Review / Dispatch"}
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
