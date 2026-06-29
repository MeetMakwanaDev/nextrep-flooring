"use client";

import Link from "next/link";
import { InstallerPayReviewTable } from "@/components/installer-pay-review-table";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import {
  INSTALLER_PAY_STATUS,
  formatWeekEndingReference,
  type InstallerPayJobStatus,
} from "@/lib/installer-pay";
import { cleanDisplayValue } from "@/lib/job-workflow";
import { getOperationalInstallerId } from "@/lib/operational-workspace";
import { formatMoney } from "@/lib/optional-data";
import {
  getInstallerPayReviewAmount,
  getPayDate,
  getStatusRecord,
  hasInstallerPayLineNotes,
  isInstallerPayAmountOverride,
  isInstallerPayReviewed,
  normalizeStatus,
  type InstallerGroup,
  type InstallerGroupReviewSummary,
  type InstallerPayLineNoteInputs,
  type InstallerPaySuggestion,
  type PayJob,
} from "@/lib/installer-pay-page-helpers";

export function InstallerPayGroupModal({
  group,
  groupSummary,
  periodEnd,
  canWork,
  saving,
  statusesByJobId,
  statusInputs,
  amountInputs,
  lineNoteInputs,
  noteInputs,
  rowSaveMessages,
  suggestedPayByJobId,
  onClose,
  onStatusChange,
  onAmountChange,
  onLineNoteChange,
  onNoteChange,
  onSave,
  onAssignInstaller,
  onSubmitWeek,
  onPrint,
}: {
  group: InstallerGroup;
  groupSummary?: InstallerGroupReviewSummary | null;
  periodEnd: string;
  canWork: boolean;
  saving: boolean;
  statusesByJobId: Map<string, InstallerPayJobStatus>;
  statusInputs: Record<string, string>;
  amountInputs: Record<string, string>;
  lineNoteInputs: InstallerPayLineNoteInputs;
  noteInputs: Record<string, string>;
  rowSaveMessages: Record<string, string>;
  suggestedPayByJobId: Map<string, InstallerPaySuggestion>;
  onClose: () => void;
  onStatusChange: (jobId: string, value: string) => void;
  onAmountChange: (jobId: string, value: string) => void;
  onLineNoteChange: (jobId: string, lineId: string, value: string) => void;
  onNoteChange: (jobId: string, value: string) => void;
  onSave: (job: PayJob) => void;
  onAssignInstaller: (job: PayJob) => void;
  onSubmitWeek: () => void;
  onPrint: () => void;
}) {
  const allJobsExported =
    group.jobs.length > 0 &&
    group.jobs.every(
      (job) => normalizeStatus(getStatusRecord(statusesByJobId, job.id)?.status) === INSTALLER_PAY_STATUS.EXPORTED
    );

  return (
    <OperationalDrilldownModal
      eyebrow={formatWeekEndingReference(periodEnd)}
      title={group.installerName}
      subtitle={
        <span className="flex flex-wrap gap-x-3 gap-y-1">
          <span>
            {group.jobs.length} job{group.jobs.length === 1 ? "" : "s"}
          </span>
          {allJobsExported ? (
            <span>{group.jobs.length}/{group.jobs.length} exported</span>
          ) : (
            <span>{groupSummary?.reviewedJobs ?? 0}/{groupSummary?.reviewableJobs ?? 0} reviewed</span>
          )}
          <span>{formatMoney(groupSummary?.amountTotal ?? 0)}</span>
          {(groupSummary?.needsRateJobs ?? 0) > 0 ? (
            <span className="font-semibold text-[var(--ink-soft)]">
              {groupSummary?.needsRateJobs} rate check
            </span>
          ) : null}
        </span>
      }
      onClose={onClose}
      maxWidthClassName="max-w-7xl"
      bodyClassName="p-4"
    >
      <InstallerPayGroup
        key={group.key}
        group={group}
        canWork={canWork}
        saving={saving}
        statusesByJobId={statusesByJobId}
        statusInputs={statusInputs}
        amountInputs={amountInputs}
        lineNoteInputs={lineNoteInputs}
        noteInputs={noteInputs}
        rowSaveMessages={rowSaveMessages}
        suggestedPayByJobId={suggestedPayByJobId}
        onStatusChange={onStatusChange}
        onAmountChange={onAmountChange}
        onLineNoteChange={onLineNoteChange}
        onNoteChange={onNoteChange}
        onSave={onSave}
        onAssignInstaller={onAssignInstaller}
        onSubmitWeek={onSubmitWeek}
        onPrint={onPrint}
      />
    </OperationalDrilldownModal>
  );
}

export function InstallerPayGroup({
  group,
  canWork,
  saving,
  statusesByJobId,
  statusInputs,
  amountInputs,
  lineNoteInputs,
  noteInputs,
  rowSaveMessages,
  suggestedPayByJobId,
  onStatusChange,
  onAmountChange,
  onLineNoteChange,
  onNoteChange,
  onSave,
  onAssignInstaller,
  onSubmitWeek,
  onPrint,
}: {
  group: InstallerGroup;
  canWork: boolean;
  saving: boolean;
  statusesByJobId: Map<string, InstallerPayJobStatus>;
  statusInputs: Record<string, string>;
  amountInputs: Record<string, string>;
  lineNoteInputs: InstallerPayLineNoteInputs;
  noteInputs: Record<string, string>;
  rowSaveMessages: Record<string, string>;
  suggestedPayByJobId: Map<string, InstallerPaySuggestion>;
  onStatusChange: (jobId: string, value: string) => void;
  onAmountChange: (jobId: string, value: string) => void;
  onLineNoteChange: (jobId: string, lineId: string, value: string) => void;
  onNoteChange: (jobId: string, value: string) => void;
  onSave: (job: PayJob) => void;
  onAssignInstaller: (job: PayJob) => void;
  onSubmitWeek: () => void;
  onPrint: () => void;
}) {
  const groupTotal = group.jobs.reduce((total, job) => {
    const amount = getInstallerPayReviewAmount(job, amountInputs, suggestedPayByJobId);
    return amount !== null && !Number.isNaN(amount) ? total + amount : total;
  }, 0);
  const submitJobs = group.jobs.filter((job) => {
    const savedStatus = normalizeStatus(getStatusRecord(statusesByJobId, job.id)?.status);
    return savedStatus !== INSTALLER_PAY_STATUS.EXPORTED;
  });
  const exportedCount = group.jobs.filter((job) => {
    const savedStatus = normalizeStatus(getStatusRecord(statusesByJobId, job.id)?.status);
    return savedStatus === INSTALLER_PAY_STATUS.EXPORTED;
  }).length;
  const allJobsExported = group.jobs.length > 0 && exportedCount === group.jobs.length;
  const reviewedCount = submitJobs.filter((job) => {
    const currentStatus =
      statusInputs[job.id] || getStatusRecord(statusesByJobId, job.id)?.status || INSTALLER_PAY_STATUS.DRAFT;
    return isInstallerPayReviewed(currentStatus);
  }).length;
  const missingAmountCount = submitJobs.filter((job) => {
    const amount = getInstallerPayReviewAmount(job, amountInputs, suggestedPayByJobId);
    return amount === null || Number.isNaN(amount);
  }).length;
  const missingCustomNoteCount = submitJobs.filter((job) => {
    const suggestion = suggestedPayByJobId.get(job.id);
    return (
      ((suggestion?.amount === null || suggestion?.amount === undefined) ||
        isInstallerPayAmountOverride(job, amountInputs, suggestedPayByJobId)) &&
      !cleanDisplayValue(noteInputs[job.id]) &&
      !hasInstallerPayLineNotes(lineNoteInputs, job.id)
    );
  }).length;
  const canSubmitWeek =
    Boolean(group.installerId) &&
    submitJobs.length > 0 &&
    reviewedCount === submitJobs.length &&
    missingAmountCount === 0 &&
    missingCustomNoteCount === 0;
  const reviewHint = !group.installerId
    ? "Assign installers first."
    : allJobsExported
      ? "Exported weekly bill."
      : canSubmitWeek
        ? "Ready to export."
        : `${reviewedCount}/${submitJobs.length} reviewed.`;

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
          <span className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-2.5 py-1.5">
            {group.jobs.length} job{group.jobs.length === 1 ? "" : "s"}
          </span>
          <span className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-2.5 py-1.5">
            {allJobsExported ? `Exported ${exportedCount}/${group.jobs.length}` : `Reviewed ${reviewedCount}/${submitJobs.length}`}
          </span>
          <span className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-2.5 py-1.5">
            Missing {missingAmountCount}
          </span>
          {missingCustomNoteCount > 0 ? (
            <span className="border border-slate-300 bg-white px-2.5 py-1.5 text-[var(--ink-soft)]">
              Adjustment Notes {missingCustomNoteCount}
            </span>
          ) : null}
          <span className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-2.5 py-1.5">
            Total {formatMoney(groupTotal)}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {group.installerId ? (
            <Link
              href={`/installers/${group.installerId}`}
              className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-medium text-[var(--ink-soft)]"
            >
              Profile
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                const firstUnassigned = group.jobs.find(
                  (job) => !getOperationalInstallerId(job, getPayDate(job) || undefined)
                );
                if (firstUnassigned) onAssignInstaller(firstUnassigned);
              }}
              className="border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)] hover:border-[var(--line-strong)]"
            >
              Assign installers first
            </button>
          )}
          <button
            type="button"
            onClick={onPrint}
            className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)]"
          >
            Preview Bill
          </button>
          <button
            type="button"
            onClick={onSubmitWeek}
            disabled={!canWork || saving || !canSubmitWeek}
            className="border border-slate-700/25 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-45"
            title={
              allJobsExported
                ? "This weekly bill has already been exported."
                : canSubmitWeek
                  ? "Export reviewed rows to installer financials"
                  : "Every row needs review, valid pay, and an adjustment note only when pay differs from the rate book or has no rate match."
            }
          >
            {allJobsExported ? "Exported" : "Export Weekly Bill"}
          </button>
        </div>
      </div>

      <div
        className={`border px-3 py-2 text-sm ${
          canSubmitWeek
            ? "border-slate-700/25 bg-slate-50 text-slate-900"
            : "border-[var(--line-soft)] bg-[var(--panel-alt)] text-[var(--ink-soft)]"
        }`}
      >
        <span className="font-semibold">{canSubmitWeek ? "Ready for weekly bill." : reviewHint}</span>
      </div>

      <InstallerPayReviewTable
        group={group}
        canWork={canWork}
        saving={saving}
        statusesByJobId={statusesByJobId}
        statusInputs={statusInputs}
        amountInputs={amountInputs}
        lineNoteInputs={lineNoteInputs}
        noteInputs={noteInputs}
        rowSaveMessages={rowSaveMessages}
        suggestedPayByJobId={suggestedPayByJobId}
        onStatusChange={onStatusChange}
        onAmountChange={onAmountChange}
        onLineNoteChange={onLineNoteChange}
        onNoteChange={onNoteChange}
        onSave={onSave}
        onAssignInstaller={onAssignInstaller}
      />
    </section>
  );
}
