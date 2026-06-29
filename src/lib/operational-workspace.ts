import { cleanDisplayValue, computeFinalInstallDate } from "@/lib/job-workflow";
import { formatMaterialLineQuantity, isLaborLineItem, summarizeJobMaterialLines } from "@/lib/job-material-lines";
import { getDisplayPhone } from "@/lib/contact-fields";
import {
  GENERAL_PO_MATERIAL,
  SERVICE_PO_MATERIAL,
  formatLaborPoNumber,
  hasRemovalPoSignal,
  isExplicitServicePoLine,
  isGenericImportedPoMaterial,
  isServicePoLike,
  normalizeLaborPoMaterial,
} from "@/lib/job-po";

export type OperationalRelatedRow =
  | {
      id?: string | null;
      name: string | null;
      phone?: string | null;
      address?: string | null;
      city?: string | null;
      state?: string | null;
      email?: string | null;
      primary_contact_name?: string | null;
    }
  | {
      id?: string | null;
      name: string | null;
      phone?: string | null;
      address?: string | null;
      city?: string | null;
      state?: string | null;
      email?: string | null;
      primary_contact_name?: string | null;
    }[]
  | null;

export type JobScheduleEntryRow = {
  id: string;
  job_id: string;
  job_po_id?: string | null;
  job_po_visit_id?: string | null;
  po_number?: string | null;
  po_type?: string | null;
  material_type?: string | null;
  material_label?: string | null;
  installer_id: string | null;
  schedule_date: string;
  arrival_window: string | null;
  route_order: number | null;
  stop_label: string | null;
  is_active?: boolean | null;
  notes?: string | null;
  installers?: OperationalRelatedRow;
};

export type JobLineItemRow = {
  id: string;
  job_id: string;
  job_po_id?: string | null;
  line_order?: number | null;
  material_type: string | null;
  material_label?: string | null;
  material_location?: string | null;
  received_date?: string | null;
  quantity: number | string | null;
  unit: string | null;
  line_scope?: string | null;
  line_details?: string | null;
  include_in_packet?: boolean | null;
  is_primary?: boolean | null;
};

export type OperationalJobRecord = {
  id: string;
  job_number: number | null;
  installer_id?: string | null;
  install_date?: string | null;
  final_install_date?: string | null;
  arrival_window?: string | null;
  time_block?: string | null;
  material_type?: string | null;
  material_details?: string | null;
  route_order?: number | null;
  quantity?: number | string | null;
  unit?: string | null;
  is_multi_day?: boolean | null;
  multi_day_count?: number | string | null;
  installers?: OperationalRelatedRow;
  schedule_entries?: JobScheduleEntryRow[] | null;
  line_items?: JobLineItemRow[] | null;
};

export type JobPoScheduleRow = {
  id: string;
  job_id: string;
  po_number: string | null;
  po_type?: string | null;
  material_type?: string | null;
  material_label?: string | null;
  status?: string | null;
  installer_id: string | null;
  schedule_date: string | null;
  arrival_window?: string | null;
  route_order?: number | null;
  include_in_packet?: boolean | null;
  notes?: string | null;
  installers?: OperationalRelatedRow;
};

type MaterialBucket = "carpet" | "hsf";

const INFERABLE_PO_MATERIALS = new Set([
  "Carpet",
  "HWD",
  "LAM",
  "LVP (GD)",
  "LVP (Click)",
  "CER",
  "Sheet Vinyl",
  "Wall Base",
  "Padding",
]);

function parseNumericValue(value: number | string | null | undefined) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return 0;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getRelatedRow(value: OperationalRelatedRow | undefined) {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

export function getOperationalRelatedName(value: OperationalRelatedRow | undefined) {
  return cleanDisplayValue(getRelatedRow(value)?.name) || "--";
}

export function getOperationalRelatedPhone(value: OperationalRelatedRow | undefined) {
  return getDisplayPhone(getRelatedRow(value)?.phone) || "--";
}

export function getOperationalRelatedPrimaryContactName(value: OperationalRelatedRow | undefined) {
  return cleanDisplayValue(getRelatedRow(value)?.primary_contact_name);
}

export function getOperationalRelatedId(value: OperationalRelatedRow | undefined) {
  return cleanDisplayValue(getRelatedRow(value)?.id);
}

export function getOperationalRelatedEmail(value: OperationalRelatedRow | undefined) {
  return cleanDisplayValue(getRelatedRow(value)?.email) || "";
}

export function getOperationalRelatedCityState(value: OperationalRelatedRow | undefined) {
  const row = getRelatedRow(value);
  const city = cleanDisplayValue(row?.city);
  const state = cleanDisplayValue(row?.state);
  const address = cleanDisplayValue(row?.address);
  if (city && state) return `${city}, ${state}`;
  return city || state || address || "--";
}

export function getOperationalRelatedAddress(value: OperationalRelatedRow | undefined) {
  return cleanDisplayValue(getRelatedRow(value)?.address);
}

export function enrichOperationalJobs<T extends OperationalJobRecord>(
  jobs: T[],
  scheduleEntries: JobScheduleEntryRow[] = [],
  lineItems: JobLineItemRow[] = []
) {
  const scheduleMap = new Map<string, JobScheduleEntryRow[]>();
  const lineItemMap = new Map<string, JobLineItemRow[]>();

  scheduleEntries.forEach((entry) => {
    const current = scheduleMap.get(entry.job_id) ?? [];
    current.push(entry);
    scheduleMap.set(entry.job_id, current);
  });

  lineItems.forEach((item) => {
    const current = lineItemMap.get(item.job_id) ?? [];
    current.push(item);
    lineItemMap.set(item.job_id, current);
  });

  return jobs.map((job) => {
    const sortedLineItems = sortOperationalLineItems(lineItemMap.get(job.id) ?? []);
    const visibleScheduleEntries = dedupeOperationalScheduleEntries(
      sortOperationalScheduleEntries(scheduleMap.get(job.id) ?? [])
    ).filter((entry) => !isSuspiciousServiceScheduleEntry(entry, sortedLineItems));

    return {
      ...job,
      schedule_entries: visibleScheduleEntries,
      line_items: sortedLineItems,
    };
  });
}

export function mergeOperationalJobsById<T extends OperationalJobRecord>(...jobLists: T[][]) {
  return Array.from(
    new Map(jobLists.flat().map((job) => [job.id, job] as const)).values()
  );
}

export function sortOperationalScheduleEntries(entries: JobScheduleEntryRow[]) {
  return [...entries].sort((left, right) => {
    if (left.schedule_date !== right.schedule_date) {
      return left.schedule_date.localeCompare(right.schedule_date);
    }

    const leftRoute = left.route_order ?? 999999;
    const rightRoute = right.route_order ?? 999999;
    if (leftRoute !== rightRoute) return leftRoute - rightRoute;

    const leftStop = cleanDisplayValue(left.stop_label);
    const rightStop = cleanDisplayValue(right.stop_label);
    if (leftStop !== rightStop) return leftStop.localeCompare(rightStop);

    const leftArrival = cleanDisplayValue(left.arrival_window);
    const rightArrival = cleanDisplayValue(right.arrival_window);
    return leftArrival.localeCompare(rightArrival);
  });
}

export function sortOperationalLineItems(items: JobLineItemRow[]) {
  return [...items].sort((left, right) => {
    const leftOrder = left.line_order ?? 999999;
    const rightOrder = right.line_order ?? 999999;
    if (leftOrder !== rightOrder) return leftOrder - rightOrder;

    if (left.is_primary !== right.is_primary) {
      return left.is_primary ? -1 : 1;
    }

    return left.id.localeCompare(right.id);
  });
}

function getScheduleEntryDedupeKey(entry: JobScheduleEntryRow) {
  const jobPoId = cleanDisplayValue(entry.job_po_id);
  if (jobPoId) return `po-id:${entry.job_id}:${entry.schedule_date}:${jobPoId}`;

  const poNumber = getScheduleEntryPoNumber(entry);
  if (poNumber) return `po-number:${entry.job_id}:${entry.schedule_date}:${poNumber.toLowerCase()}`;

  return "";
}

function getScheduleEntryDedupeScore(entry: JobScheduleEntryRow) {
  let score = 0;
  if (cleanDisplayValue(entry.job_po_id)) score += 8;
  if (getScheduleEntryPoNumber(entry)) score += 4;
  if (cleanDisplayValue(entry.material_label) || cleanDisplayValue(entry.material_type)) score += 2;
  if (!entry.id.startsWith("job-po:")) score += 1;
  return score;
}

function dedupeOperationalScheduleEntries(entries: JobScheduleEntryRow[]) {
  const specificJobDates = new Set<string>();
  const specificEntriesByKey = new Map<string, JobScheduleEntryRow>();

  entries.forEach((entry) => {
    const key = getScheduleEntryDedupeKey(entry);
    if (!key) return;

    specificJobDates.add(`${entry.job_id}:${entry.schedule_date}`);
    const current = specificEntriesByKey.get(key);
    if (!current || getScheduleEntryDedupeScore(entry) > getScheduleEntryDedupeScore(current)) {
      specificEntriesByKey.set(key, entry);
    }
  });

  const keptSpecificKeys = new Set<string>();

  return entries.filter((entry) => {
    const key = getScheduleEntryDedupeKey(entry);
    if (!key) {
      return !specificJobDates.has(`${entry.job_id}:${entry.schedule_date}`);
    }

    if (specificEntriesByKey.get(key)?.id !== entry.id) return false;
    if (keptSpecificKeys.has(key)) return false;
    keptSpecificKeys.add(key);
    return true;
  });
}

export function buildOperationalScheduleEntriesFromJobPos(rows: JobPoScheduleRow[] = []) {
  return rows
    .filter((po) => po.include_in_packet !== false)
    .filter((po) => cleanDisplayValue(po.status).toLowerCase() !== "cancelled")
    .filter((po) => Boolean(cleanDisplayValue(po.schedule_date)))
    .map(
      (po) =>
        ({
          id: `job-po:${po.id}`,
          job_id: po.job_id,
          job_po_id: po.id,
          po_number: po.po_number,
          po_type: po.po_type ?? null,
          material_type: po.material_type ?? null,
          material_label: po.material_label ?? null,
          installer_id: po.installer_id,
          schedule_date: cleanDisplayValue(po.schedule_date),
          arrival_window: po.arrival_window ?? null,
          route_order: po.route_order ?? null,
          stop_label: null,
          is_active: true,
          notes: `PO schedule: ${po.po_number ?? po.id}`,
          installers: po.installers,
        }) satisfies JobScheduleEntryRow
    );
}

function isOperationalWorkOrderLabel(value: string) {
  return /^\d{3,}(?:-[A-Z0-9]+)+$/i.test(cleanDisplayValue(value));
}

function getInferredOperationalWorkOrderNumber(job: OperationalJobRecord) {
  if (job.job_number === null) return "";

  const material = normalizeLaborPoMaterial(
    cleanDisplayValue(job.material_type) || cleanDisplayValue(job.material_details)
  );
  if (!material || material === GENERAL_PO_MATERIAL || material === SERVICE_PO_MATERIAL) return "";
  if (isGenericImportedPoMaterial(material) || !INFERABLE_PO_MATERIALS.has(material)) return "";

  return formatLaborPoNumber(job.job_number, material);
}

export function getScheduleEntryPoNumber(entry: JobScheduleEntryRow | null | undefined) {
  if (!entry) return "";

  const directPoNumber = cleanDisplayValue(entry.po_number);
  if (directPoNumber) return directPoNumber;

  const stopLabel = cleanDisplayValue(entry.stop_label);
  if (isOperationalWorkOrderLabel(stopLabel)) return stopLabel;

  const notes = cleanDisplayValue(entry.notes);
  const schedulePrefix = "PO schedule:";
  const visitPrefix = "PO visit:";
  if (notes.startsWith(schedulePrefix)) return cleanDisplayValue(notes.slice(schedulePrefix.length));
  if (notes.startsWith(visitPrefix)) return cleanDisplayValue(notes.slice(visitPrefix.length));

  return "";
}

export function getOperationalWorkOrderNumber(
  job: OperationalJobRecord,
  selectedDate?: string | null
) {
  const poNumber = getScheduleEntryPoNumber(getOperationalScheduleEntry(job, selectedDate));
  return (
    poNumber ||
    getInferredOperationalWorkOrderNumber(job) ||
    cleanDisplayValue(job.job_number === null ? null : String(job.job_number)) ||
    "--"
  );
}

function isSuspiciousServiceScheduleEntry(entry: JobScheduleEntryRow, lineItems: JobLineItemRow[]) {
  if (
    !isServicePoLike({
      po_number: getScheduleEntryPoNumber(entry),
      po_type: entry.po_type,
      material_type: entry.material_type,
      material_label: entry.material_label,
    })
  ) {
    return false;
  }

  const entryPoId = cleanDisplayValue(entry.job_po_id);
  const candidateLines = entryPoId
    ? lineItems.filter((line) => line.job_po_id === entryPoId)
    : lineItems;

  return !candidateLines.some((line) =>
    isExplicitServicePoLine({
      material_type: line.material_type,
      material_label: line.material_label,
      line_scope: line.line_scope,
      line_details: line.line_details,
    })
  );
}

export function getOperationalScheduleEntries(job: OperationalJobRecord) {
  const activeEntries = (job.schedule_entries ?? []).filter((entry) => entry.is_active !== false);
  const isPoScheduleEntry = (entry: JobScheduleEntryRow) => {
    const notes = cleanDisplayValue(entry.notes);
    return Boolean(cleanDisplayValue(entry.job_po_id)) || notes.startsWith("PO schedule:") || notes.startsWith("PO visit:");
  };
  const hasPoScheduleEntries = activeEntries.some(isPoScheduleEntry);

  return sortOperationalScheduleEntries(
    hasPoScheduleEntries
      ? activeEntries.filter(isPoScheduleEntry)
      : activeEntries
  );
}

export function getOperationalScheduleJobIdSet(entries: JobScheduleEntryRow[]) {
  return new Set(
    entries
      .filter((entry) => entry.is_active !== false)
      .map((entry) => entry.job_id)
      .filter((jobId): jobId is string => Boolean(jobId))
  );
}

export function getOperationalScheduleEntry(
  job: OperationalJobRecord,
  selectedDate?: string | null
) {
  const entries = getOperationalScheduleEntries(job);
  if (!selectedDate) return entries[0] ?? null;

  return entries.find((entry) => entry.schedule_date === selectedDate) ?? null;
}

function getWorkOrderSuffix(value: string | null | undefined) {
  const match = cleanDisplayValue(value).match(/-([A-Z0-9]+)$/i);
  return match?.[1]?.toUpperCase() ?? "";
}

function getScheduleEntryMaterialBucket(entry: JobScheduleEntryRow): MaterialBucket | "service" | null {
  if (
    isServicePoLike({
      po_number: getScheduleEntryPoNumber(entry),
      po_type: entry.po_type,
      material_type: entry.material_type,
      material_label: entry.material_label,
    })
  ) {
    return "service";
  }

  const text = [
    getWorkOrderSuffix(getScheduleEntryPoNumber(entry)),
    entry.material_type,
    entry.material_label,
  ]
    .map((value) => cleanDisplayValue(value).toLowerCase())
    .filter(Boolean)
    .join(" ");

  if (/\b(cpt|carpet|sheet vinyl)\b/.test(text)) return "carpet";
  if (/\b(hs|hsf|hwd|hardwood|hard surface|lam|laminate|lvp|vinyl|cer|ceramic|tile)\b/.test(text)) {
    return "hsf";
  }

  return null;
}

function getFallbackPoScopedLineItems(job: OperationalJobRecord, entry: JobScheduleEntryRow) {
  const items = sortOperationalLineItems(job.line_items ?? []);
  if (items.length === 0) return [];

  const bucket = getScheduleEntryMaterialBucket(entry);
  if (!bucket) return [];

  if (bucket === "service") {
    return items.filter(
      (item) =>
        isExplicitServicePoLine(item) ||
        normalizeLaborPoMaterial(item.material_type) === SERVICE_PO_MATERIAL ||
        normalizeLaborPoMaterial(item.material_label) === SERVICE_PO_MATERIAL
    );
  }

  return items.filter((item) => classifyOperationalLineItem(item) === bucket);
}

export function getOperationalDateScopedJob<T extends OperationalJobRecord>(
  job: T,
  selectedDate?: string | null
): T {
  const scheduleEntry = getOperationalScheduleEntry(job, selectedDate);
  const jobPoId = cleanDisplayValue(scheduleEntry?.job_po_id);
  const schedulePoNumber = getScheduleEntryPoNumber(scheduleEntry);
  if (!jobPoId && !schedulePoNumber) return job;

  const scopedLineItems =
    jobPoId
      ? (job.line_items ?? []).filter((item) => item.job_po_id === jobPoId)
      : getFallbackPoScopedLineItems(job, scheduleEntry as JobScheduleEntryRow);
  const scopedMaterial =
    cleanDisplayValue(scheduleEntry?.material_label) ||
    cleanDisplayValue(scheduleEntry?.material_type) ||
    job.material_type;

  return {
    ...job,
    material_type: scopedMaterial,
    material_details: cleanDisplayValue(scheduleEntry?.po_number) || job.material_details,
    quantity: null,
    unit: null,
    line_items: scopedLineItems,
  };
}

function getFallbackFinalInstallDate(job: OperationalJobRecord) {
  const scheduleEntries = getOperationalScheduleEntries(job);
  if (scheduleEntries.length > 0) {
    return scheduleEntries[scheduleEntries.length - 1]?.schedule_date ?? null;
  }

  return (
    cleanDisplayValue(job.final_install_date) ||
    computeFinalInstallDate(
      cleanDisplayValue(job.install_date) || null,
      job.is_multi_day ?? null,
      job.multi_day_count ?? null
    )
  );
}

export function getOperationalFinalDate(job: OperationalJobRecord) {
  return getFallbackFinalInstallDate(job);
}

export function operationalJobAppliesToDate(
  job: OperationalJobRecord,
  selectedDate: string
) {
  const scheduleEntries = getOperationalScheduleEntries(job);
  if (scheduleEntries.length > 0) {
    return scheduleEntries.some((entry) => entry.schedule_date === selectedDate);
  }

  const installDate = cleanDisplayValue(job.install_date);
  if (!installDate) return false;

  const finalInstallDate = getFallbackFinalInstallDate(job) || installDate;
  return selectedDate >= installDate && selectedDate <= finalInstallDate;
}

export function getOperationalInstallerId(
  job: OperationalJobRecord,
  selectedDate?: string | null
) {
  return (
    cleanDisplayValue(getOperationalScheduleEntry(job, selectedDate)?.installer_id) ||
    cleanDisplayValue(job.installer_id) ||
    null
  );
}

export function getOperationalInstallerName(
  job: OperationalJobRecord,
  selectedDate?: string | null
) {
  const scheduleInstallerName = getOperationalRelatedName(
    getOperationalScheduleEntry(job, selectedDate)?.installers
  );
  if (scheduleInstallerName !== "--") return scheduleInstallerName;
  return getOperationalRelatedName(job.installers);
}

export function getOperationalInstallerEmail(
  job: OperationalJobRecord,
  selectedDate?: string | null
) {
  const scheduleInstallerEmail = getOperationalRelatedEmail(
    getOperationalScheduleEntry(job, selectedDate)?.installers
  );
  if (scheduleInstallerEmail) return scheduleInstallerEmail;
  return getOperationalRelatedEmail(job.installers);
}

export function getOperationalArrivalWindow(
  job: OperationalJobRecord,
  selectedDate?: string | null
) {
  return (
    cleanDisplayValue(getOperationalScheduleEntry(job, selectedDate)?.arrival_window) ||
    cleanDisplayValue(job.arrival_window) ||
    null
  );
}

export function getOperationalRouteOrder(
  job: OperationalJobRecord,
  selectedDate?: string | null
) {
  const entryRoute = getOperationalScheduleEntry(job, selectedDate)?.route_order;
  if (entryRoute !== null && entryRoute !== undefined) return entryRoute;
  return job.route_order ?? null;
}

export function getOperationalTimeBlock(
  job: OperationalJobRecord,
  selectedDate?: string | null
) {
  return (
    cleanDisplayValue(getOperationalScheduleEntry(job, selectedDate)?.stop_label) ||
    cleanDisplayValue(job.time_block) ||
    null
  );
}

export function formatCompactOperationalTimeWindow(rawValue: string | null | undefined, fallbackLabel = "No window") {
  const value = cleanDisplayValue(rawValue).replace(/\u2013|\u2014/g, "-");
  if (!value) return fallbackLabel;

  if (/^all\s*day$/i.test(value)) return "All day";
  if (/^(to\s*be\s*confirmed|tbc|tbd)$/i.test(value)) return "TBC";

  const match = value.match(
    /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|\u2013|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i
  );
  if (!match) return value;

  const startHour = match[1];
  const startMinutes = match[2] || "00";
  const startPeriod = match[3]?.toUpperCase() ?? "";
  const endHour = match[4];
  const endMinutes = match[5] || "00";
  const endPeriod = match[6]?.toUpperCase() ?? "";
  const samePeriod = startPeriod && endPeriod && startPeriod === endPeriod;
  const showStartPeriod = startPeriod && !samePeriod;
  const showEndPeriod = endPeriod;
  const startLabel = `${startHour}${startMinutes === "00" ? "" : `:${startMinutes}`}${showStartPeriod ? ` ${startPeriod}` : ""}`;
  const endLabel = `${endHour}${endMinutes === "00" ? "" : `:${endMinutes}`}${showEndPeriod ? ` ${endPeriod}` : ""}`;

  return `${startLabel}-${endLabel}`;
}

export function getOperationalCompactTimeWindow(
  job: OperationalJobRecord,
  selectedDate?: string | null,
  fallbackLabel = "--"
) {
  return formatCompactOperationalTimeWindow(
    getOperationalArrivalWindow(job, selectedDate) || getOperationalTimeBlock(job, selectedDate),
    fallbackLabel
  );
}

export function sortOperationalJobsForRoute<T extends OperationalJobRecord>(
  jobs: T[],
  selectedDate?: string | null
) {
  return [...jobs].sort((left, right) => {
    const leftRoute = getOperationalRouteOrder(left, selectedDate) ?? 999999;
    const rightRoute = getOperationalRouteOrder(right, selectedDate) ?? 999999;
    if (leftRoute !== rightRoute) return leftRoute - rightRoute;

    const leftStop = getOperationalTimeBlock(left, selectedDate) || "";
    const rightStop = getOperationalTimeBlock(right, selectedDate) || "";
    if (leftStop !== rightStop) return leftStop.localeCompare(rightStop);

    const leftArrival = getOperationalArrivalWindow(left, selectedDate) || "";
    const rightArrival = getOperationalArrivalWindow(right, selectedDate) || "";
    if (leftArrival !== rightArrival) return leftArrival.localeCompare(rightArrival);

    return (left.job_number ?? 0) - (right.job_number ?? 0);
  });
}

export function getOperationalLineItems(job: OperationalJobRecord) {
  const items = sortOperationalLineItems(job.line_items ?? []);
  if (items.length > 0) return items;

  return getOperationalFallbackLineItems(job);
}

function getOperationalFallbackLineItems(job: OperationalJobRecord) {
  if (
    !cleanDisplayValue(job.material_type) &&
    !cleanDisplayValue(job.material_details) &&
    parseNumericValue(job.quantity) === 0
  ) {
    return [];
  }

  return [
    {
      id: `${job.id}-fallback-line`,
      job_id: job.id,
      line_order: 1,
      material_type: job.material_type ?? null,
      material_label: job.material_type ?? null,
      quantity: job.quantity ?? null,
      unit: job.unit ?? null,
      line_details: job.material_details ?? null,
      is_primary: true,
    },
  ] satisfies JobLineItemRow[];
}

function getOperationalMaterialLineItems(job: OperationalJobRecord) {
  const items = sortOperationalLineItems(job.line_items ?? []);
  if (items.length === 0) return getOperationalFallbackLineItems(job);

  return items.filter((item) => !isLaborLineItem(item));
}

function isAreaProductionUnit(unit: string | null | undefined) {
  const normalized = cleanDisplayValue(unit).toUpperCase();
  return !normalized || normalized === "SF" || normalized === "SQFT" || normalized === "SY" || normalized === "SYD";
}

function isProductionExcludedLineItem(item: JobLineItemRow) {
  const material = cleanDisplayValue(item.material_type).toLowerCase();
  const label = cleanDisplayValue(item.material_label).toLowerCase();
  const scope = cleanDisplayValue(item.line_scope).toLowerCase();
  const details = cleanDisplayValue(item.line_details).toLowerCase();
  const text = [material, label, scope, details].filter(Boolean).join(" ");

  if (isExplicitServicePoLine(item) || normalizeLaborPoMaterial(item.material_type) === SERVICE_PO_MATERIAL) {
    return true;
  }

  if (hasRemovalPoSignal([item.material_label, item.line_scope, item.line_details])) {
    return true;
  }

  if (
    [
      "access",
      "add-on",
      "custom",
      "floor prep",
      "furniture",
      "prep",
      "repair",
      "service",
      "travel",
      "trim",
    ].includes(scope)
  ) {
    return true;
  }

  return /\b(baseboard|shoe|shoemold|shoe\s*mold|molding|trim|transition|threshold|travel|freight|delivery|prep|skim|level|touch[-\s]*up|callback|warranty)\b/.test(
    text
  );
}

function isPrimaryProductionInstallLineItem(item: JobLineItemRow) {
  if (isProductionExcludedLineItem(item)) return false;

  const unit = cleanDisplayValue(item.unit).toUpperCase();
  if (!isAreaProductionUnit(unit)) return false;

  const scope = cleanDisplayValue(item.line_scope).toLowerCase();
  const label = cleanDisplayValue(item.material_label).toLowerCase();
  const details = cleanDisplayValue(item.line_details).toLowerCase();
  const material = cleanDisplayValue(item.material_type).toLowerCase();
  const text = [material, scope, label, details].filter(Boolean).join(" ");

  return (
    /\b(install|installation|supply\s*&\s*install|supply\s+and\s+install)\b/.test(text) &&
    !/\b(rip|haul|remove|demo|furniture|appliance|toilet|prep|skim|level|step|stair|baseboard|shoe|trim|travel|inspection|repair|service|touch[-\s]*up|callback|warranty)\b/.test(
      text
    )
  );
}

function isProductionLaborLineItem(item: JobLineItemRow) {
  if (isProductionExcludedLineItem(item)) return false;

  const scope = cleanDisplayValue(item.line_scope).toLowerCase();
  const label = cleanDisplayValue(item.material_label).toLowerCase();
  const details = cleanDisplayValue(item.line_details).toLowerCase();
  const text = [scope, label, details].filter(Boolean).join(" ");

  return isLaborLineItem(item) || /\b(install|installation|supply\s*&\s*install|supply\s+and\s+install)\b/.test(text);
}

function getOperationalProductionLineItems(job: OperationalJobRecord) {
  const items = sortOperationalLineItems(job.line_items ?? []);
  const sourceItems = items.length > 0 ? items : getOperationalFallbackLineItems(job);
  const eligibleItems = sourceItems.filter(
    (item) =>
      parseNumericValue(item.quantity) > 0 &&
      isAreaProductionUnit(item.unit) &&
      !isProductionExcludedLineItem(item)
  );
  const primaryInstallItems = eligibleItems.filter(isPrimaryProductionInstallLineItem);
  if (primaryInstallItems.length > 0) return primaryInstallItems;

  const laborItems = eligibleItems.filter(isProductionLaborLineItem);
  if (laborItems.length > 0) return laborItems;

  return eligibleItems.filter((item) => !isLaborLineItem(item));
}

function classifyOperationalLineItem(item: JobLineItemRow): MaterialBucket | null {
  const material = cleanDisplayValue(item.material_type).toLowerCase();
  const label = cleanDisplayValue(item.material_label).toLowerCase();
  const scope = cleanDisplayValue(item.line_scope).toLowerCase();
  const details = cleanDisplayValue(item.line_details).toLowerCase();
  const unit = cleanDisplayValue(item.unit).toUpperCase();
  const normalizedMaterial = normalizeLaborPoMaterial(item.material_type).toLowerCase();
  const materialIsSpecific =
    Boolean(material) &&
    !isGenericImportedPoMaterial(material) &&
    !["labor", "install labor", "general", "material", "mixed", "other"].includes(material);
  const specificText = [normalizedMaterial, material].filter(Boolean).join(" ");
  const fallbackText = [label, scope, details].filter(Boolean).join(" ");

  if (!isAreaProductionUnit(unit)) return null;

  if (materialIsSpecific && /\b(cpt|carpet|sheet vinyl)\b/.test(specificText)) {
    return "carpet";
  }

  if (
    materialIsSpecific &&
    /\b(hs|hsf|hwd|hardwood|hard surface|lam|laminate|lvp|vinyl plank|engineered|prefinished|ceramic|tile)\b/.test(
      specificText
    )
  ) {
    return "hsf";
  }

  if (/\b(cpt|carpet|sheet vinyl)\b/.test(fallbackText)) {
    return "carpet";
  }

  if (
    /\b(hs|hsf|hwd|hardwood|hard surface|lam|laminate|lvp|vinyl plank|engineered|prefinished|ceramic|tile)\b/.test(
      fallbackText
    )
  ) {
    return "hsf";
  }

  if (unit === "SY" || unit === "SYD") {
    return "carpet";
  }

  if (unit === "SF" && !isLaborLineItem(item)) return "hsf";

  return null;
}

export function getOperationalMaterialTotals(job: OperationalJobRecord) {
  return getOperationalProductionLineItems(job).reduce(
    (totals, item) => {
      const quantity = parseNumericValue(item.quantity);
      const materialBucket = classifyOperationalLineItem(item);
      if (materialBucket === "carpet") {
        totals.carpet += quantity;
      } else if (materialBucket === "hsf") {
        totals.hsf += quantity;
      }
      return totals;
    },
    { carpet: 0, hsf: 0 }
  );
}

export function formatOperationalProductionQty(job: OperationalJobRecord) {
  const quantityLabels = Array.from(
    new Set(
      getOperationalProductionLineItems(job)
        .map((item) => formatMaterialLineQuantity(item.quantity, item.unit))
        .filter(Boolean)
    )
  );

  if (quantityLabels.length === 0) {
    return formatMaterialLineQuantity(job.quantity, job.unit) || "--";
  }

  if (quantityLabels.length === 1) return quantityLabels[0];
  if (quantityLabels.length <= 3) return quantityLabels.join(" + ");
  return `${quantityLabels.slice(0, 2).join(" + ")} +${quantityLabels.length - 2} more`;
}

export function getOperationalMaterialSummary(job: OperationalJobRecord) {
  return summarizeJobMaterialLines(getOperationalMaterialLineItems(job), {
    material_type: job.material_type,
    quantity: job.quantity,
    unit: job.unit,
    material_details: job.material_details,
  }).materialSummary;
}

export function getOperationalMaterialDetails(job: OperationalJobRecord) {
  return summarizeJobMaterialLines(getOperationalMaterialLineItems(job), {
    material_type: job.material_type,
    quantity: job.quantity,
    unit: job.unit,
    material_details: job.material_details,
  }).materialDetails || "";
}

export function getOperationalMaterialDisplayLines(job: OperationalJobRecord) {
  return summarizeJobMaterialLines(getOperationalMaterialLineItems(job), {
    material_type: job.material_type,
    quantity: job.quantity,
    unit: job.unit,
    material_details: job.material_details,
  }).displayLines;
}

export function formatOperationalQty(job: OperationalJobRecord) {
  return summarizeJobMaterialLines(getOperationalMaterialLineItems(job), {
    material_type: job.material_type,
    quantity: job.quantity,
    unit: job.unit,
    material_details: job.material_details,
  }).quantitySummary;
}

export function getOperationalSummaryDate(job: OperationalJobRecord) {
  const scheduleDate = getOperationalScheduleEntries(job)[0]?.schedule_date;
  return scheduleDate || cleanDisplayValue(job.install_date) || getFallbackFinalInstallDate(job) || null;
}

export function getOperationalReportDate(
  job: OperationalJobRecord & {
    completion_date?: string | null;
    closed_out_at?: string | null;
  }
) {
  return (
    cleanDisplayValue(job.completion_date) ||
    cleanDisplayValue(job.closed_out_at) ||
    getOperationalFinalDate(job) ||
    getOperationalSummaryDate(job)
  );
}

export function buildOperationalEventLabel(job: OperationalJobRecord) {
  const materialSummary = getOperationalMaterialSummary(job);
  const qtyLabel = formatOperationalQty(job);

  if (materialSummary === "--") return qtyLabel;
  if (qtyLabel === "--" || qtyLabel === "Mixed") return materialSummary;
  return `${materialSummary} / ${qtyLabel}`;
}
