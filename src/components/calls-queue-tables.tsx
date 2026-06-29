import Link from "next/link";
import TableMessageRow from "@/components/table-message-row";
import {
  cleanDisplayValue,
  getCloseoutReadiness,
} from "@/lib/job-workflow";
import {
  formatOperationalQty,
  getOperationalMaterialSummary,
  getOperationalRelatedAddress,
  getOperationalRelatedName,
  getOperationalSummaryDate,
} from "@/lib/operational-workspace";
import {
  type CallJob,
  type FollowUpQueueItem,
  formatDateLabel,
  getCallWorkOrderNumber,
  getCompactFollowUpDueLabel,
  getCustomerContact,
  getFollowUpCategoryDotClass,
  getFollowUpCategoryLabel,
  getFollowUpAttemptCountLabel,
  getFollowUpDueBadgeClass,
  getFollowUpLastAttemptLabel,
  getScheduleCallSignal,
  getScheduleCallWorkOrderNumber,
} from "@/lib/calls-page-helpers";

function ContactValue({ value }: { value: string }) {
  const parts = value
    .split(" / ")
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length <= 1) {
    return <span className="field-value contact-value">{value || "--"}</span>;
  }

  return (
    <div className="space-y-0.5">
      {parts.map((part) => (
        <span key={part} className="field-value contact-value block">
          {part}
        </span>
      ))}
    </div>
  );
}

function CloseoutSignal({ label, complete }: { label: string; complete: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          complete ? "bg-emerald-500" : "bg-amber-500"
        }`}
        aria-hidden="true"
      />
      <span className="min-w-11 text-[var(--ink-muted)]">{label}</span>
      <span className="font-semibold text-[var(--ink-strong)]">{complete ? "Done" : "Needed"}</span>
    </span>
  );
}

export function ScheduleCallTable({
  jobs,
  loading,
  canWork,
  onSchedule,
  selectedJobId,
  onSelect,
}: {
  jobs: CallJob[];
  loading: boolean;
  canWork: boolean;
  onSchedule: (job: CallJob) => void;
  selectedJobId: string | null;
  onSelect: (job: CallJob) => void;
}) {
  return (
    <div className="table-wrap mt-5">
      <table className="ops-table">
        <thead>
          <tr>
            <th>Job</th>
            <th>Customer</th>
            <th>Contact</th>
            <th>Material</th>
            <th>Ready Signal</th>
            <th>Open</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <TableMessageRow colSpan={6} label="Loading schedule calls..." />
          ) : jobs.length === 0 ? (
            <TableMessageRow colSpan={6} label="No scheduling calls are queued." />
          ) : (
            jobs.map((job) => (
              <tr
                key={job.id}
                onClick={() => onSelect(job)}
                className={`cursor-pointer ${selectedJobId === job.id ? "bg-[var(--panel-alt)]" : ""}`}
              >
                <td>
                  <Link
                    href={`/jobs/${job.id}`}
                    className="font-semibold text-[var(--ink-strong)] underline-offset-2 hover:underline"
                  >
                    {getScheduleCallWorkOrderNumber(job)}
                  </Link>
                </td>
                <td>{getOperationalRelatedName(job.customers)}</td>
                <td>
                  <ContactValue value={getCustomerContact(job)} />
                </td>
                <td>
                  <div className="font-medium text-[var(--ink-strong)]">{getOperationalMaterialSummary(job)}</div>
                  <div className="mt-1 text-xs text-[var(--ink-muted)]">{formatOperationalQty(job)}</div>
                </td>
                <td>{getScheduleCallSignal(job)}</td>
                <td>
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onSchedule(job);
                    }}
                    disabled={!canWork}
                    className="inline-flex border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Schedule
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export function FollowUpCallTable({
  items,
  loading,
  selectedItemId,
  onSelect,
}: {
  items: FollowUpQueueItem[];
  loading: boolean;
  selectedItemId: string | null;
  onSelect: (item: FollowUpQueueItem) => void;
}) {
  return (
    <div className="table-wrap">
      <table className="ops-table w-full table-fixed">
        <thead>
          <tr>
            <th className="w-[4.5rem]">Type</th>
            <th className="w-[9.25rem]">Customer</th>
            <th>Reason</th>
            <th className="w-[10rem]">Contact</th>
            <th className="w-[8.5rem]">Attempts</th>
            <th className="w-[6.5rem]">Due</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <TableMessageRow colSpan={6} label="Loading follow-ups..." />
          ) : items.length === 0 ? (
            <TableMessageRow colSpan={6} label="No follow-ups are queued." />
          ) : (
            items.map((item) => (
              <tr
                key={item.id}
                onClick={() => onSelect(item)}
                className={`cursor-pointer ${selectedItemId === item.id ? "bg-[var(--panel-alt)]" : ""}`}
              >
                <td className="w-[4.5rem]">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${getFollowUpCategoryDotClass(item.category)}`} />
                    <span className="text-xs font-semibold text-[var(--ink-strong)]">
                      {getFollowUpCategoryLabel(item.category)}
                    </span>
                  </div>
                </td>
                <td className="w-[9.25rem]">
                  <div className="break-words font-semibold text-[var(--ink-strong)]">{item.title}</div>
                </td>
                <td>
                  <div className="truncate text-sm text-[var(--ink-muted)]">{item.detail}</div>
                </td>
                <td className="field-value contact-value w-[10rem] truncate">{item.contact || "--"}</td>
                <td className="w-[8.5rem]">
                  <span
                    className={`inline-flex w-fit border px-2 py-0.5 text-[11px] font-semibold ${
                      (item.attemptCount ?? 0) > 0
                        ? "border-blue-200 bg-blue-50 text-blue-700"
                        : "border-[var(--line-soft)] bg-[var(--panel-alt)] text-[var(--ink-muted)]"
                    }`}
                  >
                    {getFollowUpAttemptCountLabel(item)}
                  </span>
                  {getFollowUpLastAttemptLabel(item) ? (
                    <div className="mt-1 truncate text-[11px] text-[var(--ink-muted)]">
                      {getFollowUpLastAttemptLabel(item)}
                    </div>
                  ) : null}
                </td>
                <td className="w-[6.5rem]">
                  <span className={`inline-flex max-w-full truncate whitespace-nowrap border px-2 py-0.5 text-xs font-semibold ${getFollowUpDueBadgeClass(item.dueLabel)}`}>
                    {getCompactFollowUpDueLabel(item.dueLabel)}
                  </span>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export function CloseoutCallTable({
  jobs,
  loading,
  selectedJobId,
  onSelect,
}: {
  jobs: CallJob[];
  loading: boolean;
  selectedJobId: string | null;
  onSelect: (job: CallJob) => void;
}) {
  return (
    <div className="table-wrap">
      <table className="ops-table">
        <thead>
          <tr>
            <th>Work Order</th>
            <th>Customer</th>
            <th>Contact</th>
            <th>Install / Material</th>
            <th>Closeout</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <TableMessageRow colSpan={5} label="Loading closeout calls..." />
          ) : jobs.length === 0 ? (
            <TableMessageRow colSpan={5} label="No closeout calls are queued." />
          ) : (
            jobs.map((job) => {
              const readiness = getCloseoutReadiness(job);
              const surveyComplete = job.completion_spoke_to_customer === true;
              const waiverComplete =
                job.completion_waiver_signed === true || Boolean(cleanDisplayValue(job.completion_no_waiver_reason));
              return (
                <tr
                  key={job.id}
                  onClick={() => onSelect(job)}
                  className={`cursor-pointer ${selectedJobId === job.id ? "bg-[var(--panel-alt)]" : ""}`}
                >
                  <td>
                    <div className="font-semibold text-[var(--ink-strong)]">{getCallWorkOrderNumber(job)}</div>
                    <div className="mt-1 text-xs text-[var(--ink-muted)]">
                      {readiness.ready ? "Ready to close" : readiness.label}
                    </div>
                  </td>
                  <td>
                    <div className="font-medium text-[var(--ink-strong)]">{getOperationalRelatedName(job.customers)}</div>
                    <div className="mt-1 truncate text-xs text-[var(--ink-muted)]">
                      {getOperationalRelatedAddress(job.customers) || "--"}
                    </div>
                  </td>
                  <td className="max-w-[14rem]">
                    <div className="truncate text-sm text-[var(--ink-soft)]">{getCustomerContact(job)}</div>
                  </td>
                  <td>
                    <div className="text-sm font-medium text-[var(--ink-strong)]">
                      {formatDateLabel(getOperationalSummaryDate(job))}
                    </div>
                    <div className="mt-1 text-xs text-[var(--ink-muted)]">
                      {getOperationalMaterialSummary(job)} {formatOperationalQty(job)}
                    </div>
                  </td>
                  <td>
                    <div className="flex flex-col gap-1.5">
                      <CloseoutSignal label="Survey" complete={surveyComplete} />
                      <CloseoutSignal label="Waiver" complete={waiverComplete} />
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
