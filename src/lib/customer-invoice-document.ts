import {
  getAmountPaid,
  getBalanceDue,
  getInvoiceTotal,
  normalizeInvoiceStatus,
  type InvoiceRow,
} from "@/lib/customer-financials";
import { getJobInvoiceChargeDescription, isExtraChargeJobInvoice } from "@/lib/job-financial-invoices";
import { cleanDisplayValue } from "@/lib/job-workflow";
import { formatMoney } from "@/lib/optional-data";

export type CustomerInvoiceDocumentJob = {
  id?: string | null;
  jobNumber?: number | string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  customerEmail?: string | null;
  customerAddress?: string | null;
  installAddress?: string | null;
  materialType?: string | null;
  quantity?: number | string | null;
  unit?: string | null;
};

export type CustomerInvoiceDocumentLineItem = {
  id?: string | null;
  line_order?: number | null;
  material_type?: string | null;
  material_label?: string | null;
  color_name?: string | null;
  material_location?: string | null;
  received_date?: string | null;
  quantity?: number | null;
  unit?: string | null;
  line_scope?: string | null;
  line_details?: string | null;
  include_in_packet?: boolean | null;
  is_primary?: boolean | null;
};

export type CustomerInvoiceDocumentLineRow = {
  amountLabel: string;
  detail: string;
  id: string;
  quantityLabel: string;
  title: string;
};

const COMMERCIAL_DETAIL_PATTERN = /^(minimum|sell|commission)\s+\$?\d/i;

export function escapeInvoiceHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function formatCustomerInvoiceDate(value: string | null | undefined) {
  if (!value) return "--";
  const date = value.includes("T") ? new Date(value) : new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatInvoiceQuantity(line: CustomerInvoiceDocumentLineItem) {
  const quantity = Number(line.quantity || 0);
  if (!Number.isFinite(quantity) || quantity <= 0) return "--";
  return `${quantity} ${cleanDisplayValue(line.unit)}`.trim();
}

function getLineTitle(line: CustomerInvoiceDocumentLineItem) {
  return (
    cleanDisplayValue(line.material_label) ||
    cleanDisplayValue(line.material_type) ||
    cleanDisplayValue(line.line_scope) ||
    "Project work"
  );
}

function getLineDetail(line: CustomerInvoiceDocumentLineItem) {
  const title = getLineTitle(line).toLowerCase();
  const cleanedDetails = cleanDisplayValue(line.line_details)
    .split("/")
    .map((part) => part.trim())
    .filter((part) => part && !COMMERCIAL_DETAIL_PATTERN.test(part))
    .join(" / ");
  const values = [
    cleanDisplayValue(line.line_scope),
    cleanedDetails,
    cleanDisplayValue(line.color_name) ? `Color: ${cleanDisplayValue(line.color_name)}` : "",
    cleanDisplayValue(line.material_location) ? `Location: ${cleanDisplayValue(line.material_location)}` : "",
  ].filter((value) => value && value.toLowerCase() !== title);

  return values.join(" / ") || "Included in project scope";
}

export function getCustomerInvoiceLineRows({
  invoice,
  job,
  lineItems,
}: {
  invoice?: InvoiceRow | null;
  job: CustomerInvoiceDocumentJob;
  lineItems: CustomerInvoiceDocumentLineItem[];
}): CustomerInvoiceDocumentLineRow[] {
  if (isExtraChargeJobInvoice(invoice)) {
    const chargeDescription =
      getJobInvoiceChargeDescription(invoice) ||
      (cleanDisplayValue(String(job.jobNumber ?? ""))
        ? `Additional charge for Job #${String(job.jobNumber)}`
        : "Additional job charge");

    return [
      {
        amountLabel: invoice ? formatMoney(getInvoiceTotal(invoice)) : "--",
        detail: chargeDescription,
        id: invoice?.id || "extra-charge",
        quantityLabel: "--",
        title: "Extra Charge",
      },
    ];
  }

  const visibleLines = lineItems
    .filter((line) => line.include_in_packet !== false)
    .filter((line) =>
      Boolean(
        cleanDisplayValue(line.material_type) ||
          cleanDisplayValue(line.material_label) ||
          cleanDisplayValue(line.line_scope) ||
          cleanDisplayValue(line.line_details) ||
          Number(line.quantity || 0) > 0
      )
    )
    .sort((left, right) => Number(left.line_order || 0) - Number(right.line_order || 0));

  if (visibleLines.length > 0) {
    return visibleLines.map((line, index) => ({
      amountLabel: "Included",
      detail: getLineDetail(line),
      id: cleanDisplayValue(line.id) || `line-${index}`,
      quantityLabel: formatInvoiceQuantity(line),
      title: getLineTitle(line),
    }));
  }

  const quantity = [job.quantity, job.unit].map((value) => cleanDisplayValue(String(value ?? ""))).filter(Boolean).join(" ");
  return [
    {
      amountLabel: "Included",
      detail: cleanDisplayValue(job.installAddress) || "Project scope from approved quote",
      id: "job-summary",
      quantityLabel: quantity || "--",
      title: cleanDisplayValue(job.materialType) || "Flooring project",
    },
  ];
}

export function getCustomerInvoiceNumber(invoice: InvoiceRow) {
  return cleanDisplayValue(invoice.invoice_number) || cleanDisplayValue(invoice.xero_invoice_id) || "Invoice";
}

export function buildCustomerInvoicePrintHtml({
  invoice,
  job,
  lineItems,
}: {
  invoice: InvoiceRow;
  job: CustomerInvoiceDocumentJob;
  lineItems: CustomerInvoiceDocumentLineItem[];
}) {
  const invoiceNumber = getCustomerInvoiceNumber(invoice);
  const customerName = cleanDisplayValue(job.customerName) || cleanDisplayValue(invoice.xero_contact_name) || "Customer";
  const customerContact = [cleanDisplayValue(job.customerPhone), cleanDisplayValue(job.customerEmail) || cleanDisplayValue(invoice.xero_contact_email)]
    .filter(Boolean)
    .join(" / ");
  const jobNumber = cleanDisplayValue(String(job.jobNumber ?? ""));
  const invoiceRows = getCustomerInvoiceLineRows({ invoice, job, lineItems });
  const total = getInvoiceTotal(invoice);
  const paid = getAmountPaid(invoice);
  const balance = getBalanceDue(invoice);

  const rowsHtml = invoiceRows
    .map(
      (row) => `
        <tr>
          <td>
            <strong>${escapeInvoiceHtml(row.title)}</strong>
            <div class="muted">${escapeInvoiceHtml(row.detail)}</div>
          </td>
          <td>${escapeInvoiceHtml(row.quantityLabel)}</td>
          <td class="money">${escapeInvoiceHtml(row.amountLabel)}</td>
        </tr>
      `
    )
    .join("");

  return `<!doctype html>
    <html>
      <head>
        <title>Invoice ${escapeInvoiceHtml(invoiceNumber)} - ${escapeInvoiceHtml(customerName)}</title>
        <style>
          * { box-sizing: border-box; }
          @page { size: letter; margin: 0.35in; }
          body { margin: 0; padding: 18px; background: #edf2f3; color: #17222b; font-family: Arial, Helvetica, sans-serif; }
          .sheet { max-width: 860px; margin: 0 auto; background: #fff; border: 1px solid #d8e1e4; box-shadow: 0 12px 28px rgba(23,34,43,0.08); }
          .top { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 18px; background: #25313a; color: #fff; padding: 14px 20px; }
          .brand { font-size: 18px; font-weight: 800; letter-spacing: 0.03em; }
          .invoice-title { margin-top: 4px; font-size: 24px; font-weight: 800; letter-spacing: 0.08em; }
          .tagline { margin-top: 3px; color: rgba(255,255,255,0.76); font-size: 11px; }
          .meta { min-width: 220px; border-left: 1px solid rgba(255,255,255,0.25); padding-left: 14px; font-size: 11px; line-height: 1.45; }
          .content { padding: 14px 20px 18px; }
          .block { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
          .panel { border: 1px solid #d7dee2; background: #f8fafb; padding: 9px 11px; }
          .label { color: #6f7f8b; font-size: 9.5px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; }
          .value { margin-top: 4px; font-size: 12px; line-height: 1.35; }
          .summary { margin-top: 10px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
          .summary-cell { background: #fff; border: 1px solid #d7dee2; padding: 8px 10px; }
          .summary-cell strong { display: block; margin-top: 3px; font-size: 15px; }
          .summary-cell.balance { background: #25313a; color: #fff; border-color: #25313a; }
          .summary-cell.balance .label { color: rgba(255,255,255,0.76); }
          .work-section { margin-top: 12px; }
          .section-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; border-bottom: 1.5px solid #25313a; padding-bottom: 5px; }
          .section-heading h2 { margin: 0; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; }
          .section-heading span { color: #6f7f8b; font-size: 10.5px; }
          table { margin-top: 5px; width: 100%; border-collapse: collapse; }
          th { border-bottom: 1.5px solid #d7dee2; color: #6f7f8b; font-size: 9.5px; letter-spacing: 0.12em; padding: 5px 6px; text-align: left; text-transform: uppercase; }
          td { border-bottom: 1px solid #e3e8eb; padding: 5.5px 6px; vertical-align: top; font-size: 11px; line-height: 1.25; }
          .money { text-align: right; white-space: nowrap; }
          .muted { margin-top: 2px; color: #6f7f8b; font-size: 10px; line-height: 1.25; }
          .total { margin-top: 10px; display: flex; justify-content: flex-end; }
          .total-box { min-width: 260px; border: 1px solid #d7dee2; background: #f8fafb; padding: 8px 10px; }
          .total-box div { display: flex; justify-content: space-between; gap: 18px; font-size: 12px; }
          .total-box .grand { margin-top: 5px; border-top: 1px solid #d7dee2; padding-top: 5px; font-size: 15px; font-weight: 800; }
          .terms { margin-top: 10px; color: #52646d; font-size: 9.5px; line-height: 1.35; }
          @media print {
            body { padding: 0; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .sheet { max-width: none; border: 0; box-shadow: none; }
          }
        </style>
      </head>
      <body>
        <main class="sheet">
          <section class="top">
            <div>
              <div class="brand">Next Step Flooring</div>
              <div class="invoice-title">INVOICE</div>
              <div class="tagline">Flooring project invoice and payment summary</div>
            </div>
            <div class="meta">
              <div><strong>Invoice #</strong> ${escapeInvoiceHtml(invoiceNumber)}</div>
              <div><strong>Date</strong> ${escapeInvoiceHtml(formatCustomerInvoiceDate(invoice.invoice_date))}</div>
              <div><strong>Due</strong> ${escapeInvoiceHtml(formatCustomerInvoiceDate(invoice.due_date))}</div>
              <div><strong>Status</strong> ${escapeInvoiceHtml(normalizeInvoiceStatus(invoice.invoice_status))}</div>
            </div>
          </section>

          <div class="content">
            <section class="block">
              <div class="panel">
                <div class="label">Bill To</div>
                <div class="value">
                  <strong>${escapeInvoiceHtml(customerName)}</strong>
                  ${cleanDisplayValue(job.customerAddress) ? `<br>${escapeInvoiceHtml(cleanDisplayValue(job.customerAddress))}` : ""}
                  ${customerContact ? `<br>${escapeInvoiceHtml(customerContact)}` : ""}
                </div>
              </div>
              <div class="panel">
                <div class="label">Project</div>
                <div class="value">
                  ${jobNumber ? `<strong>Job #${escapeInvoiceHtml(jobNumber)}</strong><br>` : ""}
                  ${cleanDisplayValue(job.installAddress) ? escapeInvoiceHtml(cleanDisplayValue(job.installAddress)) : "Project address on file"}
                </div>
              </div>
            </section>

            <section class="summary">
              <div class="summary-cell">
                <div class="label">Invoice Total</div>
                <strong>${escapeInvoiceHtml(formatMoney(total))}</strong>
              </div>
              <div class="summary-cell">
                <div class="label">Paid</div>
                <strong>${escapeInvoiceHtml(formatMoney(paid))}</strong>
              </div>
              <div class="summary-cell balance">
                <div class="label">Balance Due</div>
                <strong>${escapeInvoiceHtml(formatMoney(balance))}</strong>
              </div>
            </section>

            <section class="work-section">
              <div class="section-heading">
                <h2>Invoice Items</h2>
                <span>${escapeInvoiceHtml(String(invoiceRows.length))} line${invoiceRows.length === 1 ? "" : "s"}</span>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Description</th>
                    <th>Qty</th>
                    <th class="money">Amount</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </section>

            <section class="total">
              <div class="total-box">
                <div><span>Subtotal</span><strong>${escapeInvoiceHtml(formatMoney(total))}</strong></div>
                <div><span>Paid</span><strong>${escapeInvoiceHtml(formatMoney(paid))}</strong></div>
                <div class="grand"><span>Balance Due</span><span>${escapeInvoiceHtml(formatMoney(balance))}</span></div>
              </div>
            </section>

            <div class="terms">
              Thank you for choosing Next Step Flooring. Please contact the office with any questions about this invoice or project record.
            </div>
          </div>
        </main>
      </body>
    </html>`;
}
