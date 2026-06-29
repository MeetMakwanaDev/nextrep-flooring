import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import {
  getAmountPaid,
  getBalanceDue,
  getInvoiceTotal,
  normalizeInvoiceStatus,
  type InvoiceRow,
} from "@/lib/customer-financials";
import {
  formatCustomerInvoiceDate,
  getCustomerInvoiceLineRows,
  getCustomerInvoiceNumber,
  type CustomerInvoiceDocumentJob,
  type CustomerInvoiceDocumentLineItem,
} from "@/lib/customer-invoice-document";
import { cleanDisplayValue } from "@/lib/job-workflow";
import { formatMoney } from "@/lib/optional-data";

export function CustomerInvoicePreviewModal({
  invoice,
  job,
  lineItems,
  sending,
  onClose,
  onPrint,
  onSend,
}: {
  invoice: InvoiceRow | null;
  job: CustomerInvoiceDocumentJob;
  lineItems: CustomerInvoiceDocumentLineItem[];
  sending: boolean;
  onClose: () => void;
  onPrint: () => void;
  onSend: () => void;
}) {
  if (!invoice) return null;

  const invoiceNumber = getCustomerInvoiceNumber(invoice);
  const rows = getCustomerInvoiceLineRows({ invoice, job, lineItems });
  const customerName = cleanDisplayValue(job.customerName) || cleanDisplayValue(invoice.xero_contact_name) || "Customer";
  const customerContact = [
    cleanDisplayValue(job.customerPhone),
    cleanDisplayValue(job.customerEmail) || cleanDisplayValue(invoice.xero_contact_email),
  ]
    .filter(Boolean)
    .join(" / ");

  return (
    <OperationalDrilldownModal
      eyebrow="Invoice Preview"
      title={`${invoiceNumber} / ${customerName}`}
      subtitle={`${formatMoney(getBalanceDue(invoice))} balance due`}
      onClose={onClose}
      maxWidthClassName="max-w-5xl"
      bodyClassName="bg-slate-100 p-5"
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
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
            onClick={onSend}
            disabled={sending}
            className="border border-blue-700 bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {sending ? "Sending..." : "Send to Customer"}
          </button>
        </div>
      }
    >
      <article className="mx-auto max-w-4xl border border-slate-200 bg-white shadow-[0_18px_44px_rgba(15,23,42,0.12)]">
        <header className="grid gap-6 bg-slate-900 px-8 py-7 text-white md:grid-cols-[1.2fr_0.8fr]">
          <div>
            <div className="text-lg font-extrabold uppercase tracking-[0.18em]">Next Step Flooring</div>
            <div className="mt-5 text-4xl font-extrabold uppercase tracking-[0.12em]">Invoice</div>
            <div className="mt-2 text-sm text-white/70">Flooring project invoice and payment summary</div>
          </div>
          <div className="border border-white/20 bg-white/10 p-4 text-sm leading-7">
            <div className="flex justify-between gap-4">
              <span className="text-white/70">Invoice #</span>
              <strong>{invoiceNumber}</strong>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-white/70">Date</span>
              <strong>{formatCustomerInvoiceDate(invoice.invoice_date)}</strong>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-white/70">Due</span>
              <strong>{formatCustomerInvoiceDate(invoice.due_date)}</strong>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-white/70">Status</span>
              <strong>{normalizeInvoiceStatus(invoice.invoice_status)}</strong>
            </div>
          </div>
        </header>

        <div className="space-y-6 px-8 py-7">
          <section className="grid gap-4 md:grid-cols-2">
            <div className="border border-slate-200 bg-slate-50 p-4">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Bill To</div>
              <div className="mt-2 text-sm leading-6 text-slate-700">
                <strong className="text-slate-950">{customerName}</strong>
                {cleanDisplayValue(job.customerAddress) ? <><br />{job.customerAddress}</> : null}
                {customerContact ? <><br />{customerContact}</> : null}
              </div>
            </div>
            <div className="border border-slate-200 bg-slate-50 p-4">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Project</div>
              <div className="mt-2 text-sm leading-6 text-slate-700">
                {cleanDisplayValue(String(job.jobNumber ?? "")) ? (
                  <strong className="text-slate-950">Job #{String(job.jobNumber)}</strong>
                ) : null}
                {cleanDisplayValue(job.installAddress) ? <><br />{job.installAddress}</> : null}
              </div>
            </div>
          </section>

          <section className="grid gap-3 md:grid-cols-3">
            <div className="border border-slate-200 bg-white p-4">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Invoice Total</div>
              <div className="mt-1 text-lg font-bold text-slate-950">{formatMoney(getInvoiceTotal(invoice))}</div>
            </div>
            <div className="border border-slate-200 bg-white p-4">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Paid</div>
              <div className="mt-1 text-lg font-bold text-slate-950">{formatMoney(getAmountPaid(invoice))}</div>
            </div>
            <div className="bg-slate-900 p-4 text-white">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/70">Balance Due</div>
              <div className="mt-1 text-2xl font-bold">{formatMoney(getBalanceDue(invoice))}</div>
            </div>
          </section>

          <section>
            <div className="flex items-center justify-between gap-4 border-b-2 border-slate-900 pb-2">
              <h4 className="text-sm font-bold uppercase tracking-[0.12em] text-slate-950">Invoice Items</h4>
              <span className="text-xs text-slate-500">
                {rows.length} line{rows.length === 1 ? "" : "s"}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                    <th className="px-3 py-2">Description</th>
                    <th className="px-3 py-2">Qty</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td className="px-3 py-3 align-top">
                        <div className="font-semibold text-slate-950">{row.title}</div>
                        <div className="mt-1 text-xs leading-5 text-slate-500">{row.detail}</div>
                      </td>
                      <td className="px-3 py-3 align-top text-sm text-slate-700">{row.quantityLabel}</td>
                      <td className="px-3 py-3 text-right align-top text-sm font-semibold text-slate-950">
                        {row.amountLabel}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </article>
    </OperationalDrilldownModal>
  );
}
