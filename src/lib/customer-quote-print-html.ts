import { getDisplayPhone } from "@/lib/contact-fields";
import { formatMoney } from "@/lib/optional-data";
import {
  cleanDisplayValue,
  escapeHtml,
  formatQuoteNumberInput,
  formatSimpleDateTimeLabel,
  getCustomerFacingQuoteLineLabel,
  getCustomerFacingQuoteLineSupportingText,
  getCustomerQuoteMaterialSectionTitle,
  getCustomerQuoteProjectSummaryLines,
  getLeadQuoteNumber,
  getQuoteLineUnitPriceLabel,
  isPureMaterialOnlySaleQuote,
  sanitizeCustomerQuoteText,
  type QuoteDisplayTotals,
} from "@/lib/sales-page-helpers";
import type { SalesLead, SalesQuoteLine } from "@/lib/sales-workspace";

export type CustomerQuotePrintHtmlOptions = {
  selectedLead: SalesLead;
  selectedMaterialQuoteLines: SalesQuoteLine[];
  selectedLaborQuoteLines: SalesQuoteLine[];
  printQuoteNumber: string;
  selectedQuoteAddressLine: string;
  selectedQuoteDateLabel: string;
  selectedQuoteExpirationLabel: string;
  selectedQuoteDisplayTotals: QuoteDisplayTotals;
  selectedQuoteApproval: {
    approvedBy: string;
    method: string;
    note: string;
    activityDate: string | null;
  } | null;
};

export type CustomerQuotePrintDocumentModelOptions = Omit<
  CustomerQuotePrintHtmlOptions,
  "printQuoteNumber" | "selectedLead"
> & {
  leads: SalesLead[];
  quoteLead: SalesLead;
};

export type CustomerQuotePrintDocumentModel = {
  html: string;
  printQuoteNumber: string;
};

export function buildCustomerQuotePrintDocumentModel({
  leads,
  quoteLead,
  ...quotePrintOptions
}: CustomerQuotePrintDocumentModelOptions): CustomerQuotePrintDocumentModel {
  const printQuoteNumber = getLeadQuoteNumber(quoteLead, leads);

  return {
    html: buildCustomerQuotePrintHtml({
      ...quotePrintOptions,
      printQuoteNumber,
      selectedLead: quoteLead,
    }),
    printQuoteNumber,
  };
}

export function buildCustomerQuotePrintHtml({
  selectedLead,
  selectedMaterialQuoteLines,
  selectedLaborQuoteLines,
  printQuoteNumber,
  selectedQuoteAddressLine,
  selectedQuoteDateLabel,
  selectedQuoteExpirationLabel,
  selectedQuoteDisplayTotals,
  selectedQuoteApproval,
}: CustomerQuotePrintHtmlOptions) {
  const quoteLineRow = (line: SalesQuoteLine) => {
    const quantity = line.quantity === null || line.quantity === undefined ? "" : formatQuoteNumberInput(line.quantity);
    const amount = Number(line.sell_price || 0);
    const hasLineAmount = amount > 0;
    const detailText = getCustomerFacingQuoteLineSupportingText(line);

    return `
      <tr>
        <td>
          <strong>${escapeHtml(getCustomerFacingQuoteLineLabel(line))}</strong>
          ${detailText !== "--" ? `<div class="muted">${escapeHtml(detailText)}</div>` : ""}
        </td>
        <td>${escapeHtml(quantity ? `${quantity} ${line.unit || ""}`.trim() : "--")}</td>
        <td>${escapeHtml(hasLineAmount ? getQuoteLineUnitPriceLabel(line) : "Included in total")}</td>
        <td class="money">${escapeHtml(hasLineAmount ? formatMoney(amount) : "Included")}</td>
      </tr>
    `;
  };
  const renderQuoteSectionRows = (lines: SalesQuoteLine[], emptyLabel: string) =>
    lines.length > 0
      ? lines.map(quoteLineRow).join("")
      : `<tr><td colspan="4" class="muted">${escapeHtml(emptyLabel)}</td></tr>`;

  const leadAddress = selectedQuoteAddressLine === "--" ? "" : selectedQuoteAddressLine;
  const leadContact = [getDisplayPhone(selectedLead.phone), cleanDisplayValue(selectedLead.email)]
    .filter(Boolean)
    .join(" / ");
  const leadNotes = sanitizeCustomerQuoteText(selectedLead.notes);
  const approval = selectedQuoteApproval;
  const pureMaterialOnlySale = isPureMaterialOnlySaleQuote({
    materialLines: selectedMaterialQuoteLines,
    laborLines: selectedLaborQuoteLines,
  });
  const materialSectionTitle = getCustomerQuoteMaterialSectionTitle(selectedMaterialQuoteLines);
  const projectSummaryLines = getCustomerQuoteProjectSummaryLines({
    desiredMaterialType: selectedLead.desired_material_type,
    laborLines: selectedLaborQuoteLines,
    materialLines: selectedMaterialQuoteLines,
  });
  const projectSummaryHtml = projectSummaryLines
    .map((line) => `<strong>${escapeHtml(line)}</strong>`)
    .join('<span class="summary-separator">/</span>');
  const laborSectionHtml = pureMaterialOnlySale
    ? ""
    : `<section class="work-section">
            <div class="section-heading">
              <h2>Labor Items</h2>
              <span>${escapeHtml(String(selectedLaborQuoteLines.length))} line${selectedLaborQuoteLines.length === 1 ? "" : "s"}</span>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Description</th>
                  <th>Qty</th>
                  <th>Pricing</th>
                  <th class="money">Amount</th>
                </tr>
              </thead>
              <tbody>
                ${renderQuoteSectionRows(selectedLaborQuoteLines, "No labor items entered.")}
              </tbody>
            </table>
          </section>`;

  return `<!doctype html>
    <html>
      <head>
        <title>Quote ${escapeHtml(printQuoteNumber)} - ${escapeHtml(selectedLead.lead_name)}</title>
        <style>
          * { box-sizing: border-box; }
          @page { size: letter; margin: 0; }
          body { margin: 0; padding: 16px; background: #edf2f3; color: #17222b; font-family: Arial, Helvetica, sans-serif; }
          .sheet { max-width: 860px; margin: 0 auto; background: #fff; border: 1px solid #d8e1e4; box-shadow: 0 12px 28px rgba(23,34,43,0.08); }
          .top { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 14px; background: #25313a; color: #fff; padding: 10px 16px; }
          .brand { font-size: 15px; font-weight: 800; letter-spacing: 0.03em; }
          .quote-title { margin-top: 2px; font-size: 20px; font-weight: 800; letter-spacing: 0.08em; }
          .tagline { margin-top: 2px; color: rgba(255,255,255,0.76); font-size: 10px; }
          .meta { min-width: 205px; border-left: 1px solid rgba(255,255,255,0.25); padding-left: 12px; font-size: 10px; line-height: 1.35; }
          .meta strong { color: #fff; }
          .content { padding: 10px 16px 12px; }
          .block { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
          .panel { border: 1px solid #d7dee2; background: #f8fafb; padding: 6px 8px; }
          .label { color: #6f7f8b; font-size: 8.5px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; }
          .value { margin-top: 3px; font-size: 10.5px; line-height: 1.25; }
          .project-summary-lines { display: flex; flex-wrap: wrap; gap: 3px 10px; }
          .summary-separator { color: #6f7f8b; }
          .summary { margin-top: 8px; border: 1px solid #c6d5d8; background: #eef5f6; padding: 6px 8px; }
          .summary-grid { margin-top: 5px; display: grid; grid-template-columns: 1.2fr 0.8fr 0.8fr; gap: 6px; }
          .summary-cell { background: #fff; border: 1px solid #d7dee2; padding: 6px 8px; }
          .summary-cell strong { display: block; margin-top: 2px; font-size: 12.5px; }
          .summary-cell.total-cell { background: #25313a; color: #fff; border-color: #25313a; }
          .summary-cell.total-cell .label { color: rgba(255,255,255,0.76); }
          .summary-cell.total-cell strong { font-size: 14px; }
          .validity { margin-top: 5px; color: #52646d; font-size: 8.5px; line-height: 1.25; }
          .work-section { margin-top: 8px; }
          .section-heading { display: flex; align-items: center; justify-content: space-between; gap: 14px; border-bottom: 1.5px solid #25313a; padding-bottom: 4px; }
          .section-heading h2 { margin: 0; font-size: 10.5px; letter-spacing: 0.08em; text-transform: uppercase; }
          .section-heading span { color: #6f7f8b; font-size: 9.5px; }
          table { margin-top: 4px; width: 100%; border-collapse: collapse; }
          th { border-bottom: 1.5px solid #d7dee2; color: #6f7f8b; font-size: 8.5px; letter-spacing: 0.12em; padding: 3.5px 5px; text-align: left; text-transform: uppercase; }
          td { border-bottom: 1px solid #e3e8eb; padding: 3.75px 5px; vertical-align: top; font-size: 10px; line-height: 1.18; }
          .money { text-align: right; white-space: nowrap; }
          .muted { margin-top: 1px; color: #6f7f8b; font-size: 9px; line-height: 1.18; }
          .total { margin-top: 7px; display: flex; justify-content: flex-end; }
          .total-box { min-width: 245px; border: 1px solid #d7dee2; background: #f8fafb; padding: 6px 8px; }
          .total-box div { display: flex; justify-content: space-between; gap: 16px; font-size: 10.5px; }
          .total-box .grand { margin-top: 4px; border-top: 1px solid #d7dee2; padding-top: 4px; font-size: 13px; font-weight: 800; }
          .notes { margin-top: 8px; border: 1px solid #d7dee2; padding: 6px 8px; font-size: 10px; line-height: 1.25; }
          .approval { margin-top: 8px; border: 1.5px solid #25313a; padding: 7px 9px; break-inside: avoid; }
          .approval.approved { border-color: #cbd5e1; background: #f8fafc; }
          .approval-grid { margin-top: 12px; display: grid; grid-template-columns: 1fr 120px; gap: 18px; }
          .signature-line { border-top: 1px solid #17222b; padding-top: 4px; color: #6f7f8b; font-size: 8.5px; letter-spacing: 0.12em; text-transform: uppercase; }
          .terms { margin-top: 7px; color: #52646d; font-size: 8.5px; line-height: 1.25; }
          @media print {
            body { padding: 0.22in; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .sheet { max-width: none; border: 0; box-shadow: none; }
            .terms { display: none; }
            button { display: none; }
          }
        </style>
      </head>
      <body>
        <main class="sheet">
          <section class="top">
            <div>
              <div class="brand">Next Step Flooring</div>
              <div class="quote-title">QUOTE</div>
              <div class="tagline">${escapeHtml(pureMaterialOnlySale ? "Flooring material supply and related scope" : "Flooring installation, materials, and related scope")}</div>
            </div>
            <div class="meta">
              <div><strong>Quote #</strong> ${escapeHtml(printQuoteNumber)}</div>
              <div><strong>Date</strong> ${escapeHtml(selectedQuoteDateLabel)}</div>
              <div><strong>Expires</strong> ${escapeHtml(selectedQuoteExpirationLabel)}</div>
              <div><strong>Total</strong> ${escapeHtml(formatMoney(selectedQuoteDisplayTotals.sell))}</div>
            </div>
          </section>

          <div class="content">
          <section class="block">
            <div class="panel">
              <div class="label">Customer</div>
              <div class="value">
                <strong>${escapeHtml(selectedLead.lead_name)}</strong>
                ${leadAddress ? `<br>${escapeHtml(leadAddress)}` : ""}
                ${leadContact ? `<br>${escapeHtml(leadContact)}` : ""}
              </div>
            </div>
            <div class="panel">
              <div class="label">Project Summary</div>
              <div class="value project-summary-lines">${projectSummaryHtml}</div>
            </div>
          </section>

          <section class="summary">
            <div class="label">Quote Summary</div>
            <div class="summary-grid">
              <div class="summary-cell total-cell"><span class="label">Quote Total</span><strong>${escapeHtml(formatMoney(selectedQuoteDisplayTotals.sell))}</strong></div>
              <div class="summary-cell"><span class="label">Quote Date</span><strong>${escapeHtml(selectedQuoteDateLabel)}</strong></div>
              <div class="summary-cell"><span class="label">Valid Through</span><strong>${escapeHtml(selectedQuoteExpirationLabel)}</strong></div>
            </div>
            <div class="validity">This quote is valid for 30 days from the quote date shown above. Changes in scope, product availability, site conditions, or customer-supplied material may require revision.</div>
          </section>

          ${laborSectionHtml}

          <section class="work-section">
            <div class="section-heading">
              <h2>${escapeHtml(materialSectionTitle)}</h2>
              <span>${escapeHtml(String(selectedMaterialQuoteLines.length))} line${selectedMaterialQuoteLines.length === 1 ? "" : "s"}</span>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Description</th>
                  <th>Qty</th>
                  <th>Pricing</th>
                  <th class="money">Amount</th>
                </tr>
              </thead>
              <tbody>
                ${renderQuoteSectionRows(selectedMaterialQuoteLines, "No material items entered.")}
              </tbody>
            </table>
          </section>

          <section class="total">
            <div class="total-box">
              <div><span>Subtotal</span><strong>${escapeHtml(formatMoney(selectedQuoteDisplayTotals.subtotal))}</strong></div>
              ${
                selectedQuoteDisplayTotals.taxApplies
                  ? `<div><span>${escapeHtml(
                      selectedQuoteDisplayTotals.taxIncluded
                        ? `${selectedQuoteDisplayTotals.taxLineLabel} included`
                        : selectedQuoteDisplayTotals.taxLineLabel
                    )}</span><strong>${escapeHtml(formatMoney(selectedQuoteDisplayTotals.taxAmount))}</strong></div>`
                  : ""
              }
              <div class="grand"><span>Total</span><span>${escapeHtml(formatMoney(selectedQuoteDisplayTotals.sell))}</span></div>
            </div>
          </section>

          ${
            leadNotes
              ? `<section class="notes"><div class="label">Notes</div><div class="value">${escapeHtml(leadNotes).replace(/\n/g, "<br>")}</div></section>`
              : ""
          }
          <section class="approval${approval ? " approved" : ""}">
            <div class="label">Customer Approval</div>
            ${
              approval
                ? `<div class="value"><strong>Approved by ${escapeHtml(approval.approvedBy)}</strong><br>${escapeHtml(approval.method)} on ${escapeHtml(formatSimpleDateTimeLabel(approval.activityDate))}${approval.note ? `<br>${escapeHtml(approval.note)}` : ""}</div>`
                : `<div class="value">By signing, customer acknowledges the scope, total, and 30-day validity above and authorizes Next Step Flooring to proceed from quote ${escapeHtml(printQuoteNumber)}.</div><div class="approval-grid"><div class="signature-line">Customer Signature</div><div class="signature-line">Date</div></div>`
            }
          </section>
          <div class="terms">Prepared by Next Step Flooring. Payment terms, scheduling, and installation timing are subject to office confirmation and product availability.</div>
          </div>
        </main>
      </body>
    </html>`;
}
