import QueueFilterStrip, { type QueueFilterStripItem } from "@/components/queue-filter-strip";
export * from "@/components/calls-detail-panel";
import {
  CloseoutCallTable,
  FollowUpCallTable,
  ScheduleCallTable,
} from "@/components/calls-queue-tables";
export * from "@/components/calls-queue-tables";
import {
  type CallJob,
  type CallsTab,
  type FollowUpQueueItem,
  CALL_TABS,
} from "@/lib/calls-page-helpers";

export function CallsQueuePanel({
  currentTab,
  queueItems,
  visibleJobs,
  visibleFollowUpItems,
  loading,
  canWork,
  selectedScheduleJobId,
  selectedCloseoutJobId,
  selectedFollowUpItemId,
  onRefresh,
  onSchedule,
  onSelectJob,
  onSelectFollowUp,
}: {
  currentTab: CallsTab;
  queueItems: QueueFilterStripItem[];
  visibleJobs: CallJob[];
  visibleFollowUpItems: FollowUpQueueItem[];
  loading: boolean;
  canWork: boolean;
  selectedScheduleJobId: string | null;
  selectedCloseoutJobId: string | null;
  selectedFollowUpItemId: string | null;
  onRefresh: () => void;
  onSchedule: (job: CallJob) => void;
  onSelectJob: (job: CallJob) => void;
  onSelectFollowUp: (item: FollowUpQueueItem) => void;
}) {
  const itemCount = currentTab === "followups" ? visibleFollowUpItems.length : visibleJobs.length;

  return (
    <section className="panel-section overflow-hidden">
      <div className="flex flex-col gap-2 border-b border-[var(--line-soft)] px-4 py-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[var(--ink-strong)]">
            {CALL_TABS.find((tab) => tab.id === currentTab)?.label ?? "Calls"}
          </h2>
          <div className="mt-0.5 text-xs font-medium text-[var(--ink-muted)]">
            {itemCount} item{itemCount === 1 ? "" : "s"}
          </div>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="ops-action-link w-fit px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      <div className="border-b border-[var(--line-soft)] px-4 py-2.5">
        <QueueFilterStrip items={queueItems} ariaLabel="Call list filters" />
      </div>

      {currentTab === "schedule" ? (
        <ScheduleCallTable
          jobs={visibleJobs}
          loading={loading}
          canWork={canWork}
          onSchedule={onSchedule}
          selectedJobId={selectedScheduleJobId}
          onSelect={onSelectJob}
        />
      ) : currentTab === "followups" ? (
        <FollowUpCallTable
          items={visibleFollowUpItems}
          loading={loading}
          selectedItemId={selectedFollowUpItemId}
          onSelect={onSelectFollowUp}
        />
      ) : (
        <CloseoutCallTable
          jobs={visibleJobs}
          loading={loading}
          selectedJobId={selectedCloseoutJobId}
          onSelect={onSelectJob}
        />
      )}
    </section>
  );
}
