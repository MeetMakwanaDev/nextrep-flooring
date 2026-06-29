import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import { formatMoney } from "@/lib/optional-data";
import { getQuoteLineCatalogItem } from "@/lib/quote-line-catalog";
import {
  cleanDisplayValue,
  formatSalesLeadQuoteLineQuantity,
  getQuoteLineAmountRepair,
  getQuoteLineKind,
  getQuoteLineLabel,
  getQuoteLineStandaloneNotes,
  getQuoteLineSupportingText,
} from "@/lib/sales-page-helpers";
import type { SalesPriceRule, SalesQuoteLine } from "@/lib/sales-workspace";

export function QuoteLineReviewModal({
  line,
  saving,
  onClose,
  onEditLine,
  onMarkReviewed,
  onRemoveLine,
}: {
  line: SalesQuoteLine | null;
  saving: boolean;
  onClose: () => void;
  onEditLine: (line: SalesQuoteLine) => void;
  onMarkReviewed: (line: SalesQuoteLine) => void;
  onRemoveLine: (line: SalesQuoteLine) => void;
}) {
  if (!line) return null;

  const lineKind = getQuoteLineKind(line);
  const amountRepair = getQuoteLineAmountRepair(line);
  const supportingText = getQuoteLineSupportingText(line);
  const hasMinimum = line.minimum_sell !== null && line.minimum_sell !== undefined;
  const hasSell = line.sell_price !== null && line.sell_price !== undefined;
  const hasCommission = line.commission_amount !== null && line.commission_amount !== undefined;
  const lineNotes = getQuoteLineStandaloneNotes(line);
  const lineFacts = [
    { label: "Type", value: lineKind === "labor" ? "Labor" : "Material" },
    { label: "Quantity", value: formatSalesLeadQuoteLineQuantity(line) },
    { label: "Entry Source", value: getQuoteLineCatalogItem(line) ? "Catalog" : "Manual" },
    { label: "Minimum", value: hasMinimum ? formatMoney(line.minimum_sell) : "Not set" },
    { label: "Sell", value: hasSell ? formatMoney(line.sell_price) : "Not set" },
    { label: "Commission", value: hasCommission ? formatMoney(line.commission_amount) : "Not set" },
  ];

  return (
    <OperationalDrilldownModal
      eyebrow={lineKind === "labor" ? "Labor Line" : "Material Line"}
      title={getQuoteLineLabel(line)}
      subtitle={supportingText === "--" ? "Review saved line details." : supportingText}
      onClose={onClose}
      busy={saving}
      maxWidthClassName="max-w-2xl"
      bodyClassName="p-0"
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={() => onRemoveLine(line)}
            disabled={saving}
            className="border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 disabled:opacity-50"
          >
            Remove
          </button>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)] disabled:opacity-50"
            >
              Close
            </button>
            {line.needs_review && (
              <button
                type="button"
                onClick={() => onMarkReviewed(line)}
                disabled={saving}
                className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)] disabled:opacity-50"
              >
                Mark Reviewed
              </button>
            )}
            <button
              type="button"
              onClick={() => onEditLine(line)}
              disabled={saving}
              className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              Edit Line
            </button>
          </div>
        </div>
      }
    >
      <div className="divide-y divide-[var(--line-soft)]">
        <dl className="grid bg-white sm:grid-cols-3">
          {lineFacts.map((fact) => (
            <div
              key={fact.label}
              className="border-b border-[var(--line-soft)] px-4 py-3 sm:border-r sm:last:border-r-0"
            >
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                {fact.label}
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[var(--ink-strong)]">{fact.value}</dd>
            </div>
          ))}
        </dl>

        <section className="grid gap-px bg-[var(--line-soft)] sm:grid-cols-2">
          <div className="bg-white px-4 py-3">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              Scope
            </div>
            <div className="mt-1 text-sm font-medium text-[var(--ink-strong)]">
              {cleanDisplayValue(line.scope) || "No scope saved."}
            </div>
          </div>
          <div className="bg-white px-4 py-3">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              Notes
            </div>
            <div className="mt-1 whitespace-pre-wrap text-sm font-medium text-[var(--ink-strong)]">
              {lineNotes || "No line notes saved."}
            </div>
          </div>
        </section>

        {(line.needs_review || amountRepair) && (
          <section className="border-l-4 border-amber-300 bg-amber-50 px-4 py-3">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-800">
              Office Check
            </div>
            <div className="mt-1 text-sm font-medium text-amber-950">
              {amountRepair ? `${amountRepair.label}: ${amountRepair.detail}` : "Marked for review."}
            </div>
          </section>
        )}
      </div>
    </OperationalDrilldownModal>
  );
}

export function PriceRuleReviewModal({
  canManage,
  rule,
  saving,
  onClose,
  onDeactivate,
  onEdit,
}: {
  canManage: boolean;
  rule: SalesPriceRule | null;
  saving: boolean;
  onClose: () => void;
  onDeactivate: (rule: SalesPriceRule) => void;
  onEdit: (rule: SalesPriceRule) => void;
}) {
  if (!rule) return null;

  const title =
    [cleanDisplayValue(rule.material_type), cleanDisplayValue(rule.product_name)].filter(Boolean).join(" / ") ||
    "Pricing rule";
  const hasMinimum = rule.minimum_rate !== null && rule.minimum_rate !== undefined;
  const hasSuggested = rule.suggested_rate !== null && rule.suggested_rate !== undefined;
  const hasCommission = rule.commission_rate !== null && rule.commission_rate !== undefined;

  return (
    <OperationalDrilldownModal
      eyebrow="Pricing Rule"
      title={title}
      subtitle="Review saved defaults before changing future quote behavior."
      onClose={onClose}
      busy={saving}
      maxWidthClassName="max-w-3xl"
      bodyClassName="p-5"
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          {canManage ? (
            <button
              type="button"
              onClick={() => onDeactivate(rule)}
              disabled={saving}
              className="border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 disabled:opacity-50"
            >
              Deactivate
            </button>
          ) : (
            <span />
          )}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)] disabled:opacity-50"
            >
              Close
            </button>
            {canManage && (
              <button
                type="button"
                onClick={() => onEdit(rule)}
                disabled={saving}
                className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                Edit Rule
              </button>
            )}
          </div>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Material
          </div>
          <div className="mt-1 font-semibold text-[var(--ink-strong)]">
            {cleanDisplayValue(rule.material_type) || "Not set"}
          </div>
        </div>
        <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Product
          </div>
          <div className="mt-1 font-semibold text-[var(--ink-strong)]">
            {cleanDisplayValue(rule.product_name) || "Any product"}
          </div>
        </div>
        <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Unit
          </div>
          <div className="mt-1 font-semibold text-[var(--ink-strong)]">{rule.unit || "--"}</div>
        </div>
        <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Minimum Sell
          </div>
          <div className="mt-1 font-semibold text-[var(--ink-strong)]">
            {hasMinimum ? formatMoney(rule.minimum_rate) : "Not set"}
          </div>
        </div>
        <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Default Quote
          </div>
          <div className="mt-1 font-semibold text-[var(--ink-strong)]">
            {hasSuggested ? formatMoney(rule.suggested_rate) : "Not set"}
          </div>
        </div>
        <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Commission
          </div>
          <div className="mt-1 font-semibold text-[var(--ink-strong)]">
            {hasCommission ? `${rule.commission_rate}%` : "Not set"}
          </div>
        </div>
        <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3 sm:col-span-2 lg:col-span-3">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Notes
          </div>
          <div className="mt-1 whitespace-pre-wrap text-sm font-medium text-[var(--ink-strong)]">
            {cleanDisplayValue(rule.notes) || "No notes saved."}
          </div>
        </div>
      </div>
    </OperationalDrilldownModal>
  );
}
