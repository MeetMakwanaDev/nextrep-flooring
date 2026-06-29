import { getDisplayPhone } from "@/lib/contact-fields";
import { formatMoney } from "@/lib/optional-data";
import { CLOSEOUT_STATE, JOB_STATUS } from "@/lib/job-workflow";
import { getFinancialRollupInvoices } from "@/lib/customer-financials";
import { roundMoney } from "@/lib/xero-financial-import-parser";
export const PAGE_SIZE = 50;
export const FINANCIAL_SEARCH_SUGGESTION_LIMIT = 12;

export const INVOICE_STATUS_OPTIONS = [
  "Awaiting Payment",
  "Partially Paid",
  "Paid",
  "Overdue",
  "Credit",
];

export const INVOICE_FILTER_STATUS_OPTIONS = [
  ...INVOICE_STATUS_OPTIONS,
  "Mixed",
];

export const EMPTY_JOB_SUMMARY: JobSummary = { total: 0, open: 0, closed: 0 };
export const EMPTY_FINANCIAL_BALANCE_TOTALS: FinancialBalanceTotals = {
  openDueBalance: 0,
  creditBalance: 0,
  netOwed: 0,
  openDueAccountCount: 0,
  creditAccountCount: 0,
};

export type CustomerOption = {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  address?: string | null;
  city: string | null;
  state: string | null;
  zip?: string | null;
};

export type FinancialRow = {
  id: string;
  customer_id: string;
  xero_contact_id: string | null;
  xero_invoice_id: string | null;
  invoice_total: number | null;
  amount_paid: number | null;
  balance_due: number | null;
  invoice_status: string | null;
  last_synced_at: string | null;
  customers?: CustomerOption | CustomerOption[] | null;
  jobSummary?: JobSummary;
  openInvoiceRefs?: string[];
  openInvoiceCount?: number;
};

export type JobSummary = {
  total: number;
  open: number;
  closed: number;
};

export type FinancialBalanceTotals = {
  openDueBalance: number;
  creditBalance: number;
  netOwed: number;
  openDueAccountCount: number;
  creditAccountCount: number;
};

export type FinancialBalanceSummaryRow = Pick<FinancialRow, "customer_id" | "balance_due">;

export type FinancialPageTotals = {
  invoice: number;
  paid: number;
  balance: number;
  openDueBalance: number;
  open: number;
  credits: number;
  creditBalance: number;
  paidZero: number;
  overdue: number;
  jobs: number;
  openJobs: number;
  closedJobs: number;
};

export type ManualBalanceAdjustmentMode = "direct" | "increase" | "decrease";

export type ManualBalancePreferredRow = Pick<FinancialRow, "id" | "customer_id" | "xero_invoice_id">;

export type ManualBalanceHistoryRow = {
  id: string;
  invoice_number: string | null;
  xero_invoice_id?: string | null;
  invoice_status: string | null;
  invoice_total: number | null;
  amount_paid: number | null;
  balance_due: number | null;
  notes: string | null;
  last_synced_at: string | null;
  updated_at?: string | null;
  created_at?: string | null;
};

export type ManualBalanceInvoiceRow = ManualBalanceHistoryRow & {
  customer_id: string;
  xero_contact_email?: string | null;
  xero_contact_name?: string | null;
  customers?: CustomerOption | CustomerOption[] | null;
};

export type CustomerJobCountRow = {
  id: string;
  customer_id: string | null;
  status: string | null;
  closed_out_at?: string | null;
  closeout_state?: string | null;
};

export type FinancialOpenInvoiceReferenceRow = {
  customer_id: string | null;
  invoice_number: string | null;
  xero_invoice_id: string | null;
};

export type CollectionDetailSegment = {
  label: string;
  tone: "info" | "balance" | "muted";
};

export type FinancialSearchSuggestion = {
  value: string;
  category: string;
  detail: string;
};

export type XeroImportPreviewMessageInput = {
  previewInvoiceCount: number;
  matchedCustomerCount: number;
  unmatchedCustomerCount: number;
  matchedJobLinkCount: number;
  existingFinancialRecordCount: number;
};

export type XeroImportResultMessageInput = {
  invoiceUpdateCount: number;
  paidOrClearCount: number;
  creditTotal: number;
  openBalanceAfterSync: number;
  openDueCustomerCount: number;
  matchedJobLinkCount: number;
  unmatchedCustomerCount: number;
};

export type FinancialManualBalanceInvoicePayload = {
  invoice_number: string;
  xero_invoice_id: string;
  invoice_total: number | null;
  amount_paid: number | null;
  balance_due: number | null;
  invoice_status: string;
  xero_contact_name: string | null;
  xero_contact_email: string | null;
  reference_label: "Manual Adjustment";
  notes: string;
  last_synced_at: string;
};

export type FinancialManualBalanceSaveModel =
  | {
      ok: true;
      customerId: string;
      selectedFinancialId: string;
      invoicePayload: FinancialManualBalanceInvoicePayload;
    }
  | {
      ok: false;
      error: string;
    };

export type FinancialInvoiceRollupRow = {
  invoice_number: string | null;
  xero_invoice_id: string | null;
  invoice_status: string | null;
  invoice_total: number | null;
  amount_paid: number | null;
  balance_due: number | null;
  xero_contact_name: string | null;
  xero_contact_email: string | null;
  notes?: string | null;
  last_synced_at: string | null;
  updated_at?: string | null;
  created_at?: string | null;
};

export type CustomerFinancialSnapshotPayload = {
  customer_id: string;
  xero_contact_id: string | null;
  xero_invoice_id: string | null;
  invoice_total: number;
  amount_paid: number;
  balance_due: number;
  invoice_status: string;
  last_synced_at: string;
};

export function cleanDisplayValue(value: string | null | undefined) {
  const trimmed = (value || "").trim();
  if (!trimmed || trimmed.toLowerCase() === "edit") return "";
  return trimmed;
}

export function getCustomer(row: FinancialRow) {
  if (Array.isArray(row.customers)) return row.customers[0] ?? null;
  return row.customers ?? null;
}

export function getCustomerName(row: FinancialRow) {
  return cleanDisplayValue(getCustomer(row)?.name) || "Customer";
}

export function getCustomerLocation(row: FinancialRow) {
  const customer = getCustomer(row);
  const city = cleanDisplayValue(customer?.city);
  const state = cleanDisplayValue(customer?.state);
  const address = cleanDisplayValue(customer?.address);
  if (city && state) return `${city}, ${state}`;
  return city || state || address || "--";
}

export function getBalanceValue(row: FinancialRow) {
  return Number(row.balance_due || 0);
}

export function isOpenDueBalance(balance: number) {
  return balance > 0.01;
}

export function isCreditBalance(balance: number) {
  return balance < -0.01;
}

export function summarizeFinancialBalanceTotals(rows: FinancialBalanceSummaryRow[]): FinancialBalanceTotals {
  const openDueCustomerIds = new Set<string>();
  const creditCustomerIds = new Set<string>();
  let openDueBalance = 0;
  let creditBalance = 0;

  rows.forEach((row) => {
    const balance = Number(row.balance_due || 0);
    if (isOpenDueBalance(balance)) {
      openDueCustomerIds.add(row.customer_id);
      openDueBalance += balance;
    }
    if (isCreditBalance(balance)) {
      creditCustomerIds.add(row.customer_id);
      creditBalance += Math.abs(balance);
    }
  });

  return {
    openDueBalance,
    creditBalance,
    netOwed: openDueBalance - creditBalance,
    openDueAccountCount: openDueCustomerIds.size,
    creditAccountCount: creditCustomerIds.size,
  };
}

export function getCustomerContact(row: FinancialRow) {
  const customer = getCustomer(row);
  return (
    getDisplayPhone(customer?.phone) ||
    cleanDisplayValue(customer?.email) ||
    cleanDisplayValue(row.xero_contact_id)
  );
}

export function getCollapsedInvoiceRefs(refs: string[], count = refs.length) {
  const cleanedRefs = refs.map(cleanDisplayValue).filter(Boolean);
  if (cleanedRefs.length === 0) return "";

  const firstRef = cleanedRefs[0];
  const remainingCount = Math.max(count - 1, 0);
  return remainingCount > 0 ? `${firstRef} +${remainingCount}` : firstRef;
}

export function splitBundledInvoiceRefs(value: string | null | undefined) {
  return cleanDisplayValue(value)
    .split(",")
    .map((part) => cleanDisplayValue(part))
    .filter(Boolean);
}

export function getOpenBalanceInvoiceLabel(row: FinancialRow) {
  if (!isOpenDueBalance(getBalanceValue(row))) return "";

  const openRefs = row.openInvoiceRefs ?? [];
  const openCount = row.openInvoiceCount ?? openRefs.length;
  const collapsedOpenRefs = getCollapsedInvoiceRefs(openRefs, openCount);
  if (collapsedOpenRefs) return `Open balance invoice ${collapsedOpenRefs}`;

  return "Open balance";
}

export function getFinancialInvoiceCellLabel(row: FinancialRow) {
  const openLabel = getOpenBalanceInvoiceLabel(row).replace(/^Open balance invoice\s+/, "");
  if (openLabel) return openLabel;

  const collapsedRefs = getCollapsedInvoiceRefs(splitBundledInvoiceRefs(row.xero_invoice_id));
  return collapsedRefs || "--";
}

export function getCollectionPriority(row: FinancialRow) {
  const balance = getBalanceValue(row);
  const status = cleanDisplayValue(row.invoice_status).toLowerCase();

  if (balance < -0.01 || status === "credit") return "Credit";
  if (status === "overdue") return "Overdue";
  if ((row.jobSummary?.open || 0) > 0) return "Active job";
  if (balance > 0) return "Open";
  return "Clear";
}

export function getCollectionDetail(row: FinancialRow) {
  const openBalanceLabel = isOpenDueBalance(getBalanceValue(row))
    ? [getOpenBalanceInvoiceLabel(row), formatMoney(row.balance_due)]
        .filter(Boolean)
        .join(" / ")
    : getFinancialInvoiceCellLabel(row) !== "--"
      ? `Invoice ${getFinancialInvoiceCellLabel(row)}`
      : "";
  const openJobs = row.jobSummary?.open || 0;

  return [
    getCustomerContact(row),
    openBalanceLabel,
    openJobs > 0 ? `${openJobs} open job${openJobs === 1 ? "" : "s"}` : "",
  ]
    .filter(Boolean)
    .join(" / ");
}

export function getCollectionDetailSegments(row: FinancialRow): CollectionDetailSegment[] {
  const segments: CollectionDetailSegment[] = [];
  const contact = getCustomerContact(row);
  const balance = getBalanceValue(row);
  const invoiceLabel = getFinancialInvoiceCellLabel(row);
  const openJobs = row.jobSummary?.open || 0;

  if (contact) {
    segments.push({ label: contact, tone: "info" });
  }

  if (isOpenDueBalance(balance)) {
    const openCount = Math.max(row.openInvoiceCount ?? row.openInvoiceRefs?.length ?? 1, 1);
    segments.push({ label: `(${openCount}) Open`, tone: "info" });
    segments.push({ label: invoiceLabel !== "--" ? invoiceLabel : "Open balance", tone: "info" });
    segments.push({ label: formatMoney(row.balance_due), tone: "balance" });
  } else if (invoiceLabel !== "--") {
    segments.push({ label: invoiceLabel, tone: "muted" });
  }

  if (openJobs > 0) {
    segments.push({
      label: `${openJobs} open job${openJobs === 1 ? "" : "s"}`,
      tone: "info",
    });
  }

  return segments;
}

export function summarizeFinancialRows(records: FinancialRow[]): FinancialPageTotals {
  return records.reduce(
    (summary, row) => {
      const balance = getBalanceValue(row);
      summary.invoice += Number(row.invoice_total || 0);
      summary.paid += Number(row.amount_paid || 0);
      summary.balance += balance;
      if (isOpenDueBalance(balance)) {
        summary.open += 1;
        summary.openDueBalance += balance;
      }
      if (isCreditBalance(balance)) {
        summary.credits += 1;
        summary.creditBalance += Math.abs(balance);
      }
      if (!isOpenDueBalance(balance) && !isCreditBalance(balance)) summary.paidZero += 1;
      if (cleanDisplayValue(row.invoice_status).toLowerCase() === "overdue") summary.overdue += 1;
      summary.jobs += row.jobSummary?.total || 0;
      summary.openJobs += row.jobSummary?.open || 0;
      summary.closedJobs += row.jobSummary?.closed || 0;
      return summary;
    },
    {
      invoice: 0,
      paid: 0,
      balance: 0,
      openDueBalance: 0,
      open: 0,
      credits: 0,
      creditBalance: 0,
      paidZero: 0,
      overdue: 0,
      jobs: 0,
      openJobs: 0,
      closedJobs: 0,
    }
  );
}

export function getOpenBalanceCollectionQueue(records: FinancialRow[], limit = 5) {
  return records
    .filter((row) => isOpenDueBalance(getBalanceValue(row)))
    .sort((left, right) => getBalanceValue(right) - getBalanceValue(left))
    .slice(0, limit);
}

export function getManualBalanceOptions(rows: FinancialRow[]) {
  return rows
    .filter((row) => isOpenDueBalance(getBalanceValue(row)))
    .sort((left, right) => getBalanceValue(right) - getBalanceValue(left));
}

export function getManualBalanceContext(row: FinancialRow | null) {
  if (!row) return "";

  const invoiceId = cleanDisplayValue(row.xero_invoice_id);
  return [
    invoiceId ? `Invoice ${invoiceId}` : "",
    `${formatMoney(row.balance_due)} due`,
  ]
    .filter(Boolean)
    .join(" / ");
}

export function getManualBalanceSelectionModel({
  rows,
  selectedFinancialId,
}: {
  rows: FinancialRow[];
  selectedFinancialId: string;
}) {
  const options = getManualBalanceOptions(rows);
  const selectedRow = options.find((row) => row.id === selectedFinancialId) || null;

  return {
    options,
    selectedRow,
    selectedCustomerName: selectedRow ? getCustomerName(selectedRow) : "",
    selectedContext: getManualBalanceContext(selectedRow),
  };
}

export function getFinancialSearchSuggestions({
  customers,
  records,
  search,
  limit = FINANCIAL_SEARCH_SUGGESTION_LIMIT,
}: {
  customers: CustomerOption[];
  records: FinancialRow[];
  search: string;
  limit?: number;
}): FinancialSearchSuggestion[] {
  const term = search.toLowerCase().trim();
  const suggestions = new Map<
    string,
    FinancialSearchSuggestion & { priority: number }
  >();

  function addSuggestion(
    value: string | null | undefined,
    category: string,
    detailParts: Array<string | null | undefined>,
    priority: number
  ) {
    const cleaned = cleanDisplayValue(value);
    if (!cleaned) return;

    const detail = detailParts
      .map(cleanDisplayValue)
      .filter((part) => part && part.toLowerCase() !== cleaned.toLowerCase())
      .join(" / ");
    const key = `${category}:${cleaned.toLowerCase()}`;
    const existing = suggestions.get(key);

    if (!existing || priority < existing.priority) {
      suggestions.set(key, { value: cleaned, category, detail, priority });
    }
  }

  customers.forEach((customer) => {
    const name = cleanDisplayValue(customer.name);
    const phone = getDisplayPhone(customer.phone);
    const location = [customer.city, customer.state].map(cleanDisplayValue).filter(Boolean).join(", ");

    addSuggestion(name, "Customer", [phone, customer.email, location], 1);
    addSuggestion(phone, "Phone", [name, customer.email, location], 2);
    addSuggestion(customer.email, "Email", [name, phone, location], 2);
    addSuggestion(customer.city, "City", [name, customer.state], 3);
    addSuggestion(customer.state, "State", [name, customer.city], 4);
  });

  records.forEach((row) => {
    const customerName = getCustomerName(row);
    const invoiceStatus = cleanDisplayValue(row.invoice_status);
    const balanceLabel = formatMoney(getBalanceValue(row));

    addSuggestion(row.xero_invoice_id, "Invoice", [customerName, invoiceStatus, balanceLabel], 1);
    addSuggestion(row.xero_contact_id, "Xero Contact", [customerName, invoiceStatus, balanceLabel], 3);
    addSuggestion(invoiceStatus, "Status", [customerName, row.xero_invoice_id, balanceLabel], 4);
  });

  return Array.from(suggestions.values())
    .filter((suggestion) => {
      if (!term) return true;
      return `${suggestion.value} ${suggestion.category} ${suggestion.detail}`.toLowerCase().includes(term);
    })
    .sort((left, right) => {
      if (!term) {
        return left.priority - right.priority || left.value.localeCompare(right.value);
      }

      const leftValue = left.value.toLowerCase();
      const rightValue = right.value.toLowerCase();
      const leftStarts = leftValue.startsWith(term) ? 0 : 1;
      const rightStarts = rightValue.startsWith(term) ? 0 : 1;

      return (
        leftStarts - rightStarts ||
        left.priority - right.priority ||
        left.value.localeCompare(right.value)
      );
    })
    .slice(0, limit)
    .map(({ value, category, detail }) => ({ value, category, detail }));
}

export function buildFinancialPageExportModel(page: number, records: FinancialRow[]) {
  return {
    fileName: `financial-balances-page-${page}.csv`,
    headers: [
      "Customer",
      "Contact",
      "Location",
      "Invoice Status",
      "Xero Contact / Email",
      "Xero Invoice",
      "Invoice Total",
      "Paid",
      "Balance Due",
      "Open Jobs",
      "Total Jobs",
      "Last Synced",
      "Customer ID",
    ],
    rows: records.map((row) => [
      getCustomerName(row),
      getCustomerContact(row),
      getCustomerLocation(row),
      row.invoice_status || "",
      row.xero_contact_id || "",
      row.xero_invoice_id || "",
      Number(row.invoice_total || 0),
      Number(row.amount_paid || 0),
      getBalanceValue(row),
      row.jobSummary?.open || 0,
      row.jobSummary?.total || 0,
      row.last_synced_at || "",
      row.customer_id,
    ]),
  };
}

export function isClosedJobCount(row: CustomerJobCountRow) {
  const status = cleanDisplayValue(row.status).toLowerCase();
  return (
    Boolean(row.closed_out_at) ||
    row.closeout_state === CLOSEOUT_STATE.CLOSED_OUT ||
    status === JOB_STATUS.COMPLETE.toLowerCase() ||
    status === JOB_STATUS.CANCELLED.toLowerCase()
  );
}

export function summarizeCustomerJobs(rows: CustomerJobCountRow[]) {
  const summaries = new Map<string, JobSummary>();

  rows.forEach((row) => {
    if (!row.customer_id) return;
    const current = summaries.get(row.customer_id) || { total: 0, open: 0, closed: 0 };
    current.total += 1;
    if (isClosedJobCount(row)) current.closed += 1;
    else current.open += 1;
    summaries.set(row.customer_id, current);
  });

  return summaries;
}

export function buildOpenInvoiceRefsByCustomer(rows: FinancialOpenInvoiceReferenceRow[]) {
  const refsByCustomer = new Map<string, string[]>();

  rows.forEach((invoice) => {
    if (!invoice.customer_id) return;
    const ref = cleanDisplayValue(invoice.invoice_number) || cleanDisplayValue(invoice.xero_invoice_id);
    if (!ref) return;
    const current = refsByCustomer.get(invoice.customer_id) ?? [];
    current.push(ref);
    refsByCustomer.set(invoice.customer_id, current);
  });

  return new Map(
    Array.from(refsByCustomer.entries()).map(([customerId, refs]) => [
      customerId,
      { refs: Array.from(new Set(refs)), count: refs.length },
    ])
  );
}

export function attachFinancialRelatedContext({
  jobSummaries,
  openInvoiceRefsByCustomer,
  rows,
}: {
  jobSummaries: Map<string, JobSummary>;
  openInvoiceRefsByCustomer: Map<string, { refs: string[]; count: number }>;
  rows: FinancialRow[];
}) {
  return rows.map((row) => ({
    ...row,
    jobSummary: jobSummaries.get(row.customer_id) || EMPTY_JOB_SUMMARY,
    openInvoiceRefs: openInvoiceRefsByCustomer.get(row.customer_id)?.refs ?? [],
    openInvoiceCount: openInvoiceRefsByCustomer.get(row.customer_id)?.count ?? 0,
  }));
}

export function parseMoneyInput(value: string) {
  const cleaned = value.replace(/[$,]/g, "").trim();
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function formatMoneyForInput(value: number | null | undefined) {
  return roundMoney(Number(value || 0)).toFixed(2);
}

export function hasBundledInvoiceReference(value: string | null | undefined) {
  return cleanDisplayValue(value).includes(",");
}

export function isSingleManualBalanceInvoice(invoice: ManualBalanceInvoiceRow) {
  return !hasBundledInvoiceReference(invoice.invoice_number) && !hasBundledInvoiceReference(invoice.xero_invoice_id);
}

export function getManualBalanceOptionLabel(row: FinancialRow) {
  const invoiceId = cleanDisplayValue(row.xero_invoice_id);
  return `${getCustomerName(row)} - ${formatMoney(row.balance_due)}${invoiceId ? ` - Invoice ${invoiceId}` : ""}`;
}

export function getManualAdjustmentNote({
  mode,
  amount,
  note,
  beforeBalance,
  afterBalance,
}: {
  mode: ManualBalanceAdjustmentMode;
  amount: number | null;
  note: string;
  beforeBalance: number;
  afterBalance: number;
}) {
  const modeLabel =
    mode === "increase"
      ? `Additional charge ${amount !== null ? formatMoney(amount) : ""}`.trim()
      : mode === "decrease"
        ? `Credit/discount ${amount !== null ? formatMoney(amount) : ""}`.trim()
        : "Direct balance edit";
  const cleanedNote = cleanDisplayValue(note);
  return [
    `Manual adjustment: ${modeLabel}.`,
    `Balance ${formatMoney(beforeBalance)} -> ${formatMoney(afterBalance)}.`,
    cleanedNote ? `Reason: ${cleanedNote}` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function buildFinancialManualBalanceSaveModel({
  amountPaid,
  balanceDue,
  customerId,
  customers,
  invoiceStatus,
  invoiceTotal,
  lastSyncedAt,
  manualAdjustmentAmount,
  manualAdjustmentMode,
  manualAdjustmentNote,
  manualBalanceEditing,
  selectedFinancialId,
  selectedManualBalanceRow,
  xeroContactId,
  xeroInvoiceId,
}: {
  amountPaid: string;
  balanceDue: string;
  customerId: string;
  customers: CustomerOption[];
  invoiceStatus: string;
  invoiceTotal: string;
  lastSyncedAt: string;
  manualAdjustmentAmount: string;
  manualAdjustmentMode: ManualBalanceAdjustmentMode;
  manualAdjustmentNote: string;
  manualBalanceEditing: boolean;
  selectedFinancialId: string;
  selectedManualBalanceRow: FinancialRow | null;
  xeroContactId: string;
  xeroInvoiceId: string;
}): FinancialManualBalanceSaveModel {
  if (!selectedManualBalanceRow || !selectedFinancialId || !customerId) {
    return { ok: false, error: "Choose an open balance before saving an adjustment." };
  }

  if (!manualBalanceEditing) {
    return { ok: false, error: "Start editing before saving a balance change." };
  }

  if (!cleanDisplayValue(manualAdjustmentNote)) {
    return { ok: false, error: "Add a short note explaining the balance change." };
  }

  const parsedInvoiceTotal = parseMoneyInput(invoiceTotal);
  const parsedAmountPaid = parseMoneyInput(amountPaid);
  const parsedBalanceDue = balanceDue.trim()
    ? parseMoneyInput(balanceDue)
    : Number(parsedInvoiceTotal || 0) - Number(parsedAmountPaid || 0);

  if (
    Number.isNaN(parsedInvoiceTotal) ||
    Number.isNaN(parsedAmountPaid) ||
    Number.isNaN(parsedBalanceDue)
  ) {
    return { ok: false, error: "Invoice total, paid, and balance must be valid numbers." };
  }

  const parsedAdjustmentAmount = manualAdjustmentMode === "direct" ? null : parseMoneyInput(manualAdjustmentAmount);

  if (
    manualAdjustmentMode !== "direct" &&
    (parsedAdjustmentAmount === null || Number.isNaN(parsedAdjustmentAmount) || parsedAdjustmentAmount <= 0)
  ) {
    return { ok: false, error: "Enter a valid increase or decrease amount." };
  }

  const selectedCustomer = customers.find((customer) => customer.id === customerId) || getCustomer(selectedManualBalanceRow);
  const cleanedXeroInvoiceId = cleanDisplayValue(xeroInvoiceId);
  const invoiceNumber =
    cleanedXeroInvoiceId ||
    cleanDisplayValue(selectedManualBalanceRow.xero_invoice_id) ||
    selectedManualBalanceRow.id;
  const contactReference = cleanDisplayValue(xeroContactId);

  return {
    ok: true,
    customerId,
    selectedFinancialId,
    invoicePayload: {
      invoice_number: invoiceNumber,
      xero_invoice_id: invoiceNumber,
      invoice_total: parsedInvoiceTotal,
      amount_paid: parsedAmountPaid,
      balance_due: parsedBalanceDue,
      invoice_status: cleanDisplayValue(invoiceStatus) || "Awaiting Payment",
      xero_contact_name:
        cleanDisplayValue(selectedCustomer?.name) ||
        (!contactReference.includes("@") ? contactReference : null),
      xero_contact_email:
        cleanDisplayValue(selectedCustomer?.email) ||
        (contactReference.includes("@") ? contactReference : null),
      reference_label: "Manual Adjustment",
      notes: getManualAdjustmentNote({
        mode: manualAdjustmentMode,
        amount: parsedAdjustmentAmount,
        note: manualAdjustmentNote,
        beforeBalance: getBalanceValue(selectedManualBalanceRow),
        afterBalance: Number(parsedBalanceDue || 0),
      }),
      last_synced_at: lastSyncedAt,
    },
  };
}

export function buildCustomerFinancialSnapshotPayloadFromInvoices({
  fallbackLastSyncedAt,
  invoices,
  targetCustomerId,
}: {
  fallbackLastSyncedAt: string;
  invoices: FinancialInvoiceRollupRow[];
  targetCustomerId: string;
}): CustomerFinancialSnapshotPayload {
  const rollupInvoices = getFinancialRollupInvoices(invoices);
  const invoiceTotal = roundMoney(
    rollupInvoices.reduce((sum, invoice) => sum + Number(invoice.invoice_total || 0), 0)
  );
  const amountPaid = roundMoney(
    rollupInvoices.reduce((sum, invoice) => sum + Number(invoice.amount_paid || 0), 0)
  );
  const balanceDue = roundMoney(
    rollupInvoices.reduce((sum, invoice) => sum + Number(invoice.balance_due || 0), 0)
  );
  const invoiceIds = Array.from(
    new Set(
      rollupInvoices
        .map((invoice) => cleanDisplayValue(invoice.xero_invoice_id) || cleanDisplayValue(invoice.invoice_number))
        .filter(Boolean)
    )
  );
  const statuses = Array.from(
    new Set(rollupInvoices.map((invoice) => cleanDisplayValue(invoice.invoice_status)).filter(Boolean))
  );
  const rollupStatus =
    balanceDue < -0.01
      ? "Credit"
      : balanceDue <= 0.01
        ? "Paid"
        : statuses.some((status) => status.toLowerCase() === "overdue")
          ? "Overdue"
          : statuses.length === 1
            ? statuses[0]
            : "Mixed";
  const syncDates = rollupInvoices
    .map((invoice) => invoice.last_synced_at || invoice.updated_at || invoice.created_at)
    .filter(Boolean)
    .sort();
  const lastSyncedAt = syncDates[syncDates.length - 1] || fallbackLastSyncedAt;
  const contactId =
    rollupInvoices
      .map((invoice) => cleanDisplayValue(invoice.xero_contact_email) || cleanDisplayValue(invoice.xero_contact_name))
      .find(Boolean) || null;

  return {
    customer_id: targetCustomerId,
    xero_contact_id: contactId,
    xero_invoice_id: invoiceIds.slice(0, 12).join(", "),
    invoice_total: invoiceTotal,
    amount_paid: amountPaid,
    balance_due: balanceDue,
    invoice_status: rollupStatus,
    last_synced_at: lastSyncedAt,
  };
}

export function buildXeroImportPreviewMessage({
  previewInvoiceCount,
  matchedCustomerCount,
  unmatchedCustomerCount,
  matchedJobLinkCount,
  existingFinancialRecordCount,
}: XeroImportPreviewMessageInput) {
  return `Preview ready: ${previewInvoiceCount} invoice${previewInvoiceCount === 1 ? "" : "s"}, ${matchedCustomerCount} matched customer${matchedCustomerCount === 1 ? "" : "s"}, ${unmatchedCustomerCount} needing review, ${matchedJobLinkCount} matched job link${matchedJobLinkCount === 1 ? "" : "s"}, and ${existingFinancialRecordCount} existing financial record${existingFinancialRecordCount === 1 ? "" : "s"} to refresh.`;
}

export function buildXeroImportResultMessage({
  invoiceUpdateCount,
  paidOrClearCount,
  creditTotal,
  openBalanceAfterSync,
  openDueCustomerCount,
  matchedJobLinkCount,
  unmatchedCustomerCount,
}: XeroImportResultMessageInput) {
  return `Imported Xero financial records: ${invoiceUpdateCount} invoice${invoiceUpdateCount === 1 ? "" : "s"} updated, ${paidOrClearCount} paid/clear, ${creditTotal > 0 ? `${formatMoney(creditTotal)} credit, ` : ""}${formatMoney(openBalanceAfterSync)} net balance across ${openDueCustomerCount} open-due customer${openDueCustomerCount === 1 ? "" : "s"}, ${matchedJobLinkCount} existing job link${matchedJobLinkCount === 1 ? "" : "s"}, and ${unmatchedCustomerCount} customer group${unmatchedCustomerCount === 1 ? "" : "s"} held for review. No jobs or customers were created.`;
}

export function isMissingUpsertConstraintError(error: unknown) {
  if (!error || typeof error !== "object") return false;

  const maybeError = error as {
    code?: string | null;
    message?: string | null;
    details?: string | null;
  };
  const haystack = [maybeError.code, maybeError.message, maybeError.details]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return haystack.includes("42p10") || haystack.includes("no unique or exclusion constraint");
}
