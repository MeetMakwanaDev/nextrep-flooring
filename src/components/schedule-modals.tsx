import Link from "next/link";
import QueueFilterStrip, { type QueueFilterStripItem } from "@/components/queue-filter-strip";
import {
  getOperationalArrivalWindow,
  getOperationalInstallerId,
  getOperationalRelatedAddress,
  getOperationalRelatedCityState,
  getOperationalRelatedName,
  getOperationalRelatedPhone,
  getOperationalRouteOrder,
  getOperationalTimeBlock,
  getOperationalWorkOrderNumber,
} from "@/lib/operational-workspace";
import {
  formatNumericShortDate,
  formatReadableDate,
  formatTotalValue,
  addDays,
  getCompactScheduleTimeRangeLabel,
  getScheduleMaterialLabel,
  getScheduleQuantityLabel,
  toDateOnly,
  type AgendaInstallerGroup,
  type InstallerRunOption,
  type ScheduleIssueFilter,
  type ScheduleJob,
} from "@/lib/schedule-page-helpers";
import { cleanDisplayValue } from "@/lib/job-workflow";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";

export function DayAgendaModal({
  date,
  loading,
  totalJobs,
  visibleJobs,
  agendaFilterActive,
  agendaEmptyLabel,
  issueSummary,
  issueFilter,
  onIssueFilterChange,
  installerFilterId,
  onInstallerFilterChange,
  groups,
  visibleGroups,
  onDateChange,
  onClose,
  onAssignInstaller,
}: {
  date: string;
  loading: boolean;
  totalJobs: number;
  visibleJobs: number;
  agendaFilterActive: boolean;
  agendaEmptyLabel: string;
  issueSummary: { missingInstaller: number; missingArrival: number; missingRoute: number };
  issueFilter: ScheduleIssueFilter;
  onIssueFilterChange: (filter: ScheduleIssueFilter) => void;
  installerFilterId: string;
  onInstallerFilterChange: (installerId: string) => void;
  groups: AgendaInstallerGroup[];
  visibleGroups: AgendaInstallerGroup[];
  onDateChange: (date: string) => void;
  onClose: () => void;
  onAssignInstaller: (job: ScheduleJob) => void;
}) {
  useBodyScrollLock(true);

  const issueFilterItems: QueueFilterStripItem[] = [
    {
      id: "all",
      label: "All jobs",
      value: totalJobs,
      active: issueFilter === "all",
      onClick: () => onIssueFilterChange("all"),
    },
    {
      id: "missing_installer",
      label: "Missing installer",
      value: issueSummary.missingInstaller,
      active: issueFilter === "missing_installer",
      onClick: () => onIssueFilterChange("missing_installer"),
    },
    {
      id: "missing_arrival",
      label: "Missing arrival",
      value: issueSummary.missingArrival,
      active: issueFilter === "missing_arrival",
      onClick: () => onIssueFilterChange("missing_arrival"),
    },
    {
      id: "missing_route",
      label: "Missing route",
      value: issueSummary.missingRoute,
      active: issueFilter === "missing_route",
      onClick: () => onIssueFilterChange("missing_route"),
    },
  ].filter((item) => item.id === "all" || Number(item.value) > 0 || item.active);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="day-agenda-title"
        className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden border border-[var(--line-soft)] bg-white shadow-[0_28px_80px_rgba(15,23,42,0.28)]"
      >
        <div className="flex flex-col gap-4 border-b border-[var(--line-soft)] bg-[var(--panel)] p-5 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Day Agenda
            </div>
            <h3 id="day-agenda-title" className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
              {formatReadableDate(date)}
            </h3>
            <div className="mt-2 text-sm text-[var(--ink-muted)]">
              {agendaFilterActive ? `${visibleJobs} of ${totalJobs}` : totalJobs} scheduled job{totalJobs === 1 ? "" : "s"}, grouped by installer run.
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <div className="flex items-center gap-1 border border-[var(--line-soft)] bg-white px-2 py-1.5">
              <button
                type="button"
                onClick={() => onDateChange(addDays(date, -1))}
                className="px-2 py-1 text-xs font-semibold text-[var(--ink-soft)] hover:bg-[var(--panel-alt)]"
                aria-label="Previous agenda day"
              >
                Prev
              </button>
              <input
                type="date"
                value={date}
                onChange={(event) => onDateChange(event.target.value)}
                className="h-8 w-[8.9rem] border border-[var(--line-soft)] bg-[var(--panel-alt)] px-2 text-sm font-semibold text-[var(--ink-strong)] outline-none focus:border-[var(--line-strong)]"
                aria-label="Agenda date"
              />
              <button
                type="button"
                onClick={() => onDateChange(toDateOnly(new Date()))}
                className="px-2 py-1 text-xs font-semibold text-[var(--ink-soft)] hover:bg-[var(--panel-alt)]"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => onDateChange(addDays(date, 1))}
                className="px-2 py-1 text-xs font-semibold text-[var(--ink-soft)] hover:bg-[var(--panel-alt)]"
                aria-label="Next agenda day"
              >
                Next
              </button>
            </div>
            <Link
              href={`/dispatch?date=${date}`}
              className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)] hover:border-[var(--line-strong)]"
            >
              Open Dispatch
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)] hover:border-[var(--line-strong)]"
            >
              Close
            </button>
          </div>
        </div>

        <div className="grid gap-4 border-b border-[var(--line-soft)] p-5 lg:grid-cols-[240px_minmax(0,1fr)]">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              Installer
            </label>
            <select
              value={installerFilterId}
              onChange={(event) => onInstallerFilterChange(event.target.value)}
              className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
            >
              <option value="">All installers</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          </div>

          <QueueFilterStrip
            className="lg:pt-6"
            items={issueFilterItems}
            ariaLabel="Schedule agenda issue filters"
          />
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-6 text-sm text-[var(--ink-muted)]">
              Loading agenda...
            </div>
          ) : visibleGroups.length === 0 ? (
            <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-6 text-sm text-[var(--ink-muted)]">
              {agendaEmptyLabel}
            </div>
          ) : (
            <div className="grid gap-4">
              {visibleGroups.map((group) => (
                <section key={group.id} className="border border-[var(--line-soft)] bg-white">
                  <div className="flex flex-col gap-3 border-b border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <div className="font-semibold text-[var(--ink-strong)]">{group.name}</div>
                      <div className="mt-1 text-xs text-[var(--ink-muted)]">
                        {group.jobs.length} stop{group.jobs.length === 1 ? "" : "s"}
                      </div>
                    </div>
                    <div className="flex flex-nowrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                      <span className="whitespace-nowrap border border-[var(--line-soft)] bg-white px-2.5 py-1.5">
                        Cpt {formatTotalValue(group.carpet, "SY")}
                      </span>
                      <span className="whitespace-nowrap border border-[var(--line-soft)] bg-white px-2.5 py-1.5">
                        HS {formatTotalValue(group.hsf, "SF")}
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="ops-table min-w-[920px]">
                      <thead>
                        <tr>
                          <th>Stop</th>
                          <th>Window</th>
                          <th>Job</th>
                          <th>Customer</th>
                          <th>Address</th>
                          <th>Material</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.jobs.map((job) => {
                          const routeOrder = getOperationalRouteOrder(job, date);
                          const stopLabel = getOperationalTimeBlock(job, date);
                          const arrivalWindow = getOperationalArrivalWindow(job, date);
                          const timeWindowLabel = getCompactScheduleTimeRangeLabel(arrivalWindow || stopLabel);
                          const installAddress = cleanDisplayValue(job.install_address);
                          const customerAddress = getOperationalRelatedAddress(job.customers);
                          const customerCityState = getOperationalRelatedCityState(job.customers);
                          const address = installAddress || customerAddress || (customerCityState !== "--" ? customerCityState : "--");
                          const materialLabel = getScheduleMaterialLabel(job, date);

                          return (
                            <tr key={job.id}>
                              <td>{routeOrder !== null && routeOrder !== undefined ? routeOrder : "--"}</td>
                              <td>{timeWindowLabel}</td>
                              <td>
                                <Link
                                  href={`/jobs/${job.id}`}
                                  className="font-semibold text-[var(--ink-strong)] underline-offset-2 hover:underline"
                                >
                                  {getOperationalWorkOrderNumber(job, date)}
                                </Link>
                              </td>
                              <td>
                                <div className="font-medium text-[var(--ink-strong)]">{getOperationalRelatedName(job.customers)}</div>
                                <div className="mt-1 text-xs text-[var(--ink-muted)]">{getOperationalRelatedPhone(job.customers)}</div>
                              </td>
                              <td className="max-w-[260px]">{address}</td>
                              <td>
                                <div>{materialLabel}</div>
                                <div className="mt-1 text-xs text-[var(--ink-muted)]">{getScheduleQuantityLabel(job, date)}</div>
                              </td>
                              <td>
                                {!getOperationalInstallerId(job, date) ? (
                                  <button
                                    type="button"
                                    onClick={() => onAssignInstaller(job)}
                                    className="whitespace-nowrap border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] hover:border-[var(--line-strong)]"
                                  >
                                    Assign installer
                                  </button>
                                ) : (
                                  <span className="text-xs text-[var(--ink-muted)]">--</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export function AssignInstallerModal({
  job,
  date,
  installerOptions,
  selectedInstallerId,
  saving,
  canWork,
  onInstallerChange,
  onClose,
  onSave,
}: {
  job: ScheduleJob;
  date: string;
  installerOptions: InstallerRunOption[];
  selectedInstallerId: string;
  saving: boolean;
  canWork: boolean;
  onInstallerChange: (installerId: string) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  useBodyScrollLock(true);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="assign-installer-title"
        className="w-full max-w-xl border border-[var(--line-soft)] bg-white p-4 shadow-[0_22px_70px_rgba(15,23,42,0.24)]"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Installer Assignment
            </div>
            <h3 id="assign-installer-title" className="mt-1.5 text-xl font-semibold tracking-tight text-[var(--ink-strong)]">
              Assign installer
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-1.5 text-sm font-semibold text-[var(--ink-soft)]"
          >
            Close
          </button>
        </div>

        <div className="mt-4 border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2.5">
          <div className="font-semibold text-[var(--ink-strong)]">{getOperationalWorkOrderNumber(job, date)}</div>
          <div className="mt-1 text-sm text-[var(--ink-soft)]">{getOperationalRelatedName(job.customers)}</div>
          <div className="mt-1 text-sm text-[var(--ink-muted)]">
            {formatNumericShortDate(date)} - {getScheduleMaterialLabel(job, date)} ({getScheduleQuantityLabel(job, date)})
          </div>
        </div>

        <label className="mt-4 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          Installer
        </label>
        <select
          value={selectedInstallerId}
          onChange={(event) => onInstallerChange(event.target.value)}
          disabled={!canWork || saving}
          className="mt-1.5 w-full border border-[var(--line-soft)] bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--line-strong)] disabled:opacity-60"
        >
          <option value="">Select installer</option>
          {installerOptions.map((installer) => (
            <option key={installer.id} value={installer.id}>
              {installer.name}
            </option>
          ))}
        </select>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm font-semibold text-[var(--ink-soft)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={!canWork || saving || !selectedInstallerId}
            className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save installer"}
          </button>
        </div>
      </section>
    </div>
  );
}
