import { type CsvCell } from "@/lib/csv-export";
import {
  JOB_STATUS,
  cleanDisplayValue,
  deriveJobPhase,
  deriveJobStatus,
  formatJobNumber,
  getJobPhaseLabel,
  isJobClosed,
} from "@/lib/job-workflow";
import { normalizeLaborPoMaterial } from "@/lib/job-po";
import { printHtmlDocument } from "@/lib/print-html-document";
import {
  type JobLineItemRow,
  type JobScheduleEntryRow,
  type OperationalJobRecord,
  type OperationalRelatedRow,
  formatOperationalProductionQty,
  formatOperationalQty,
  getOperationalArrivalWindow,
  getOperationalDateScopedJob,
  getOperationalInstallerName,
  getOperationalMaterialTotals,
  getOperationalRelatedAddress,
  getOperationalRelatedCityState,
  getOperationalRelatedId,
  getOperationalRelatedName,
  getOperationalRelatedPhone,
  getOperationalReportDate,
  getOperationalScheduleEntries,
  getOperationalSummaryDate,
  getOperationalWorkOrderNumber,
} from "@/lib/operational-workspace";

export type ReportJob = OperationalJobRecord & {
  id: string;
  job_number: number | null;
  job_type: string | null;
  status: string | null;
  job_phase: string | null;
  material_type: string | null;
  material_details: string | null;
  quantity: number | null;
  unit: string | null;
  install_address: string | null;
  install_date: string | null;
  final_install_date: string | null;
  arrival_window: string | null;
  material_location: string | null;
  dispatch_state: string | null;
  packet_printed_at: string | null;
  dispatched_at: string | null;
  completion_date: string | null;
  closeout_state: string | null;
  customer_not_ready_until: string | null;
  installer_id: string | null;
  material_received: boolean | null;
  closed_out_at: string | null;
  created_at: string | null;
  customers?: OperationalRelatedRow;
  installers?: OperationalRelatedRow;
  schedule_entries?: JobScheduleEntryRow[] | null;
  line_items?: JobLineItemRow[] | null;
};


export type FinancialReportRow = {
  id: string;
  customer_id: string | null;
  invoice_number?: string | null;
  xero_contact_id?: string | null;
  xero_invoice_id: string | null;
  invoice_status: string | null;
  invoice_total: number | string | null;
  amount_paid: number | string | null;
  balance_due: number | string | null;
  invoice_date?: string | null;
  due_date?: string | null;
  last_synced_at: string | null;
  updated_at?: string | null;
  created_at?: string | null;
  customers?: OperationalRelatedRow;
};

export type DailyProductionRow = {
  date: string;
  jobs: number;
  carpet: number;
  hsf: number;
};

export type FinancialReportSummary = {
  total: number;
  paid: number;
  net: number;
  open: number;
  credits: number;
  openCount: number;
  creditCount: number;
};

export type ReportProductionTotals = {
  carpet: number;
  hsf: number;
};

export type CustomerSummaryReportRow = {
  customerId: string;
  customerName: string;
  phone: string;
  location: string;
  jobCount: number;
  workOrderCount: number;
  openWorkOrders: number;
  completedWorkOrders: number;
  carpet: number;
  hsf: number;
  invoiceCount: number;
  invoiceTotal: number;
  openDue: number;
  credits: number;
  latestDate: string;
};

export type ReportExportData = {
  title: string;
  subtitle: string;
  fileName: string;
  columns: string[];
  rows: CsvCell[][];
};

export type DerivedReportJob = ReportJob & {
  derivedStatus: string;
  derivedPhase: string;
  reportDate: string;
  reportRowKey: string;
  reportScheduleEntry?: JobScheduleEntryRow | null;
};

export type ReportMode = "jobs" | "production" | "financial" | "customer";
export type ReportStatusFilter = "all" | "open" | "complete";
export type FinancialReportStatusFilter = "all" | "open" | "paid" | "credits";
export type ReportSort =
  | "date_desc"
  | "date_asc"
  | "customer_asc"
  | "work_order_asc"
  | "installer_asc"
  | "material_asc"
  | "balance_desc"
  | "balance_asc";
export type ReportFilters = {
  endDate: string;
  financialStatus: FinancialReportStatusFilter;
  installer: string;
  material: string;
  search: string;
  sort: ReportSort;
  startDate: string;
  status: ReportStatusFilter;
};

export const REPORT_MODES: Array<{ id: ReportMode; label: string; description: string }> = [
  {
    id: "jobs",
    label: "Work Orders Report",
    description: "Work orders with parent job, installer, schedule, and quantity.",
  },
  {
    id: "production",
    label: "Production",
    description: "Closed work orders with installer and day totals.",
  },
  {
    id: "financial",
    label: "Financial Reporting",
    description: "Receivables and invoice summaries.",
  },
  {
    id: "customer",
    label: "Customer Summary",
    description: "Customer totals across work orders, production, and balances.",
  },
];
export const REPORT_FILTER_ALL = "all";
export const DEFAULT_REPORT_LOOKBACK_DAYS = 45;
const REPORT_TYPE_FALLBACK = "Other";
const REPORT_MATERIAL_TYPE_ORDER = [
  "Carpet",
  "HWD",
  "LAM",
  "LVP (GD)",
  "LVP (Click)",
  "CER",
  "Sheet Vinyl",
  "Wall Base",
  "Padding",
  "Service",
  "General",
  REPORT_TYPE_FALLBACK,
];

export function toDateOnly(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addReportDays(date: Date, days: number) {
  const value = new Date(date);
  value.setDate(value.getDate() + days);
  return value;
}

export function getDefaultReportRange(date = new Date()) {
  return {
    start: toDateOnly(addReportDays(date, -DEFAULT_REPORT_LOOKBACK_DAYS)),
    end: toDateOnly(date),
  };
}

export function buildDefaultReportFilters(date = new Date()): ReportFilters {
  const defaultRange = getDefaultReportRange(date);
  return {
    endDate: defaultRange.end,
    financialStatus: "all",
    installer: REPORT_FILTER_ALL,
    material: REPORT_FILTER_ALL,
    search: "",
    sort: "date_desc",
    startDate: defaultRange.start,
    status: "all",
  };
}

export function getReportSortForMode(reportMode: ReportMode, sort: ReportSort): ReportSort {
  const jobSorts: ReportSort[] = ["date_desc", "date_asc", "customer_asc", "work_order_asc", "installer_asc", "material_asc"];
  const financialSorts: ReportSort[] = ["balance_desc", "balance_asc", "customer_asc", "date_desc", "date_asc"];
  const customerSorts: ReportSort[] = ["balance_desc", "balance_asc", "customer_asc", "date_desc", "date_asc"];
  if (reportMode === "customer") return customerSorts.includes(sort) ? sort : "balance_desc";
  if (reportMode === "financial") return financialSorts.includes(sort) ? sort : "balance_desc";
  return jobSorts.includes(sort) ? sort : reportMode === "production" ? "date_desc" : "date_asc";
}

export function formatReportDate(dateString: string) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatTotal(value: number, unit: "SY" | "SF") {
  return `${value.toFixed(2)} ${unit}`;
}

export function parseMoneyValue(value: number | string | null | undefined) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return 0;
  const parsed = Number.parseFloat(value.replace(/[$,]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatMoney(value: number | string | null | undefined) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
  }).format(parseMoneyValue(value));
}

export function normalizeReportMode(value: string | null | undefined): ReportMode {
  if (value === "production" || value === "financial" || value === "customer") {
    return value;
  }
  if (value === "installer") return "production";
  return "jobs";
}

export function getFinancialCustomerName(row: FinancialReportRow) {
  return getOperationalRelatedName(row.customers);
}

export function getFinancialInvoiceLabel(row: FinancialReportRow) {
  const invoiceLabel = cleanDisplayValue(row.invoice_number) || cleanDisplayValue(row.xero_invoice_id);
  if (invoiceLabel) return invoiceLabel;

  const contactLabel = cleanDisplayValue(row.xero_contact_id);
  return contactLabel ? `Balance ${contactLabel}` : "Customer balance";
}

export function formatFinancialDate(value: string | null | undefined) {
  const cleaned = cleanDisplayValue(value);
  if (!cleaned) return "--";
  const date = new Date(cleaned);
  if (Number.isNaN(date.getTime())) return cleaned;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function getFinancialReportDate(row: FinancialReportRow) {
  return (
    cleanDisplayValue(row.invoice_date) ||
    cleanDisplayValue(row.due_date) ||
    cleanDisplayValue(row.last_synced_at)?.slice(0, 10) ||
    cleanDisplayValue(row.updated_at)?.slice(0, 10) ||
    cleanDisplayValue(row.created_at)?.slice(0, 10)
  );
}

export function getFinancialSearchFields(row: FinancialReportRow) {
  return [
    getFinancialCustomerName(row),
    getFinancialInvoiceLabel(row),
    row.invoice_status,
    getOperationalRelatedPhone(row.customers),
    getOperationalRelatedCityState(row.customers),
  ].filter((value): value is string => Boolean(value && value !== "--"));
}

export function getReportHref(reportId: ReportMode) {
  return reportId === "jobs" ? "/reports" : `/reports?report=${reportId}`;
}

export function escapeReportHtml(value: string | number | null | undefined) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function openPrintableReport({
  title,
  subtitle,
  columns,
  rows,
}: {
  title: string;
  subtitle: string;
  columns: string[];
  rows: Array<Array<string | number>>;
}) {
  const tableRows =
    rows.length > 0
      ? rows
          .map(
            (row) =>
              `<tr>${row.map((cell) => `<td>${escapeReportHtml(cell)}</td>`).join("")}</tr>`
          )
          .join("")
      : `<tr><td colspan="${columns.length}">No rows match this report.</td></tr>`;

  return printHtmlDocument(`<!doctype html>
<html>
<head>
  <title>${escapeReportHtml(title)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #17222b; margin: 24px; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    .subtitle { color: #5e6b73; font-size: 12px; margin: 0 0 18px; }
    table { width: 100%; border-collapse: collapse; font-size: 10px; }
    th, td { border-bottom: 1px solid #d8dee2; padding: 7px 8px; text-align: left; white-space: nowrap; }
    th { color: #5e6b73; font-size: 9px; text-transform: uppercase; letter-spacing: 0.08em; }
    @page { size: landscape; margin: 0.35in; }
    @media print { body { margin: 0; } button { display: none; } }
  </style>
</head>
<body>
  <h1>${escapeReportHtml(title)}</h1>
  <p class="subtitle">${escapeReportHtml(subtitle)}</p>
  <table>
    <thead><tr>${columns.map((column) => `<th>${escapeReportHtml(column)}</th>`).join("")}</tr></thead>
    <tbody>${tableRows}</tbody>
  </table>
</body>
</html>`);
}

export function getReportSearchFields(job: DerivedReportJob) {
  const jobNumber = job.job_number ? String(job.job_number) : "";
  const workOrderNumber = getReportWorkOrderNumber(job);
  const customer = getOperationalRelatedName(job.customers);
  const cityState = getOperationalRelatedCityState(job.customers);
  const installer = getOperationalInstallerName(job);
  const address = cleanDisplayValue(job.install_address);

  return [
    workOrderNumber,
    workOrderNumber && workOrderNumber !== jobNumber ? `#${workOrderNumber}` : "",
    workOrderNumber && workOrderNumber !== jobNumber ? `Job #${workOrderNumber}` : "",
    jobNumber,
    jobNumber ? `#${jobNumber}` : "",
    jobNumber ? `Job #${jobNumber}` : "",
    customer,
    cityState,
    installer,
    address,
  ].filter((value): value is string => Boolean(value && value !== "--"));
}

export function getReportJobLocation(job: DerivedReportJob) {
  const installAddress = cleanDisplayValue(job.install_address);
  if (installAddress) return installAddress;
  const customerAddress = getOperationalRelatedAddress(job.customers);
  if (customerAddress) return customerAddress;
  return getOperationalRelatedCityState(job.customers);
}

export function getReportJobSearchFields(job: DerivedReportJob) {
  const jobNumber = job.job_number ? formatJobNumber(job.job_number) : "";
  const workOrderNumber = getReportWorkOrderNumber(job);

  return [
    workOrderNumber,
    workOrderNumber && workOrderNumber !== jobNumber ? `#${workOrderNumber}` : "",
    workOrderNumber && workOrderNumber !== jobNumber ? `Job #${workOrderNumber}` : "",
    jobNumber,
    jobNumber ? `#${jobNumber}` : "",
    jobNumber ? `Job #${jobNumber}` : "",
    getOperationalRelatedName(job.customers),
    getOperationalRelatedPhone(job.customers),
    getReportJobLocation(job),
    getReportMaterialName(job),
    getReportMaterialTypeName(job),
    getReportProductionQty(job),
    job.job_type ?? "",
    job.derivedStatus,
    getJobPhaseLabel(job.derivedPhase),
    getOperationalInstallerName(job),
  ].filter((value): value is string => Boolean(value && value !== "--"));
}

export function getJobReportDate(job: DerivedReportJob) {
  return getOperationalSummaryDate(job) || job.reportDate || cleanDisplayValue(job.created_at)?.slice(0, 10);
}

export function isReportDateInRange(reportDate: string, reportStartDate: string, reportEndDate: string) {
  return (
    (!reportDate || reportDate >= reportStartDate) &&
    (!reportDate || reportDate <= reportEndDate)
  );
}

export function normalizeReportMatchValue(value: string | null | undefined) {
  return cleanDisplayValue(value).toLowerCase();
}

export function reportSearchMatches(fields: string[], search: string) {
  const normalizedSearch = normalizeReportMatchValue(search);
  if (!normalizedSearch) return true;
  return fields.some((field) => normalizeReportMatchValue(field).includes(normalizedSearch));
}

export function getReportInstallerOptions(jobs: DerivedReportJob[]) {
  return Array.from(
    new Set(
      jobs
        .map((job) => getOperationalInstallerName(job))
        .filter((name) => name !== "--")
    )
  ).sort((a, b) => a.localeCompare(b));
}

export function getReportMaterialName(job: DerivedReportJob) {
  return cleanDisplayValue(job.material_type) || cleanDisplayValue(job.material_details) || "--";
}

function getReportMaterialTypeCandidate(value: string | null | undefined) {
  const normalized = normalizeLaborPoMaterial(value);
  if (!cleanDisplayValue(normalized)) return "";
  return REPORT_MATERIAL_TYPE_ORDER.includes(normalized) ? normalized : "";
}

export function getReportMaterialTypeName(job: DerivedReportJob) {
  return (
    getReportMaterialTypeCandidate(job.reportScheduleEntry?.material_type) ||
    getReportMaterialTypeCandidate(job.material_type) ||
    getReportMaterialTypeCandidate(job.material_details) ||
    getReportMaterialTypeCandidate(job.job_type) ||
    REPORT_TYPE_FALLBACK
  );
}

export function getReportMaterialOptions(jobs: DerivedReportJob[]) {
  return Array.from(
    new Set(
      jobs
        .map((job) => getReportMaterialTypeName(job))
        .filter((name) => name !== "--")
    )
  ).sort((a, b) => {
    const leftIndex = REPORT_MATERIAL_TYPE_ORDER.indexOf(a);
    const rightIndex = REPORT_MATERIAL_TYPE_ORDER.indexOf(b);
    if (leftIndex !== -1 || rightIndex !== -1) {
      return (leftIndex === -1 ? Number.MAX_SAFE_INTEGER : leftIndex) -
        (rightIndex === -1 ? Number.MAX_SAFE_INTEGER : rightIndex);
    }
    return a.localeCompare(b);
  });
}

export function reportJobMatchesFilters(job: DerivedReportJob, filters: ReportFilters) {
  const installerFilter = normalizeReportMatchValue(filters.installer);
  const materialFilter = normalizeReportMatchValue(filters.material);
  const statusFilter = filters.status;

  if (!isReportDateInRange(getJobReportDate(job), filters.startDate, filters.endDate)) return false;
  if (installerFilter && installerFilter !== REPORT_FILTER_ALL && normalizeReportMatchValue(getOperationalInstallerName(job)) !== installerFilter) {
    return false;
  }
  if (materialFilter && materialFilter !== REPORT_FILTER_ALL && normalizeReportMatchValue(getReportMaterialTypeName(job)) !== materialFilter) {
    return false;
  }
  if (statusFilter === "open" && job.derivedStatus === JOB_STATUS.COMPLETE) return false;
  if (statusFilter === "complete" && job.derivedStatus !== JOB_STATUS.COMPLETE) return false;
  return reportSearchMatches(getReportJobSearchFields(job), filters.search);
}

export function reportProductionJobMatchesFilters(job: DerivedReportJob, filters: ReportFilters) {
  const installerFilter = normalizeReportMatchValue(filters.installer);
  const materialFilter = normalizeReportMatchValue(filters.material);

  if (!isJobClosed(job) || !isReportDateInRange(job.reportDate, filters.startDate, filters.endDate)) return false;
  if (installerFilter && installerFilter !== REPORT_FILTER_ALL && normalizeReportMatchValue(getOperationalInstallerName(job)) !== installerFilter) {
    return false;
  }
  if (materialFilter && materialFilter !== REPORT_FILTER_ALL && normalizeReportMatchValue(getReportMaterialTypeName(job)) !== materialFilter) {
    return false;
  }
  return reportSearchMatches(getReportJobSearchFields(job), filters.search);
}

export function sortReportJobRows(rows: DerivedReportJob[], sort: ReportSort) {
  return [...rows].sort((left, right) => {
    if (sort === "date_asc" || sort === "date_desc") {
      const leftDate = getJobReportDate(left) || "9999-12-31";
      const rightDate = getJobReportDate(right) || "9999-12-31";
      const dateResult = leftDate.localeCompare(rightDate);
      if (dateResult !== 0) return sort === "date_asc" ? dateResult : -dateResult;
    }

    if (sort === "customer_asc") {
      const customerResult = getOperationalRelatedName(left.customers).localeCompare(getOperationalRelatedName(right.customers));
      if (customerResult !== 0) return customerResult;
    }

    if (sort === "installer_asc") {
      const installerResult = getOperationalInstallerName(left).localeCompare(getOperationalInstallerName(right));
      if (installerResult !== 0) return installerResult;
    }

    if (sort === "material_asc") {
      const materialResult = getReportMaterialTypeName(left).localeCompare(getReportMaterialTypeName(right));
      if (materialResult !== 0) return materialResult;
    }

    const leftWorkOrder = getReportWorkOrderNumber(left);
    const rightWorkOrder = getReportWorkOrderNumber(right);
    const workOrderResult = leftWorkOrder.localeCompare(rightWorkOrder, undefined, { numeric: true });
    if (workOrderResult !== 0) return workOrderResult;
    return (right.job_number ?? 0) - (left.job_number ?? 0);
  });
}

export function getClosedReportJobsInRange({
  jobs,
  reportEndDate,
  reportStartDate,
}: {
  jobs: DerivedReportJob[];
  reportEndDate: string;
  reportStartDate: string;
}) {
  return sortReportJobRows(
    jobs.filter((job) => isJobClosed(job) && isReportDateInRange(job.reportDate, reportStartDate, reportEndDate)),
    "date_desc"
  );
}

export function getReportJobRowsInRange({
  jobs,
  reportEndDate,
  reportStartDate,
}: {
  jobs: DerivedReportJob[];
  reportEndDate: string;
  reportStartDate: string;
}) {
  const rows = jobs.filter((job) => isReportDateInRange(getJobReportDate(job), reportStartDate, reportEndDate));

  return sortReportJobRows(rows, "date_asc");
}

export function getFilteredReportJobRows({
  filters,
  jobs,
}: {
  filters: ReportFilters;
  jobs: DerivedReportJob[];
}) {
  return sortReportJobRows(
    jobs.filter((job) => reportJobMatchesFilters(job, filters)),
    filters.sort
  );
}

export function getFilteredProductionReportRows({
  filters,
  jobs,
}: {
  filters: ReportFilters;
  jobs: DerivedReportJob[];
}) {
  return sortReportJobRows(
    jobs.filter((job) => reportProductionJobMatchesFilters(job, filters)),
    filters.sort
  );
}

export function financialRowMatchesStatus(row: FinancialReportRow, status: FinancialReportStatusFilter) {
  const balance = parseMoneyValue(row.balance_due);
  const paid = parseMoneyValue(row.amount_paid);
  const invoiceStatus = normalizeReportMatchValue(row.invoice_status);
  if (status === "open") return balance > 0.01;
  if (status === "paid") return Math.abs(balance) <= 0.01 && (paid > 0 || invoiceStatus.includes("paid"));
  if (status === "credits") return balance < -0.01;
  return true;
}

export function sortFinancialReportRows(rows: FinancialReportRow[], sort: ReportSort) {
  return [...rows].sort((left, right) => {
    if (sort === "customer_asc") {
      const customerResult = getFinancialCustomerName(left).localeCompare(getFinancialCustomerName(right));
      if (customerResult !== 0) return customerResult;
    }

    if (sort === "date_asc" || sort === "date_desc") {
      const leftDate = getFinancialReportDate(left) || "9999-12-31";
      const rightDate = getFinancialReportDate(right) || "9999-12-31";
      const dateResult = leftDate.localeCompare(rightDate);
      if (dateResult !== 0) return sort === "date_asc" ? dateResult : -dateResult;
    }

    const balanceResult = parseMoneyValue(right.balance_due) - parseMoneyValue(left.balance_due);
    if (sort === "balance_asc") return -balanceResult;
    return balanceResult;
  });
}

export function getFilteredFinancialReportRows({
  filters,
  rows,
  reportEndDate,
  reportStartDate,
}: {
  filters?: ReportFilters;
  rows: FinancialReportRow[];
  reportEndDate: string;
  reportStartDate: string;
}) {
  const activeStartDate = filters?.startDate ?? reportStartDate;
  const activeEndDate = filters?.endDate ?? reportEndDate;
  const filteredRows = rows.filter((row) =>
    isReportDateInRange(getFinancialReportDate(row), activeStartDate, activeEndDate) &&
    (!filters || financialRowMatchesStatus(row, filters.financialStatus)) &&
    (!filters || reportSearchMatches(getFinancialSearchFields(row), filters.search))
  );

  return sortFinancialReportRows(filteredRows, filters?.sort ?? "balance_desc");
}

export function summarizeFinancialReportRows(rows: FinancialReportRow[]): FinancialReportSummary {
  return rows.reduce(
    (summary, row) => {
      const balance = parseMoneyValue(row.balance_due);
      summary.total += parseMoneyValue(row.invoice_total);
      summary.paid += parseMoneyValue(row.amount_paid);
      summary.net += balance;
      if (balance > 0.01) {
        summary.open += balance;
        summary.openCount += 1;
      }
      if (balance < -0.01) {
        summary.credits += Math.abs(balance);
        summary.creditCount += 1;
      }
      return summary;
    },
    { total: 0, paid: 0, net: 0, open: 0, credits: 0, openCount: 0, creditCount: 0 }
  );
}

function createEmptyCustomerSummaryRow({
  customerId,
  customerName,
  location,
  phone,
}: {
  customerId: string;
  customerName: string;
  location: string;
  phone: string;
}): CustomerSummaryReportRow {
  return {
    customerId,
    customerName,
    phone,
    location,
    jobCount: 0,
    workOrderCount: 0,
    openWorkOrders: 0,
    completedWorkOrders: 0,
    carpet: 0,
    hsf: 0,
    invoiceCount: 0,
    invoiceTotal: 0,
    openDue: 0,
    credits: 0,
    latestDate: "",
  };
}

function setLatestCustomerReportDate(row: CustomerSummaryReportRow, date: string | null | undefined) {
  if (date && (!row.latestDate || date > row.latestDate)) {
    row.latestDate = date;
  }
}

export function sortCustomerSummaryReportRows(rows: CustomerSummaryReportRow[], sort: ReportSort) {
  return [...rows].sort((left, right) => {
    if (sort === "customer_asc") {
      const customerResult = left.customerName.localeCompare(right.customerName);
      if (customerResult !== 0) return customerResult;
    }

    if (sort === "date_asc" || sort === "date_desc") {
      const leftDate = left.latestDate || "9999-12-31";
      const rightDate = right.latestDate || "9999-12-31";
      const dateResult = leftDate.localeCompare(rightDate);
      if (dateResult !== 0) return sort === "date_asc" ? dateResult : -dateResult;
    }

    const balanceResult = right.openDue - left.openDue;
    if (sort === "balance_asc") return -balanceResult;
    if (balanceResult !== 0) return balanceResult;
    return left.customerName.localeCompare(right.customerName);
  });
}

export function buildCustomerSummaryReportRows({
  financialRows,
  jobRows,
  sort,
}: {
  financialRows: FinancialReportRow[];
  jobRows: DerivedReportJob[];
  sort: ReportSort;
}) {
  const rows = new Map<string, CustomerSummaryReportRow>();
  const jobIdsByCustomer = new Map<string, Set<string>>();

  jobRows.forEach((job) => {
    const customerId = getOperationalRelatedId(job.customers) || `job-customer:${getOperationalRelatedName(job.customers)}`;
    const row =
      rows.get(customerId) ??
      createEmptyCustomerSummaryRow({
        customerId,
        customerName: getOperationalRelatedName(job.customers),
        phone: getOperationalRelatedPhone(job.customers),
        location: getOperationalRelatedCityState(job.customers),
      });
    const customerJobIds = jobIdsByCustomer.get(customerId) ?? new Set<string>();
    customerJobIds.add(job.id);
    jobIdsByCustomer.set(customerId, customerJobIds);

    row.jobCount = customerJobIds.size;
    row.workOrderCount += 1;
    if (job.derivedStatus === JOB_STATUS.COMPLETE) {
      row.completedWorkOrders += 1;
    } else {
      row.openWorkOrders += 1;
    }
    const totals = getOperationalMaterialTotals(getReportScopedJob(job));
    row.carpet += totals.carpet;
    row.hsf += totals.hsf;
    setLatestCustomerReportDate(row, getJobReportDate(job));
    rows.set(customerId, row);
  });

  financialRows.forEach((financialRow) => {
    const customerId =
      getOperationalRelatedId(financialRow.customers) ||
      cleanDisplayValue(financialRow.customer_id) ||
      `financial-customer:${getFinancialCustomerName(financialRow)}`;
    const row =
      rows.get(customerId) ??
      createEmptyCustomerSummaryRow({
        customerId,
        customerName: getFinancialCustomerName(financialRow),
        phone: getOperationalRelatedPhone(financialRow.customers),
        location: getOperationalRelatedCityState(financialRow.customers),
      });
    const balance = parseMoneyValue(financialRow.balance_due);
    row.invoiceCount += 1;
    row.invoiceTotal += parseMoneyValue(financialRow.invoice_total);
    if (balance > 0.01) row.openDue += balance;
    if (balance < -0.01) row.credits += Math.abs(balance);
    setLatestCustomerReportDate(row, getFinancialReportDate(financialRow));
    rows.set(customerId, row);
  });

  return sortCustomerSummaryReportRows(Array.from(rows.values()), sort);
}

export function buildDailyProductionRows(closedInRange: DerivedReportJob[]): DailyProductionRow[] {
  const rows = new Map<string, DailyProductionRow>();

  closedInRange.forEach((job) => {
    if (!job.reportDate) return;
    const totals = getOperationalMaterialTotals(getReportScopedJob(job));
    const current = rows.get(job.reportDate) ?? {
      date: job.reportDate,
      jobs: 0,
      carpet: 0,
      hsf: 0,
    };
    current.jobs += 1;
    current.carpet += totals.carpet;
    current.hsf += totals.hsf;
    rows.set(job.reportDate, current);
  });

  return Array.from(rows.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function summarizeReportProductionTotals(closedInRange: DerivedReportJob[]): ReportProductionTotals {
  return closedInRange.reduce(
    (totals, job) => {
      const materialTotals = getOperationalMaterialTotals(getReportScopedJob(job));
      totals.carpet += materialTotals.carpet;
      totals.hsf += materialTotals.hsf;
      return totals;
    },
    { carpet: 0, hsf: 0 }
  );
}

export function getReportParentJobNumber(job: DerivedReportJob) {
  return job.job_number ? formatJobNumber(job.job_number) : "--";
}

export function getReportWorkOrderLabel(job: DerivedReportJob) {
  const workOrderNumber = getReportWorkOrderNumber(job);
  return workOrderNumber === "--" ? "--" : `#${workOrderNumber}`;
}

export function getReportWorkOrderHref(job: DerivedReportJob) {
  const workOrderNumber = getReportWorkOrderNumber(job);
  return `/jobs/${job.id}?tab=workorders${
    workOrderNumber && workOrderNumber !== "--" ? `&po=${encodeURIComponent(workOrderNumber)}` : ""
  }`;
}

export function getReportWorkOrderNumber(job: DerivedReportJob) {
  return getOperationalWorkOrderNumber(
    job,
    job.reportScheduleEntry?.schedule_date || getOperationalSummaryDate(job) || job.reportDate || getJobReportDate(job)
  );
}

export function getReportExportDateStamp() {
  return new Date().toISOString().slice(0, 10);
}

export function buildCurrentReportExportData({
  closedInRange,
  customerSummaryRows,
  filteredFinancialRows,
  reportEndDate,
  reportJobRows,
  reportMode,
  reportStartDate,
}: {
  closedInRange: DerivedReportJob[];
  customerSummaryRows: CustomerSummaryReportRow[];
  filteredFinancialRows: FinancialReportRow[];
  reportEndDate: string;
  reportJobRows: DerivedReportJob[];
  reportMode: ReportMode;
  reportStartDate: string;
}): ReportExportData {
  const stamp = getReportExportDateStamp();
  const reportRangeLabel = `${formatReportDate(reportStartDate)} - ${formatReportDate(reportEndDate)}`;

  if (reportMode === "financial") {
    return {
      title: "Financial Report",
      subtitle: `${reportRangeLabel} / ${filteredFinancialRows.length} record(s)`,
      fileName: `financial-report-${stamp}`,
      columns: ["Customer", "Invoice", "Status", "Total", "Paid", "Balance", "Synced"],
      rows: filteredFinancialRows.map((row) => [
        getFinancialCustomerName(row),
        getFinancialInvoiceLabel(row),
        cleanDisplayValue(row.invoice_status) || "--",
        formatMoney(row.invoice_total),
        formatMoney(row.amount_paid),
        formatMoney(row.balance_due),
        formatFinancialDate(row.last_synced_at || row.updated_at),
      ]),
    };
  }

  if (reportMode === "customer") {
    return {
      title: "Customer Summary Report",
      subtitle: `${reportRangeLabel} / ${customerSummaryRows.length} customer(s)`,
      fileName: `customer-summary-report-${stamp}`,
      columns: ["Customer", "Phone", "Location", "Jobs", "Work Orders", "Open WOs", "Completed WOs", "Carpet", "Hard Surface", "Invoice Total", "Open Due", "Credits", "Latest"],
      rows: customerSummaryRows.map((row) => [
        row.customerName,
        row.phone,
        row.location,
        row.jobCount,
        row.workOrderCount,
        row.openWorkOrders,
        row.completedWorkOrders,
        formatTotal(row.carpet, "SY"),
        formatTotal(row.hsf, "SF"),
        formatMoney(row.invoiceTotal),
        formatMoney(row.openDue),
        formatMoney(row.credits),
        row.latestDate ? formatReportDate(row.latestDate) : "--",
      ]),
    };
  }

  if (reportMode === "production") {
    return {
      title: "Production Work Orders Report",
      subtitle: reportRangeLabel,
      fileName: `production-report-${stamp}`,
      columns: ["Work Order", "Parent Job", "Customer", "Installer", "Type", "Qty", "Install", "Location"],
      rows: closedInRange.map((job) => [
        getReportWorkOrderLabel(job),
        getReportParentJobNumber(job),
        getOperationalRelatedName(job.customers),
        getOperationalInstallerName(job),
        getReportMaterialTypeName(job),
        getReportProductionQty(job),
        job.reportDate ? formatReportDate(job.reportDate) : "--",
        cleanDisplayValue(job.install_address) ||
          getOperationalRelatedAddress(job.customers) ||
          getOperationalRelatedCityState(job.customers),
      ]),
    };
  }

  return {
    title: "Work Orders Report",
    subtitle: `${reportRangeLabel} / ${reportJobRows.length} work order(s)`,
    fileName: `work-orders-report-${stamp}`,
    columns: ["Work Order", "Parent Job", "Status", "Phase", "Customer", "Phone", "Installer", "Type", "Qty", "Install", "Arrival", "Location"],
    rows: reportJobRows.map((job) => {
      const scopedJob = getReportScopedJob(job);
      const summaryDate = getOperationalSummaryDate(scopedJob);
      return [
        getReportWorkOrderLabel(job),
        getReportParentJobNumber(job),
        job.derivedStatus || "--",
        getJobPhaseLabel(job.derivedPhase),
        getOperationalRelatedName(job.customers),
        getOperationalRelatedPhone(job.customers),
        getOperationalInstallerName(job),
        getReportMaterialTypeName(job),
        getReportProductionQty(job),
        summaryDate ? formatReportDate(summaryDate) : "--",
        getOperationalArrivalWindow(job) || "--",
        getReportJobLocation(job),
      ];
    }),
  };
}

export function getReportScopedJob(job: DerivedReportJob) {
  if (job.reportScheduleEntry) return job;
  return getOperationalDateScopedJob(job, getOperationalSummaryDate(job) || job.reportDate || getJobReportDate(job));
}

export function getReportProductionQty(job: DerivedReportJob) {
  const scopedJob = getReportScopedJob(job);
  const productionQuantity = formatOperationalProductionQty(scopedJob);
  return productionQuantity !== "--" ? productionQuantity : formatOperationalQty(scopedJob);
}

export function buildDerivedReportRows(job: ReportJob): DerivedReportJob[] {
  const baseDerived = {
    ...job,
    derivedStatus: deriveJobStatus(job),
    derivedPhase: deriveJobPhase(job),
    reportDate: getOperationalReportDate(job) || "",
  };
  const scheduleEntries = getOperationalScheduleEntries(job);

  if (scheduleEntries.length === 0) {
    return [
      {
        ...baseDerived,
        reportRowKey: job.id,
        reportScheduleEntry: null,
      },
    ];
  }

  return scheduleEntries.map((entry) => {
    const entryPoId = cleanDisplayValue(entry.job_po_id);
    const scopedLineItems = entryPoId
      ? (job.line_items ?? []).filter((item) => item.job_po_id === entryPoId)
      : job.line_items;
    const scopedMaterial =
      cleanDisplayValue(entry.material_label) ||
      cleanDisplayValue(entry.material_type) ||
      job.material_type;

    return {
      ...baseDerived,
      material_type: scopedMaterial,
      material_details: cleanDisplayValue(entry.po_number) || job.material_details,
      quantity: null,
      unit: null,
      installer_id: entry.installer_id ?? job.installer_id,
      installers: entry.installers ?? job.installers,
      install_date: entry.schedule_date || job.install_date,
      final_install_date: entry.schedule_date || job.final_install_date,
      arrival_window: entry.arrival_window ?? job.arrival_window,
      schedule_entries: [entry],
      line_items: scopedLineItems,
      reportDate: entry.schedule_date || baseDerived.reportDate,
      reportRowKey: `${job.id}:${entry.id}`,
      reportScheduleEntry: entry,
    };
  });
}
