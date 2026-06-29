import Link from "next/link";
import { EmptyPanel, LoadingPanel } from "@/components/feedback-state";
import {
  ARRIVAL_WINDOW_OPTIONS,
  type DispatchJob,
  type DispatchMissingItem,
  type InstallerOption,
  getRouteInputKey,
} from "@/lib/dispatch-page-helpers";
import { cleanDisplayValue } from "@/lib/job-workflow";
import {
  getOperationalArrivalWindow,
  getOperationalDateScopedJob,
  getOperationalInstallerId,
  getOperationalInstallerName,
  getOperationalMaterialDetails,
  getOperationalMaterialSummary,
  getOperationalRelatedId,
  getOperationalRelatedAddress,
  getOperationalRelatedName,
  getOperationalRelatedPhone,
  getOperationalRouteOrder,
  getOperationalWorkOrderNumber,
  formatOperationalQty,
} from "@/lib/operational-workspace";

export function DispatchRouteDetailsPanel({
  loading,
  selectedDate,
  installerGroups,
  installerOptions,
  routeInputs,
  savingRouteFor,
  savingInstallerFor,
  savingArrivalFor,
  savingAddressFor,
  emailingInstaller,
  dispatchingInstaller,
  resettingDispatchJob,
  canWork,
  isReadyForDispatch,
  getMissingDispatchItems,
  onRouteInputChange,
  onSaveRouteOrder,
  onSaveInstallerAssignment,
  onSaveArrivalWindow,
  onCopyCustomerAddressToJob,
  onOpenPacket,
  onDispatchGroup,
  onEmailGroup,
  onResetDispatchStatus,
}: {
  loading: boolean;
  selectedDate: string;
  installerGroups: Array<{
    installerName: string;
    jobs: DispatchJob[];
    readyCount: number;
  }>;
  installerOptions: InstallerOption[];
  routeInputs: Record<string, string>;
  savingRouteFor: string | null;
  savingInstallerFor: string | null;
  savingArrivalFor: string | null;
  savingAddressFor: string | null;
  emailingInstaller: string | null;
  dispatchingInstaller: string | null;
  resettingDispatchJob: string | null;
  canWork: boolean;
  isReadyForDispatch: (job: DispatchJob) => boolean;
  getMissingDispatchItems: (job: DispatchJob) => DispatchMissingItem[];
  onRouteInputChange: (inputKey: string, value: string) => void;
  onSaveRouteOrder: (jobId: string) => void;
  onSaveInstallerAssignment: (jobId: string, installerId: string) => void;
  onSaveArrivalWindow: (jobId: string, arrivalWindow: string) => void;
  onCopyCustomerAddressToJob: (jobId: string) => void;
  onOpenPacket: (jobId: string) => void;
  onDispatchGroup: (installerName: string, jobs: DispatchJob[]) => void;
  onEmailGroup: (installerName: string, jobs: DispatchJob[]) => void;
  onResetDispatchStatus: (job: DispatchJob) => void;
}) {
  return (
    <details className="panel-section overflow-hidden">
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-[var(--ink-soft)] marker:text-[var(--ink-muted)]">
        Route details and assignment tools
      </summary>
      {loading ? (
        <LoadingPanel label="Loading dispatch work..." />
      ) : installerGroups.length === 0 ? (
        <EmptyPanel label="No jobs scheduled for this dispatch date." />
      ) : (
        <div className="space-y-0">
          {installerGroups.map((group) => {
            const readyJobs = group.jobs.filter((job) => isReadyForDispatch(job));
            const groupReviewedDispatched =
              readyJobs.length > 0 &&
              readyJobs.every((job) => job.dispatched_at || job.dispatch_state === "dispatched");

            return (
              <section key={group.installerName} className="border-b border-[var(--line-soft)] bg-white last:border-b-0">
                <div className="flex flex-col gap-3 border-b border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
                  <div>
                    <div className="text-lg font-semibold tracking-tight text-[var(--ink-strong)]">
                      {group.installerName === "--" ? "Unassigned" : group.installerName}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 sm:items-end">
                    <div className="flex flex-wrap justify-end gap-3">
                      {group.installerName !== "--" && (
                        <>
                          {groupReviewedDispatched ? (
                            <span className="border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700">
                              Reviewed / Dispatched
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onDispatchGroup(group.installerName, group.jobs)}
                              disabled={!canWork || readyJobs.length === 0 || dispatchingInstaller === group.installerName}
                              className="ops-primary-action px-3 py-2 text-xs font-semibold disabled:opacity-50"
                            >
                              {dispatchingInstaller === group.installerName ? "Saving..." : "Mark Reviewed / Dispatched"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEmailGroup(group.installerName, group.jobs)}
                            disabled={!canWork || group.readyCount === 0 || emailingInstaller === group.installerName}
                            aria-label={`Send combined packet PDF email to ${group.installerName}`}
                            title="Sends one combined packet PDF through the configured email sender after confirmation."
                            className="ops-action-link px-3 py-2 text-xs font-semibold disabled:opacity-50"
                          >
                            {emailingInstaller === group.installerName ? "Sending..." : "Send Packet Email"}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="table-wrap border-0">
                  <table className="ops-table">
                    <thead>
                      <tr>
                        <th>Route</th>
                        <th>Job / Customer</th>
                        <th>Installer</th>
                        <th>Arrival</th>
                        <th>Material / Qty</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.jobs.map((job) => {
                        const inputKey = getRouteInputKey(job.id, selectedDate);
                        const missing = getMissingDispatchItems(job);
                        const customerName = getOperationalRelatedName(job.customers);
                        const customerPhone = getOperationalRelatedPhone(job.customers);
                        const customerId = getOperationalRelatedId(job.customers);
                        const customerAddress = getOperationalRelatedAddress(job.customers);
                        const installAddress = cleanDisplayValue(job.install_address);
                        const installerId = getOperationalInstallerId(job, selectedDate);
                        const installerName = getOperationalInstallerName(job, selectedDate);
                        const arrivalWindow = getOperationalArrivalWindow(job, selectedDate) || "";
                        const routeOrder = getOperationalRouteOrder(job, selectedDate);
                        const scopedJob = getOperationalDateScopedJob(job, selectedDate);
                        const materialSummary = getOperationalMaterialSummary(scopedJob);
                        const materialDetails = getOperationalMaterialDetails(scopedJob);
                        const qtyLabel = formatOperationalQty(scopedJob);
                        const installerMissingFromOptions = Boolean(
                          installerId && !installerOptions.some((option) => option.id === installerId)
                        );
                        const needsInstallerRepair = missing.some((item) => item.label === "Installer");
                        const showRouteInput =
                          group.jobs.length > 1 || (routeOrder !== null && routeOrder !== undefined);
                        const routeLabel =
                          routeOrder !== null && routeOrder !== undefined
                            ? `Stop ${routeOrder}`
                            : installerId
                              ? "Single stop"
                              : "Needs installer";

                        return (
                          <tr key={job.id}>
                            <td>
                              {showRouteInput ? (
                                <div>
                                  <input
                                    id={`dispatch-route-${job.id}`}
                                    type="number"
                                    min="1"
                                    value={
                                      routeInputs[inputKey] ??
                                      (routeOrder !== null && routeOrder !== undefined ? String(routeOrder) : "")
                                    }
                                    onChange={(event) => onRouteInputChange(inputKey, event.target.value)}
                                    onBlur={() => onSaveRouteOrder(job.id)}
                                    onKeyDown={(event) => {
                                      if (event.key === "Enter") event.currentTarget.blur();
                                    }}
                                    disabled={!canWork || savingRouteFor === job.id}
                                    placeholder="Set"
                                    className="w-20 border border-[var(--line-soft)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] disabled:opacity-60"
                                  />
                                  {savingRouteFor === job.id && (
                                    <div className="mt-1 text-[11px] text-[var(--ink-muted)]">Saving...</div>
                                  )}
                                </div>
                              ) : (
                                <div className="font-medium text-[var(--ink-strong)]">{routeLabel}</div>
                              )}
                            </td>
                            <td>
                              <div className="font-medium text-[var(--ink-strong)]">
                                {getOperationalWorkOrderNumber(job, selectedDate)}
                              </div>
                              <div className="mt-1">{customerName}</div>
                              <div className="mt-1 text-xs text-[var(--ink-muted)]">
                                {customerPhone !== "--" ? (
                                  customerPhone
                                ) : customerId ? (
                                  <Link
                                    href={`/customers/${customerId}?focus=phone`}
                                    className="font-semibold text-[var(--accent-dark)] underline-offset-2 hover:underline"
                                  >
                                    Add customer phone
                                  </Link>
                                ) : (
                                  "--"
                                )}
                              </div>
                              <div className="mt-1 text-xs text-[var(--ink-muted)]">
                                {installAddress ? (
                                  installAddress
                                ) : customerAddress ? (
                                  <div className="space-y-1">
                                    <div>{customerAddress}</div>
                                    <button
                                      type="button"
                                      onClick={() => onCopyCustomerAddressToJob(job.id)}
                                      disabled={!canWork || savingAddressFor === job.id}
                                      className="font-semibold text-[var(--accent-dark)] underline-offset-2 hover:underline disabled:opacity-60"
                                    >
                                      {savingAddressFor === job.id ? "Saving..." : "Use for job"}
                                    </button>
                                  </div>
                                ) : (
                                  <Link
                                    href={`/jobs/${job.id}?tab=overview&focus=install_address`}
                                    className="font-semibold text-[var(--accent-dark)] underline-offset-2 hover:underline"
                                  >
                                    Set job address
                                  </Link>
                                )}
                              </div>
                              <div className="mt-3 flex flex-wrap gap-2">
                                <Link href={`/jobs/${job.id}`} className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]">
                                  Open Job
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => onOpenPacket(job.id)}
                                  className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]"
                                >
                                  Preview Packet
                                </button>
                                {(job.dispatched_at || job.dispatch_state === "dispatched") && (
                                  <button
                                    type="button"
                                    onClick={() => onResetDispatchStatus(job)}
                                    disabled={!canWork || resettingDispatchJob === job.id}
                                    className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] disabled:opacity-50"
                                  >
                                    {resettingDispatchJob === job.id ? "Clearing..." : "Clear Dispatch"}
                                  </button>
                                )}
                              </div>
                            </td>
                            <td>
                              {needsInstallerRepair ? (
                                <div className="min-w-[180px]">
                                  <select
                                    id={`dispatch-installer-${job.id}`}
                                    value={installerId || ""}
                                    onChange={(event) => onSaveInstallerAssignment(job.id, event.target.value)}
                                    disabled={!canWork || savingInstallerFor === job.id}
                                    className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] disabled:opacity-60"
                                  >
                                    <option value="">Assign installer</option>
                                    {installerMissingFromOptions && (
                                      <option value={installerId || ""}>{installerName}</option>
                                    )}
                                    {installerOptions.map((option) => (
                                      <option key={option.id} value={option.id}>
                                        {option.company ? `${option.name} / ${option.company}` : option.name}
                                      </option>
                                    ))}
                                  </select>
                                  {savingInstallerFor === job.id && (
                                    <div className="mt-1 text-[11px] text-[var(--ink-muted)]">Saving...</div>
                                  )}
                                </div>
                              ) : (
                                <div className="font-medium text-[var(--ink-strong)]">{installerName}</div>
                              )}
                            </td>
                            <td>
                              <div className="min-w-[170px]">
                                <select
                                  id={`dispatch-arrival-${job.id}`}
                                  value={arrivalWindow}
                                  onChange={(event) => onSaveArrivalWindow(job.id, event.target.value)}
                                  disabled={!canWork || savingArrivalFor === job.id}
                                  className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] disabled:opacity-60"
                                >
                                  {ARRIVAL_WINDOW_OPTIONS.map((option) => (
                                    <option key={option || "blank"} value={option}>
                                      {option || "Select arrival"}
                                    </option>
                                  ))}
                                </select>
                                {savingArrivalFor === job.id && (
                                  <div className="mt-1 text-[11px] text-[var(--ink-muted)]">Saving...</div>
                                )}
                              </div>
                            </td>
                            <td>
                              <div>{materialSummary}</div>
                              <div className="mt-1 text-xs text-[var(--ink-muted)]">{qtyLabel}</div>
                              {materialDetails && <div className="mt-1 text-xs text-[var(--ink-muted)]">{materialDetails}</div>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </details>
  );
}
