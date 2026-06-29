import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import { getDisplayPhone } from "@/lib/contact-fields";
import { formatMoney } from "@/lib/optional-data";
import {
  cleanDisplayValue,
  formatSalesLeadQuoteLineQuantity,
  formatSimpleDateTimeLabel,
  getCustomerFacingQuoteLineLabel,
  getCustomerFacingQuoteLineSupportingText,
  getCustomerQuoteProjectSummaryLines,
  getCustomerQuoteMaterialSectionTitle,
  getQuoteLineUnitPriceLabel,
  isPureMaterialOnlySaleQuote,
  sanitizeCustomerQuoteText,
  type QuoteDisplayTotals,
} from "@/lib/sales-page-helpers";
import type { SalesLead, SalesQuoteLine } from "@/lib/sales-workspace";

type QuotePreviewApproval = {
  approvedBy: string;
  method: string;
  note: string;
  activityDate: string | null;
} | null;

type CustomerQuotePreviewModalProps = {
  quotePreviewModalOpen: boolean;
  selectedLead: SalesLead | null;
  selectedQuoteAddressLine: string;
  selectedQuoteNumber: string;
  selectedQuoteDateLabel: string;
  selectedQuoteExpirationLabel: string;
  selectedQuoteDisplayTotals: QuoteDisplayTotals;
  selectedMaterialQuoteLines: SalesQuoteLine[];
  selectedLaborQuoteLines: SalesQuoteLine[];
  selectedQuoteApproval: QuotePreviewApproval;
  savingQuote: boolean;
  onClose: () => void;
  onPrint: () => void;
  onApproval: () => void;
};

export function CustomerQuotePreviewModal({
  quotePreviewModalOpen,
  selectedLead,
  selectedQuoteAddressLine,
  selectedQuoteNumber,
  selectedQuoteDateLabel,
  selectedQuoteExpirationLabel,
  selectedQuoteDisplayTotals,
  selectedMaterialQuoteLines,
  selectedLaborQuoteLines,
  selectedQuoteApproval,
  savingQuote,
  onClose,
  onPrint,
  onApproval,
}: CustomerQuotePreviewModalProps) {
    if (!quotePreviewModalOpen || !selectedLead) return null;

    const leadAddress = selectedQuoteAddressLine === "--" ? "" : selectedQuoteAddressLine;
    const leadContact = [getDisplayPhone(selectedLead.phone), cleanDisplayValue(selectedLead.email)]
      .filter(Boolean)
      .join(" / ");
    const customerQuoteNotes = sanitizeCustomerQuoteText(selectedLead.notes);
    const pureMaterialOnlySale = isPureMaterialOnlySaleQuote({
      materialLines: selectedMaterialQuoteLines,
      laborLines: selectedLaborQuoteLines,
    });
    const materialQuoteSection = {
      title: getCustomerQuoteMaterialSectionTitle(selectedMaterialQuoteLines),
      lines: selectedMaterialQuoteLines,
      empty: "No material items entered.",
    };
    const laborQuoteSection = {
      title: "Labor Items",
      lines: selectedLaborQuoteLines,
      empty: "No labor items entered.",
    };
    const quoteSections = pureMaterialOnlySale
      ? [materialQuoteSection]
      : [laborQuoteSection, materialQuoteSection];
    const projectSummaryLines = getCustomerQuoteProjectSummaryLines({
      desiredMaterialType: selectedLead.desired_material_type,
      laborLines: selectedLaborQuoteLines,
      materialLines: selectedMaterialQuoteLines,
    });
    const previewLineRows = (lines: SalesQuoteLine[], emptyLabel: string) => {
      if (lines.length === 0) {
        return (
          <tr>
            <td colSpan={4} className="px-3 py-4 text-sm text-slate-500">
              {emptyLabel}
            </td>
          </tr>
        );
      }

      return lines.map((line) => {
        const amount = Number(line.sell_price || 0);
        const hasLineAmount = amount > 0;
        const customerDetail = getCustomerFacingQuoteLineSupportingText(line);

        return (
          <tr key={line.id}>
            <td className="px-3 py-3 align-top">
              <div className="font-semibold text-slate-950">{getCustomerFacingQuoteLineLabel(line)}</div>
              <div className="mt-1 text-xs leading-5 text-slate-500">
                {customerDetail === "--" ? "Included in quoted scope" : customerDetail}
              </div>
            </td>
            <td className="px-3 py-3 align-top text-sm text-slate-700">
              {formatSalesLeadQuoteLineQuantity(line)}
            </td>
            <td className="px-3 py-3 align-top text-sm text-slate-700">
              {hasLineAmount ? getQuoteLineUnitPriceLabel(line) : "Included in total"}
            </td>
            <td className="px-3 py-3 text-right align-top text-sm font-semibold text-slate-950">
              {hasLineAmount ? formatMoney(amount) : "Included"}
            </td>
          </tr>
        );
      });
    };

    return (
      <OperationalDrilldownModal
        eyebrow="Quote Preview"
        title={`${selectedQuoteNumber} / ${selectedLead.lead_name}`}
        subtitle={`${formatMoney(selectedQuoteDisplayTotals.sell)} / valid through ${selectedQuoteExpirationLabel}`}
        onClose={() => onClose()}
        busy={savingQuote}
        maxWidthClassName="max-w-5xl"
        bodyClassName="bg-slate-100 p-5"
        footer={
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => onClose()}
              className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={onPrint}
              className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)]"
            >
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onApproval();
              }}
              className="border border-blue-700 bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white"
            >
              {selectedQuoteApproval ? "View Approval" : "Send to Customer"}
            </button>
          </div>
        }
      >
        <article className="mx-auto max-w-4xl border border-slate-200 bg-white shadow-[0_18px_44px_rgba(15,23,42,0.12)]">
          <header className="grid gap-6 bg-slate-900 px-8 py-7 text-white md:grid-cols-[1.2fr_0.8fr]">
            <div>
              <div className="text-lg font-extrabold uppercase tracking-[0.18em]">Next Step Flooring</div>
              <div className="mt-5 text-4xl font-extrabold uppercase tracking-[0.12em]">Quote</div>
                <div className="mt-2 text-sm text-white/70">
                  {pureMaterialOnlySale ? "Flooring material supply and related scope" : "Flooring installation, materials, and related scope"}
                </div>
            </div>
            <div className="border border-white/20 bg-white/10 p-4 text-sm leading-7">
              <div className="flex justify-between gap-4">
                <span className="text-white/70">Quote #</span>
                <strong>{selectedQuoteNumber}</strong>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-white/70">Date</span>
                <strong>{selectedQuoteDateLabel}</strong>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-white/70">Expires</span>
                <strong>{selectedQuoteExpirationLabel}</strong>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-white/70">Total</span>
                <strong>{formatMoney(selectedQuoteDisplayTotals.sell)}</strong>
              </div>
            </div>
          </header>

          <div className="space-y-6 px-8 py-7">
            <section className="grid gap-4 md:grid-cols-2">
              <div className="border border-slate-200 bg-slate-50 p-4">
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Customer</div>
                <div className="mt-2 text-sm leading-6 text-slate-700">
                  <strong className="text-slate-950">{selectedLead.lead_name}</strong>
                  {leadAddress ? <><br />{leadAddress}</> : null}
                  {leadContact ? <><br />{leadContact}</> : null}
                </div>
              </div>
              <div className="border border-slate-200 bg-slate-50 p-4">
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Project Summary</div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm leading-6 text-slate-950">
                  {projectSummaryLines.map((line) => (
                    <strong key={line}>{line}</strong>
                  ))}
                </div>
              </div>
            </section>

            <section className="border border-cyan-100 bg-cyan-50/60 p-4">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Quote Summary</div>
              <div className="mt-3 grid gap-3 md:grid-cols-3">
                <div className="bg-slate-900 p-4 text-white">
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/70">Quote Total</div>
                  <div className="mt-1 text-2xl font-bold">{formatMoney(selectedQuoteDisplayTotals.sell)}</div>
                </div>
                <div className="border border-slate-200 bg-white p-4">
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Quote Date</div>
                  <div className="mt-1 text-lg font-bold text-slate-950">{selectedQuoteDateLabel}</div>
                </div>
                <div className="border border-slate-200 bg-white p-4">
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Valid Through</div>
                  <div className="mt-1 text-lg font-bold text-slate-950">{selectedQuoteExpirationLabel}</div>
                </div>
              </div>
              <div className="mt-3 text-xs leading-5 text-slate-600">
                This quote is valid for 30 days from the quote date shown above. Changes in scope, product availability,
                site conditions, or customer-supplied material may require revision.
              </div>
            </section>

            {quoteSections.map((section) => (
              <section key={section.title}>
                <div className="flex items-center justify-between gap-4 border-b-2 border-slate-900 pb-2">
                  <h4 className="text-sm font-bold uppercase tracking-[0.12em] text-slate-950">{section.title}</h4>
                  <span className="text-xs text-slate-500">
                    {section.lines.length} line{section.lines.length === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                        <th className="px-3 py-2">Description</th>
                        <th className="px-3 py-2">Qty</th>
                        <th className="px-3 py-2">Pricing</th>
                        <th className="px-3 py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">{previewLineRows(section.lines, section.empty)}</tbody>
                  </table>
                </div>
              </section>
            ))}

            <section className="flex justify-end">
              <div className="min-w-[280px] border border-slate-200 bg-slate-50 p-4">
                <div className="flex justify-between gap-5 text-sm">
                  <span>Subtotal</span>
                  <strong>{formatMoney(selectedQuoteDisplayTotals.subtotal)}</strong>
                </div>
                {selectedQuoteDisplayTotals.taxApplies ? (
                  <div className="mt-2 flex justify-between gap-5 text-sm text-slate-600">
                    <span>
                      {selectedQuoteDisplayTotals.taxIncluded
                        ? `${selectedQuoteDisplayTotals.taxLineLabel} included`
                        : selectedQuoteDisplayTotals.taxLineLabel}
                    </span>
                    <strong>{formatMoney(selectedQuoteDisplayTotals.taxAmount)}</strong>
                  </div>
                ) : null}
                <div className="mt-3 flex justify-between gap-5 border-t border-slate-200 pt-3 text-xl font-extrabold">
                  <span>Total</span>
                  <span>{formatMoney(selectedQuoteDisplayTotals.sell)}</span>
                </div>
              </div>
            </section>

            {customerQuoteNotes ? (
              <section className="border border-slate-200 p-4">
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Notes</div>
                <div className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-700">
                  {customerQuoteNotes}
                </div>
              </section>
            ) : null}

            <section className={`border-2 p-4 ${selectedQuoteApproval ? "border-slate-200 bg-slate-50" : "border-slate-900"}`}>
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Customer Approval</div>
              {selectedQuoteApproval ? (
                <div className="mt-2 text-sm leading-6 text-slate-700">
                  <strong className="text-slate-950">Approved by {selectedQuoteApproval.approvedBy}</strong>
                  <br />
                  {selectedQuoteApproval.method} on {formatSimpleDateTimeLabel(selectedQuoteApproval.activityDate)}
                  {selectedQuoteApproval.note ? <><br />{selectedQuoteApproval.note}</> : null}
                </div>
              ) : (
                <>
                  <div className="mt-2 text-sm leading-6 text-slate-700">
                    By signing, customer acknowledges the scope, total, and 30-day validity above and authorizes Next Step
                    Flooring to proceed from quote {selectedQuoteNumber}.
                  </div>
                  <div className="mt-8 grid gap-8 md:grid-cols-[1fr_160px]">
                    <div className="border-t border-slate-900 pt-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                      Customer Signature
                    </div>
                    <div className="border-t border-slate-900 pt-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                      Date
                    </div>
                  </div>
                </>
              )}
            </section>

            <div className="text-xs leading-5 text-slate-500">
              Prepared by Next Step Flooring. Payment terms, scheduling, and installation timing are subject to office
              confirmation and product availability.
            </div>
          </div>
        </article>
      </OperationalDrilldownModal>
    );

}
