import {
  INSTALLER_PAY_STATUS,
  formatWeekEndingReference,
  getInstallerPayStatusLabel,
} from "@/lib/installer-pay";
import { formatJobNumber } from "@/lib/job-workflow";
import { formatDateLabel } from "@/lib/optional-data";

export type InstallerBillRelatedInstaller = {
  id: string;
  name: string | null;
  company: string | null;
};

export type InstallerBillRelatedCustomer = {
  name: string | null;
};

export type InstallerBillRelatedJob = {
  id: string;
  job_number: number | null;
  customers?: InstallerBillRelatedCustomer | InstallerBillRelatedCustomer[] | null;
};

export type InstallerBillJobPoRow = {
  id: string;
  job_id: string;
  po_number: string | null;
  installer_id: string | null;
  schedule_date: string | null;
};

export type InstallerBillRow = {
  id: string;
  job_id: string;
  installer_id: string;
  work_date: string | null;
  status: string | null;
  estimated_pay: number | string | null;
  approved_pay: number | string | null;
  review_notes: string | null;
  approved_at: string | null;
  exported_at: string | null;
  installers?: InstallerBillRelatedInstaller | InstallerBillRelatedInstaller[] | null;
  jobs?: InstallerBillRelatedJob | InstallerBillRelatedJob[] | null;
  jobPosRows?: InstallerBillJobPoRow[];
};

export type InstallerBillSummary = {
  bills: number;
  activeBills: number;
  readyBills: number;
  approvedBills: number;
  exportedBills: number;
  activeAmount: number;
  readyAmount: number;
  approvedAmount: number;
  exportedAmount: number;
  openAmount: number;
};

export type InstallerBillWeekGroup = {
  id: string;
  installerId: string;
  installerName: string;
  weekEnd: string;
  weekStart: string;
  status: string;
  rows: InstallerBillRow[];
  rowCount: number;
  totalAmount: number;
};

export type InstallerBillWeekRollup = {
  id: string;
  weekEnd: string;
  weekStart: string;
  groups: InstallerBillWeekGroup[];
  billCount: number;
  rowCount: number;
  totalAmount: number;
  draftBills: number;
  readyBills: number;
  approvedBills: number;
  exportedBills: number;
};

export const EMPTY_INSTALLER_BILL_SUMMARY: InstallerBillSummary = {
  bills: 0,
  activeBills: 0,
  readyBills: 0,
  approvedBills: 0,
  exportedBills: 0,
  activeAmount: 0,
  readyAmount: 0,
  approvedAmount: 0,
  exportedAmount: 0,
  openAmount: 0,
};

function cleanDisplayValue(value: string | null | undefined) {
  const trimmed = (value || "").trim();
  if (!trimmed || trimmed.toLowerCase() === "edit") return "";
  return trimmed;
}

function getSingleRelated<T>(value: T | T[] | null | undefined) {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export function getInstallerBillInstaller(row: InstallerBillRow) {
  return getSingleRelated(row.installers);
}

export function getInstallerBillJob(row: InstallerBillRow) {
  return getSingleRelated(row.jobs);
}

export function initializeInstallerBillRows(rows: InstallerBillRow[]) {
  return rows.map((row) => ({
    ...row,
    jobPosRows: [] as InstallerBillJobPoRow[],
  }));
}

export function attachInstallerBillJobPoRows(
  rows: InstallerBillRow[],
  jobPoRows: InstallerBillJobPoRow[]
) {
  const posByJobId = new Map<string, InstallerBillJobPoRow[]>();
  jobPoRows.forEach((po) => {
    const current = posByJobId.get(po.job_id) ?? [];
    current.push(po);
    posByJobId.set(po.job_id, current);
  });

  return rows.map((row) => ({
    ...row,
    jobPosRows: posByJobId.get(row.job_id) ?? [],
  }));
}

function getInstallerBillCustomer(row: InstallerBillRow) {
  return getSingleRelated(getInstallerBillJob(row)?.customers);
}

function getInstallerBillInstallerName(row: InstallerBillRow) {
  const installer = getInstallerBillInstaller(row);
  return cleanDisplayValue(installer?.company) || cleanDisplayValue(installer?.name) || "Unassigned";
}

function getInstallerBillCustomerName(row: InstallerBillRow) {
  return cleanDisplayValue(getInstallerBillCustomer(row)?.name) || "Customer";
}

function parseBillCurrencyValue(value: number | string | null | undefined) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return 0;
  const parsed = Number.parseFloat(value.replace(/[$,]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function getInstallerBillAmount(row: InstallerBillRow) {
  const approvedAmount = parseBillCurrencyValue(row.approved_pay);
  if (approvedAmount > 0) return approvedAmount;
  return parseBillCurrencyValue(row.estimated_pay);
}

export function getInstallerBillWorkOrderNumber(row: InstallerBillRow) {
  const job = getInstallerBillJob(row);
  const fallback = formatJobNumber(job?.job_number) || "--";
  const workDate = cleanDisplayValue(row.work_date);
  const installerId = cleanDisplayValue(row.installer_id);
  const candidates = row.jobPosRows ?? [];
  const matchedPo =
    candidates.find(
      (po) =>
        cleanDisplayValue(po.schedule_date) === workDate &&
        (!installerId || cleanDisplayValue(po.installer_id) === installerId)
    ) ||
    candidates.find((po) => cleanDisplayValue(po.schedule_date) === workDate) ||
    candidates.find((po) => installerId && cleanDisplayValue(po.installer_id) === installerId) ||
    candidates[0];

  return cleanDisplayValue(matchedPo?.po_number) || fallback;
}

function addDateDays(dateString: string, days: number) {
  const date = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function getInstallerBillWeekStart(dateString: string | null | undefined) {
  if (!dateString) return "";
  const date = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  const day = date.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + mondayOffset);
  return date.toISOString().slice(0, 10);
}

function getInstallerBillWeekEnd(dateString: string | null | undefined) {
  const weekStart = getInstallerBillWeekStart(dateString);
  return weekStart ? addDateDays(weekStart, 5) : "";
}

export function formatCompactDate(value: string | null | undefined) {
  if (!value) return "--";
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return formatDateLabel(value);
  return `${month}/${day}/${year.slice(-2)}`;
}

export function getInstallerBillStatus(row: InstallerBillRow) {
  const status = cleanDisplayValue(row.status);
  return status || INSTALLER_PAY_STATUS.DRAFT;
}

function getInstallerBillGroupStatus(rows: InstallerBillRow[]) {
  const statuses = rows.map((row) => getInstallerBillStatus(row));
  if (statuses.length === 0) return INSTALLER_PAY_STATUS.DRAFT;
  if (statuses.every((status) => status === INSTALLER_PAY_STATUS.EXPORTED)) {
    return INSTALLER_PAY_STATUS.EXPORTED;
  }
  if (statuses.some((status) => status === INSTALLER_PAY_STATUS.APPROVED)) {
    return INSTALLER_PAY_STATUS.APPROVED;
  }
  if (statuses.some((status) => status === INSTALLER_PAY_STATUS.READY)) {
    return INSTALLER_PAY_STATUS.READY;
  }
  return INSTALLER_PAY_STATUS.DRAFT;
}

function getInstallerBillSearchText(row: InstallerBillRow) {
  const job = getInstallerBillJob(row);
  const weekEnd = getInstallerBillWeekEnd(row.work_date);
  return [
    getInstallerBillInstallerName(row),
    getInstallerBillCustomerName(row),
    getInstallerBillWorkOrderNumber(row),
    formatJobNumber(job?.job_number),
    row.work_date,
    weekEnd,
    weekEnd ? formatWeekEndingReference(weekEnd) : "",
    getInstallerPayStatusLabel(getInstallerBillStatus(row)),
    row.review_notes,
  ]
    .map((part) => cleanDisplayValue(part))
    .join(" ")
    .toLowerCase();
}

export function buildInstallerBillWeekGroups(rows: InstallerBillRow[]) {
  const groups = new Map<string, InstallerBillWeekGroup>();

  rows.forEach((row) => {
    const installerId = cleanDisplayValue(row.installer_id) || "unassigned";
    const weekEnd = getInstallerBillWeekEnd(row.work_date) || "unscheduled";
    const id = `${installerId}:${weekEnd}`;
    const current =
      groups.get(id) ??
      ({
        id,
        installerId,
        installerName: getInstallerBillInstallerName(row),
        weekEnd,
        weekStart: getInstallerBillWeekStart(row.work_date),
        status: INSTALLER_PAY_STATUS.DRAFT,
        rows: [],
        rowCount: 0,
        totalAmount: 0,
      } satisfies InstallerBillWeekGroup);

    current.rows.push(row);
    current.rowCount += 1;
    current.totalAmount += getInstallerBillAmount(row);
    current.status = getInstallerBillGroupStatus(current.rows);
    groups.set(id, current);
  });

  return Array.from(groups.values()).sort((left, right) => {
    const weekCompare = right.weekEnd.localeCompare(left.weekEnd);
    if (weekCompare !== 0) return weekCompare;
    return left.installerName.localeCompare(right.installerName);
  });
}

export function getInstallerBillGroupSearchText(group: InstallerBillWeekGroup) {
  return [
    group.installerName,
    group.weekEnd,
    group.weekStart,
    group.weekEnd !== "unscheduled" ? formatWeekEndingReference(group.weekEnd) : "Unscheduled",
    getInstallerPayStatusLabel(group.status),
    ...group.rows.map(getInstallerBillSearchText),
  ]
    .map((part) => cleanDisplayValue(part))
    .join(" ")
    .toLowerCase();
}

export function getInstallerBillYears(groups: InstallerBillWeekGroup[]) {
  return Array.from(
    new Set(
      groups
        .map((group) => (group.weekEnd !== "unscheduled" ? group.weekEnd.slice(0, 4) : ""))
        .filter(Boolean)
    )
  ).sort((left, right) => right.localeCompare(left));
}

export function filterInstallerBillGroupsByContext({
  groups,
  search,
  yearFilter,
}: {
  groups: InstallerBillWeekGroup[];
  search: string;
  yearFilter: string;
}) {
  const term = search.trim().toLowerCase();

  return groups.filter((group) => {
    if (
      yearFilter !== "all" &&
      (group.weekEnd === "unscheduled" || !group.weekEnd.startsWith(yearFilter))
    ) {
      return false;
    }

    if (!term) return true;
    return getInstallerBillGroupSearchText(group).includes(term);
  });
}

export function isActiveInstallerBillGroup(group: InstallerBillWeekGroup) {
  return group.status !== INSTALLER_PAY_STATUS.EXPORTED;
}

export function filterInstallerBillGroupsByStatus(
  groups: InstallerBillWeekGroup[],
  statusFilter: string
) {
  if (statusFilter === "active") {
    return groups.filter(isActiveInstallerBillGroup);
  }

  if (statusFilter === "all") {
    return groups;
  }

  return groups.filter((group) => group.status === statusFilter);
}

export function summarizeInstallerBillGroups(groups: InstallerBillWeekGroup[]) {
  return groups.reduce<InstallerBillSummary>(
    (summary, group) => {
      summary.bills += 1;

      if (isActiveInstallerBillGroup(group)) {
        summary.activeBills += 1;
        summary.activeAmount += group.totalAmount;
        summary.openAmount += group.totalAmount;
      }

      if (group.status === INSTALLER_PAY_STATUS.READY) {
        summary.readyBills += 1;
        summary.readyAmount += group.totalAmount;
      } else if (group.status === INSTALLER_PAY_STATUS.APPROVED) {
        summary.approvedBills += 1;
        summary.approvedAmount += group.totalAmount;
      } else if (group.status === INSTALLER_PAY_STATUS.EXPORTED) {
        summary.exportedBills += 1;
        summary.exportedAmount += group.totalAmount;
      }

      return summary;
    },
    { ...EMPTY_INSTALLER_BILL_SUMMARY }
  );
}

export function buildInstallerBillWeekRollups(groups: InstallerBillWeekGroup[]) {
  const rollups = new Map<string, InstallerBillWeekRollup>();

  groups.forEach((group) => {
    const id = group.weekEnd;
    const current =
      rollups.get(id) ??
      ({
        id,
        weekEnd: group.weekEnd,
        weekStart: group.weekStart,
        groups: [],
        billCount: 0,
        rowCount: 0,
        totalAmount: 0,
        draftBills: 0,
        readyBills: 0,
        approvedBills: 0,
        exportedBills: 0,
      } satisfies InstallerBillWeekRollup);

    current.groups.push(group);
    current.billCount += 1;
    current.rowCount += group.rowCount;
    current.totalAmount += group.totalAmount;

    if (group.status === INSTALLER_PAY_STATUS.READY) {
      current.readyBills += 1;
    } else if (group.status === INSTALLER_PAY_STATUS.APPROVED) {
      current.approvedBills += 1;
    } else if (group.status === INSTALLER_PAY_STATUS.EXPORTED) {
      current.exportedBills += 1;
    } else {
      current.draftBills += 1;
    }

    rollups.set(id, current);
  });

  return Array.from(rollups.values()).sort((left, right) => right.weekEnd.localeCompare(left.weekEnd));
}

export function getInstallerBillStatusMixLabel(rollup: InstallerBillWeekRollup) {
  return [
    rollup.draftBills > 0 ? `${rollup.draftBills} draft` : "",
    rollup.readyBills > 0 ? `${rollup.readyBills} ready` : "",
    rollup.approvedBills > 0 ? `${rollup.approvedBills} approved` : "",
    rollup.exportedBills > 0 ? `${rollup.exportedBills} exported` : "",
  ]
    .filter(Boolean)
    .join(" / ");
}

export function getInstallerBillRollupWorkOrderRefs(rollup: InstallerBillWeekRollup) {
  return Array.from(
    new Set(
      rollup.groups
        .flatMap((group) => group.rows.map(getInstallerBillWorkOrderNumber))
        .map((ref) => cleanDisplayValue(ref))
        .filter(Boolean)
    )
  );
}

export function getInstallerBillRollupReviewHref(rollup: InstallerBillWeekRollup) {
  if (rollup.weekEnd === "unscheduled") {
    return "/installer-pay?view=all";
  }

  return `/installer-pay?periodEnd=${rollup.weekEnd}&view=all`;
}

export function getInstallerBillDashboardModel({
  rows,
  search,
  statusFilter,
  visibleRollupLimit = 8,
  yearFilter,
}: {
  rows: InstallerBillRow[];
  search: string;
  statusFilter: string;
  visibleRollupLimit?: number;
  yearFilter: string;
}) {
  const groups = buildInstallerBillWeekGroups(rows);
  const years = getInstallerBillYears(groups);
  const contextGroups = filterInstallerBillGroupsByContext({
    groups,
    search,
    yearFilter,
  });
  const filteredGroups = filterInstallerBillGroupsByStatus(contextGroups, statusFilter);
  const summary = summarizeInstallerBillGroups(contextGroups);
  const weekRollups = buildInstallerBillWeekRollups(filteredGroups);

  return {
    groups,
    years,
    contextGroups,
    filteredGroups,
    summary,
    weekRollups,
    visibleWeekRollups: weekRollups.slice(0, visibleRollupLimit),
  };
}
