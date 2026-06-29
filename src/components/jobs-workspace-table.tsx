import Link from "next/link";
import TableMessageRow from "@/components/table-message-row";
import { JOB_STATUS, cleanDisplayValue, matchesJobWorkspaceView } from "@/lib/job-workflow";
import {
  JOB_SORT_LABELS,
  formatDateLabel,
  getJobCustomerId,
  getJobLocation,
  getJobStatusChipClass,
  type JobQuickAction,
  type JobSortKey,
  type JobSortState,
  type JobWorkspaceRow,
} from "@/lib/jobs-page-helpers";
import {
  formatOperationalQty,
  getOperationalArrivalWindow,
  getOperationalInstallerId,
  getOperationalInstallerName,
  getOperationalMaterialSummary,
  getOperationalRelatedName,
  getOperationalRelatedPhone,
  getOperationalRelatedPrimaryContactName,
  getOperationalSummaryDate,
  getOperationalWorkOrderNumber,
} from "@/lib/operational-workspace";

function SortableJobHeader({
  label,
  sortKey,
  sortState,
  onSort,
}: {
  label: string;
  sortKey: JobSortKey;
  sortState: JobSortState;
  onSort: (key: JobSortKey) => void;
}) {
  const isActive = sortState.key === sortKey;

  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className="inline-flex w-full items-center justify-between gap-2 text-left text-[0.63rem] font-semibold uppercase tracking-[0.1em] text-[var(--ink-muted)] hover:text-[var(--ink-strong)]"
      aria-label={`Sort jobs by ${label}`}
    >
      <span>{label}</span>
      <span className={`w-7 text-right text-[9px] ${isActive ? "text-[var(--accent-dark)]" : "text-transparent"}`}>
        {isActive ? (sortState.direction === "asc" ? "A-Z" : "Z-A") : "-"}
      </span>
    </button>
  );
}

export function JobsWorkspaceTable({
  canDelete,
  canWork,
  deletingId,
  jobSort,
  loading,
  receivingMaterialId,
  sortedJobs,
  onDeleteJob,
  onOpenCloseout,
  onOpenQuickAction,
  onReceiveMaterial,
  onSort,
}: {
  canDelete: boolean;
  canWork: boolean;
  deletingId: string | null;
  jobSort: JobSortState;
  loading: boolean;
  receivingMaterialId: string | null;
  sortedJobs: JobWorkspaceRow[];
  onDeleteJob: (job: JobWorkspaceRow) => void;
  onOpenCloseout: (job: JobWorkspaceRow) => void;
  onOpenQuickAction: (job: JobWorkspaceRow, mode: JobQuickAction) => void;
  onReceiveMaterial: (job: JobWorkspaceRow) => void;
  onSort: (key: JobSortKey) => void;
}) {
  if (loading) {
    return (
      <table className="ops-table">
        <tbody>
          <TableMessageRow colSpan={5} label="Loading jobs..." />
        </tbody>
      </table>
    );
  }

  if (sortedJobs.length === 0) {
    return (
      <table className="ops-table">
        <tbody>
          <TableMessageRow colSpan={5} label="No jobs found." />
        </tbody>
      </table>
    );
  }

  return (
    <table className="ops-table">
      <thead>
        <tr>
          <th>
            <SortableJobHeader
              label={JOB_SORT_LABELS.workOrder}
              sortKey="workOrder"
              sortState={jobSort}
              onSort={onSort}
            />
          </th>
          <th>
            <SortableJobHeader
              label={JOB_SORT_LABELS.customer}
              sortKey="customer"
              sortState={jobSort}
              onSort={onSort}
            />
          </th>
          <th>
            <SortableJobHeader
              label={JOB_SORT_LABELS.schedule}
              sortKey="schedule"
              sortState={jobSort}
              onSort={onSort}
            />
          </th>
          <th>
            <SortableJobHeader
              label={JOB_SORT_LABELS.material}
              sortKey="material"
              sortState={jobSort}
              onSort={onSort}
            />
          </th>
          <th>
            <span className="text-[0.63rem] font-semibold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
              Actions
            </span>
          </th>
        </tr>
      </thead>
      <tbody>
        {sortedJobs.map((job) => {
          const isDeleting = deletingId === job.id;
          const customerName = getOperationalRelatedName(job.customers);
          const customerPhone = getOperationalRelatedPhone(job.customers);
          const customerContactName = getOperationalRelatedPrimaryContactName(job.customers);
          const showCustomerContact =
            Boolean(customerContactName) && customerContactName.toLowerCase() !== customerName.toLowerCase();
          const customerId = getJobCustomerId(job);
          const installerId = getOperationalInstallerId(job);
          const installerName = getOperationalInstallerName(job);
          const materialSummary = getOperationalMaterialSummary(job);
          const materialReady = Boolean(cleanDisplayValue(materialSummary)) && materialSummary !== "--";
          const qtyLabel = formatOperationalQty(job);
          const arrivalWindow = getOperationalArrivalWindow(job);
          const summaryDate = getOperationalSummaryDate(job);
          const installLabel = formatDateLabel(summaryDate);
          const workOrderNumber = getOperationalWorkOrderNumber(job, summaryDate);
          const workOrderHref = `/jobs/${job.id}?tab=workorders&po=${encodeURIComponent(workOrderNumber)}`;
          const scheduleHref = `/jobs/${job.id}?tab=schedule`;
          const materialsHref = `/jobs/${job.id}?tab=materials&focus=scope_lines`;
          const showStatusChip = Boolean(job.derivedStatus) && job.derivedStatus !== JOB_STATUS.SCHEDULED;
          const needsMaterialReceipt = matchesJobWorkspaceView(job, "awaiting-material");
          const needsQuantity = qtyLabel === "--";
          const needsCloseout = matchesJobWorkspaceView(job, "closeout");

          return (
            <tr key={job.id}>
              <td>
                <Link
                  href={workOrderHref}
                  aria-label={`Open ${workOrderNumber} work order`}
                  className="font-semibold text-[var(--ink-strong)] underline-offset-2 hover:underline"
                >
                  {workOrderNumber}
                </Link>
                {showStatusChip ? (
                  <div className="mt-1">
                    <span
                      className={`inline-flex items-center border px-2 py-0.5 text-[11px] font-semibold ${getJobStatusChipClass(job.derivedStatus)}`}
                    >
                      {job.derivedStatus}
                    </span>
                  </div>
                ) : null}
              </td>
              <td>
                <div className="font-medium text-[var(--ink-strong)]">
                  {customerId ? (
                    <Link
                      href={`/customers/${customerId}`}
                      aria-label={`Open customer ${customerName} for ${workOrderNumber}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {customerName}
                    </Link>
                  ) : (
                    customerName
                  )}
                </div>
                {showCustomerContact ? (
                  <div className="mt-1 text-xs font-medium text-[var(--ink-soft)]">
                    Contact: {customerContactName}
                  </div>
                ) : null}
                <div className="mt-1 text-xs text-[var(--ink-muted)]">
                  {customerPhone !== "--" ? customerPhone : "No phone on file"}
                </div>
                <div className="mt-1 max-w-[240px] truncate text-xs text-[var(--ink-muted)]">
                  {getJobLocation(job) || "--"}
                </div>
              </td>
              <td>
                <div className="font-medium text-[var(--ink-strong)]">
                  {summaryDate ? (
                    <Link
                      href={scheduleHref}
                      aria-label={`Open schedule for ${workOrderNumber} on ${installLabel}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {installLabel}
                    </Link>
                  ) : needsMaterialReceipt ? (
                    <span className="text-[var(--ink-muted)]">After material</span>
                  ) : canWork ? (
                    <button
                      type="button"
                      onClick={() => onOpenQuickAction(job, "install_date")}
                      aria-label={`Set install date for ${workOrderNumber}`}
                      className="font-semibold text-red-700 underline-offset-2 hover:underline"
                    >
                      Set date
                    </button>
                  ) : (
                    <span className="font-semibold text-red-700">Date needed</span>
                  )}
                </div>
                <div className="mt-1 text-xs text-[var(--ink-muted)]">
                  {arrivalWindow ? (
                    <Link
                      href={scheduleHref}
                      aria-label={`Open arrival window for ${workOrderNumber}: ${arrivalWindow}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {arrivalWindow}
                    </Link>
                  ) : canWork && summaryDate ? (
                    <button
                      type="button"
                      onClick={() => onOpenQuickAction(job, "arrival_window")}
                      aria-label={`Set arrival window for ${workOrderNumber}`}
                      className="font-semibold text-red-700 underline-offset-2 hover:underline"
                    >
                      Set arrival
                    </button>
                  ) : summaryDate ? (
                    <span className="font-semibold text-red-700">Arrival needed</span>
                  ) : needsMaterialReceipt ? (
                    <span className="text-[var(--ink-muted)]">Material pending</span>
                  ) : (
                    <span className="text-[var(--ink-muted)]">No window</span>
                  )}
                </div>
                <div className="mt-1 text-xs font-medium text-[var(--ink-soft)]">
                  {installerId ? (
                    <Link
                      href={scheduleHref}
                      aria-label={`Open installer schedule for ${workOrderNumber}: ${installerName}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {installerName}
                    </Link>
                  ) : canWork ? (
                    <button
                      type="button"
                      onClick={() => onOpenQuickAction(job, "installer")}
                      aria-label={`Assign installer for ${workOrderNumber}`}
                      className="font-semibold text-red-700 underline-offset-2 hover:underline"
                    >
                      Assign installer
                    </button>
                  ) : (
                    <span className="font-semibold text-red-700">Installer needed</span>
                  )}
                </div>
              </td>
              <td>
                <div className="font-medium text-[var(--ink-strong)]">
                  {needsQuantity && canWork ? (
                    <button
                      type="button"
                      onClick={() => onOpenQuickAction(job, "quantity")}
                      aria-label={`Set quantity for ${workOrderNumber}`}
                      className="font-semibold text-red-700 underline-offset-2 hover:underline"
                    >
                      Set quantity
                    </button>
                  ) : needsQuantity ? (
                    <span className="font-semibold text-red-700">Quantity needed</span>
                  ) : (
                    qtyLabel
                  )}
                </div>
                <div className="mt-1 max-w-[190px] truncate text-xs text-[var(--ink-muted)]">
                  {materialReady ? (
                    materialSummary
                  ) : canWork ? (
                    <Link
                      href={materialsHref}
                      aria-label={`Add material line for ${workOrderNumber}`}
                      className="font-semibold text-red-700 underline-offset-2 hover:underline"
                    >
                      Add material line
                    </Link>
                  ) : (
                    "Material needed"
                  )}
                </div>
              </td>
              <td>
                <div className="flex flex-wrap gap-1.5">
                  {needsMaterialReceipt ? (
                    <button
                      type="button"
                      onClick={() => onReceiveMaterial(job)}
                      disabled={!canWork || receivingMaterialId === job.id}
                      aria-label={`Receive material for ${workOrderNumber}`}
                      className="border border-emerald-700 bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {receivingMaterialId === job.id ? "..." : "Receive material"}
                    </button>
                  ) : null}
                  {needsCloseout && !needsMaterialReceipt ? (
                    <button
                      type="button"
                      onClick={() => onOpenCloseout(job)}
                      aria-label={`Finish closeout for ${workOrderNumber}`}
                      className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      Closeout
                    </button>
                  ) : null}
                  {canDelete ? (
                    <button
                      type="button"
                      onClick={() => onDeleteJob(job)}
                      disabled={isDeleting}
                      aria-label={`Delete ${workOrderNumber}`}
                      className="border border-[#d9a29d] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#8d3d34] disabled:opacity-50"
                    >
                      {isDeleting ? "..." : "Delete"}
                    </button>
                  ) : null}
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
