import InlineRepairLink from "@/components/inline-repair-link";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import { getInstallerPayStatusLabel } from "@/lib/installer-pay";
import { cleanDisplayValue } from "@/lib/job-workflow";
import {
  formatAmountInput,
  formatCompactDate,
  getCustomerLocation,
  getCustomerName,
  getInstallerPayRepairItems,
  getInstallerPayReviewAmount,
  getInstallerPayWorkOrderNumber,
  getPayDate,
  type InstallerOption,
  type InstallerPaySuggestion,
  type PayJob,
  type PayStatusConfirmAction,
} from "@/lib/installer-pay-page-helpers";
import { formatMoney } from "@/lib/optional-data";

const installerPayControlClassName =
  "mt-1 w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm text-[var(--ink-strong)] outline-none focus:border-[var(--line-strong)]";

export type InstallerPayConfirmReview = {
  jobs: PayJob[];
  blockers: string[];
  warnings: string[];
  amountTotal: number;
  installerCount: number;
};

export function InstallerPayAssignmentModal({
  job,
  installers,
  workDate,
  installerId,
  saving,
  onWorkDateChange,
  onInstallerIdChange,
  onClose,
  onConfirm,
}: {
  job: PayJob;
  installers: InstallerOption[];
  workDate: string;
  installerId: string;
  saving: boolean;
  onWorkDateChange: (value: string) => void;
  onInstallerIdChange: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <OperationalDrilldownModal
      eyebrow="Installer Pay"
      title={`Assign Installer ${getInstallerPayWorkOrderNumber(job)}`}
      body={
        <div className="space-y-4">
          <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2.5">
            <div className="text-sm font-semibold text-[var(--ink-strong)]">{getCustomerName(job)}</div>
            <div className="mt-1 text-xs text-[var(--ink-muted)]">{getCustomerLocation(job)}</div>
          </div>
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              Work Date
            </span>
            <input
              type="date"
              value={workDate}
              onChange={(event) => onWorkDateChange(event.target.value)}
              className={installerPayControlClassName}
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              Installer
            </span>
            <select
              value={installerId}
              onChange={(event) => onInstallerIdChange(event.target.value)}
              className={installerPayControlClassName}
            >
              <option value="">Select installer</option>
              {installers.map((installer) => (
                <option key={installer.id} value={installer.id}>
                  {cleanDisplayValue(installer.name) || cleanDisplayValue(installer.company) || "Unnamed Installer"}
                </option>
              ))}
            </select>
          </label>
        </div>
      }
      confirmLabel="Save Assignment"
      busyLabel="Saving..."
      busy={saving}
      tone="primary"
      confirmDisabled={!workDate || !installerId}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}

export function InstallerPayStatusConfirmModal({
  action,
  review,
  saving,
  amountInputs,
  suggestedPayByJobId,
  onRepairClick,
  onCancel,
  onConfirm,
}: {
  action: NonNullable<PayStatusConfirmAction>;
  review: InstallerPayConfirmReview;
  saving: boolean;
  amountInputs: Record<string, string>;
  suggestedPayByJobId: Map<string, InstallerPaySuggestion>;
  onRepairClick: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const isWeeklySubmit = action.mode === "weekly-submit";

  return (
    <OperationalDrilldownModal
      eyebrow="Installer Pay"
      title={isWeeklySubmit ? "Export Weekly Bill" : `${getInstallerPayStatusLabel(action.status)} Installer Pay`}
      body={
        <div className="space-y-4">
          <p>
            {isWeeklySubmit
              ? `Export ${action.installerName}'s reviewed weekly bill to installer financials?`
              : `Save this installer bill row as ${getInstallerPayStatusLabel(action.status)}?`}
          </p>

          <div className="grid gap-2 sm:grid-cols-3">
            <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Rows
              </div>
              <div className="mt-1 text-sm font-semibold text-[var(--ink-strong)]">{review.jobs.length}</div>
            </div>
            <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Installers
              </div>
              <div className="mt-1 text-sm font-semibold text-[var(--ink-strong)]">{review.installerCount}</div>
            </div>
            <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Amount
              </div>
              <div className="mt-1 text-sm font-semibold text-[var(--ink-strong)]">
                {formatMoney(review.amountTotal)}
              </div>
            </div>
          </div>

          <div className="max-h-40 overflow-auto border border-[var(--line-soft)]">
            {review.jobs.slice(0, 8).map((job) => {
              const reviewAmount = getInstallerPayReviewAmount(job, amountInputs, suggestedPayByJobId);
              const repairItems = getInstallerPayRepairItems(job, formatAmountInput(reviewAmount));

              return (
                <div key={job.id} className="border-b border-[var(--line-soft)] px-3 py-2 text-sm last:border-b-0">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-semibold text-[var(--ink-strong)]">
                      {getInstallerPayWorkOrderNumber(job)}
                    </span>
                    <span className="truncate text-[var(--ink-soft)]">{getCustomerName(job)}</span>
                    <span className="text-[var(--ink-muted)]">{formatCompactDate(getPayDate(job))}</span>
                  </div>
                  {repairItems.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {repairItems.map((item) => (
                        <InlineRepairLink key={`${job.id}:${item.label}`} href={item.href} onClick={onRepairClick}>
                          {item.label}
                        </InlineRepairLink>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
            {review.jobs.length > 8 ? (
              <div className="px-3 py-2 text-sm text-[var(--ink-muted)]">
                {review.jobs.length - 8} more row(s)
              </div>
            ) : null}
          </div>

          {review.blockers.length > 0 ? (
            <div className="border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <div className="font-semibold text-red-900">Required Before Saving</div>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {review.blockers.map((blocker) => (
                  <li key={blocker}>{blocker}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {review.warnings.length > 0 ? (
            <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3 text-sm text-[var(--ink-soft)]">
              <div className="font-semibold">Check Before Confirming</div>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {review.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      }
      confirmLabel={isWeeklySubmit ? "Export Bill" : getInstallerPayStatusLabel(action.status)}
      busyLabel="Saving..."
      busy={saving}
      tone="primary"
      confirmDisabled={review.blockers.length > 0}
      confirmDisabledReason={
        review.blockers.length > 0 ? "Finish the required items above before saving installer pay." : undefined
      }
      onCancel={onCancel}
      onConfirm={() => {
        if (review.blockers.length > 0) return;
        onConfirm();
      }}
    />
  );
}
