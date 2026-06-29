import { cleanDisplayValue } from "@/lib/job-workflow";
import { getDisplayPhone } from "@/lib/contact-fields";

const PRESERVED_SNAPSHOT_ID_PREFIXES = ["legacy-", "snapshot-"];

export type InvoiceRow = {
  id: string;
  customer_id: string | null;
  invoice_number: string | null;
  invoice_status: string | null;
  invoice_total: number | string | null;
  amount_paid: number | string | null;
  balance_due: number | string | null;
  invoice_date: string | null;
  due_date: string | null;
  last_synced_at?: string | null;
  created_at?: string | null;
  xero_invoice_id?: string | null;
  xero_contact_name?: string | null;
  xero_contact_email?: string | null;
  reference_label?: string | null;
  notes?: string | null;
};

export type FinancialSnapshotRow = {
  id: string;
  customer_id: string | null;
  xero_contact_id?: string | null;
  xero_invoice_id?: string | null;
  invoice_total: number | string | null;
  amount_paid: number | string | null;
  balance_due: number | string | null;
  invoice_status: string | null;
  last_synced_at?: string | null;
  created_at?: string | null;
};

type CustomerLike = {
  id: string;
  name: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
};

export type CustomerFinancialSummary = {
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerAddress: string;
  invoiceCount: number;
  openInvoiceCount: number;
  overdueInvoiceCount: number;
  preservedInvoiceCount: number;
  normalizedInvoiceCount: number;
  totalInvoiceAmount: number;
  totalPaidAmount: number;
  totalBalanceDue: number;
  openBalanceDue: number;
  creditBalance: number;
  paidOrZeroInvoiceCount: number;
  creditInvoiceCount: number;
  lastInvoiceDate: string | null;
  lastSyncedAt: string | null;
  status: "clear" | "open" | "overdue" | "paid" | "credit";
  invoices: InvoiceRow[];
};

export type InvoiceCollectionSummary = {
  invoiceCount: number;
  openInvoiceCount: number;
  overdueInvoiceCount: number;
  preservedInvoiceCount: number;
  paidRecentlyCount: number;
  totalInvoiceAmount: number;
  totalPaidAmount: number;
  totalBalanceDue: number;
  openDueTotal: number;
  creditTotal: number;
  paidOrZeroInvoiceCount: number;
  creditInvoiceCount: number;
  customersWithBalanceCount: number;
};

function titleCase(value: string) {
  return value
    .split(" ")
    .filter(Boolean)
    .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1).toLowerCase()}`)
    .join(" ");
}

function getLatestValue(current: string | null, next: string | null | undefined) {
  if (!next) return current;
  if (!current) return next;
  return next > current ? next : current;
}

export function parseMoney(value: number | string | null | undefined) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return 0;

  const normalized = value.replace(/[$,\s]/g, "");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatCurrency(value: number | null | undefined) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value ?? 0);
}

export function normalizeInvoiceStatus(value: string | null | undefined) {
  const normalized = cleanDisplayValue(value)
    .replace(/[_-]+/g, " ")
    .toLowerCase();

  if (!normalized) return "Imported";
  if (normalized.includes("credit")) return "Credit";
  if (normalized.includes("awaiting")) return "Awaiting Payment";
  if (normalized.includes("partially")) return "Partially Paid";
  if (normalized === "paid") return "Paid";
  if (normalized === "overdue") return "Overdue";
  if (normalized === "draft") return "Draft";
  if (normalized === "submitted") return "Submitted";
  if (normalized === "void") return "Void";
  if (normalized === "mixed") return "Mixed";
  return titleCase(normalized);
}

export function getInvoiceTotal(invoice: InvoiceRow) {
  return parseMoney(invoice.invoice_total);
}

export function getAmountPaid(invoice: InvoiceRow) {
  return parseMoney(invoice.amount_paid);
}

export function getBalanceDue(invoice: InvoiceRow) {
  const explicit = parseMoney(invoice.balance_due);
  if (explicit > 0 || explicit < 0) return explicit;

  const remainder = getInvoiceTotal(invoice) - getAmountPaid(invoice);
  return Math.abs(remainder) < 0.005 ? 0 : remainder;
}

export function isInvoicePaid(invoice: InvoiceRow) {
  const status = normalizeInvoiceStatus(invoice.invoice_status);
  const balance = getBalanceDue(invoice);
  if (isInvoiceCredit(invoice)) return false;
  if (status === "Paid") return balance >= -0.01;
  return Math.abs(balance) <= 0.01;
}

export function isInvoiceCredit(invoice: InvoiceRow) {
  const status = normalizeInvoiceStatus(invoice.invoice_status);
  return status === "Credit" || getBalanceDue(invoice) < -0.01;
}

export function isInvoiceOpen(invoice: InvoiceRow) {
  const status = normalizeInvoiceStatus(invoice.invoice_status);
  if (status === "Void") return false;
  return getBalanceDue(invoice) > 0;
}

export function isInvoiceStatementBalance(invoice: InvoiceRow) {
  const status = normalizeInvoiceStatus(invoice.invoice_status);
  if (status === "Void") return false;
  return Math.abs(getBalanceDue(invoice)) > 0.01;
}

export function isInvoiceOverdue(invoice: InvoiceRow, today = new Date()) {
  if (!isInvoiceOpen(invoice) || !invoice.due_date) return false;
  const due = new Date(`${invoice.due_date}T00:00:00`);
  return due < new Date(`${today.toISOString().slice(0, 10)}T00:00:00`);
}

export function isInvoicePaidRecently(invoice: InvoiceRow, days = 30) {
  if (!isInvoicePaid(invoice)) return false;
  const dateValue = invoice.last_synced_at ?? invoice.invoice_date ?? invoice.created_at ?? null;
  if (!dateValue) return false;

  const referenceDate = new Date(dateValue);
  if (Number.isNaN(referenceDate.getTime())) return false;

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  return referenceDate >= cutoff;
}

export function isPreservedSnapshotInvoice(invoice: InvoiceRow | null | undefined) {
  if (!invoice) return false;
  return (
    PRESERVED_SNAPSHOT_ID_PREFIXES.some((prefix) => String(invoice.id || "").startsWith(prefix)) ||
    cleanDisplayValue(invoice.notes).toLowerCase().includes("customer_financials snapshot")
  );
}

export function getInvoiceJobIdMarker(invoice: Pick<InvoiceRow, "notes"> | null | undefined) {
  const match = cleanDisplayValue(invoice?.notes).match(/\[job:([0-9a-f-]{36})\]/i);
  return match?.[1]?.toLowerCase() || "";
}

function isExtraChargeRollupInvoice(invoice: Pick<InvoiceRow, "notes" | "reference_label"> | null | undefined) {
  return (
    cleanDisplayValue(invoice?.reference_label).toLowerCase() === "job extra charge" ||
    cleanDisplayValue(invoice?.notes).toLowerCase().includes("[extracharge]")
  );
}

export function getFinancialRollupInvoices<
  T extends Pick<InvoiceRow, "invoice_status" | "notes" | "reference_label"> & {
    xero_invoice_id?: string | null;
  },
>(
  invoices: T[]
) {
  const manualJobInvoiceIds = new Set(
    invoices
      .filter((invoice) => !cleanDisplayValue(invoice.xero_invoice_id) && !isExtraChargeRollupInvoice(invoice))
      .map(getInvoiceJobIdMarker)
      .filter(Boolean)
  );

  return invoices.filter((invoice) => {
    if (normalizeInvoiceStatus(invoice.invoice_status) === "Void") return false;

    const jobId = getInvoiceJobIdMarker(invoice);
    if (!jobId || !cleanDisplayValue(invoice.xero_invoice_id)) return true;
    return !manualJobInvoiceIds.has(jobId);
  });
}

export function getInvoiceSourceLabel(invoices: InvoiceRow[]) {
  const preservedCount = invoices.filter(isPreservedSnapshotInvoice).length;
  if (preservedCount === 0) return "Invoice";
  if (preservedCount === invoices.length) return "Preserved Snapshot";
  return "Mixed";
}

export function isMissingRelationError(error: unknown, relationName?: string) {
  if (!error || typeof error !== "object") return false;

  const maybeError = error as {
    message?: string | null;
    details?: string | null;
    hint?: string | null;
    code?: string | null;
  };

  const haystack = [
    maybeError.code,
    maybeError.message,
    maybeError.details,
    maybeError.hint,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (!haystack) return false;

  const relationToken = relationName?.toLowerCase() ?? "";

  return (
    (haystack.includes("does not exist") && (!relationToken || haystack.includes(relationToken))) ||
    (haystack.includes("could not find the table") && (!relationToken || haystack.includes(relationToken))) ||
    (haystack.includes("schema cache") && (!relationToken || haystack.includes(relationToken)))
  );
}

export function getFinancialSetupMessage(relationName = "invoices") {
  return `Financial tracking is not available yet. Ask an owner or admin to finish setup for ${relationName} and related records.`;
}

function getInvoiceSortStamp(invoice: InvoiceRow) {
  return invoice.invoice_date ?? invoice.last_synced_at ?? invoice.created_at ?? "";
}

export function mergeInvoicesWithFinancialFallback(
  invoices: InvoiceRow[],
  financialSnapshots: FinancialSnapshotRow[]
) {
  const customersWithInvoices = new Set(
    invoices.map((invoice) => invoice.customer_id).filter(Boolean)
  );

  const fallbackInvoices = financialSnapshots
    .filter(
      (snapshot) =>
        Boolean(snapshot.customer_id) &&
        !customersWithInvoices.has(snapshot.customer_id) &&
        (parseMoney(snapshot.invoice_total) > 0 ||
          parseMoney(snapshot.amount_paid) > 0 ||
          Math.abs(parseMoney(snapshot.balance_due)) > 0.01 ||
          cleanDisplayValue(snapshot.xero_invoice_id))
    )
    .map<InvoiceRow>((snapshot) => ({
      id: `snapshot-${snapshot.id}`,
      customer_id: snapshot.customer_id,
      invoice_number:
        cleanDisplayValue(snapshot.xero_invoice_id) ||
        `SNAPSHOT-${String(snapshot.customer_id).slice(0, 8).toUpperCase()}`,
      invoice_status: cleanDisplayValue(snapshot.invoice_status) || "Imported",
      invoice_total: snapshot.invoice_total,
      amount_paid: snapshot.amount_paid,
      balance_due: snapshot.balance_due,
      invoice_date: snapshot.last_synced_at?.slice(0, 10) ?? null,
      due_date: null,
      last_synced_at: snapshot.last_synced_at ?? null,
      created_at: snapshot.created_at ?? snapshot.last_synced_at ?? null,
      xero_invoice_id: cleanDisplayValue(snapshot.xero_invoice_id) || null,
      xero_contact_email:
        cleanDisplayValue(snapshot.xero_contact_id).includes("@")
          ? cleanDisplayValue(snapshot.xero_contact_id)
          : null,
      notes: "Derived from customer_financials snapshot.",
    }));

  return [...invoices, ...fallbackInvoices].sort((a, b) => {
    const sortDiff = getInvoiceSortStamp(b).localeCompare(getInvoiceSortStamp(a));
    if (sortDiff !== 0) return sortDiff;
    return String(b.invoice_number || "").localeCompare(String(a.invoice_number || ""));
  });
}

export function aggregateCustomerBalances(
  customers: CustomerLike[],
  invoices: InvoiceRow[]
) {
  const rollupInvoices = getFinancialRollupInvoices(invoices);
  const summaryMap = new Map<string, CustomerFinancialSummary>();

  customers.forEach((customer) => {
    summaryMap.set(customer.id, {
      customerId: customer.id,
      customerName: cleanDisplayValue(customer.name) || "Unnamed Customer",
      customerPhone: getDisplayPhone(customer.phone) || "",
      customerEmail: cleanDisplayValue(customer.email) || "",
      customerAddress: cleanDisplayValue(customer.address) || "",
      invoiceCount: 0,
      openInvoiceCount: 0,
      overdueInvoiceCount: 0,
      preservedInvoiceCount: 0,
      normalizedInvoiceCount: 0,
      totalInvoiceAmount: 0,
      totalPaidAmount: 0,
      totalBalanceDue: 0,
      openBalanceDue: 0,
      creditBalance: 0,
      paidOrZeroInvoiceCount: 0,
      creditInvoiceCount: 0,
      lastInvoiceDate: null,
      lastSyncedAt: null,
      status: "clear",
      invoices: [],
    });
  });

  rollupInvoices.forEach((invoice) => {
    if (!invoice.customer_id) return;

    const existing =
      summaryMap.get(invoice.customer_id) ??
      ({
        customerId: invoice.customer_id,
        customerName:
          cleanDisplayValue(invoice.xero_contact_name) || "Linked Customer",
        customerPhone: "",
        customerEmail: cleanDisplayValue(invoice.xero_contact_email) || "",
        customerAddress: "",
        invoiceCount: 0,
        openInvoiceCount: 0,
        overdueInvoiceCount: 0,
        preservedInvoiceCount: 0,
        normalizedInvoiceCount: 0,
        totalInvoiceAmount: 0,
        totalPaidAmount: 0,
        totalBalanceDue: 0,
        openBalanceDue: 0,
        creditBalance: 0,
        paidOrZeroInvoiceCount: 0,
        creditInvoiceCount: 0,
        lastInvoiceDate: null,
        lastSyncedAt: null,
        status: "clear" as const,
        invoices: [],
      } satisfies CustomerFinancialSummary);

    existing.invoiceCount += 1;
    const balanceDue = getBalanceDue(invoice);
    if (isPreservedSnapshotInvoice(invoice)) existing.preservedInvoiceCount += 1;
    else existing.normalizedInvoiceCount += 1;
    existing.totalInvoiceAmount += getInvoiceTotal(invoice);
    existing.totalPaidAmount += getAmountPaid(invoice);
    existing.totalBalanceDue += balanceDue;
    if (balanceDue > 0.01) {
      existing.openBalanceDue += balanceDue;
    } else if (balanceDue < -0.01) {
      existing.creditBalance += Math.abs(balanceDue);
      existing.creditInvoiceCount += 1;
    } else {
      existing.paidOrZeroInvoiceCount += 1;
    }
    if (isInvoiceOpen(invoice)) existing.openInvoiceCount += 1;
    if (isInvoiceOverdue(invoice)) existing.overdueInvoiceCount += 1;
    existing.lastInvoiceDate = getLatestValue(existing.lastInvoiceDate, invoice.invoice_date);
    existing.lastSyncedAt = getLatestValue(
      existing.lastSyncedAt,
      invoice.last_synced_at ?? invoice.created_at ?? null
    );
    existing.invoices.push(invoice);

    summaryMap.set(invoice.customer_id, existing);
  });

  const summaries = Array.from(summaryMap.values()).map((summary) => {
    const roundedBalance =
      Math.abs(summary.totalBalanceDue) < 0.005 ? 0 : summary.totalBalanceDue;

    return {
      ...summary,
      totalBalanceDue: roundedBalance,
      openBalanceDue: Math.abs(summary.openBalanceDue) < 0.005 ? 0 : summary.openBalanceDue,
      creditBalance: Math.abs(summary.creditBalance) < 0.005 ? 0 : summary.creditBalance,
      status:
        summary.overdueInvoiceCount > 0
          ? "overdue"
          : roundedBalance > 0
            ? "open"
            : roundedBalance < -0.01
              ? "credit"
              : summary.invoiceCount > 0
                ? "paid"
                : "clear",
    };
  });

  return summaries.sort((a, b) => {
    if (b.totalBalanceDue !== a.totalBalanceDue) {
      return b.totalBalanceDue - a.totalBalanceDue;
    }
    return a.customerName.localeCompare(b.customerName);
  });
}

export function summarizeInvoiceCollection(invoices: InvoiceRow[]) {
  const customersWithBalance = new Set<string>();
  const rollupInvoices = getFinancialRollupInvoices(invoices);

  const summary = rollupInvoices.reduce<InvoiceCollectionSummary>(
    (accumulator, invoice) => {
      const balanceDue = getBalanceDue(invoice);
      accumulator.invoiceCount += 1;
      accumulator.totalInvoiceAmount += getInvoiceTotal(invoice);
      accumulator.totalPaidAmount += getAmountPaid(invoice);
      accumulator.totalBalanceDue += balanceDue;
      if (isPreservedSnapshotInvoice(invoice)) accumulator.preservedInvoiceCount += 1;

      if (isInvoiceOpen(invoice)) {
        accumulator.openInvoiceCount += 1;
        accumulator.openDueTotal += balanceDue;
        if (invoice.customer_id) customersWithBalance.add(invoice.customer_id);
      }

      if (balanceDue < -0.01) {
        accumulator.creditInvoiceCount += 1;
        accumulator.creditTotal += Math.abs(balanceDue);
      } else if (!isInvoiceOpen(invoice)) {
        accumulator.paidOrZeroInvoiceCount += 1;
      }

      if (isInvoiceOverdue(invoice)) accumulator.overdueInvoiceCount += 1;
      if (isInvoicePaidRecently(invoice)) accumulator.paidRecentlyCount += 1;

      return accumulator;
    },
    {
      invoiceCount: 0,
      openInvoiceCount: 0,
      overdueInvoiceCount: 0,
      preservedInvoiceCount: 0,
      paidRecentlyCount: 0,
      totalInvoiceAmount: 0,
      totalPaidAmount: 0,
      totalBalanceDue: 0,
      openDueTotal: 0,
      creditTotal: 0,
      paidOrZeroInvoiceCount: 0,
      creditInvoiceCount: 0,
      customersWithBalanceCount: 0,
    }
  );

  summary.customersWithBalanceCount = customersWithBalance.size;
  summary.totalBalanceDue = Math.abs(summary.totalBalanceDue) < 0.005 ? 0 : summary.totalBalanceDue;
  summary.openDueTotal = Math.abs(summary.openDueTotal) < 0.005 ? 0 : summary.openDueTotal;
  summary.creditTotal = Math.abs(summary.creditTotal) < 0.005 ? 0 : summary.creditTotal;
  return summary;
}
