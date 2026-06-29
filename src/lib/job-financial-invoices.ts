import {
  getFinancialRollupInvoices,
  getAmountPaid,
  getInvoiceTotal,
  summarizeInvoiceCollection,
  type InvoiceRow,
} from "@/lib/customer-financials";
import { getInvoiceDueDateFromTerms } from "@/lib/invoice-terms";
import { cleanDisplayValue, formatJobNumber } from "@/lib/job-workflow";

export const JOB_INVOICE_SELECT =
  "id, customer_id, invoice_number, invoice_status, invoice_total, amount_paid, balance_due, invoice_date, due_date, last_synced_at, created_at, xero_invoice_id, xero_contact_name, xero_contact_email, reference_label, notes";

export const EXTRA_CHARGE_REFERENCE_LABEL = "Job Extra Charge";
const EXTRA_CHARGE_NOTE_MARKER = "[ExtraCharge]";

export type JobInvoiceMode = "primary" | "extra_charge";

export type JobInvoiceDraft = {
  description: string;
  editingInvoiceId: string;
  invoiceNumber: string;
  invoiceMode: JobInvoiceMode;
  total: string;
  paid: string;
  status: string;
  date: string;
  dueDate: string;
};

export type JobInvoiceSaveModel =
  | {
      ok: true;
      selectedInvoiceId: string;
      invoiceNumber: string;
      invoiceTotal: number;
      invoiceMode: JobInvoiceMode;
      description: string;
      amountPaid: number;
      balanceDue: number;
      invoicePayload: {
        customer_id: string;
        invoice_number: string;
        xero_invoice_id: null;
        invoice_status: string;
        invoice_date: string | null;
        due_date: string | null;
        invoice_total: number;
        amount_paid: number;
        balance_due: number;
        xero_contact_name: string;
        xero_contact_email: string | null;
        reference_label: string;
        notes: string;
        last_synced_at: string;
      };
    }
  | {
      ok: false;
      error: string;
    };

function parseInvoiceMoneyInput(value: string) {
  const cleaned = value.replace(/[$,\s]/g, "");
  if (!cleaned) return 0;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) && parsed >= 0 ? Number(parsed.toFixed(2)) : null;
}

function formatInvoiceMoneyInput(value: number | string | null | undefined) {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) && parsed > 0 ? String(Number(parsed.toFixed(2))) : "";
}

export function isExtraChargeJobInvoice(
  invoice: Pick<InvoiceRow, "notes" | "reference_label"> | null | undefined
) {
  if (!invoice) return false;

  const referenceLabel = cleanDisplayValue(invoice.reference_label).toLowerCase();
  const notes = cleanDisplayValue(invoice.notes).toLowerCase();

  return (
    referenceLabel === EXTRA_CHARGE_REFERENCE_LABEL.toLowerCase() ||
    notes.includes(EXTRA_CHARGE_NOTE_MARKER.toLowerCase())
  );
}

export function getJobInvoiceChargeDescription(
  invoice: Pick<InvoiceRow, "notes"> | null | undefined
) {
  const notes = cleanDisplayValue(invoice?.notes);
  const match = notes.match(/Extra charge:\s*(.*?)(?:\s*\[ExtraCharge\]|\s*\[Job:|$)/i);
  const description = cleanDisplayValue(match?.[1]).replace(/\.$/, "");

  return description;
}

export function buildExtraChargeInvoiceNumber({
  linkedInvoices,
  primaryInvoice,
  jobNumber,
  salesSourceInvoiceNumber,
}: {
  linkedInvoices: InvoiceRow[];
  primaryInvoice: InvoiceRow | null | undefined;
  jobNumber: number | null | undefined;
  salesSourceInvoiceNumber: string | null | undefined;
}) {
  const baseInvoiceNumber =
    cleanDisplayValue(primaryInvoice?.invoice_number) ||
    cleanDisplayValue(salesSourceInvoiceNumber) ||
    (jobNumber ? `JOB-${formatJobNumber(jobNumber)}` : "JOB");
  const prefix = `${baseInvoiceNumber.replace(/\s+/g, "-")}-EX`;
  const existingNumbers = new Set(
    linkedInvoices
      .map((invoice) => cleanDisplayValue(invoice.invoice_number).toLowerCase())
      .filter(Boolean)
  );

  for (let index = 1; index < 100; index += 1) {
    const candidate = `${prefix}${index}`;
    if (!existingNumbers.has(candidate.toLowerCase())) {
      return candidate;
    }
  }

  return `${prefix}${linkedInvoices.length + 1}`;
}

export function getJobInvoiceBalanceAfterSave({
  paid,
  total,
}: {
  paid: string;
  total: string;
}) {
  const invoiceTotal = parseInvoiceMoneyInput(total) ?? 0;
  const amountPaid = parseInvoiceMoneyInput(paid) ?? 0;

  return Number(Math.max(invoiceTotal - amountPaid, 0).toFixed(2));
}

export function isManualJobFinancialInvoice(
  invoice: InvoiceRow,
  jobId: string | null | undefined,
  jobNumber: number | null | undefined
) {
  if (isExtraChargeJobInvoice(invoice)) return false;
  if (cleanDisplayValue(invoice.xero_invoice_id)) return false;

  const notes = cleanDisplayValue(invoice.notes).toLowerCase();
  const invoiceNumber = cleanDisplayValue(invoice.invoice_number).toLowerCase();
  const jobIdMarker = jobId ? `[job:${jobId}]`.toLowerCase() : "";
  const jobNumberMarker = jobNumber ? `job-${formatJobNumber(jobNumber)}`.toLowerCase() : "";

  return Boolean((jobIdMarker && notes.includes(jobIdMarker)) || (jobNumberMarker && invoiceNumber === jobNumberMarker));
}

export function buildJobInvoiceDraft({
  invoiceMode = "primary",
  invoiceToEdit,
  jobNumber,
  jobTotalAmount,
  linkedInvoices = [],
  paidAmount,
  paymentTermsDays,
  primaryInvoice,
  salesSourceInvoiceNumber,
  today = new Date().toISOString().slice(0, 10),
}: {
  invoiceMode?: JobInvoiceMode;
  invoiceToEdit: InvoiceRow | null | undefined;
  jobNumber: number | null | undefined;
  jobTotalAmount: number;
  linkedInvoices?: InvoiceRow[];
  paidAmount: number;
  paymentTermsDays?: number | string | null;
  primaryInvoice?: InvoiceRow | null;
  salesSourceInvoiceNumber: string | null | undefined;
  today?: string;
}): JobInvoiceDraft {
  const defaultInvoiceNumber =
    cleanDisplayValue(invoiceToEdit?.invoice_number) ||
    (invoiceMode === "extra_charge"
      ? buildExtraChargeInvoiceNumber({
          linkedInvoices,
          primaryInvoice,
          jobNumber,
          salesSourceInvoiceNumber,
        })
      : cleanDisplayValue(salesSourceInvoiceNumber) || (jobNumber ? `JOB-${formatJobNumber(jobNumber)}` : ""));
  const defaultTotal = invoiceToEdit ? getInvoiceTotal(invoiceToEdit) : invoiceMode === "extra_charge" ? 0 : jobTotalAmount;
  const defaultPaid = invoiceToEdit ? getAmountPaid(invoiceToEdit) : invoiceMode === "extra_charge" ? 0 : paidAmount;
  const defaultBalance = Math.max(defaultTotal - defaultPaid, 0);
  const status =
    cleanDisplayValue(invoiceToEdit?.invoice_status) ||
    (defaultBalance <= 0 && defaultTotal > 0
      ? "Paid"
      : defaultPaid > 0
        ? "Partially Paid"
        : "Awaiting Payment");

  return {
    description: invoiceMode === "extra_charge" ? getJobInvoiceChargeDescription(invoiceToEdit) : "",
    editingInvoiceId: invoiceToEdit?.id ?? "",
    invoiceNumber: defaultInvoiceNumber,
    invoiceMode,
    total: formatInvoiceMoneyInput(defaultTotal),
    paid: formatInvoiceMoneyInput(defaultPaid),
    status,
    date: invoiceToEdit?.invoice_date || today,
    dueDate:
      invoiceToEdit?.due_date ||
      getInvoiceDueDateFromTerms({
        invoiceDate: invoiceToEdit?.invoice_date || today,
        paymentTermsDays,
      }) ||
      "",
  };
}

export function buildJobInvoiceSaveModel({
  customerEmail,
  customerId,
  customerName,
  description = "",
  editingInvoiceId,
  invoiceMode = "primary",
  invoiceDate,
  invoiceDueDate,
  invoiceNumber,
  jobId,
  jobNumber,
  paid,
  status,
  total,
  now = new Date().toISOString(),
}: {
  customerEmail: string;
  customerId: string | null | undefined;
  customerName: string;
  description?: string;
  editingInvoiceId: string;
  invoiceMode?: JobInvoiceMode;
  invoiceDate: string;
  invoiceDueDate: string;
  invoiceNumber: string;
  jobId: string;
  jobNumber: number | null | undefined;
  paid: string;
  status: string;
  total: string;
  now?: string;
}): JobInvoiceSaveModel {
  if (!customerId) {
    return { ok: false, error: "Add or link a customer before adding an invoice." };
  }

  const cleanInvoiceNumber = cleanDisplayValue(invoiceNumber);
  const invoiceTotal = parseInvoiceMoneyInput(total);
  const amountPaid = parseInvoiceMoneyInput(paid);

  if (!cleanInvoiceNumber) {
    return { ok: false, error: "Enter an invoice number before saving." };
  }
  const cleanDescription = cleanDisplayValue(description);
  if (invoiceMode === "extra_charge" && !cleanDescription) {
    return { ok: false, error: "Enter a short description for the extra charge." };
  }
  if (invoiceTotal === null || amountPaid === null) {
    return { ok: false, error: "Invoice total and paid amount must be valid numbers." };
  }
  if (amountPaid > invoiceTotal) {
    return { ok: false, error: "Paid amount cannot be higher than the invoice total." };
  }

  const balanceDue = Number(Math.max(invoiceTotal - amountPaid, 0).toFixed(2));
  const invoiceStatus = cleanDisplayValue(status) || (balanceDue <= 0 ? "Paid" : "Awaiting Payment");

  return {
    ok: true,
    selectedInvoiceId: cleanDisplayValue(editingInvoiceId),
    invoiceNumber: cleanInvoiceNumber,
    invoiceTotal,
    invoiceMode,
    description: cleanDescription,
    amountPaid,
    balanceDue,
    invoicePayload: {
      customer_id: customerId,
      invoice_number: cleanInvoiceNumber,
      xero_invoice_id: null,
      invoice_status: invoiceStatus,
      invoice_date: invoiceDate || null,
      due_date: invoiceDueDate || null,
      invoice_total: invoiceTotal,
      amount_paid: amountPaid,
      balance_due: balanceDue,
      xero_contact_name: customerName,
      xero_contact_email: customerEmail || null,
      reference_label: invoiceMode === "extra_charge" ? EXTRA_CHARGE_REFERENCE_LABEL : "Manual Job Invoice",
      notes:
        invoiceMode === "extra_charge"
          ? `Extra charge: ${cleanDescription}. ${EXTRA_CHARGE_NOTE_MARKER} [Job:${jobId}]`
          : `Manual financial adjustment from Job #${formatJobNumber(jobNumber)}. [Job:${jobId}]`,
      last_synced_at: now,
    },
  };
}

export function mergeSavedJobInvoice({
  invoices,
  savedInvoice,
  selectedInvoiceId,
}: {
  invoices: InvoiceRow[];
  savedInvoice: InvoiceRow;
  selectedInvoiceId: string;
}) {
  return selectedInvoiceId
    ? invoices.map((invoice) => (invoice.id === savedInvoice.id ? savedInvoice : invoice))
    : [...invoices, savedInvoice];
}

export function buildCustomerFinancialRollupPayload({
  customerEmail,
  customerId,
  invoices,
  now = new Date().toISOString(),
}: {
  customerEmail: string;
  customerId: string;
  invoices: InvoiceRow[];
  now?: string;
}) {
  const rollupInvoices = getFinancialRollupInvoices(invoices);
  const summary = summarizeInvoiceCollection(rollupInvoices);
  const invoiceRefs = Array.from(
    new Set(
      rollupInvoices
        .map((invoice) => cleanDisplayValue(invoice.xero_invoice_id) || cleanDisplayValue(invoice.invoice_number))
        .filter(Boolean)
    )
  );
  const status =
    summary.openInvoiceCount > 0
      ? "Open"
      : summary.creditInvoiceCount > 0
        ? "Credit"
        : summary.invoiceCount > 0
          ? "Paid"
          : "Imported";

  return {
    customer_id: customerId,
    xero_contact_id: customerEmail || null,
    xero_invoice_id: invoiceRefs.join(", ") || null,
    invoice_total: Number(summary.totalInvoiceAmount.toFixed(2)),
    amount_paid: Number(summary.totalPaidAmount.toFixed(2)),
    balance_due: Number(summary.totalBalanceDue.toFixed(2)),
    invoice_status: status,
    last_synced_at: now,
  };
}
