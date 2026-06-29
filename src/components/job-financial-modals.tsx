"use client";

import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import { getJobInvoiceBalanceAfterSave, type JobInvoiceMode } from "@/lib/job-financial-invoices";
import { formatMoney } from "@/lib/optional-data";

const jobFinancialControlClassName =
  "mt-1 w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm text-[var(--ink-strong)] outline-none focus:border-[var(--line-strong)]";

type JobInvoiceAdjustmentModalProps = {
  canWork: boolean;
  confirmed: boolean;
  date: string;
  description: string;
  dueDate: string;
  editingInvoiceId: string;
  hasCustomer: boolean;
  invoiceNumber: string;
  invoiceMode: JobInvoiceMode;
  paid: string;
  saving: boolean;
  status: string;
  total: string;
  onClose: () => void;
  onConfirm: () => void;
  onConfirmedChange: (value: boolean) => void;
  onDateChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onDueDateChange: (value: string) => void;
  onInvoiceNumberChange: (value: string) => void;
  onPaidChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onTotalChange: (value: string) => void;
};

export function JobInvoiceAdjustmentModal({
  canWork,
  confirmed,
  date,
  description,
  dueDate,
  editingInvoiceId,
  hasCustomer,
  invoiceNumber,
  invoiceMode,
  paid,
  saving,
  status,
  total,
  onClose,
  onConfirm,
  onConfirmedChange,
  onDateChange,
  onDescriptionChange,
  onDueDateChange,
  onInvoiceNumberChange,
  onPaidChange,
  onStatusChange,
  onTotalChange,
}: JobInvoiceAdjustmentModalProps) {
  const balanceAfterSave = getJobInvoiceBalanceAfterSave({ paid, total });
  const isExtraCharge = invoiceMode === "extra_charge";
  const modalTitle = isExtraCharge
    ? editingInvoiceId
      ? "Edit Extra Charge"
      : "Add Extra Charge"
    : editingInvoiceId
      ? "Edit Invoice"
      : "Create Invoice";
  const missingExtraChargeDescription = isExtraCharge && !description.trim();
  const confirmDisabled = !canWork || !hasCustomer || !confirmed || missingExtraChargeDescription;
  const confirmDisabledReason = missingExtraChargeDescription
    ? "Enter a short description for the extra charge."
    : !confirmed
      ? "Confirm before saving."
      : undefined;

  return (
    <OperationalDrilldownModal
      eyebrow="Job Financials"
      title={modalTitle}
      body={
        <div className="space-y-4">
          <div className="border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
            {isExtraCharge
              ? "This creates a separate job-linked invoice for additional charges. It adds to the job balance without replacing the original invoice."
              : "This updates the primary job-linked invoice used by the Job Value box and customer balance rollup. Xero-imported invoices are not overwritten here."}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                {isExtraCharge ? "Extra Charge Invoice #" : "Invoice #"}
              </span>
              <input
                value={invoiceNumber}
                onChange={(event) => onInvoiceNumberChange(event.target.value)}
                className={jobFinancialControlClassName}
                placeholder="Invoice number"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">Date</span>
              <input
                type="date"
                value={date}
                onChange={(event) => onDateChange(event.target.value)}
                className={jobFinancialControlClassName}
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">Due Date</span>
              <input
                type="date"
                value={dueDate}
                onChange={(event) => onDueDateChange(event.target.value)}
                className={jobFinancialControlClassName}
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">Total</span>
              <input
                type="text"
                inputMode="decimal"
                value={total}
                onChange={(event) => onTotalChange(event.target.value)}
                className={jobFinancialControlClassName}
                placeholder="0.00"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">Paid</span>
              <input
                type="text"
                inputMode="decimal"
                value={paid}
                onChange={(event) => onPaidChange(event.target.value)}
                className={jobFinancialControlClassName}
                placeholder="0.00"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">Status</span>
              <select
                value={status}
                onChange={(event) => onStatusChange(event.target.value)}
                className={jobFinancialControlClassName}
              >
                <option value="Awaiting Payment">Awaiting Payment</option>
                <option value="Partially Paid">Partially Paid</option>
                <option value="Paid">Paid</option>
              </select>
            </label>
          </div>
          {isExtraCharge ? (
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Charge Description
              </span>
              <textarea
                value={description}
                onChange={(event) => onDescriptionChange(event.target.value)}
                className={`${jobFinancialControlClassName} min-h-20 resize-y`}
                placeholder="Short customer-facing description"
              />
            </label>
          ) : null}
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-stretch">
            <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm">
              Balance after save: <span className="font-semibold text-[var(--ink-strong)]">{formatMoney(balanceAfterSave)}</span>
            </div>
            <label className="flex items-center gap-2 border border-[var(--line-soft)] bg-white px-3 py-2 text-sm text-[var(--ink-soft)]">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => onConfirmedChange(event.target.checked)}
              />
              <span>{isExtraCharge ? "Confirm charge" : "Confirm invoice"}</span>
            </label>
          </div>
        </div>
      }
      confirmLabel={isExtraCharge ? "Save Charge" : "Save Invoice"}
      busyLabel="Saving..."
      busy={saving}
      tone="primary"
      confirmDisabled={confirmDisabled}
      confirmDisabledReason={confirmDisabledReason}
      onCancel={onClose}
      onConfirm={onConfirm}
    />
  );
}
