import { cleanDisplayValue } from "@/lib/job-workflow";
import {
  type JobLineItemRow,
  type JobScheduleEntryRow,
  type OperationalJobRecord,
  type OperationalRelatedRow,
  formatCompactOperationalTimeWindow,
  formatOperationalQty,
  formatOperationalProductionQty,
  getOperationalArrivalWindow,
  getOperationalDateScopedJob,
  getOperationalInstallerId,
  getOperationalInstallerName,
  getOperationalMaterialSummary,
  getOperationalMaterialTotals,
  getOperationalRouteOrder,
  getOperationalWorkOrderNumber,
  operationalJobAppliesToDate,
  sortOperationalJobsForRoute,
} from "@/lib/operational-workspace";

export type ScheduleJob = OperationalJobRecord & {
  installer_id: string | null;
  install_date: string | null;
  final_install_date: string | null;
  status: string | null;
  arrival_window: string | null;
  time_block: string | null;
  material_type: string | null;
  material_details: string | null;
  route_order: number | null;
  install_address: string | null;
  quantity: number | null;
  unit: string | null;
  is_multi_day?: boolean | null;
  multi_day_count?: number | null;
  customers?: OperationalRelatedRow;
  installers?: OperationalRelatedRow;
  schedule_entries?: JobScheduleEntryRow[] | null;
  line_items?: JobLineItemRow[] | null;
};

export type WeekDaySummary = {
  date: string;
  jobs: number;
  installers: number;
  carpet: number;
  hsf: number;
};

export type ProductionDaySummary = {
  date: string;
  jobs: number;
  carpet: number;
  carpetJobs: number;
  hsf: number;
  hsfJobs: number;
  ceramic: number;
  ceramicJobs: number;
};

export type InstallerRunOption = {
  id: string;
  name: string;
};

export type ScheduleIssueFilter = "all" | "missing_installer" | "missing_arrival" | "missing_route";

export type ScheduleIssueSummary = {
  missingInstaller: number;
  missingArrival: number;
  missingRoute: number;
};

export type AgendaInstallerGroup = {
  id: string;
  name: string;
  jobs: ScheduleJob[];
  carpet: number;
  hsf: number;
};

export type OfficeScheduleLead = {
  id: string;
  lead_name: string;
  phone: string | null;
  address_line1: string | null;
  city: string | null;
  state: string | null;
  desired_material_type: string | null;
  status: string | null;
  quoted_amount: number | null;
};

export type OfficeScheduleAppointment = {
  id: string;
  lead_id: string;
  salesperson_name: string | null;
  appointment_type: string | null;
  starts_at: string;
  status: string | null;
  notes: string | null;
};

export type ScheduleMode = "all" | "installer" | "office";

export type ScheduleSelection =
  | { kind: "installer"; id: string; date: string }
  | { kind: "office"; id: string; date: string };

export type PositionedScheduleTime = {
  top: number;
  height: number;
  label: string;
};

export type ScheduleBoardLaneInput =
  | {
      kind: "installer";
      id: string;
      job: ScheduleJob;
      position: PositionedScheduleTime;
      order: number;
    }
  | {
      kind: "office";
      id: string;
      appointment: OfficeScheduleAppointment;
      position: PositionedScheduleTime;
      order: number;
    };

export type PositionedScheduleBoardLaneItem = ScheduleBoardLaneInput & {
  laneIndex: number;
  laneCount: number;
};

export const UNASSIGNED_AGENDA_INSTALLER_ID = "__unassigned";
export const WORK_WEEK_DAY_COUNT = 6;
export const UPCOMING_WORK_DAY_COUNT = 14;
export const SCHEDULE_DAY_START_HOUR = 7;
export const SCHEDULE_DAY_END_HOUR = 18;
export const SCHEDULE_HOUR_HEIGHT = 34;
export const SCHEDULE_HOURS = Array.from(
  { length: SCHEDULE_DAY_END_HOUR - SCHEDULE_DAY_START_HOUR },
  (_, index) => SCHEDULE_DAY_START_HOUR + index
);

export const SCHEDULE_JOB_SELECT =
  "id, job_number, status, installer_id, install_date, final_install_date, arrival_window, time_block, material_type, material_details, route_order, install_address, quantity, unit, is_multi_day, multi_day_count, customers(id, name, phone, address, city, state), installers(id, name, email)";
export const JOB_PO_SCHEDULE_SELECT =
  "id, job_id, po_number, po_type, material_type, material_label, status, installer_id, schedule_date, arrival_window, route_order, include_in_packet, notes, installers(id, name, email)";

export function toDateOnly(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(dateString: string, days: number) {
  const d = new Date(`${dateString}T00:00:00`);
  d.setDate(d.getDate() + days);
  return toDateOnly(d);
}

export function addMonths(date: Date, months: number) {
  return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

export function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function startOfCalendarGrid(date: Date) {
  const first = startOfMonth(date);
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - first.getDay());
  return gridStart;
}

export function buildCalendarDays(monthDate: Date) {
  const gridStart = startOfCalendarGrid(monthDate);
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(gridStart);
    day.setDate(gridStart.getDate() + index);
    return day;
  });
}

export function formatMonthLabel(date: Date) {
  return date.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
}

export function minDate(a: string, b: string) {
  return a < b ? a : b;
}

export function maxDate(a: string, b: string) {
  return a > b ? a : b;
}

export function startOfWorkWeekMonday(dateString: string) {
  const d = new Date(`${dateString}T00:00:00`);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return toDateOnly(d);
}

export function formatReadableDate(dateString: string) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function formatShortDate(dateString: string) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function formatWeekday(dateString: string) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
  });
}

export function formatWeekRangeCompactLabel(startDate: string) {
  const endDate = addDays(startDate, WORK_WEEK_DAY_COUNT - 1);
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  const startMonth = start.toLocaleDateString(undefined, { month: "short" });
  const endMonth = end.toLocaleDateString(undefined, { month: "short" });
  const startDay = start.getDate();
  const endDay = end.getDate();
  const startYear = start.getFullYear();
  const endYear = end.getFullYear();

  if (startYear === endYear && startMonth === endMonth) {
    return `${startMonth} ${startDay}-${endDay}, ${startYear}`;
  }

  if (startYear === endYear) {
    return `${startMonth} ${startDay}-${endMonth} ${endDay}, ${startYear}`;
  }

  return `${startMonth} ${startDay}, ${startYear}-${endMonth} ${endDay}, ${endYear}`;
}

export function formatWorkOrderCount(count: number) {
  return `${count} WO${count === 1 ? "" : "s"}`;
}

export function formatProductionQuantity(value: number, unit: "SY" | "SF") {
  return `${value.toLocaleString(undefined, { maximumFractionDigits: 0 })} ${unit}`;
}

export function formatNumericShortDate(dateString: string) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString(undefined, {
    month: "2-digit",
    day: "2-digit",
  });
}

export function formatHourLabel(hour: number) {
  const displayHour = hour > 12 ? hour - 12 : hour;
  return `${displayHour} ${hour >= 12 ? "PM" : "AM"}`;
}

export function toDateKey(value: Date | string) {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return toDateOnly(date);
}

export function formatTimeLabel(value: string | null | undefined) {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function formatOfficeAppointmentType(value: string | null | undefined) {
  return cleanDisplayValue(value) || "Office Appointment";
}

export function getLeadDisplayName(lead: OfficeScheduleLead | null | undefined) {
  return cleanDisplayValue(lead?.lead_name) || "Lead";
}

export function getLeadLocation(lead: OfficeScheduleLead | null | undefined) {
  return [lead?.address_line1, lead?.city, lead?.state]
    .map(cleanDisplayValue)
    .filter(Boolean)
    .join(", ");
}

export function getScheduleTimeRangeLabel(rawValue: string | null | undefined) {
  const value = cleanDisplayValue(rawValue);
  if (!value) return "No window";
  return value;
}

export function getCompactScheduleTimeRangeLabel(rawValue: string | null | undefined) {
  return formatCompactOperationalTimeWindow(rawValue);
}

export function normalizeScheduleHour(hour: number) {
  if (hour < SCHEDULE_DAY_START_HOUR) return hour + 12;
  return hour;
}

function getScheduleTimeValue(hour: number, minutes: number, period?: string) {
  let normalizedHour = hour;
  const normalizedPeriod = period?.toLowerCase();

  if (normalizedPeriod === "pm" && normalizedHour < 12) normalizedHour += 12;
  if (normalizedPeriod === "am" && normalizedHour === 12) normalizedHour = 0;
  if (!normalizedPeriod) normalizedHour = normalizeScheduleHour(normalizedHour);

  return normalizedHour + minutes / 60;
}

export function getTimeRangePosition(rawValue: string | null | undefined, fallbackDate?: string | null): PositionedScheduleTime {
  const rawLabel = cleanDisplayValue(rawValue);
  const value = rawLabel.replace(/\u2013|\u2014/g, "-");
  if (!value && fallbackDate) {
    const date = new Date(fallbackDate);
    if (!Number.isNaN(date.getTime())) {
      const startValue = date.getHours() + date.getMinutes() / 60;
      const visibleStart = Math.max(SCHEDULE_DAY_START_HOUR, Math.min(SCHEDULE_DAY_END_HOUR - 0.75, startValue));
      return {
        top: Math.round((visibleStart - SCHEDULE_DAY_START_HOUR) * SCHEDULE_HOUR_HEIGHT + 8),
        height: Math.round(SCHEDULE_HOUR_HEIGHT * 0.92),
        label: formatTimeLabel(fallbackDate),
      };
    }
  }

  if (!value || /all day|confirm|tbd/i.test(value)) {
    return {
      top: 10,
      height: Math.round(SCHEDULE_HOUR_HEIGHT),
      label: value || "No window",
    };
  }

  const match = value.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|–|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (match) {
    const startPeriod = match[3]?.toLowerCase();
    const endPeriod = match[6]?.toLowerCase();
    const startHour = Number(match[1]);
    const startMinutes = Number(match[2] || 0);
    const endHour = Number(match[4]);
    const endMinutes = Number(match[5] || 0);

    const startValue = getScheduleTimeValue(startHour, startMinutes, startPeriod);
    let endValue = getScheduleTimeValue(endHour, endMinutes, endPeriod);
    if (endValue <= startValue) endValue += 12;
    const visibleStart = Math.max(SCHEDULE_DAY_START_HOUR, Math.min(SCHEDULE_DAY_END_HOUR - 0.25, startValue));
    const visibleEnd = Math.max(visibleStart + 0.75, Math.min(SCHEDULE_DAY_END_HOUR, endValue));

    return {
      top: Math.round((visibleStart - SCHEDULE_DAY_START_HOUR) * SCHEDULE_HOUR_HEIGHT + 8),
      height: Math.max(34, Math.round((visibleEnd - visibleStart) * SCHEDULE_HOUR_HEIGHT - 8)),
      label: getCompactScheduleTimeRangeLabel(rawLabel),
    };
  }

  const singleTimeMatch = value.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (singleTimeMatch) {
    const startValue = getScheduleTimeValue(
      Number(singleTimeMatch[1]),
      Number(singleTimeMatch[2] || 0),
      singleTimeMatch[3]
    );
    const visibleStart = Math.max(SCHEDULE_DAY_START_HOUR, Math.min(SCHEDULE_DAY_END_HOUR - 0.75, startValue));

    return {
      top: Math.round((visibleStart - SCHEDULE_DAY_START_HOUR) * SCHEDULE_HOUR_HEIGHT + 8),
      height: Math.round(SCHEDULE_HOUR_HEIGHT * 0.92),
      label: value,
    };
  }

  if (fallbackDate) {
    const date = new Date(fallbackDate);
    if (!Number.isNaN(date.getTime())) {
      const startValue = date.getHours() + date.getMinutes() / 60;
      const visibleStart = Math.max(SCHEDULE_DAY_START_HOUR, Math.min(SCHEDULE_DAY_END_HOUR - 0.75, startValue));
      return {
        top: Math.round((visibleStart - SCHEDULE_DAY_START_HOUR) * SCHEDULE_HOUR_HEIGHT + 8),
        height: Math.round(SCHEDULE_HOUR_HEIGHT * 0.92),
        label: formatTimeLabel(fallbackDate),
      };
    }
  }

  return {
    top: 10,
    height: Math.round(SCHEDULE_HOUR_HEIGHT),
    label: value || "No window",
  };
}

export function getScheduleLaneEnd(item: ScheduleBoardLaneInput) {
  return item.position.top + item.position.height;
}

export function layoutScheduleBoardLanes(items: ScheduleBoardLaneInput[]): PositionedScheduleBoardLaneItem[] {
  if (items.length === 0) return [];

  const sortedItems = [...items].sort(
    (left, right) =>
      left.position.top - right.position.top ||
      getScheduleLaneEnd(left) - getScheduleLaneEnd(right) ||
      left.order - right.order
  );

  const positionedItems: PositionedScheduleBoardLaneItem[] = [];
  let currentGroup: ScheduleBoardLaneInput[] = [];
  let currentGroupEnd = -1;

  const flushGroup = () => {
    if (currentGroup.length === 0) return;

    const laneEnds: number[] = [];
    const groupItems = currentGroup.map((item) => {
      const itemEnd = getScheduleLaneEnd(item);
      let laneIndex = laneEnds.findIndex((laneEnd) => laneEnd <= item.position.top);
      if (laneIndex === -1) {
        laneIndex = laneEnds.length;
        laneEnds.push(itemEnd);
      } else {
        laneEnds[laneIndex] = itemEnd;
      }
      return { item, laneIndex };
    });

    const laneCount = Math.max(1, laneEnds.length);
    groupItems.forEach(({ item, laneIndex }) => {
      positionedItems.push({ ...item, laneIndex, laneCount });
    });

    currentGroup = [];
    currentGroupEnd = -1;
  };

  sortedItems.forEach((item) => {
    if (currentGroup.length > 0 && item.position.top >= currentGroupEnd) {
      flushGroup();
    }

    currentGroup.push(item);
    currentGroupEnd = Math.max(currentGroupEnd, getScheduleLaneEnd(item));
  });

  flushGroup();
  return positionedItems;
}

export function getScheduleLaneStyle(item: PositionedScheduleBoardLaneItem) {
  const stackedOffset = item.laneIndex * 24;

  return {
    top: item.position.top + stackedOffset,
    minHeight: Math.max(28, Math.min(item.position.height, 58)),
    left: 5,
    width: "calc(100% - 10px)",
  };
}

export function formatTotalValue(value: number, unit: "SY" | "SF") {
  return `${value.toFixed(2)} ${unit}`;
}

export function parseInitialDate(searchParams: { get(name: string): string | null }) {
  const explicitDate = searchParams.get("date");
  if (explicitDate) return explicitDate;

  const dayParam = searchParams.get("day");
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return dayParam === "tomorrow" ? toDateOnly(tomorrow) : toDateOnly(today);
}

export function parseInitialScheduleIssueFilter(searchParams: { get(name: string): string | null }): ScheduleIssueFilter {
  const issue = searchParams.get("issue");
  if (issue === "missing_installer" || issue === "missing_arrival" || issue === "missing_route") {
    return issue;
  }
  return "all";
}

export function getMonthForDate(dateString: string) {
  return startOfMonth(new Date(`${dateString}T00:00:00`));
}

export function isSameMonth(left: Date, right: Date) {
  return left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth();
}

export function getScheduleMaterialLabel(job: ScheduleJob, selectedDate?: string | null) {
  const scopedJob = getOperationalDateScopedJob(job, selectedDate);
  const summary = cleanDisplayValue(getOperationalMaterialSummary(scopedJob));
  if (summary && summary !== "--") {
    const firstSegment = summary
      .split(/\s+(?:\/|\-|\||,)\s+/)
      .map((part) => part.trim())
      .filter(Boolean)[0];
    const compact = firstSegment || summary;
    return compact.length > 36 ? `${compact.slice(0, 33).trim()}...` : compact;
  }

  const totals = getOperationalMaterialTotals(scopedJob);
  if (totals.carpet > 0 && totals.hsf > 0) return "Mixed";
  if (totals.carpet > 0) return "Carpet";
  if (totals.hsf > 0) return "Hard Surface";
  return "--";
}

export function getScheduleQuantityLabel(job: ScheduleJob, selectedDate?: string | null) {
  const scopedJob = getOperationalDateScopedJob(job, selectedDate);
  const productionQuantity = formatOperationalProductionQty(scopedJob);
  if (productionQuantity !== "--") return productionQuantity;

  return formatOperationalQty(scopedJob);
}

export function getScheduleCardTone(materialLabel: string, isService: boolean) {
  if (isService) {
    return {
      card: "border-amber-200 bg-amber-50 hover:border-amber-300 hover:bg-amber-50",
      badge: "border-amber-200 bg-white/75 text-amber-700",
    };
  }

  const label = materialLabel.toLowerCase();
  if (label.includes("carpet") || label.includes("cpt")) {
    return {
      card: "border-yellow-200 bg-yellow-50 hover:border-yellow-300 hover:bg-yellow-50",
      badge: "border-yellow-200 bg-white/75 text-yellow-700",
    };
  }
  if (label.includes("tile") || label.includes("ceramic")) {
    return {
      card: "border-sky-200 bg-sky-50 hover:border-sky-300 hover:bg-sky-50",
      badge: "border-sky-200 bg-white/75 text-sky-700",
    };
  }
  if (label.includes("lvp") || label.includes("hard") || label.includes("wood") || label.includes("hwd")) {
    return {
      card: "border-emerald-200 bg-emerald-50 hover:border-emerald-300 hover:bg-emerald-50",
      badge: "border-emerald-200 bg-white/75 text-emerald-700",
    };
  }

  return {
    card: "border-slate-200 bg-slate-50 hover:border-slate-300 hover:bg-slate-50",
    badge: "border-slate-200 bg-white/75 text-slate-600",
  };
}

export function getOfficeAppointmentTone(type: string | null | undefined) {
  const label = cleanDisplayValue(type).toLowerCase();
  if (label.includes("follow")) {
    return "border-violet-200 bg-violet-50 text-violet-900 hover:border-violet-300";
  }
  if (label.includes("selection")) {
    return "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-900 hover:border-fuchsia-300";
  }
  if (label.includes("inspection")) {
    return "border-orange-200 bg-orange-50 text-orange-950 hover:border-orange-300";
  }
  return "border-blue-200 bg-blue-50 text-blue-950 hover:border-blue-300";
}

export function getScheduleMaterialCode(
  job: ScheduleJob,
  selectedDate: string,
  materialLabel: string,
  isService: boolean
) {
  if (isService) return "SVC";

  const workOrderNumber = getOperationalWorkOrderNumber(job, selectedDate);
  const suffix = workOrderNumber.match(/-([A-Z0-9]+)$/i)?.[1]?.toUpperCase();
  if (suffix && suffix.length <= 6 && !/^\d+$/.test(suffix)) return suffix;

  const scopedJob = getOperationalDateScopedJob(job, selectedDate);
  const materialText = [
    scopedJob.material_type,
    scopedJob.material_details,
    materialLabel,
    getOperationalMaterialSummary(scopedJob),
  ]
    .map((value) => cleanDisplayValue(value).toLowerCase())
    .filter(Boolean)
    .join(" ");

  if (materialText.includes("carpet") || materialText.includes("cpt")) return "CPT";
  if (materialText.includes("lvp") || materialText.includes("vinyl")) return "LVP";
  if (materialText.includes("hardwood") || materialText.includes("hwd") || materialText.includes("wood")) return "HWD";
  if (materialText.includes("tile") || materialText.includes("ceramic")) return "TILE";

  const totals = getOperationalMaterialTotals(scopedJob);
  if (totals.carpet > 0 && totals.hsf > 0) return "MIX";
  if (totals.carpet > 0) return "CPT";
  if (totals.hsf > 0) return "HS";
  return "WO";
}

export function getScheduleProductionBreakdown(job: ScheduleJob, selectedDate?: string | null) {
  const scopedJob = getOperationalDateScopedJob(job, selectedDate);
  const totals = getOperationalMaterialTotals(scopedJob);
  return { carpet: totals.carpet, hsf: totals.hsf, ceramic: 0 };
}

export function buildProductionDaySummary(date: string, jobs: ScheduleJob[]): ProductionDaySummary {
  const rows = jobs.filter((job) => operationalJobAppliesToDate(job, date));
  const totals = rows.reduce(
    (sum, job) => {
      const materialTotals = getScheduleProductionBreakdown(job, date);
      sum.carpet += materialTotals.carpet;
      sum.hsf += materialTotals.hsf;
      sum.ceramic += materialTotals.ceramic;
      if (materialTotals.carpet > 0) sum.carpetJobs += 1;
      if (materialTotals.hsf > 0) sum.hsfJobs += 1;
      if (materialTotals.ceramic > 0) sum.ceramicJobs += 1;
      return sum;
    },
    { carpet: 0, carpetJobs: 0, hsf: 0, hsfJobs: 0, ceramic: 0, ceramicJobs: 0 }
  );

  return {
    date,
    jobs: rows.length,
    ...totals,
  };
}

export function buildProductionTotals(rows: ProductionDaySummary[]) {
  return rows.reduce(
    (totals, row) => {
      totals.jobs += row.jobs;
      totals.carpet += row.carpet;
      totals.carpetJobs += row.carpetJobs;
      totals.hsf += row.hsf;
      totals.hsfJobs += row.hsfJobs;
      totals.ceramic += row.ceramic;
      totals.ceramicJobs += row.ceramicJobs;
      return totals;
    },
    { jobs: 0, carpet: 0, carpetJobs: 0, hsf: 0, hsfJobs: 0, ceramic: 0, ceramicJobs: 0 }
  );
}

export type ProductionTotals = ReturnType<typeof buildProductionTotals>;

export function buildScheduleIssueSummary(jobs: ScheduleJob[], selectedDate: string): ScheduleIssueSummary {
  return jobs.reduce(
    (acc, job) => {
      if (matchesScheduleIssueFilter(job, selectedDate, "missing_installer")) {
        acc.missingInstaller += 1;
      }
      if (matchesScheduleIssueFilter(job, selectedDate, "missing_arrival")) {
        acc.missingArrival += 1;
      }
      if (matchesScheduleIssueFilter(job, selectedDate, "missing_route")) {
        acc.missingRoute += 1;
      }
      return acc;
    },
    { missingInstaller: 0, missingArrival: 0, missingRoute: 0 }
  );
}

export function filterScheduleJobsByIssue(
  jobs: ScheduleJob[],
  selectedDate: string,
  issueFilter: ScheduleIssueFilter
) {
  if (issueFilter === "all") return jobs;
  return jobs.filter((job) => matchesScheduleIssueFilter(job, selectedDate, issueFilter));
}

export function buildOfficeAppointmentsByDate(appointments: OfficeScheduleAppointment[]) {
  const rows = new Map<string, OfficeScheduleAppointment[]>();
  appointments.forEach((appointment) => {
    const dateKey = toDateKey(appointment.starts_at);
    if (!dateKey) return;
    const dayRows = rows.get(dateKey) ?? [];
    dayRows.push(appointment);
    rows.set(dateKey, dayRows);
  });
  rows.forEach((dayRows) => {
    dayRows.sort((left, right) => new Date(left.starts_at).getTime() - new Date(right.starts_at).getTime());
  });
  return rows;
}

export function buildScheduleInstallerOptions(jobs: ScheduleJob[], selectedDate: string): InstallerRunOption[] {
  const seen = new Map<string, string>();

  jobs.forEach((job) => {
    const id = getOperationalInstallerId(job, selectedDate);
    const name = getOperationalInstallerName(job, selectedDate);
    if (!id || name === "--") return;
    if (!seen.has(id)) {
      seen.set(id, name);
    }
  });

  return Array.from(seen.entries())
    .map(([id, name]) => ({ id, name }))
    .sort((left, right) => left.name.localeCompare(right.name));
}

export function buildAgendaInstallerGroups(jobs: ScheduleJob[], selectedDate: string): AgendaInstallerGroup[] {
  const groups = new Map<string, AgendaInstallerGroup>();

  jobs.forEach((job) => {
    const installerId = getOperationalInstallerId(job, selectedDate) || UNASSIGNED_AGENDA_INSTALLER_ID;
    const installerName = getOperationalInstallerName(job, selectedDate);
    const groupName = installerName === "--" ? "Unassigned" : installerName;
    const materialTotals = getOperationalMaterialTotals(getOperationalDateScopedJob(job, selectedDate));
    const existing =
      groups.get(installerId) ||
      ({
        id: installerId,
        name: groupName,
        jobs: [],
        carpet: 0,
        hsf: 0,
      } satisfies AgendaInstallerGroup);

    existing.jobs.push(job);
    existing.carpet += materialTotals.carpet;
    existing.hsf += materialTotals.hsf;
    groups.set(installerId, existing);
  });

  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      jobs: sortOperationalJobsForRoute(group.jobs, selectedDate),
    }))
    .sort((left, right) => {
      if (left.id === UNASSIGNED_AGENDA_INSTALLER_ID) return 1;
      if (right.id === UNASSIGNED_AGENDA_INSTALLER_ID) return -1;
      return left.name.localeCompare(right.name);
    });
}

export function filterAgendaInstallerGroups(groups: AgendaInstallerGroup[], installerFilterId: string) {
  if (!installerFilterId) return groups;
  return groups.filter((group) => group.id === installerFilterId);
}

export function buildDailyScheduleSummary(weekDates: string[], jobs: ScheduleJob[]): WeekDaySummary[] {
  return weekDates.map((date) => {
    const rows = jobs.filter((job) => operationalJobAppliesToDate(job, date));
    const totals = rows.reduce(
      (sum, job) => {
        const materialTotals = getOperationalMaterialTotals(getOperationalDateScopedJob(job, date));
        sum.carpet += materialTotals.carpet;
        sum.hsf += materialTotals.hsf;
        return sum;
      },
      { carpet: 0, hsf: 0 }
    );

    return {
      date,
      jobs: rows.length,
      installers: new Set(
        rows
          .map((job) => getOperationalInstallerId(job, date))
          .filter((id): id is string => Boolean(id))
      ).size,
      carpet: totals.carpet,
      hsf: totals.hsf,
    };
  });
}

export function buildWeeklyScheduleBoard(weekDates: string[], jobs: ScheduleJob[]) {
  return weekDates.map((date) => ({
    date,
    jobs: sortOperationalJobsForRoute(
      jobs.filter((job) => operationalJobAppliesToDate(job, date)),
      date
    ),
  }));
}

export function buildWeekScheduleInstallerOptions(weeklyScheduleBoard: Array<{ date: string; jobs: ScheduleJob[] }>) {
  const seen = new Map<string, string>();
  weeklyScheduleBoard.forEach(({ date, jobs: dayJobs }) => {
    dayJobs.forEach((job) => {
      const id = getOperationalInstallerId(job, date);
      const name = getOperationalInstallerName(job, date);
      if (!id || name === "--") return;
      if (!seen.has(id)) seen.set(id, name);
    });
  });
  return Array.from(seen.entries())
    .map(([id, name]) => ({ id, name }))
    .sort((left, right) => left.name.localeCompare(right.name));
}

export function getEffectiveScheduleInstallerFilterId(filterId: string, options: InstallerRunOption[]) {
  if (!filterId) return "";
  if (filterId === UNASSIGNED_AGENDA_INSTALLER_ID) return UNASSIGNED_AGENDA_INSTALLER_ID;
  return options.some((option) => option.id === filterId) ? filterId : "";
}

export function buildWeekOfficeStaffOptions(
  weekDates: string[],
  officeAppointmentsByDate: Map<string, OfficeScheduleAppointment[]>
) {
  const seen = new Set<string>();
  weekDates.forEach((date) => {
    (officeAppointmentsByDate.get(date) ?? []).forEach((appointment) => {
      const name = cleanDisplayValue(appointment.salesperson_name);
      if (name) seen.add(name);
    });
  });
  return Array.from(seen).sort((left, right) => left.localeCompare(right));
}

export function getEffectiveScheduleOfficeStaffFilter(filter: string, options: string[]) {
  if (!filter) return "";
  return options.includes(filter) ? filter : "";
}

export function buildUpcomingWorkSummary(selectedDate: string, jobs: ScheduleJob[]) {
  return Array.from({ length: UPCOMING_WORK_DAY_COUNT }, (_, index) =>
    buildProductionDaySummary(addDays(selectedDate, index), jobs)
  );
}

export function getNextWorkDays(upcomingWorkSummary: ProductionDaySummary[], limit = 4) {
  return upcomingWorkSummary.filter((row) => row.jobs > 0).slice(0, limit);
}

export function getSelectedDaySummary({
  dailySummary,
  dayInstallerOptions,
  jobsForSelectedDate,
  selectedDate,
}: {
  dailySummary: WeekDaySummary[];
  dayInstallerOptions: InstallerRunOption[];
  jobsForSelectedDate: ScheduleJob[];
  selectedDate: string;
}) {
  return (
    dailySummary.find((row) => row.date === selectedDate) || {
      date: selectedDate,
      jobs: jobsForSelectedDate.length,
      installers: dayInstallerOptions.length,
      carpet: 0,
      hsf: 0,
    }
  );
}

export type ScheduleHeaderMetricItem = {
  label: string;
  value: string;
  detail?: string;
};

export function buildScheduleHeaderMetrics(totals: ProductionTotals): ScheduleHeaderMetricItem[] {
  return [
    {
      label: "Work",
      value: formatWorkOrderCount(totals.jobs),
    },
    {
      label: "CPT",
      value: formatProductionQuantity(totals.carpet, "SY"),
      detail: formatWorkOrderCount(totals.carpetJobs),
    },
    {
      label: "HSF",
      value: formatProductionQuantity(totals.hsf, "SF"),
      detail: formatWorkOrderCount(totals.hsfJobs),
    },
  ];
}

export function getScheduleIssueFilterLabel(filter: ScheduleIssueFilter) {
  if (filter === "missing_installer") return "Missing installer";
  if (filter === "missing_arrival") return "Missing arrival";
  if (filter === "missing_route") return "Missing route";
  return "All";
}

export function matchesScheduleIssueFilter(job: ScheduleJob, selectedDate: string, filter: ScheduleIssueFilter) {
  if (filter === "missing_installer") return !getOperationalInstallerId(job, selectedDate);
  if (filter === "missing_arrival") return !getOperationalArrivalWindow(job, selectedDate);
  if (filter === "missing_route") {
    const routeOrder = getOperationalRouteOrder(job, selectedDate);
    return routeOrder === null || routeOrder === undefined;
  }
  return true;
}
