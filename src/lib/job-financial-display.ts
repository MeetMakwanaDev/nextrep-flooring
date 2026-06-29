import {
  type InvoiceRow,
  getAmountPaid,
  getBalanceDue,
  getInvoiceTotal,
  summarizeInvoiceCollection,
} from "@/lib/customer-financials";
import type { Job, SalesLeadJobSource } from "@/lib/job-detail-page-helpers";
import { isExtraChargeJobInvoice, isManualJobFinancialInvoice } from "@/lib/job-financial-invoices";
import { cleanDisplayValue } from "@/lib/job-workflow";
import { formatDateLabel, formatMoney } from "@/lib/optional-data";

export function getMatchedJobFinancialInvoices({
  financialInvoices,
  job,
  laborPoNumber,
  salesSourceInvoiceNumber,
}: {
  financialInvoices: InvoiceRow[];
  job: Job | null;
  laborPoNumber: string;
  salesSourceInvoiceNumber: string;
}) {
  const invoiceReference = cleanDisplayValue(salesSourceInvoiceNumber).toLowerCase();
  const findInvoiceReferenceMatches = (reference: string) =>
    financialInvoices.filter((invoice) => {
      const invoiceNumber = cleanDisplayValue(invoice.invoice_number).toLowerCase();
      const xeroInvoiceId = cleanDisplayValue(invoice.xero_invoice_id).toLowerCase();

      return (
        invoiceNumber === reference ||
        xeroInvoiceId === reference ||
        invoiceNumber.includes(reference) ||
        xeroInvoiceId.includes(reference)
      );
    });

  const jobIdMarker = job ? `[job:${job.id}]`.toLowerCase() : "";
  const jobNumberMarker = laborPoNumber ? `job #${laborPoNumber}`.toLowerCase() : "";
  const defaultJobInvoiceNumber = laborPoNumber ? `job-${laborPoNumber}`.toLowerCase() : "";
  const directlyLinkedInvoices = financialInvoices.filter((invoice) => {
    const invoiceNumber = cleanDisplayValue(invoice.invoice_number).toLowerCase();
    const notes = cleanDisplayValue(invoice.notes).toLowerCase();

    return (
      (jobIdMarker && notes.includes(jobIdMarker)) ||
      (jobNumberMarker && notes.includes(jobNumberMarker)) ||
      (defaultJobInvoiceNumber && invoiceNumber === defaultJobInvoiceNumber)
    );
  });

  const matchedInvoices = [
    ...(invoiceReference ? findInvoiceReferenceMatches(invoiceReference) : []),
    ...directlyLinkedInvoices,
  ];

  return Array.from(new Map(matchedInvoices.map((invoice) => [invoice.id, invoice])).values());
}

export function getJobFinancialDisplayModel({
  financialInvoices,
  financialsAvailable,
  job,
  laborPoNumber,
  salesLeadSource,
  salesSourceInvoiceNumber,
}: {
  financialInvoices: InvoiceRow[];
  financialsAvailable: boolean;
  job: Job | null;
  laborPoNumber: string;
  salesLeadSource: SalesLeadJobSource | null;
  salesSourceInvoiceNumber: string;
}) {
  const jobFinancialInvoices = getMatchedJobFinancialInvoices({
    financialInvoices,
    job,
    laborPoNumber,
    salesSourceInvoiceNumber,
  });
  const manualJobInvoice =
    jobFinancialInvoices.find((invoice) =>
      isManualJobFinancialInvoice(invoice, job?.id, job?.job_number)
    ) ?? null;
  const jobFinancialSummary = summarizeInvoiceCollection(jobFinancialInvoices);
  const salesJobTotal = Number(salesLeadSource?.sold_amount || salesLeadSource?.quoted_amount || 0);
  const invoiceJobTotal = jobFinancialInvoices.reduce(
    (total, invoice) => total + getInvoiceTotal(invoice),
    0
  );
  const invoicePaidTotal = jobFinancialInvoices.reduce(
    (total, invoice) => total + getAmountPaid(invoice),
    0
  );
  const invoiceBalanceTotal = jobFinancialInvoices.reduce(
    (total, invoice) => total + getBalanceDue(invoice),
    0
  );
  const jobTotalAmount = invoiceJobTotal > 0 ? invoiceJobTotal : salesJobTotal;
  const paidAmount = jobFinancialInvoices.length > 0 ? invoicePaidTotal : 0;
  const openBalanceAmount =
    jobFinancialInvoices.length > 0
      ? jobFinancialSummary.openDueTotal || Math.max(invoiceBalanceTotal, 0)
      : Math.max(jobTotalAmount - paidAmount, 0);
  const hasJobFinancialValue = jobFinancialInvoices.length > 0 || jobTotalAmount > 0;
  const financialDetailItems = [
    {
      label: "Job Total",
      value: jobTotalAmount > 0 ? formatMoney(jobTotalAmount) : "No price",
    },
    {
      label: "Open Balance",
      value:
        !financialsAvailable
          ? "Unavailable"
          : hasJobFinancialValue
          ? formatMoney(openBalanceAmount)
          : "No invoice",
    },
    {
      label: "Paid",
      value: jobFinancialInvoices.length > 0 ? formatMoney(paidAmount) : "No invoice",
    },
    {
      label: "Invoices",
      value: jobFinancialInvoices.length > 0 ? String(jobFinancialInvoices.length) : "No invoice",
    },
  ];
  const jobInvoiceRows = jobFinancialInvoices.map((invoice) => {
    const isExtraCharge = isExtraChargeJobInvoice(invoice);

    return {
      badgeLabel: isExtraCharge ? "Extra Charge" : undefined,
      id: invoice.id,
      title: cleanDisplayValue(invoice.invoice_number) || cleanDisplayValue(invoice.xero_invoice_id) || "Invoice",
      totalLabel: formatMoney(getInvoiceTotal(invoice)),
      balanceLabel: formatMoney(getBalanceDue(invoice)),
      dueLabel: formatDateLabel(invoice.due_date),
      detail: `${formatMoney(getInvoiceTotal(invoice))} / Balance ${formatMoney(getBalanceDue(invoice))}`,
    };
  });

  return {
    financialDetailItems,
    invoiceBalanceTotal,
    invoiceJobTotal,
    jobInvoiceRows,
    invoicePaidTotal,
    jobFinancialInvoices,
    jobFinancialSummary,
    jobTotalAmount,
    manualJobInvoice,
    openBalanceAmount,
    paidAmount,
    salesJobTotal,
  };
}
