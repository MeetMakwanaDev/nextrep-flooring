import { cleanDisplayValue, formatJobNumber } from "@/lib/job-workflow";
import type {
  JobLineItemRow,
  JobPoScheduleRow,
  JobScheduleEntryRow,
  OperationalJobRecord,
  OperationalRelatedRow,
} from "@/lib/operational-workspace";
import {
  formatOperationalProductionQty,
  formatOperationalQty,
  getOperationalArrivalWindow,
  getOperationalInstallerId,
  getOperationalInstallerName,
  getOperationalRouteOrder,
  getOperationalSummaryDate,
} from "@/lib/operational-workspace";

export type CommandCenterJob = OperationalJobRecord & {
  id: string;
  job_number: number | null;
  job_type: string | null;
  material_type: string | null;
  material_details: string | null;
  quantity: number | null;
  unit: string | null;
  install_date: string | null;
  final_install_date: string | null;
  install_address: string | null;
  arrival_window: string | null;
  status: string | null;
  job_phase: string | null;
  installer_id: string | null;
  route_order: number | null;
  material_received: boolean | null;
  customer_not_ready_until: string | null;
  last_contact_at: string | null;
  closeout_state: string | null;
  closed_out_at: string | null;
  dispatch_state: string | null;
  packet_printed_at: string | null;
  dispatched_at: string | null;
  archived_at: string | null;
  is_multi_day?: boolean | null;
  multi_day_count?: number | null;
  customers?: OperationalRelatedRow;
  installers?: OperationalRelatedRow;
  schedule_entries?: JobScheduleEntryRow[] | null;
  line_items?: JobLineItemRow[] | null;
};

export type CommandCenterWorkspaceJob = CommandCenterJob & {
  derivedPhase: string;
};

export type CommandCenterJobPoRow = JobPoScheduleRow;

export type CommandCenterSalesLead = {
  id: string;
  lead_name: string;
  phone: string | null;
  email: string | null;
  status: string | null;
  desired_material_type: string | null;
  quoted_amount: number | null;
  sold_amount: number | null;
  customer_id: string | null;
  job_id: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type CommandCenterInstallerPayRow = {
  id: string;
  job_id: string | null;
  installer_id: string | null;
  work_date: string | null;
  status: string | null;
  estimated_pay: number | string | null;
  approved_pay: number | string | null;
  review_notes: string | null;
  jobs?: {
    id: string;
    job_number: number | null;
    customers?: { name: string | null } | Array<{ name: string | null }> | null;
  } | Array<{
    id: string;
    job_number: number | null;
    customers?: { name: string | null } | Array<{ name: string | null }> | null;
  }> | null;
  installers?: {
    id: string;
    name: string | null;
    company?: string | null;
  } | Array<{
    id: string;
    name: string | null;
    company?: string | null;
  }> | null;
};

export type BalanceSnapshotTopCustomer = {
  customer: string;
  balance: number;
  invoiceCount: number;
};

export type BalanceSnapshot = {
  available: boolean;
  openCount: number;
  openTotal: number;
  creditTotal: number;
  netTotal: number;
  largestCustomer: string;
  largestBalance: number;
  topOpen: BalanceSnapshotTopCustomer[];
};

export type BalanceSnapshotRow = {
  balance_due: number | null;
  customers?: { name: string | null } | Array<{ name: string | null }> | null;
};

export type CommandTaskRowData = {
  title: string;
  subject: string;
  due: string;
  href: string;
};

export type CommandFeedItemData = {
  title: string;
  detail: string;
  href: string;
  tone: "purple" | "blue" | "green" | "cyan";
};

export const EMPTY_BALANCE_SNAPSHOT: BalanceSnapshot = {
  available: true,
  openCount: 0,
  openTotal: 0,
  creditTotal: 0,
  netTotal: 0,
  largestCustomer: "",
  largestBalance: 0,
  topOpen: [],
};

export function toDateOnly(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(dateString: string, days: number) {
  const nextDate = new Date(`${dateString}T00:00:00`);
  nextDate.setDate(nextDate.getDate() + days);
  return toDateOnly(nextDate);
}

export function getNextBusinessDate(startDate = new Date()) {
  const nextDate = new Date(startDate);
  nextDate.setDate(nextDate.getDate() + 1);
  if (nextDate.getDay() === 0) {
    nextDate.setDate(nextDate.getDate() + 1);
  }
  return toDateOnly(nextDate);
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value >= 1000 ? 0 : 2,
  }).format(value);
}

function getBalanceSnapshotCustomerName(row: BalanceSnapshotRow) {
  const customer = Array.isArray(row.customers) ? row.customers[0] : row.customers;
  return cleanDisplayValue(customer?.name) || "Customer";
}

export function buildBalanceSnapshot(rows: BalanceSnapshotRow[]): BalanceSnapshot {
  const openRows = rows
    .filter((row) => Number(row.balance_due || 0) > 0.01)
    .sort((left, right) => Number(right.balance_due || 0) - Number(left.balance_due || 0));
  const creditRows = rows.filter((row) => Number(row.balance_due || 0) < -0.01);
  const openByCustomer = new Map<string, { balance: number; invoiceCount: number }>();
  openRows.forEach((row) => {
    const customer = getBalanceSnapshotCustomerName(row);
    const existing = openByCustomer.get(customer) || { balance: 0, invoiceCount: 0 };
    openByCustomer.set(customer, {
      balance: existing.balance + Number(row.balance_due || 0),
      invoiceCount: existing.invoiceCount + 1,
    });
  });
  const topOpen = Array.from(openByCustomer.entries())
    .map(([customer, value]) => ({
      customer,
      balance: value.balance,
      invoiceCount: value.invoiceCount,
    }))
    .sort((left, right) => right.balance - left.balance)
    .slice(0, 4);
  const openTotal = openRows.reduce((sum, row) => sum + Number(row.balance_due || 0), 0);
  const creditTotal = Math.abs(creditRows.reduce((sum, row) => sum + Number(row.balance_due || 0), 0));
  const largest = topOpen[0];

  return {
    available: true,
    openCount: openByCustomer.size,
    openTotal,
    creditTotal,
    netTotal: openTotal - creditTotal,
    largestCustomer: largest?.customer || "",
    largestBalance: largest?.balance || 0,
    topOpen,
  };
}

export function needsAssignedInstaller(job: CommandCenterJob, selectedDate: string) {
  return !getOperationalInstallerId(job, selectedDate) || getOperationalInstallerName(job, selectedDate) === "--";
}

export function needsArrivalWindow(job: CommandCenterJob, selectedDate: string) {
  return !getOperationalArrivalWindow(job, selectedDate);
}

export function needsInstallAddress(job: CommandCenterJob) {
  return !cleanDisplayValue(job.install_address);
}

export function needsOptionalFloorPlanAttachment(
  job: CommandCenterJob,
  floorPlanDocIdsByJob: Record<string, string[]>,
  floorPlanIncludedByJob: Record<string, boolean>
) {
  const floorPlanCount = (floorPlanDocIdsByJob[job.id] || []).length;
  return floorPlanCount > 0 && !floorPlanIncludedByJob[job.id];
}

export function needsRouteOrder(
  job: CommandCenterJob,
  selectedDate: string,
  installerJobCounts: Map<string, number>
) {
  const installerKey =
    getOperationalInstallerId(job, selectedDate) ||
    getOperationalInstallerName(job, selectedDate);
  if (!installerKey || installerKey === "--" || (installerJobCounts.get(installerKey) || 0) <= 1) {
    return false;
  }

  const routeOrder = getOperationalRouteOrder(job, selectedDate);
  return !Number.isFinite(Number(routeOrder)) || Number(routeOrder) < 1;
}

export function sortCallQueueJobs(left: CommandCenterWorkspaceJob, right: CommandCenterWorkspaceJob) {
  const leftFollowUp = left.customer_not_ready_until || "";
  const rightFollowUp = right.customer_not_ready_until || "";
  if (leftFollowUp !== rightFollowUp) return leftFollowUp.localeCompare(rightFollowUp);

  const leftInstall = getOperationalSummaryDate(left) || "9999-12-31";
  const rightInstall = getOperationalSummaryDate(right) || "9999-12-31";
  if (leftInstall !== rightInstall) return leftInstall.localeCompare(rightInstall);

  return (left.job_number ?? 0) - (right.job_number ?? 0);
}

export function getCommandCenterQuantitySummary(job: OperationalJobRecord) {
  const productionQuantity = formatOperationalProductionQty(job);
  if (productionQuantity !== "--") return productionQuantity;

  return formatOperationalQty(job);
}

export function isQuietCommandCenterCloseout(job: CommandCenterWorkspaceJob, todayString: string) {
  const summaryDate = getOperationalSummaryDate(job);
  if (!summaryDate) return false;
  return summaryDate < addDays(todayString, -120);
}

function getCommandCenterInstallerPayJob(row: CommandCenterInstallerPayRow) {
  return Array.isArray(row.jobs) ? row.jobs[0] : row.jobs;
}

function getCommandCenterInstallerPayInstaller(row: CommandCenterInstallerPayRow) {
  return Array.isArray(row.installers) ? row.installers[0] : row.installers;
}

export function getCommandCenterInstallerPayName(row: CommandCenterInstallerPayRow) {
  const installer = getCommandCenterInstallerPayInstaller(row);
  return cleanDisplayValue(installer?.company) || cleanDisplayValue(installer?.name) || "Unassigned";
}

export function getCommandCenterInstallerPayAmount(row: CommandCenterInstallerPayRow) {
  const approved = Number(row.approved_pay || 0);
  const estimated = Number(row.estimated_pay || 0);
  return approved > 0 ? approved : estimated;
}

export function getCommandCenterInstallerPayLabel(row: CommandCenterInstallerPayRow) {
  const job = getCommandCenterInstallerPayJob(row);
  if (!job?.job_number) return "Job";
  return formatJobNumber(job.job_number);
}
