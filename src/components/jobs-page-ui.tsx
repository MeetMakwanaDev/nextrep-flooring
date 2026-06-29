import Link from "next/link";
import { FeedbackMessage } from "@/components/feedback-state";
import { JobsWorkspaceTable } from "@/components/jobs-workspace-table";
import type { QueueFilterStripItem } from "@/components/queue-filter-strip";
import QueueFilterStrip from "@/components/queue-filter-strip";
import SearchSuggestionInput, { type SearchSuggestion } from "@/components/search-suggestion-input";
import { JOB_STATUS } from "@/lib/job-workflow";
import type { JobSortKey, JobSortState } from "@/lib/jobs-page-helpers";
import {
  type JobQuickAction,
  type JobWorkspaceRow,
} from "@/lib/jobs-page-helpers";
import {
  getOperationalInstallerName,
  getOperationalRelatedName,
  getOperationalSummaryDate,
  getOperationalWorkOrderNumber,
} from "@/lib/operational-workspace";

export {
  JobCloseoutModal,
  JobDeleteConfirmationModal,
  JobMaterialReceiveModal,
  JobQuickActionModal,
} from "@/components/jobs-page-modals";

export function JobSimpleSummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white px-3 py-2.5">
      <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">{label}</div>
      <div className="mt-1 text-lg font-semibold tracking-tight text-[var(--ink-strong)]">{value}</div>
    </div>
  );
}

export function JobsWorkspacePanel({
  canDelete,
  canWork,
  deletingId,
  filteredCount,
  historyQueueItems,
  jobSearchSuggestions,
  jobSort,
  loading,
  message,
  receivingMaterialId,
  resultHeading,
  search,
  selectedCustomerId,
  selectedCustomerName,
  sortedJobs,
  statusFilter,
  workQueueItems,
  clearCustomerHref,
  onDeleteJob,
  onOpenCloseout,
  onOpenQuickAction,
  onReceiveMaterial,
  onSearchChange,
  onSort,
  onStatusFilterChange,
}: {
  canDelete: boolean;
  canWork: boolean;
  deletingId: string | null;
  filteredCount: number;
  historyQueueItems: QueueFilterStripItem[];
  jobSearchSuggestions: SearchSuggestion[];
  jobSort: JobSortState;
  loading: boolean;
  message: string;
  receivingMaterialId: string | null;
  resultHeading: string;
  search: string;
  selectedCustomerId: string;
  selectedCustomerName: string;
  sortedJobs: JobWorkspaceRow[];
  statusFilter: string;
  workQueueItems: QueueFilterStripItem[];
  clearCustomerHref: string;
  onDeleteJob: (job: JobWorkspaceRow) => void;
  onOpenCloseout: (job: JobWorkspaceRow) => void;
  onOpenQuickAction: (job: JobWorkspaceRow, mode: JobQuickAction) => void;
  onReceiveMaterial: (job: JobWorkspaceRow) => void;
  onSearchChange: (value: string) => void;
  onSort: (key: JobSortKey) => void;
  onStatusFilterChange: (value: string) => void;
}) {
  return (
    <section className="panel-section overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-[var(--line-soft)] px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[var(--ink-strong)]">{resultHeading}</h2>
          <div className="mt-1 text-sm font-medium text-[var(--ink-muted)]">
            {filteredCount} result{filteredCount === 1 ? "" : "s"}
          </div>
        </div>
        <Link href="/jobs/new" className="ops-primary-action w-fit px-3.5 py-2 text-sm font-semibold">
          New Job
        </Link>
      </div>

      <div className="border-b border-[var(--line-soft)] px-4 py-3">
        <QueueFilterStrip
          items={workQueueItems}
          secondaryItems={historyQueueItems}
          ariaLabel="Job queue filters"
        />
      </div>

      <div className="grid gap-3 border-b border-[var(--line-soft)] px-4 py-3 lg:grid-cols-[minmax(0,1fr)_190px]">
        <SearchSuggestionInput
          id="job-search"
          placeholder="Search jobs..."
          value={search}
          onChange={onSearchChange}
          suggestions={jobSearchSuggestions}
        />

        <select
          id="job-status-filter"
          value={statusFilter}
          onChange={(event) => onStatusFilterChange(event.target.value)}
          className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm text-[var(--ink-strong)] outline-none focus:border-[var(--line-strong)]"
        >
          <option value="all">All Statuses</option>
          {Object.values(JOB_STATUS).map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </div>

      {selectedCustomerId ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line-soft)] px-4 py-3 text-sm text-[var(--ink-soft)]">
          <span className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-1.5">
            Customer filter: {selectedCustomerName || "Selected customer"}
          </span>
          <Link
            href={clearCustomerHref}
            className="border border-[var(--line-soft)] bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)] hover:border-[var(--line-strong)] hover:text-[var(--ink-strong)]"
          >
            Clear
          </Link>
        </div>
      ) : null}

      {message ? <FeedbackMessage className="m-4">{message}</FeedbackMessage> : null}

      <div className="table-wrap">
        <JobsWorkspaceTable
          canDelete={canDelete}
          canWork={canWork}
          deletingId={deletingId}
          jobSort={jobSort}
          loading={loading}
          receivingMaterialId={receivingMaterialId}
          sortedJobs={sortedJobs}
          onDeleteJob={onDeleteJob}
          onOpenCloseout={onOpenCloseout}
          onOpenQuickAction={onOpenQuickAction}
          onReceiveMaterial={onReceiveMaterial}
          onSort={onSort}
        />
      </div>
    </section>
  );
}

export function JobsSummarySidebar({
  summaryIsFiltered,
  openJobsCount,
  scheduledJobsCount,
  closeoutJobsCount,
  closedJobsCount,
  visibleJobsCount,
  todayInstallJobs,
}: {
  summaryIsFiltered: boolean;
  openJobsCount: number;
  scheduledJobsCount: number;
  closeoutJobsCount: number;
  closedJobsCount: number;
  visibleJobsCount: number;
  todayInstallJobs: JobWorkspaceRow[];
}) {
  return (
    <aside className="panel-section overflow-hidden">
      <div className="border-b border-[var(--line-soft)] px-4 py-3">
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          {summaryIsFiltered ? "Filtered Summary" : "Jobs Summary"}
        </div>
        {summaryIsFiltered ? (
          <div className="mt-1 text-xs text-[var(--ink-muted)]">Counts match the active filters.</div>
        ) : null}
      </div>
      <div className="grid gap-px bg-[var(--line-soft)] sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-1">
        <JobSimpleSummaryCard label="Open" value={String(openJobsCount)} />
        <JobSimpleSummaryCard label="Scheduled" value={String(scheduledJobsCount)} />
        <JobSimpleSummaryCard label="Closeout" value={String(closeoutJobsCount)} />
        <JobSimpleSummaryCard label="Closed" value={String(closedJobsCount)} />
        <JobSimpleSummaryCard label="Visible" value={String(visibleJobsCount)} />
      </div>
      <div className="border-t border-[var(--line-soft)] px-4 py-3">
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          Today&apos;s Installs
        </div>
        <div className="mt-3 space-y-2">
          {todayInstallJobs.length === 0 ? (
            <div className="border border-dashed border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-4 text-center text-xs text-[var(--ink-muted)]">
              No jobs scheduled today.
            </div>
          ) : (
            todayInstallJobs.map((job) => {
              const summaryDate = getOperationalSummaryDate(job);
              return (
                <Link
                  key={`today-job-${job.id}`}
                  href={`/jobs/${job.id}`}
                  className="block border border-[var(--line-soft)] bg-white px-3 py-2 text-xs hover:border-[var(--line-strong)] hover:bg-[var(--panel-alt)]"
                >
                  <div className="font-semibold text-[var(--ink-strong)]">
                    {getOperationalWorkOrderNumber(job, summaryDate)}
                  </div>
                  <div className="mt-1 truncate text-[var(--ink-muted)]">
                    {getOperationalRelatedName(job.customers)}
                  </div>
                  <div className="mt-1 truncate text-[var(--ink-muted)]">
                    {getOperationalInstallerName(job)}
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
}
