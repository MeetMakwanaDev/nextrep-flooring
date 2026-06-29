import type { FormEvent } from "react";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import { Field } from "@/components/sales-page-ui";
import { formatMoney } from "@/lib/optional-data";
import {
  calculateQuoteTaxAmount,
  formatQuoteTaxRate,
  SALES_QUOTE_TAX_MODES,
  SALES_QUOTE_TAX_RATE_PRESETS,
  type QuoteAmountField,
} from "@/lib/sales-page-helpers";
import { SALES_QUOTE_UNITS, type SalesQuoteTaxMode, type SalesQuoteUnit } from "@/lib/sales-workspace";

type MaybePromise<T> = T | Promise<T>;

type QuoteModalBaseProps = {
  open: boolean;
  saving: boolean;
  onClose: () => void;
};

export function SalesQuoteTotalModal({
  commission,
  leadName,
  onClose,
  onCommissionChange,
  onSubmit,
  onTaxAmountChange,
  onTaxLabelChange,
  onTaxModeChange,
  onTaxRateChange,
  onTotalChange,
  open,
  saving,
  taxAmount,
  taxLabel,
  taxMode,
  taxRate,
  total,
}: QuoteModalBaseProps & {
  commission: string;
  leadName: string;
  onCommissionChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => MaybePromise<void>;
  onTaxAmountChange: (value: string) => void;
  onTaxLabelChange: (value: string) => void;
  onTaxModeChange: (value: SalesQuoteTaxMode) => void;
  onTaxRateChange: (value: string) => void;
  onTotalChange: (value: string) => void;
  taxAmount: string;
  taxLabel: string;
  taxMode: SalesQuoteTaxMode;
  taxRate: string;
  total: string;
}) {
  if (!open) return null;

  const parsedTotal = Number(total || 0);
  const parsedTaxAmount = Number(taxAmount || 0);
  const parsedTaxRate = Number(taxRate || 0);
  const taxActive = taxMode !== "none";
  const taxAmountTyped = taxAmount.trim() !== "";
  const shownTaxAmount =
    taxActive && !taxAmountTyped && Number.isFinite(parsedTaxRate)
      ? calculateQuoteTaxAmount({ mode: taxMode, rate: parsedTaxRate, total: Number(total || 0) })
      : Number.isFinite(parsedTaxAmount)
        ? parsedTaxAmount
        : 0;
  const finalTotal =
    taxMode === "add" && Number.isFinite(parsedTotal)
      ? parsedTotal + shownTaxAmount
      : Number.isFinite(parsedTotal)
        ? parsedTotal
        : 0;
  const totalFieldLabel = taxMode === "add" ? "Subtotal Before Tax" : "Quote Total";

  function formatTaxInput(value: number) {
    if (!Number.isFinite(value) || value <= 0) return "";
    return String(Number(value.toFixed(2)));
  }

  function applyTaxPreset(label: string, rate: number) {
    const nextMode = taxMode === "none" ? "add" : taxMode;
    onTaxModeChange(nextMode);
    onTaxLabelChange(`${label} Sales Tax`);
    onTaxRateChange(String(rate));
    const nextTaxAmount = calculateQuoteTaxAmount({ mode: nextMode, rate, total: Number(total || 0) });
    onTaxAmountChange(formatTaxInput(nextTaxAmount));
  }

  return (
    <OperationalDrilldownModal
      eyebrow="Quote Pricing"
      title={`${leadName} pricing`}
      subtitle="Set the customer-facing total and optional sales tax disclosure."
      onClose={onClose}
      busy={saving}
      maxWidthClassName="max-w-3xl"
      bodyClassName="p-5"
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="sales-quote-total-form"
            disabled={saving}
            className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Quote Total"}
          </button>
        </div>
      }
    >
      <form id="sales-quote-total-form" onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
        <Field label={totalFieldLabel}>
          <input
            value={total}
            onChange={(event) => onTotalChange(event.target.value)}
            inputMode="decimal"
            autoFocus
            className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
          />
        </Field>
        <Field label="Commission">
          <input
            value={commission}
            onChange={(event) => onCommissionChange(event.target.value)}
            inputMode="decimal"
            className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
          />
        </Field>
        <Field label="Sales Tax">
          <select
            value={taxMode}
            onChange={(event) => onTaxModeChange(event.target.value as SalesQuoteTaxMode)}
            className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
          >
            {SALES_QUOTE_TAX_MODES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid gap-2">
          <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
            Tax Rate
          </div>
          <div className="flex flex-wrap gap-2">
            {SALES_QUOTE_TAX_RATE_PRESETS.map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => applyTaxPreset(preset.label, preset.rate)}
                disabled={saving}
                className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] disabled:opacity-50"
              >
                {preset.label} {formatQuoteTaxRate(preset.rate)}
              </button>
            ))}
          </div>
        </div>
        {taxActive ? (
          <>
            <Field label="Tax Amount">
              <input
                value={taxAmount}
                onChange={(event) => onTaxAmountChange(event.target.value)}
                inputMode="decimal"
                className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
              />
            </Field>
            <Field label="Tax Label">
              <input
                value={taxLabel}
                onChange={(event) => onTaxLabelChange(event.target.value)}
                placeholder="Sales Tax"
                className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
              />
            </Field>
            <Field label="Custom Rate">
              <input
                value={taxRate}
                onChange={(event) => onTaxRateChange(event.target.value)}
                inputMode="decimal"
                placeholder="6.35"
                className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
              />
            </Field>
            <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[var(--ink-muted)]">
                  {taxMode === "included" ? "Customer total" : "Quote total"}
                </span>
                <strong>{formatMoney(finalTotal)}</strong>
              </div>
              <div className="mt-1 flex items-center justify-between gap-3 text-xs text-[var(--ink-muted)]">
                <span>{taxMode === "included" ? "Included tax" : "Added tax"}</span>
                <span>{formatMoney(shownTaxAmount)}</span>
              </div>
            </div>
          </>
        ) : null}
      </form>
    </OperationalDrilldownModal>
  );
}

export function SalesQuoteAmountModal({
  commission,
  commissionPlaceholder,
  editing,
  field,
  onClearAmounts,
  onClose,
  onCommissionChange,
  onQuantityChange,
  onSellChange,
  onSubmit,
  onUnitChange,
  quantity,
  saving,
  sell,
  title,
  unit,
}: {
  commission: string;
  commissionPlaceholder: string;
  editing: boolean;
  field: QuoteAmountField | null;
  onClearAmounts: () => void;
  onClose: () => void;
  onCommissionChange: (value: string) => void;
  onQuantityChange: (value: string) => void;
  onSellChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => MaybePromise<void>;
  onUnitChange: (value: SalesQuoteUnit) => void;
  quantity: string;
  saving: boolean;
  sell: string;
  title: string;
  unit: SalesQuoteUnit;
}) {
  if (!field) return null;

  return (
    <OperationalDrilldownModal
      eyebrow="Quote Amounts"
      title={title}
      onClose={onClose}
      busy={saving}
      maxWidthClassName="max-w-3xl"
      bodyClassName="p-5"
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)] disabled:opacity-50"
          >
            Done
          </button>
          <button
            type="submit"
            form="sales-quote-amount-modal-form"
            disabled={saving}
            className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : editing ? "Update Quote Line" : "Save Quote Line"}
          </button>
        </div>
      }
    >
      <form id="sales-quote-amount-modal-form" onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
        <Field label="Quantity">
          <input
            value={quantity}
            onChange={(event) => onQuantityChange(event.target.value)}
            inputMode="decimal"
            className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
          />
        </Field>
        <Field label="Unit">
          <select
            value={unit}
            onChange={(event) => onUnitChange(event.target.value as SalesQuoteUnit)}
            className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
          >
            {SALES_QUOTE_UNITS.map((quoteUnit) => (
              <option key={quoteUnit} value={quoteUnit}>
                {quoteUnit}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Sell Price">
          <input
            value={sell}
            onChange={(event) => onSellChange(event.target.value)}
            inputMode="decimal"
            autoFocus={field === "sell"}
            className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
          />
        </Field>
        <Field label="Commission">
          <input
            value={commission}
            onChange={(event) => onCommissionChange(event.target.value)}
            inputMode="decimal"
            autoFocus={field === "commission"}
            placeholder={commissionPlaceholder}
            className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
          />
        </Field>
        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={onClearAmounts}
            disabled={saving}
            className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] disabled:opacity-50"
          >
            Clear Amounts
          </button>
        </div>
      </form>
    </OperationalDrilldownModal>
  );
}
