"use client";

import type { FormEvent } from "react";
import { EmptyPanel } from "@/components/feedback-state";
import { FinancialField as Field, SignalChip } from "@/components/financials-page-ui";
import { formatDateLabel, formatMoney } from "@/lib/optional-data";
import {
  INVOICE_STATUS_OPTIONS,
  type FinancialRow,
  type ManualBalanceAdjustmentMode,
  type ManualBalanceHistoryRow,
  cleanDisplayValue,
  getManualBalanceOptionLabel,
} from "@/lib/financials-page-helpers";

const financialModalControlClassName =
  "w-full border border-[var(--line-soft)] bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--line-strong)] disabled:bg-[var(--panel-alt)]";

const financialModalMutedControlClassName =
  "w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2.5 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white disabled:opacity-60";

type FinancialManualBalanceModalProps = {
  amountPaid: string;
  balanceDue: string;
  canWork: boolean;
  invoiceStatus: string;
  invoiceTotal: string;
  manualAdjustmentAmount: string;
  manualAdjustmentMode: ManualBalanceAdjustmentMode;
  manualBalanceEditing: boolean;
  manualBalanceHistoryRows: ManualBalanceHistoryRow[];
  manualBalanceOptions: FinancialRow[];
  manualBalanceRowsLoading: boolean;
  manualAdjustmentNote: string;
  saving: boolean;
  selectedFinancialId: string;
  selectedManualBalanceContext: string;
  selectedManualBalanceCustomerName: string;
  selectedManualBalanceRow: FinancialRow | null;
  xeroInvoiceId: string;
  onAmountPaidChange: (value: string) => void;
  onApplyManualAdjustment: (mode: ManualBalanceAdjustmentMode, amountValue: string) => void;
  onBalanceDueChange: (value: string) => void;
  onCancelEdit: () => void;
  onClose: () => void;
  onInvoiceStatusChange: (value: string) => void;
  onInvoiceTotalChange: (value: string) => void;
  onManualAdjustmentNoteChange: (value: string) => void;
  onSelectFinancialId: (financialId: string) => void;
  onStartEdit: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onXeroInvoiceIdChange: (value: string) => void;
};

export function FinancialManualBalanceModal({
  amountPaid,
  balanceDue,
  canWork,
  invoiceStatus,
  invoiceTotal,
  manualAdjustmentAmount,
  manualAdjustmentMode,
  manualBalanceEditing,
  manualBalanceHistoryRows,
  manualBalanceOptions,
  manualBalanceRowsLoading,
  manualAdjustmentNote,
  saving,
  selectedFinancialId,
  selectedManualBalanceContext,
  selectedManualBalanceCustomerName,
  selectedManualBalanceRow,
  xeroInvoiceId,
  onAmountPaidChange,
  onApplyManualAdjustment,
  onBalanceDueChange,
  onCancelEdit,
  onClose,
  onInvoiceStatusChange,
  onInvoiceTotalChange,
  onManualAdjustmentNoteChange,
  onSelectFinancialId,
  onStartEdit,
  onSubmit,
  onXeroInvoiceIdChange,
}: FinancialManualBalanceModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 py-8">
      <form
        onSubmit={onSubmit}
        className="max-h-[90vh] w-full max-w-5xl overflow-y-auto border border-[var(--line-soft)] bg-white p-4 shadow-[0_18px_55px_rgba(15,23,42,0.2)]"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Balance Adjustment
            </div>
            <h3 className="mt-1.5 text-xl font-semibold tracking-tight text-[var(--ink-strong)]">
              {selectedManualBalanceRow ? selectedManualBalanceCustomerName : "Choose a balance"}
            </h3>
            {selectedManualBalanceRow ? (
              <p className="mt-1.5 max-w-2xl text-sm leading-5 text-[var(--ink-muted)]">
                {selectedManualBalanceContext}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2 sm:justify-end">
            {selectedManualBalanceRow && !manualBalanceEditing ? (
              <button
                type="button"
                onClick={onStartEdit}
                disabled={!canWork || saving}
                className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                Edit
              </button>
            ) : null}
            {manualBalanceEditing ? (
              <button
                type="button"
                onClick={onCancelEdit}
                disabled={saving}
                className="border border-[var(--line-soft)] bg-white px-4 py-2 text-sm font-semibold text-[var(--ink-soft)] disabled:opacity-50"
              >
                Cancel Edit
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-2 text-sm font-semibold text-[var(--ink-soft)] disabled:opacity-50"
            >
              Close
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-4">
            <Field label="Open Balance">
              <select
                value={selectedFinancialId}
                onChange={(event) => onSelectFinancialId(event.target.value)}
                disabled={!canWork || saving || manualBalanceRowsLoading || manualBalanceEditing}
                className={financialModalMutedControlClassName}
                required
              >
                <option value="">
                  {manualBalanceRowsLoading ? "Loading open balances..." : "Select open balance"}
                </option>
                {manualBalanceOptions.map((row) => (
                  <option key={row.id} value={row.id}>
                    {getManualBalanceOptionLabel(row)}
                  </option>
                ))}
              </select>
            </Field>

            {selectedManualBalanceRow ? (
              <div className="grid gap-3 border border-[var(--line-soft)] bg-[var(--panel-alt)] p-4 md:grid-cols-4">
                <SignalChip label="Current due" value={formatMoney(selectedManualBalanceRow.balance_due)} />
                <SignalChip label="Invoice total" value={formatMoney(selectedManualBalanceRow.invoice_total)} />
                <SignalChip label="Paid" value={formatMoney(selectedManualBalanceRow.amount_paid)} />
                <SignalChip label="Status" value={cleanDisplayValue(selectedManualBalanceRow.invoice_status) || "--"} />
              </div>
            ) : (
              <EmptyPanel label="Select an open balance." />
            )}

            <fieldset disabled={!canWork || saving || !selectedManualBalanceRow} className="disabled:opacity-60">
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Adjustment Type">
                  <select
                    value={manualAdjustmentMode}
                    onChange={(event) =>
                      onApplyManualAdjustment(event.target.value as ManualBalanceAdjustmentMode, manualAdjustmentAmount)
                    }
                    disabled={!manualBalanceEditing}
                    className={financialModalControlClassName}
                  >
                    <option value="direct">Direct edit</option>
                    <option value="increase">Increase balance / additional charge</option>
                    <option value="decrease">Decrease balance / credit or discount</option>
                  </select>
                </Field>
                <Field label="Increase / Decrease Amount">
                  <input
                    value={manualAdjustmentAmount}
                    onChange={(event) => onApplyManualAdjustment(manualAdjustmentMode, event.target.value)}
                    inputMode="decimal"
                    placeholder={manualAdjustmentMode === "direct" ? "Not used for direct edit" : "0.00"}
                    disabled={!manualBalanceEditing || manualAdjustmentMode === "direct"}
                    className={financialModalControlClassName}
                  />
                </Field>
                <Field label="Invoice Total">
                  <input
                    value={invoiceTotal}
                    onChange={(event) => onInvoiceTotalChange(event.target.value)}
                    inputMode="decimal"
                    disabled={!manualBalanceEditing}
                    className={financialModalControlClassName}
                  />
                </Field>
                <Field label="Amount Paid">
                  <input
                    value={amountPaid}
                    onChange={(event) => onAmountPaidChange(event.target.value)}
                    inputMode="decimal"
                    disabled={!manualBalanceEditing}
                    className={financialModalControlClassName}
                  />
                </Field>
                <Field label="Balance Due">
                  <input
                    value={balanceDue}
                    onChange={(event) => onBalanceDueChange(event.target.value)}
                    inputMode="decimal"
                    disabled={!manualBalanceEditing}
                    className={financialModalControlClassName}
                  />
                </Field>
                <Field label="Invoice Status">
                  <select
                    value={invoiceStatus}
                    onChange={(event) => onInvoiceStatusChange(event.target.value)}
                    disabled={!manualBalanceEditing}
                    className={financialModalControlClassName}
                  >
                    {INVOICE_STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Reference / Invoice ID">
                  <input
                    value={xeroInvoiceId}
                    onChange={(event) => onXeroInvoiceIdChange(event.target.value)}
                    disabled={!manualBalanceEditing}
                    className={financialModalControlClassName}
                  />
                </Field>
                <Field label="Adjustment Note">
                  <textarea
                    value={manualAdjustmentNote}
                    onChange={(event) => onManualAdjustmentNoteChange(event.target.value)}
                    disabled={!manualBalanceEditing}
                    placeholder="Reason for the balance change"
                    rows={4}
                    className={`${financialModalControlClassName} resize-none`}
                  />
                </Field>
              </div>
            </fieldset>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="submit"
                disabled={!canWork || saving || !manualBalanceEditing || !selectedManualBalanceRow}
                className="ops-primary-action px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Adjustment"}
              </button>
            </div>
          </div>

          <aside className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-4">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Selected Invoice
            </div>
            <div className="mt-3 space-y-3">
              {manualBalanceHistoryRows.length === 0 ? (
                <div className="border border-[var(--line-soft)] bg-white px-4 py-3 text-sm text-[var(--ink-muted)]">
                  No invoice details are available for this balance yet.
                </div>
              ) : (
                manualBalanceHistoryRows.map((row) => (
                  <div key={row.id} className="border border-[var(--line-soft)] bg-white px-4 py-3 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="font-semibold text-[var(--ink-strong)]">
                        {cleanDisplayValue(row.invoice_number) || "Invoice"}
                      </div>
                      <div className="text-xs text-[var(--ink-muted)]">
                        {formatDateLabel(row.updated_at || row.last_synced_at || row.created_at)}
                      </div>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-[var(--ink-soft)]">
                      <span>Total {formatMoney(row.invoice_total)}</span>
                      <span>Paid {formatMoney(row.amount_paid)}</span>
                      <span>Due {formatMoney(row.balance_due)}</span>
                    </div>
                    {cleanDisplayValue(row.notes) ? (
                      <div className="mt-2 text-xs leading-5 text-[var(--ink-muted)]">
                        {cleanDisplayValue(row.notes)}
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      </form>
    </div>
  );
}
