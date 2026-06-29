import Link from "next/link";
import {
  cleanDisplayValue,
  getCloseoutReadiness,
} from "@/lib/job-workflow";
import {
  formatOperationalQty,
  getOperationalMaterialSummary,
  getOperationalRelatedName,
  getOperationalSummaryDate,
} from "@/lib/operational-workspace";
import {
  type CallJob,
  type FollowUpQueueItem,
  formatDateLabel,
  getCallWorkOrderNumber,
  getCustomerContact,
  getFollowUpCategoryDotClass,
  getFollowUpCategoryLabel,
  getFollowUpAttemptCountLabel,
  getFollowUpDueBadgeClass,
  getFollowUpLastAttemptLabel,
  getScheduleCallSignal,
  getScheduleCallWorkOrderNumber,
  getSurveyLabel,
  getUnscheduledServicePoRows,
  getWaiverLabel,
} from "@/lib/calls-page-helpers";

export type CallDetail =
  | { type: "schedule"; job: CallJob }
  | { type: "closeout"; job: CallJob }
  | { type: "followup"; item: FollowUpQueueItem };

export function CallDetailPanel({
  detail,
  loading,
  canWork,
  saving,
  onSchedule,
  onSurvey,
  onWaiver,
  onCloseOut,
  onLogFollowUpContact,
}: {
  detail: CallDetail | null;
  loading: boolean;
  canWork: boolean;
  saving: boolean;
  onSchedule: (job: CallJob) => void;
  onSurvey: (job: CallJob) => void;
  onWaiver: (job: CallJob) => void;
  onCloseOut: (job: CallJob) => void;
  onLogFollowUpContact: (item: FollowUpQueueItem) => void;
}) {
  if (loading) {
    return (
      <aside className="panel-section p-4">
        <div className="text-sm text-[var(--ink-muted)]">Loading call detail...</div>
      </aside>
    );
  }

  if (!detail) {
    return (
      <aside className="panel-section p-4">
        <div className="text-sm font-medium text-[var(--ink-muted)]">No queue item selected.</div>
      </aside>
    );
  }

  if (detail.type === "followup") {
    const item = detail.item;
    return (
      <aside className="panel-section overflow-hidden xl:sticky xl:top-20">
        <div className="border-b border-[var(--line-soft)] px-4 py-3">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${getFollowUpCategoryDotClass(item.category)}`} />
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              {getFollowUpCategoryLabel(item.category)} Follow-Up
            </span>
          </div>
          <h3 className="mt-1.5 text-base font-semibold text-[var(--ink-strong)]">{item.title}</h3>
          <span className={`mt-2 inline-flex border px-2 py-0.5 text-xs font-semibold ${getFollowUpDueBadgeClass(item.dueLabel)}`}>
            {item.dueLabel}
          </span>
        </div>
        <div className="grid border-b border-[var(--line-soft)]">
          <DetailRow label="Reason" value={item.detail} />
          <DetailRow label="Contact" value={item.contact || "No contact on file"} />
          <DetailRow label="Attempts" value={getFollowUpAttemptCountLabel(item)} />
          {getFollowUpLastAttemptLabel(item) ? (
            <DetailRow label="Last Attempt" value={getFollowUpLastAttemptLabel(item)} />
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2 px-4 py-3">
          <Link href={item.href} className="ops-primary-action px-3 py-2 text-sm font-semibold">
            {item.actionLabel}
          </Link>
          <button
            type="button"
            onClick={() => onLogFollowUpContact(item)}
            disabled={!canWork || saving}
            className="ops-action-link px-3 py-2 text-sm font-semibold disabled:opacity-50"
          >
            Log Contact
          </button>
        </div>
      </aside>
    );
  }

  const job = detail.job;
  const readiness = detail.type === "closeout" ? getCloseoutReadiness(job) : null;
  const servicePos = detail.type === "schedule" ? getUnscheduledServicePoRows(job) : [];

  return (
    <aside className="panel-section overflow-hidden xl:sticky xl:top-20">
      <div className="border-b border-[var(--line-soft)] px-4 py-3">
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          {detail.type === "schedule" ? "Schedule Detail" : "Closeout Detail"}
        </div>
        <h3 className="mt-1 text-lg font-semibold text-[var(--ink-strong)]">
          {detail.type === "schedule" ? getScheduleCallWorkOrderNumber(job) : getCallWorkOrderNumber(job)}
        </h3>
        <div className="mt-1 text-sm text-[var(--ink-muted)]">{getOperationalRelatedName(job.customers)}</div>
      </div>

      <div className="grid border-b border-[var(--line-soft)]">
        <DetailRow label="Contact" value={getCustomerContact(job)} />
        <DetailRow label="Material" value={`${getOperationalMaterialSummary(job)} ${formatOperationalQty(job)}`.trim()} />
        <DetailRow
          label={detail.type === "schedule" ? "Ready Signal" : "Closeout State"}
          value={detail.type === "schedule" ? getScheduleCallSignal(job) : readiness?.label || "Review"}
        />
        <DetailRow label="Install Date" value={formatDateLabel(getOperationalSummaryDate(job))} />
      </div>

      {servicePos.length > 0 ? (
        <div className="border-b border-[var(--line-soft)] px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Service POs
          </div>
          <div className="mt-2 space-y-2">
            {servicePos.map((po) => (
              <div key={po.id} className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2">
                <div className="font-semibold text-[var(--ink-strong)]">{cleanDisplayValue(po.po_number) || "Service PO"}</div>
                <div className="mt-1 text-xs text-[var(--ink-muted)]">
                  {cleanDisplayValue(po.material_label || po.material_type) || "Service"}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2 px-4 py-3">
        <Link href={`/jobs/${job.id}${detail.type === "closeout" ? "?tab=closeout&focus=closeout" : ""}`} className="ops-primary-action px-3 py-2 text-sm font-semibold">
          Open Job
        </Link>
        {detail.type === "schedule" ? (
          <button
            type="button"
            onClick={() => onSchedule(job)}
            disabled={!canWork}
            className="ops-action-link px-3 py-2 text-sm font-semibold disabled:opacity-50"
          >
            Schedule
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => onSurvey(job)}
              className="ops-action-link px-3 py-2 text-sm font-semibold"
            >
              {getSurveyLabel(job)}
            </button>
            <button
              type="button"
              onClick={() => onWaiver(job)}
              className="ops-action-link px-3 py-2 text-sm font-semibold"
            >
              {getWaiverLabel(job)}
            </button>
            {readiness?.ready ? (
              <button
                type="button"
                onClick={() => onCloseOut(job)}
                disabled={saving}
                className="ops-action-link px-3 py-2 text-sm font-semibold disabled:opacity-50"
              >
                Close Out
              </button>
            ) : null}
          </>
        )}
      </div>
    </aside>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-[var(--line-soft)] px-4 py-2.5 last:border-b-0">
      <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
        {label}
      </div>
      <div className="field-value contact-value mt-1">{value || "--"}</div>
    </div>
  );
}
