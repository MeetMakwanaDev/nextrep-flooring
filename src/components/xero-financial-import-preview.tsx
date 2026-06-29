import { formatMoney } from "@/lib/optional-data";
import { isInvoicePaidInFull } from "@/lib/xero-financial-import";
import { roundMoney } from "@/lib/xero-financial-import-parser";
import type { XeroImportGroup } from "@/lib/xero-financial-import-types";
import { cleanDisplayValue } from "@/lib/financials-page-helpers";

export function ImportImpactCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="border border-[var(--line-soft)] bg-white px-3 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">{label}</div>
      <div className="mt-1 text-sm font-semibold text-[var(--ink-strong)]">{value}</div>
      <div className="mt-0.5 text-[11px] leading-4 text-[var(--ink-soft)]">{detail}</div>
    </div>
  );
}

export function formatInvoiceIdSummary(invoiceIds: string[], limit = 6) {
  const cleanedIds = invoiceIds.map(cleanDisplayValue).filter(Boolean);
  if (cleanedIds.length === 0) return "";

  const visibleIds = cleanedIds.slice(0, limit).join(", ");
  const remainingCount = cleanedIds.length - limit;
  return remainingCount > 0 ? `${visibleIds}, +${remainingCount}` : visibleIds;
}

export function ImportPreviewList({ title, rows }: { title: string; rows: XeroImportGroup[] }) {
  return (
    <div className="border border-[var(--line-soft)] bg-white px-3 py-2.5">
      <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
        {title}
      </div>
      <div className="mt-3 space-y-2">
        {rows.length === 0 ? (
          <div className="text-sm text-[var(--ink-muted)]">None in this preview.</div>
        ) : (
          rows.map((row) => {
            const paidOrClearInvoices = row.invoices.filter(
              (invoice) => isInvoicePaidInFull(invoice) || Math.abs(roundMoney(invoice.due)) <= 0.01
            );
            const creditInvoices = row.invoices.filter((invoice) => roundMoney(invoice.due) < -0.01);
            const openInvoices = row.invoices.filter((invoice) => invoice.due > 0.01);
            const invoiceLabel = formatInvoiceIdSummary(row.invoiceIds, 8);
            const openInvoiceLabel = formatInvoiceIdSummary(
              openInvoices.map((invoice) => `${invoice.invoiceId} ${formatMoney(invoice.due)}`),
              5
            );
            const paidInvoiceLabel = formatInvoiceIdSummary(
              paidOrClearInvoices.map((invoice) => invoice.invoiceId),
              5
            );
            const creditInvoiceLabel = formatInvoiceIdSummary(
              creditInvoices.map((invoice) => `${invoice.invoiceId} ${formatMoney(Math.abs(invoice.due))}`),
              5
            );

            return (
              <div
                key={`${title}-${row.customerName}-${row.invoiceIds.join("-")}`}
                className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold text-[var(--ink-strong)]">{row.customerName}</div>
                    <div className="mt-1 text-xs text-[var(--ink-muted)]">
                      {row.phone || row.email || "--"} / {row.invoiceIds.length} invoice{row.invoiceIds.length === 1 ? "" : "s"}
                    </div>
                    <div className="mt-1 text-xs text-[var(--ink-soft)]">
                      {invoiceLabel ? `Invoices: ${invoiceLabel}` : "No invoice number"}
                    </div>
                    <div className="mt-1 text-xs text-[var(--ink-soft)]">
                      {openInvoiceLabel ? `Xero open: ${openInvoiceLabel}` : "Xero open: none"}
                    </div>
                    {creditInvoiceLabel ? (
                      <div className="mt-1 text-xs font-semibold text-[#8a4f0f]">
                        Xero credit: {creditInvoiceLabel}
                      </div>
                    ) : null}
                    <div className="mt-1 text-xs text-[var(--ink-muted)]">
                      {paidInvoiceLabel ? `Xero paid/clear: ${paidInvoiceLabel}` : "Xero paid/clear: none"}
                    </div>
                  </div>
                  <div className="text-right text-sm font-semibold text-[var(--ink-strong)]">
                    {formatMoney(row.balanceDue)}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function ImportGapList({ title, rows, empty }: { title: string; rows: string[]; empty: string }) {
  return (
    <div className="border border-[var(--line-soft)] bg-white p-4">
      <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
        {title}
      </div>
      <div className="mt-3 space-y-2">
        {rows.length === 0 ? (
          <div className="text-sm text-[var(--ink-muted)]">{empty}</div>
        ) : (
          rows.map((row) => (
            <div
              key={`${title}-${row}`}
              className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm text-[var(--ink-soft)]"
            >
              {row}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
