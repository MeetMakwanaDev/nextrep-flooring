"use client";

import Link from "next/link";
import InlineRepairLink from "@/components/inline-repair-link";
import {
  INSTALLER_PAY_STATUS,
  getInstallerPayStatusClass,
  getInstallerPayStatusLabel,
  type InstallerPayJobStatus,
} from "@/lib/installer-pay";
import { formatDateLabel, formatMoney } from "@/lib/optional-data";
import {
  formatAmountInput,
  formatCompactDate,
  getCustomerLocation,
  getCustomerName,
  getInstallerPayAdjustmentAmount,
  getInstallerPayLineAmountText,
  getInstallerPayLineNote,
  getInstallerPayLineRateText,
  getInstallerPayJobNumberLabel,
  getInstallerPayMaterialSummary,
  getInstallerPayMaterialContextLines,
  getInstallerPayQuantitySummary,
  getInstallerPayRepairItems,
  getInstallerPayReviewAmount,
  getInstallerPayWorkOrderNumber,
  getInstallerPayWorkScopeLines,
  getPayDate,
  getStatusRecord,
  isInstallerPayAmountOverride,
  isInstallerPayReviewed,
  normalizeStatus,
  type InstallerGroup,
  type InstallerPayLineNoteInputs,
  type InstallerPaySuggestion,
  type PayJob,
} from "@/lib/installer-pay-page-helpers";

export function InstallerPayReviewTable({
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
}) {
  return (
    <div className="table-wrap mt-5">
      <table className="ops-table">
        <thead>
          <tr>
            <th>PO / Job</th>
            <th>Pay Lines</th>
            <th>Review</th>
            <th>Pay</th>
            <th>Bill Note</th>
            <th>Save</th>
          </tr>
        </thead>
        <tbody>
          {group.jobs.map((job) => {
            const savedStatus = getStatusRecord(statusesByJobId, job.id);
            const currentStatus = statusInputs[job.id] || savedStatus?.status || INSTALLER_PAY_STATUS.DRAFT;
            const normalizedStatus = normalizeStatus(currentStatus);
            const isExportedRow = normalizedStatus === INSTALLER_PAY_STATUS.EXPORTED;
            const payDate = getPayDate(job);
            const customerLocation = getCustomerLocation(job);
            const materialSummary = getInstallerPayMaterialSummary(job);
            const quantitySummary = getInstallerPayQuantitySummary(job);
            const workScopeLines = getInstallerPayWorkScopeLines(job);
            const materialContextLines = getInstallerPayMaterialContextLines(job, materialSummary, quantitySummary);
            const suggestion = suggestedPayByJobId.get(job.id);
            const reviewAmount = getInstallerPayReviewAmount(job, amountInputs, suggestedPayByJobId);
            const adjustmentAmount = getInstallerPayAdjustmentAmount(job, amountInputs, suggestedPayByJobId);
            const reviewNoteNeeded =
              !isExportedRow &&
              ((suggestion?.amount === null || suggestion?.amount === undefined) ||
                isInstallerPayAmountOverride(job, amountInputs, suggestedPayByJobId));
            const repairItems = isExportedRow
              ? []
              : getInstallerPayRepairItems(job, formatAmountInput(reviewAmount));
            const reviewStamp = savedStatus?.exported_at
              ? `Exported ${formatDateLabel(savedStatus.exported_at)}`
              : savedStatus?.approved_at
                ? `Approved ${formatDateLabel(savedStatus.approved_at)}`
                : "--";
            const saveMessage = rowSaveMessages[job.id];
            const saveMessageNeedsWork =
              saveMessage?.toLowerCase().includes("failed") || saveMessage?.toLowerCase().startsWith("needs");

            return (
              <tr key={job.id}>
                <td>
                  <Link
                    href={`/jobs/${job.id}`}
                    className="font-semibold text-[var(--ink-strong)] underline-offset-2 hover:underline"
                  >
                    {getCustomerName(job)}
                  </Link>
                  <div className="mt-0.5 text-xs font-semibold text-[var(--ink-muted)]">
                    {[getInstallerPayJobNumberLabel(job), getInstallerPayWorkOrderNumber(job)]
                      .filter(Boolean)
                      .join(" / ")}
                  </div>
                  <div className="mt-1 max-w-[260px] text-xs leading-4 text-[var(--ink-muted)]">
                    {customerLocation !== "--" ? (
                      customerLocation
                    ) : (
                      <InlineRepairLink href={`/jobs/${job.id}?tab=overview&focus=install_address`}>
                        Set job address
                      </InlineRepairLink>
                    )}
                  </div>
                  <div className="mt-1 text-xs text-[var(--ink-muted)]">
                    {payDate ? (
                      formatCompactDate(payDate)
                    ) : (
                      <InlineRepairLink href={`/jobs/${job.id}?tab=schedule&focus=install_date`}>
                        Set date
                      </InlineRepairLink>
                    )}
                    {reviewStamp !== "--" ? ` / ${reviewStamp}` : ""}
                  </div>
                </td>
                <td>
                  {suggestion?.payLines.length ? (
                    <div className="max-w-[460px] space-y-1.5 text-sm text-[var(--ink-strong)]">
                      {suggestion.payLines.map((line) => {
                        const payLineNote = getInstallerPayLineNote(lineNoteInputs, job.id, line.id);
                        return (
                        <div
                          key={`${job.id}:pay-line:${line.id}`}
                          className="border-b border-[var(--line-soft)] pb-1.5 last:border-b-0 last:pb-0"
                        >
                          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                            <div className="min-w-0">
                              <div className="truncate font-medium" title={line.label}>
                                {line.label}
                              </div>
                              <div className="text-[11px] text-[var(--ink-muted)]">
                                {[line.quantityLabel, getInstallerPayLineRateText(line)].filter(Boolean).join(" @ ")}
                                {line.minimumApplied ? " / minimum" : ""}
                              </div>
                            </div>
                            <div className="whitespace-nowrap text-right font-semibold">
                              {getInstallerPayLineAmountText(line)}
                            </div>
                          </div>
                          <input
                            value={payLineNote}
                            onChange={(event) => onLineNoteChange(job.id, line.id, event.target.value)}
                            disabled={!canWork || isExportedRow}
                            placeholder="Pay note"
                            className="mt-1 h-7 w-full border border-[var(--line-soft)] px-2 text-xs text-[var(--ink-soft)] disabled:opacity-60"
                            aria-label={`Pay note for ${line.label}`}
                          />
                        </div>
                        );
                      })}
                      {adjustmentAmount !== null ? (
                        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-t border-[var(--line-soft)] pt-1">
                          <div>
                            <div className="font-medium text-[var(--ink-soft)]">Reviewed pay adjustment</div>
                            <div className="text-[11px] text-[var(--ink-muted)]">
                              {adjustmentAmount > 0 ? "Added to reviewed total" : "Deducted from reviewed total"}
                            </div>
                          </div>
                          <div className="whitespace-nowrap text-right font-semibold text-[var(--ink-strong)]">
                            {formatMoney(adjustmentAmount)}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : workScopeLines.length > 0 ? (
                    <div className="max-w-[360px] space-y-0.5 text-sm leading-5 text-[var(--ink-strong)]">
                      {workScopeLines.slice(0, 3).map((line, index) => (
                        <div key={`${job.id}:work-scope:${index}`} className="truncate" title={line}>
                          {workScopeLines.length === 1 ? "" : `${index + 1}. `}
                          {line}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <InlineRepairLink href={`/jobs/${job.id}?tab=materials&focus=scope_lines`}>
                      Add work scope
                    </InlineRepairLink>
                  )}
                  {suggestion?.payLines.length ? null : (
                    <div className="mt-1 max-w-[360px] text-[11px] leading-4 text-[var(--ink-muted)]">
                      {materialContextLines.length > 0 ? (
                        <>Material: {materialContextLines.slice(0, 2).join(" / ")}</>
                      ) : (
                        <InlineRepairLink href={`/jobs/${job.id}?tab=materials&focus=scope_lines`}>
                          Add material context
                        </InlineRepairLink>
                      )}
                    </div>
                  )}
                </td>
                <td>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                    <input
                      type="checkbox"
                      checked={isInstallerPayReviewed(normalizedStatus)}
                      disabled={!canWork || normalizedStatus === INSTALLER_PAY_STATUS.EXPORTED}
                      onChange={(event) =>
                        onStatusChange(
                          job.id,
                          event.target.checked ? INSTALLER_PAY_STATUS.READY : INSTALLER_PAY_STATUS.DRAFT
                        )
                      }
                      aria-label={`Mark ${getInstallerPayWorkOrderNumber(job)} reviewed`}
                    />
                    Reviewed
                  </label>
                  <div className={`mt-2 inline-flex px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] ${getInstallerPayStatusClass(normalizedStatus)}`}>
                    {getInstallerPayStatusLabel(normalizedStatus)}
                  </div>
                  {repairItems.length > 0 ? (
                    <div className="mt-2 flex max-w-[210px] flex-wrap gap-1.5">
                      {repairItems.map((item) =>
                        item.label === "Assign installer" ? (
                          <button
                            key={`${job.id}:${item.label}`}
                            type="button"
                            onClick={() => onAssignInstaller(job)}
                            className="border border-[var(--line-soft)] bg-white px-2 py-1 text-[11px] font-semibold text-[var(--ink-soft)] hover:border-[var(--line-strong)]"
                          >
                            Add installer
                          </button>
                        ) : (
                          <InlineRepairLink key={`${job.id}:${item.label}`} href={item.href}>
                            {item.label}
                          </InlineRepairLink>
                        )
                      )}
                    </div>
                  ) : null}
                </td>
                <td>
                  <div>
                    <input
                      id={`installer-pay-amount-${job.id}`}
                      value={amountInputs[job.id] || ""}
                      onChange={(event) => onAmountChange(job.id, event.target.value)}
                      disabled={!canWork || isExportedRow}
                      inputMode="decimal"
                      placeholder={suggestion?.amount !== null && suggestion?.amount !== undefined ? "Pay" : "Custom"}
                      className="w-24 border border-slate-300 px-3 py-2 text-sm font-semibold text-[var(--ink-strong)] disabled:opacity-60"
                    />
                    <div className="mt-1 max-w-[13rem] text-[11px] leading-4 text-[var(--ink-muted)]">
                      {suggestion?.amount !== null && suggestion?.amount !== undefined ? (
                        <>
                          <span className="block">Rate book {formatMoney(suggestion.amount)}</span>
                          {!isExportedRow && isInstallerPayAmountOverride(job, amountInputs, suggestedPayByJobId) ? (
                            <span className="block font-semibold text-[#8a4f0f]">Adjustment note required.</span>
                          ) : null}
                        </>
                      ) : (
                        !isExportedRow ? (
                          <span className="block font-semibold text-[#8a4f0f]">No rate match. Enter pay with a note.</span>
                        ) : null
                      )}
                      {!isExportedRow && suggestion?.missingLines.length ? (
                        <span
                          className="block font-semibold text-[#8a4f0f]"
                          title={suggestion.missingLines.join("; ")}
                        >
                          Rate check: {suggestion.missingLines.length}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </td>
                <td>
                  {reviewNoteNeeded || noteInputs[job.id] ? (
                    <input
                      value={noteInputs[job.id] || ""}
                      onChange={(event) => onNoteChange(job.id, event.target.value)}
                      disabled={!canWork || isExportedRow}
                      placeholder={reviewNoteNeeded ? "Pay adjustment note" : "Saved note"}
                      className="min-w-[170px] border border-[var(--line-soft)] px-3 py-2 text-sm disabled:opacity-60"
                    />
                  ) : (
                    <span className="text-xs text-[var(--ink-muted)]">No adjustment</span>
                  )}
                </td>
                <td>
                  <button
                    type="button"
                    onClick={() => onSave(job)}
                    disabled={!canWork || saving || isExportedRow}
                    className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] disabled:opacity-45"
                  >
                    {isExportedRow ? "Saved" : isInstallerPayReviewed(normalizedStatus) ? "Save Review" : "Save"}
                  </button>
                  {saveMessage ? (
                    <div
                      className={`mt-1 max-w-[8.5rem] text-[11px] font-semibold leading-4 ${
                        saveMessageNeedsWork ? "text-[#8a4f0f]" : "text-[#2f6b4f]"
                      }`}
                    >
                      {saveMessage}
                    </div>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
