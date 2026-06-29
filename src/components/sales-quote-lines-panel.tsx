import TableMessageRow from "@/components/table-message-row";
import { formatMoney } from "@/lib/optional-data";
import {
  cleanDisplayValue,
  formatSalesLeadQuoteLineQuantity,
  getQuoteLineBadge,
  getQuoteLineCompactLabel,
  getQuoteLineKind,
  getQuoteLineSupportingText,
  getQuoteLineUnitPriceLabel,
  isLaborQuoteLineLike,
  type QuoteLineFilter,
} from "@/lib/sales-page-helpers";
import type { SalesQuoteLine } from "@/lib/sales-workspace";

export function QuoteLinesMiniTable({
  emptyLabel,
  lines,
  onEditLine,
  onRemoveLine,
}: {
  emptyLabel: string;
  lines: SalesQuoteLine[];
  onEditLine: (line: SalesQuoteLine) => void;
  onRemoveLine?: (line: SalesQuoteLine) => void;
}) {
  const hasActions = Boolean(onRemoveLine);

  return (
    <div className="overflow-x-auto">
      <table className="ops-table min-w-[680px]">
        <thead>
          <tr>
            <th>Work / Product</th>
            <th>Area / Source / Notes</th>
            <th>Qty</th>
            <th className="text-right">Sell</th>
            <th className="text-right">Comm.</th>
            {hasActions ? <th className="text-right">Action</th> : null}
          </tr>
        </thead>
        <tbody>
          {lines.length === 0 ? (
            <TableMessageRow colSpan={hasActions ? 6 : 5} label={emptyLabel} />
          ) : (
            lines.map((line, index) => (
              <tr
                key={line.id}
                tabIndex={0}
                role="button"
                onClick={() => onEditLine(line)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onEditLine(line);
                  }
                }}
                className="cursor-pointer transition hover:bg-[var(--panel-alt)]"
              >
                <td>
                  <div className="font-semibold text-[var(--ink-strong)]">{getQuoteLineCompactLabel(line)}</div>
                  <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    {isLaborQuoteLineLike(line) ? "Labor" : cleanDisplayValue(line.material_type) || "Material"}
                  </div>
                </td>
                <td className="max-w-[20rem]">
                  <div className="line-clamp-2 text-xs text-[var(--ink-muted)]">
                    {getQuoteLineSupportingText(line)}
                  </div>
                </td>
                <td>{formatSalesLeadQuoteLineQuantity(line)}</td>
                <td className="text-right font-semibold">{formatMoney(Number(line.sell_price || 0))}</td>
                <td className="text-right">{formatMoney(Number(line.commission_amount || 0))}</td>
                {hasActions ? (
                  <td className="text-right">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        aria-label={`Edit quote line ${index + 1}: ${getQuoteLineCompactLabel(line)}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          onEditLine(line);
                        }}
                        className="border border-[var(--line-soft)] bg-white px-2 py-1 text-[11px] font-semibold text-[var(--ink-soft)] transition hover:border-[var(--line-strong)]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete quote line ${index + 1}: ${getQuoteLineCompactLabel(line)}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          onRemoveLine?.(line);
                        }}
                        className="border border-rose-200 bg-white px-2 py-1 text-[11px] font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-900"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                ) : null}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export function QuoteLineTypeBadge({
  desiredMaterialType,
  line,
}: {
  desiredMaterialType?: string | null;
  line: SalesQuoteLine;
}) {
  const kind = getQuoteLineKind(line);
  return (
    <span
      className={`inline-flex min-w-11 justify-center border px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] ${
        kind === "labor"
          ? "border-blue-200 bg-blue-50 text-blue-700"
          : "border-emerald-200 bg-emerald-50 text-emerald-700"
      }`}
    >
      {getQuoteLineBadge(line, desiredMaterialType)}
    </span>
  );
}

export function UnifiedQuoteLinesPanel({
  desiredMaterialType,
  onEditLine,
  onOpenLaborPicker,
  onOpenMaterialEditor,
  onOpenQuoteTotalEditor,
  onRemoveLine,
  onSetQuoteLineFilter,
  quoteLineFilter,
  reviewLines,
  selectedQuoteLines,
  subtotalLabel,
  taxAmountLabel,
  taxApplies,
  taxIncluded,
  taxLineLabel,
  totalLabel,
  workGroupCount,
}: {
  desiredMaterialType?: string | null;
  onEditLine: (line: SalesQuoteLine) => void;
  onOpenLaborPicker: () => void;
  onOpenMaterialEditor: () => void;
  onOpenQuoteTotalEditor: () => void;
  onRemoveLine?: (line: SalesQuoteLine) => void;
  onSetQuoteLineFilter: (filter: QuoteLineFilter) => void;
  quoteLineFilter: QuoteLineFilter;
  reviewLines: SalesQuoteLine[];
  selectedQuoteLines: SalesQuoteLine[];
  subtotalLabel: string;
  taxAmountLabel?: string;
  taxApplies?: boolean;
  taxIncluded?: boolean;
  taxLineLabel?: string;
  totalLabel: string;
  workGroupCount: number;
}) {
  const displayedQuoteLines = quoteLineFilter === "review" ? reviewLines : selectedQuoteLines;
  const hasLineActions = Boolean(onRemoveLine);

  return (
    <section id="sales-quote-lines" className="scroll-mt-28 overflow-hidden border border-[var(--line-soft)] bg-white">
      <span id="sales-quote-draft" className="sr-only" />
      <div className="flex flex-col gap-3 border-b border-[var(--line-soft)] px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Quote Lines
          </div>
          <div className="mt-1 text-sm text-[var(--ink-muted)]">
            {quoteLineFilter === "review"
              ? `${displayedQuoteLines.length} review line${displayedQuoteLines.length === 1 ? "" : "s"} / `
              : ""}
            {selectedQuoteLines.length} line{selectedQuoteLines.length === 1 ? "" : "s"} / {workGroupCount} work group{workGroupCount === 1 ? "" : "s"}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {quoteLineFilter === "review" ? (
            <button
              type="button"
              onClick={() => onSetQuoteLineFilter("all")}
              className="ops-action-link px-3 py-2 text-xs font-semibold"
            >
              Show All Lines
            </button>
          ) : reviewLines.length > 0 ? (
            <button
              type="button"
              onClick={() => onSetQuoteLineFilter("review")}
              className="ops-action-link px-3 py-2 text-xs font-semibold"
            >
              Review Lines {reviewLines.length}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onOpenLaborPicker}
            className="ops-action-link px-3 py-2 text-xs font-semibold"
          >
            Add Labor Lines
          </button>
          <button
            type="button"
            onClick={onOpenMaterialEditor}
            className="ops-action-link px-3 py-2 text-xs font-semibold"
          >
            Add Material Line
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="ops-table min-w-[920px]">
          <thead>
            <tr>
              <th>Type</th>
              <th>Product / Work</th>
              <th>Area / Source / Notes</th>
              <th>Quantity / Unit</th>
              <th className="text-right">Unit Price</th>
              <th className="text-right">Ext. Price</th>
              {hasLineActions ? <th className="text-right">Action</th> : null}
            </tr>
          </thead>
          <tbody>
            {displayedQuoteLines.length === 0 ? (
              <TableMessageRow
                colSpan={hasLineActions ? 7 : 6}
                label={quoteLineFilter === "review" ? "No quote lines are marked for review." : "Add labor or material lines to build this quote."}
              />
            ) : (
              displayedQuoteLines.map((line, index) => (
                <tr
                  key={line.id}
                  tabIndex={0}
                  role="button"
                  onClick={() => onEditLine(line)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onEditLine(line);
                    }
                  }}
                  className="cursor-pointer transition hover:bg-[var(--panel-alt)]"
                >
                  <td>
                    <QuoteLineTypeBadge desiredMaterialType={desiredMaterialType} line={line} />
                  </td>
                  <td>
                    <div className="font-semibold text-[var(--ink-strong)]">{getQuoteLineCompactLabel(line)}</div>
                    <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
                      {isLaborQuoteLineLike(line) ? "Labor line" : cleanDisplayValue(line.material_type) || "Material"}
                    </div>
                  </td>
                  <td className="max-w-[18rem]">
                    <div className="line-clamp-2 text-xs text-[var(--ink-muted)]">
                      {getQuoteLineSupportingText(line) || cleanDisplayValue(line.scope) || "--"}
                    </div>
                  </td>
                  <td>{formatSalesLeadQuoteLineQuantity(line) || "--"}</td>
                  <td className="text-right">{getQuoteLineUnitPriceLabel(line)}</td>
                  <td className="text-right font-semibold">{formatMoney(Number(line.sell_price || 0))}</td>
                  {hasLineActions ? (
                    <td className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          aria-label={`Edit quote line ${index + 1}: ${getQuoteLineCompactLabel(line)}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            onEditLine(line);
                          }}
                          className="border border-[var(--line-soft)] bg-white px-2 py-1 text-[11px] font-semibold text-[var(--ink-soft)] transition hover:border-[var(--line-strong)]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete quote line ${index + 1}: ${getQuoteLineCompactLabel(line)}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            onRemoveLine?.(line);
                          }}
                          className="border border-rose-200 bg-white px-2 py-1 text-[11px] font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-900"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col gap-3 border-t border-[var(--line-soft)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onOpenLaborPicker}
          className="w-fit text-sm font-semibold text-blue-700"
        >
          + Add Labor Lines
        </button>
        <div className="grid min-w-[220px] gap-1 text-sm">
          <div className="flex items-center justify-between gap-4 text-[var(--ink-muted)]">
            <span>Subtotal</span>
            <span>{subtotalLabel}</span>
          </div>
          {taxApplies ? (
            <div className="flex items-center justify-between gap-4 text-[var(--ink-muted)]">
              <span>{taxIncluded ? `${taxLineLabel || "Sales Tax"} included` : taxLineLabel || "Sales Tax"}</span>
              <span>{taxAmountLabel}</span>
            </div>
          ) : null}
          <button
            type="button"
            onClick={onOpenQuoteTotalEditor}
            aria-label={`Edit quote total: ${totalLabel}`}
            className="flex items-center justify-between gap-4 text-left text-base font-semibold text-[var(--ink-strong)]"
          >
            <span>Quote Total</span>
            <span>{totalLabel}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
