import {
  INSTALLER_PAY_MINIMUM_RATE_KEY_BY_RATE_KEY,
  INSTALLER_PAY_STATUS,
  getInstallerPayMaterialKey,
  getInstallerPayName,
  getInstallerPayRateMatchKey,
  getInstallerPayStatusLabel,
  getUsableInstallerPayLineSnapshot,
  isInstallerPayClosed,
  normalizeInstallerPayMaterialKey,
  normalizeInstallerPayRateKey,
  type InstallerPayJobStatus,
  type InstallerPayLineSnapshot,
  type InstallerPayRate,
} from "@/lib/installer-pay";
import { cleanDisplayValue, formatJobNumber, toDateOnly } from "@/lib/job-workflow";
import { formatMaterialLineQuantity, normalizeMaterialUnit } from "@/lib/job-material-lines";
import {
  formatOperationalQty,
  getOperationalDateScopedJob,
  getOperationalFinalDate,
  getOperationalInstallerId,
  getOperationalLineItems,
  getOperationalMaterialDisplayLines,
  getOperationalMaterialSummary,
  getOperationalWorkOrderNumber,
  getScheduleEntryPoNumber,
  type JobLineItemRow,
  type JobScheduleEntryRow,
  type OperationalRelatedRow,
} from "@/lib/operational-workspace";
import { formatDateLabel, formatMoney, getOptionalFeatureMessage } from "@/lib/optional-data";
import { buildScheduleRepairHref } from "@/lib/schedule-repair-links";

export type InstallerOption = {
  id: string;
  name: string | null;
  company: string | null;
  email?: string | null;
};

export type PayJob = {
  id: string;
  job_number: number | null;
  installer_id: string | null;
  install_date: string | null;
  final_install_date: string | null;
  install_address: string | null;
  completion_date: string | null;
  closed_out_at: string | null;
  closeout_state: string | null;
  job_phase?: string | null;
  status: string | null;
  material_type: string | null;
  material_details: string | null;
  quantity: number | string | null;
  unit: string | null;
  customers?: OperationalRelatedRow;
  installers?: OperationalRelatedRow;
  schedule_entries?: JobScheduleEntryRow[] | null;
  line_items?: JobLineItemRow[] | null;
  pay_date_override?: string | null;
};

export type InstallerGroup = {
  key: string;
  installerId: string | null;
  installerName: string;
  jobs: PayJob[];
};
export type InstallerGroupReviewSummary = {
  totalJobs: number;
  reviewableJobs: number;
  reviewedJobs: number;
  exportedJobs: number;
  missingAmountJobs: number;
  needsRateJobs: number;
  amountTotal: number;
  reviewComplete: boolean;
};

export type PayView = "review" | "xero" | "paid" | "all";
export type InstallerPayRepairItem = {
  label: string;
  href: string;
};
export type InstallerPayAssignmentSaveModel =
  | {
      ok: true;
      scheduleEntryId: string | null;
      schedulePayload: {
        installer_id: string;
        schedule_date: string;
        is_active: true;
      };
      jobPayload: {
        installer_id: string;
        install_date: string;
      };
    }
  | {
      ok: false;
      error: string;
    };
export type PayStatusConfirmAction =
  | {
      mode: "job";
      job: PayJob;
      status: string;
    }
  | {
      mode: "weekly-submit";
      jobs: PayJob[];
      installerName: string;
      status: typeof INSTALLER_PAY_STATUS.EXPORTED;
    }
  | null;
export type InstallerPaySuggestion = {
  amount: number | null;
  matchedLines: string[];
  missingLines: string[];
  payLines: InstallerPayLinePayDetail[];
  rateCount: number;
};
export type InstallerPayLinePayDetail = {
  id: string;
  label: string;
  quantity: number;
  quantityLabel: string;
  unitLabel: string;
  rateAmount: number | null;
  amount: number | null;
  minimumApplied: boolean;
  missingRate: boolean;
};
export type InstallerPayLineNoteInputs = Record<string, Record<string, string>>;
export type InstallerPayBillLine = InstallerPayLineSnapshot;
export type InstallerPayWeekTeamSummary = {
  teamCount: number;
  unassignedJobs: number;
  reviewableJobs: number;
  reviewedJobs: number;
  missingAmountJobs: number;
  needsRateJobs: number;
};
export type InstallerPayPageSummary = {
  total: number;
  needsReview: number;
  readyToSubmit: number;
  xeroReady: number;
  alreadyHandled: number;
  manualTotal: number;
  suggested: number;
  needsRateReview: number;
  needsAmount: number;
};
export type InstallerPayStatusConfirmReview = {
  jobs: PayJob[];
  blockers: string[];
  warnings: string[];
  amountTotal: number;
  installerCount: number;
};

export const JOB_SELECT =
  "id, job_number, installer_id, install_date, final_install_date, install_address, completion_date, closed_out_at, closeout_state, job_phase, status, material_type, material_details, quantity, unit, customers(id, name, address, city, state), installers(id, name, company, email)";
export const JOB_PO_SCHEDULE_SELECT =
  "id, job_id, po_number, po_type, material_type, material_label, status, installer_id, schedule_date, arrival_window, route_order, include_in_packet, notes, installers(id, name, email)";
export const HISTORICAL_INSTALLER_PAY_CUTOFF = "2026-05-09";

export function parseNumericValue(value: number | string | null | undefined) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return 0;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function getInstallerPayRateAmount(rate: InstallerPayRate) {
  const amount = Number(rate.rate_amount ?? 0);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

export function getInstallerPayRateKey(rate: InstallerPayRate) {
  return normalizeInstallerPayRateKey(rate.material_key || rate.material_label);
}

export function getInstallerPayRateUnit(rate: InstallerPayRate) {
  return normalizeMaterialUnit(rate.unit) || cleanDisplayValue(rate.unit).toUpperCase();
}

export function buildInstallerPayRateLookup(rates: InstallerPayRate[]) {
  const exact = new Map<string, InstallerPayRate>();
  const byMaterial = new Map<string, InstallerPayRate[]>();

  rates
    .filter((rate) => rate.is_active !== false && getInstallerPayRateAmount(rate) > 0)
    .forEach((rate) => {
      const key = getInstallerPayRateKey(rate);
      const unit = getInstallerPayRateUnit(rate);
      if (!key) return;

      if (unit) {
        exact.set(`${key}:${unit}`, rate);
      }

      const current = byMaterial.get(key) ?? [];
      current.push(rate);
      byMaterial.set(key, current);
    });

  return { exact, byMaterial };
}

export function getInstallerPayLineMaterialText(line: JobLineItemRow) {
  return [
    line.material_label,
    line.material_type,
    line.line_scope,
    line.line_details,
  ]
    .map((value) => cleanDisplayValue(value))
    .filter(Boolean)
    .join(" ");
}

export function getInstallerPayLineText(parts: Array<string | null | undefined>) {
  return parts
    .map((value) => cleanDisplayValue(value))
    .filter(Boolean)
    .join(" ");
}

function getInstallerPayRemovalRateKey(line: JobLineItemRow) {
  const removalIntentText = getInstallerPayLineText([line.line_scope, line.material_label]).toLowerCase();
  const text = getInstallerPayLineMaterialText(line).toLowerCase();
  if (!/\b(rip|haul|remove|removal|demo|tear\s*out)\b/.test(removalIntentText)) return "";

  const hasCarpetOrPad = /\b(carpet|cpt|pad|padding)\b/.test(text);
  const hasHardSurface = /\b(floating|lvp|lam|laminate|vinyl\s*plank|hard\s*surface|hsf)\b/.test(text);

  if (hasCarpetOrPad && /\b(glue[-\s]*down|glue|glued)\b/.test(text)) return "rhaul-cpt-pad-glue";
  if (hasCarpetOrPad && hasHardSurface) return "rhaul-cpt-pad-hsf";
  if (/\b(nail|nail[-\s]*down|hardwood|hwd)\b/.test(text)) return "rhaul-hwd-nail";
  if (/\b(sheet\s*vinyl|sheetvinyl)\b/.test(text)) return "rhaul-sheet-vinyl-conc";
  if (/\b(adhered|glue[-\s]*down|glue|glued)\b/.test(text)) return "rhaul-adhered-hsf";
  if (/\bfloating\s+floor\b/.test(text)) return "rhaul-floating-floor";
  if (hasHardSurface) return "rhaul-floating-hsf";
  if (hasCarpetOrPad) return "rhaul-cpt-pad";

  return "";
}

export function getInstallerPayLineMatchKey(line: JobLineItemRow) {
  const removalRateKey = getInstallerPayRemovalRateKey(line);
  if (removalRateKey) return removalRateKey;

  const primaryText = getInstallerPayLineText([line.material_label, line.material_type]);
  const detailText = getInstallerPayLineText([line.line_scope, line.line_details]);
  const fullText = getInstallerPayLineMaterialText(line);
  const matchTexts = [primaryText, detailText, fullText].filter(Boolean);

  for (const text of matchTexts) {
    const rateMatch = getInstallerPayRateMatchKey(text);
    if (rateMatch) return rateMatch;
  }

  for (const text of matchTexts) {
    const broadMatch = getInstallerPayMaterialKey(text);
    if (broadMatch) return broadMatch;
  }

  return normalizeInstallerPayMaterialKey(primaryText || fullText);
}

export function getInstallerPayLineRateMatch(
  line: JobLineItemRow,
  lookup: ReturnType<typeof buildInstallerPayRateLookup>
) {
  const materialKey = getInstallerPayLineMatchKey(line);
  const unit = normalizeMaterialUnit(line.unit);

  if (!materialKey) return null;
  if (unit) {
    const exactRate = lookup.exact.get(`${materialKey}:${unit}`);
    if (exactRate) return { materialKey, rate: exactRate };
  }

  const materialRates = lookup.byMaterial.get(materialKey) ?? [];
  return materialRates.length === 1 ? { materialKey, rate: materialRates[0] } : null;
}

export function getInstallerPayMinimumRate(
  materialKey: string,
  lookup: ReturnType<typeof buildInstallerPayRateLookup>
) {
  const minimumKey = INSTALLER_PAY_MINIMUM_RATE_KEY_BY_RATE_KEY[materialKey];
  if (!minimumKey) return null;

  const exactMinimum = lookup.exact.get(`${minimumKey}:EA`);
  if (exactMinimum) return exactMinimum;

  const minimumRates = lookup.byMaterial.get(minimumKey) ?? [];
  return minimumRates.length === 1 ? minimumRates[0] : null;
}

export function getInstallerPayScopedJob(job: PayJob) {
  return getOperationalDateScopedJob(job, getPayDate(job) || undefined);
}

export function getInstallerPayMaterialSummary(job: PayJob) {
  return getOperationalMaterialSummary(getInstallerPayScopedJob(job));
}

export function getInstallerPayQuantitySummary(job: PayJob) {
  return formatOperationalQty(getInstallerPayScopedJob(job));
}

export function isInstallerPayMaterialOnlyLine(line: JobLineItemRow) {
  const materialType = cleanDisplayValue(line.material_type).toLowerCase();
  const scope = cleanDisplayValue(line.line_scope).toLowerCase();
  const label = cleanDisplayValue(line.material_label).toLowerCase();
  const details = cleanDisplayValue(line.line_details).toLowerCase();
  const text = [scope, label, details].filter(Boolean).join(" ");

  if (!text && !materialType) return false;

  const laborSignal = /\b(install|labor|rip|haul|remove|reset|prep|skim|level|stairs?|tread|base|shoe|trim|quarter|qtr|rounds?|toilet|appliance|custom|measure|measurement|travel|mileage|restretch|repair|warranty)\b/.test(
    text
  );

  if (["material", "materials", "product"].includes(scope)) return true;
  if (scope === "supply" && !laborSignal) return true;
  if (materialType && materialType !== "labor" && !laborSignal) return true;

  const startsLikeMaterial = /^(material|materials|product)\b/.test(label) || /^(material|materials|product)\b/.test(details);
  return startsLikeMaterial && !laborSignal;
}

function isInstallerPayMaterialOnlySnapshotLine(line: InstallerPayBillLine) {
  return isInstallerPayMaterialOnlyLine({
    id: line.id,
    job_id: "",
    material_type: line.work,
    material_label: line.work,
    quantity: null,
    unit: null,
    line_scope: null,
    line_details: line.detail,
  });
}

export function cleanInstallerPayLineDescriptor(value: string | null | undefined) {
  return cleanDisplayValue(value)
    .replace(/\[[^\]]+\]/g, " ")
    .replace(/\b\d{5,6}-[A-Z0-9]+(?:\s+line)?\b/gi, " ")
    .replace(/\s*[-:/]\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function isGenericInstallerPayLineLabel(value: string) {
  return /^(line|work line|labor|other|general|custom|additional labor|install)$/i.test(value);
}

export function getInstallerPayLineLabel(line: JobLineItemRow) {
  const label =
    cleanInstallerPayLineDescriptor(line.material_label) ||
    cleanInstallerPayLineDescriptor(line.material_type) ||
    "Work line";
  const details = cleanInstallerPayLineDescriptor(line.line_details);
  const scope = cleanInstallerPayLineDescriptor(line.line_scope);

  if (details && normalizeWorkLine(details) !== normalizeWorkLine(label) && isGenericInstallerPayLineLabel(label)) {
    return `${label} - ${details}`;
  }

  if (scope && normalizeWorkLine(scope) !== normalizeWorkLine(label) && isGenericInstallerPayLineLabel(label)) {
    return `${label} - ${scope}`;
  }

  return label;
}

export function getInstallerPaySuggestedAmount(job: PayJob, rates: InstallerPayRate[]): InstallerPaySuggestion {
  const lookup = buildInstallerPayRateLookup(rates);
  const lines = getOperationalLineItems(getInstallerPayScopedJob(job));
  const matchedLines: string[] = [];
  const missingLines: string[] = [];
  const payLines: InstallerPayLinePayDetail[] = [];
  let amount = 0;

  lines.forEach((line) => {
    if (isInstallerPayMaterialOnlyLine(line)) return;

    const quantity = parseNumericValue(line.quantity);
    const label = getInstallerPayLineLabel(line);
    const quantityLabel = formatMaterialLineQuantity(line.quantity, line.unit);
    const unitLabel = quantityLabel.split(" ").slice(1).join(" ") || normalizeMaterialUnit(line.unit);
    const rateMatch = getInstallerPayLineRateMatch(line, lookup);
    const rate = rateMatch?.rate ?? null;
    const rateAmount = rate ? getInstallerPayRateAmount(rate) : 0;

    if (!quantity || !rateMatch || !rate || !rateAmount) {
      missingLines.push([label, quantityLabel].filter(Boolean).join(" / "));
      payLines.push({
        id: line.id,
        label,
        quantity,
        quantityLabel,
        unitLabel,
        rateAmount: null,
        amount: null,
        minimumApplied: false,
        missingRate: true,
      });
      return;
    }

    const calculatedAmount = quantity * rateAmount;
    const minimumRate = getInstallerPayMinimumRate(rateMatch.materialKey, lookup);
    const minimumAmount = minimumRate ? getInstallerPayRateAmount(minimumRate) : 0;
    const lineAmount = minimumAmount > calculatedAmount ? minimumAmount : calculatedAmount;
    const minimumApplied = minimumAmount > calculatedAmount;

    amount += lineAmount;
    payLines.push({
      id: line.id,
      label,
      quantity,
      quantityLabel,
      unitLabel,
      rateAmount,
      amount: lineAmount,
      minimumApplied,
      missingRate: false,
    });
    matchedLines.push(
      `${label}${quantityLabel ? ` / ${quantityLabel}` : ""} @ ${formatMoney(rateAmount)}${
        minimumApplied ? ` / min ${formatMoney(minimumAmount)}` : ""
      }`
    );
  });

  return {
    amount: matchedLines.length > 0 ? amount : null,
    matchedLines,
    missingLines,
    payLines,
    rateCount: lookup.exact.size,
  };
}

export function addDays(dateString: string, days: number) {
  const value = new Date(`${dateString}T00:00:00`);
  value.setDate(value.getDate() + days);
  return toDateOnly(value);
}

export function getWeekStart(dateString: string) {
  const value = new Date(`${dateString}T00:00:00`);
  const day = value.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  value.setDate(value.getDate() + diff);
  return toDateOnly(value);
}

export function getWeekEnd(dateString: string) {
  return addDays(getWeekStart(dateString), 5);
}

export function getDefaultPeriod() {
  const today = toDateOnly(new Date());
  const currentWeekStart = getWeekStart(today);
  const previousWeekStart = addDays(currentWeekStart, -7);
  return {
    start: previousWeekStart,
    end: getWeekEnd(previousWeekStart),
  };
}

export function parseMoneyInput(value: string) {
  const cleaned = value.replace(/[$,]/g, "").trim();
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function getInstallerPayReviewAmount(
  job: PayJob,
  amountInputs: Record<string, string>,
  suggestedPayByJobId: Map<string, InstallerPaySuggestion>
) {
  const enteredAmount = parseMoneyInput(amountInputs[job.id] || "");
  if (enteredAmount !== null) return enteredAmount;

  const suggestion = suggestedPayByJobId.get(job.id);
  if (suggestion?.amount !== null && suggestion?.amount !== undefined) {
    return suggestion.amount;
  }

  return enteredAmount;
}

export function isInstallerPayAmountOverride(
  job: PayJob,
  amountInputs: Record<string, string>,
  suggestedPayByJobId: Map<string, InstallerPaySuggestion>
) {
  const enteredAmount = parseMoneyInput(amountInputs[job.id] || "");
  const suggestedAmount = suggestedPayByJobId.get(job.id)?.amount;
  if (enteredAmount === null || Number.isNaN(enteredAmount)) return false;
  if (suggestedAmount === null || suggestedAmount === undefined) return false;
  return Math.abs(enteredAmount - suggestedAmount) > 0.009;
}

export function getRelatedRow(value: OperationalRelatedRow | undefined) {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

export function getCustomerName(job: PayJob) {
  return cleanDisplayValue(getRelatedRow(job.customers)?.name) || "Customer";
}

export function getCustomerLocation(job: PayJob) {
  const customer = getRelatedRow(job.customers);
  const installAddress = cleanDisplayValue(job.install_address);
  if (installAddress) return installAddress;
  const customerAddress = cleanDisplayValue(customer?.address);
  if (customerAddress) return customerAddress;
  const city = cleanDisplayValue(customer?.city);
  const state = cleanDisplayValue(customer?.state);
  if (city && state) return `${city}, ${state}`;
  return city || state || "--";
}

export function getPayDate(job: PayJob) {
  return (
    cleanDisplayValue(job.pay_date_override) ||
    getOperationalFinalDate(job) ||
    cleanDisplayValue(job.install_date) ||
    cleanDisplayValue(job.completion_date) ||
    cleanDisplayValue(job.closed_out_at)?.slice(0, 10) ||
    null
  );
}

export function isHistoricalUnassignedPayBacklog(job: PayJob) {
  const payDate = getPayDate(job);
  if (!payDate || payDate > HISTORICAL_INSTALLER_PAY_CUTOFF) return false;
  return !getOperationalInstallerId(job, payDate);
}

export function normalizeStatus(value: string | null | undefined) {
  return cleanDisplayValue(value) || INSTALLER_PAY_STATUS.DRAFT;
}

export function isInstallerPayReviewed(value: string | null | undefined) {
  const normalized = normalizeStatus(value);
  return (
    normalized === INSTALLER_PAY_STATUS.READY ||
    normalized === INSTALLER_PAY_STATUS.APPROVED ||
    normalized === INSTALLER_PAY_STATUS.EXPORTED
  );
}

export function buildInstallerPayAssignmentSaveModel({
  installerId,
  job,
  workDate,
}: {
  installerId: string;
  job: PayJob;
  workDate: string;
}): InstallerPayAssignmentSaveModel {
  const nextInstallerId = cleanDisplayValue(installerId);
  const nextDate = cleanDisplayValue(workDate) || getPayDate(job) || "";

  if (!nextInstallerId || !nextDate) {
    return { ok: false, error: "Choose an installer and work date before saving." };
  }

  const matchingScheduleEntry =
    job.schedule_entries?.find((entry) => entry.is_active !== false && entry.schedule_date === nextDate) ??
    job.schedule_entries?.find((entry) => entry.is_active !== false) ??
    null;

  return {
    ok: true,
    scheduleEntryId: matchingScheduleEntry?.id ?? null,
    schedulePayload: {
      installer_id: nextInstallerId,
      schedule_date: nextDate,
      is_active: true,
    },
    jobPayload: {
      installer_id: nextInstallerId,
      install_date: nextDate,
    },
  };
}

export function getInstallerPayRepairItems(job: PayJob, amountInput: string) {
  const items: InstallerPayRepairItem[] = [];
  const payDate = getPayDate(job);
  const materialSummary = getInstallerPayMaterialSummary(job);
  const quantitySummary = getInstallerPayQuantitySummary(job);
  const amount = parseMoneyInput(amountInput);

  if (!getOperationalInstallerId(job, payDate || undefined)) {
    items.push({
      label: "Assign installer",
      href: buildScheduleRepairHref({
        date: payDate,
        issue: "missing_installer",
        jobNumber: job.job_number,
      }),
    });
  }

  if (!payDate) {
    items.push({
      label: "Set pay date",
      href: buildScheduleRepairHref({
        jobNumber: job.job_number,
      }),
    });
  }

  if (materialSummary === "--") {
    items.push({
      label: "Add material line",
      href: `/jobs/${job.id}?tab=materials&focus=scope_lines`,
    });
  }

  if (quantitySummary === "--") {
    items.push({
      label: "Add quantity",
      href: `/jobs/${job.id}?tab=materials&focus=scope_lines`,
    });
  }

  if (amount === null || Number.isNaN(amount)) {
    items.push({
      label: amount === null ? "Enter amount" : "Fix amount",
      href: `#installer-pay-amount-${job.id}`,
    });
  }

  return items;
}

export function normalizeWorkLine(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

export function formatInstallerPayWorkLine(line: JobLineItemRow) {
  const label = getInstallerPayLineLabel(line);
  const quantity = formatMaterialLineQuantity(line.quantity, line.unit);
  return [label, quantity].filter(Boolean).join(" / ");
}

export function getInstallerPayVisibleMaterialLines(
  job: PayJob,
  materialSummary: string,
  quantitySummary: string
) {
  const lines = getOperationalMaterialDisplayLines(getInstallerPayScopedJob(job));
  if (lines.length !== 1) return lines;

  const line = normalizeWorkLine(lines[0]);
  const summary = normalizeWorkLine(
    [materialSummary !== "--" ? materialSummary : "", quantitySummary !== "--" ? quantitySummary : ""]
      .filter(Boolean)
      .join(" / ")
  );

  return line && line !== summary ? lines : [];
}

export function getInstallerPayWorkScopeLines(job: PayJob) {
  return getOperationalLineItems(getInstallerPayScopedJob(job))
    .filter((line) => !isInstallerPayMaterialOnlyLine(line))
    .map(formatInstallerPayWorkLine)
    .filter(Boolean);
}

export function getInstallerPayMaterialContextLines(
  job: PayJob,
  materialSummary: string,
  quantitySummary: string
) {
  const materialLines = getInstallerPayVisibleMaterialLines(job, materialSummary, quantitySummary);
  if (materialLines.length > 0) return materialLines;

  return [materialSummary, quantitySummary].filter((value) => value !== "--");
}

export function getInstallerPayLineRateText(line: InstallerPayLinePayDetail) {
  if (!line.rateAmount) return "Rate needed";
  return `${formatMoney(line.rateAmount)} / ${line.unitLabel || "unit"}`;
}

export function getInstallerPayLineAmountText(line: InstallerPayLinePayDetail) {
  return line.amount !== null && !Number.isNaN(line.amount) ? formatMoney(line.amount) : "Review";
}

export function getInstallerPayLineNote(
  lineNoteInputs: InstallerPayLineNoteInputs,
  jobId: string,
  lineId: string
) {
  return cleanDisplayValue(lineNoteInputs[jobId]?.[lineId]);
}

export function hasInstallerPayLineNotes(lineNoteInputs: InstallerPayLineNoteInputs, jobId: string) {
  return Object.values(lineNoteInputs[jobId] ?? {}).some((note) => Boolean(cleanDisplayValue(note)));
}

export function getCleanInstallerPayLineNotes(lineNoteInputs: InstallerPayLineNoteInputs, jobId: string) {
  return Object.entries(lineNoteInputs[jobId] ?? {}).reduce<Record<string, string>>(
    (result, [lineId, note]) => {
      const cleanLineId = cleanDisplayValue(lineId);
      const cleanNote = cleanDisplayValue(note);
      if (cleanLineId && cleanNote) result[cleanLineId] = cleanNote;
      return result;
    },
    {}
  );
}

export function buildInstallerPayBillLines({
  amountInputs,
  job,
  lineNoteInputs,
  reviewNote,
  statusRecord,
  suggestedPayByJobId,
}: {
  amountInputs: Record<string, string>;
  job: PayJob;
  lineNoteInputs?: InstallerPayLineNoteInputs;
  reviewNote?: string;
  statusRecord?: InstallerPayJobStatus | null;
  suggestedPayByJobId: Map<string, InstallerPaySuggestion>;
}): InstallerPayBillLine[] {
  const snapshot =
    normalizeStatus(statusRecord?.status) === INSTALLER_PAY_STATUS.EXPORTED
      ? getUsableInstallerPayLineSnapshot(statusRecord?.pay_line_snapshot)
      : [];
  const payableSnapshot = snapshot.filter((line) => !isInstallerPayMaterialOnlySnapshotLine(line));
  if (payableSnapshot.length > 0) return payableSnapshot;

  const amount = getInstallerPayReviewAmount(job, amountInputs, suggestedPayByJobId);
  const suggestion = suggestedPayByJobId.get(job.id);
  const cleanReviewNote = cleanDisplayValue(reviewNote);
  const lines =
    suggestion?.payLines.length
      ? suggestion.payLines.map((line) => ({
          id: line.id,
          work: line.label,
          quantity: line.quantityLabel || "--",
          rate: getInstallerPayLineRateText(line),
          detail: line.minimumApplied ? "Minimum applied" : "",
          note: getInstallerPayLineNote(lineNoteInputs ?? {}, job.id, line.id),
          amount: line.amount !== null && !Number.isNaN(line.amount) ? line.amount : 0,
        }))
      : [
          {
            id: `${job.id}:custom`,
            work: "Custom reviewed pay",
            quantity: "1",
            rate: amount !== null && !Number.isNaN(amount) ? formatMoney(amount) : "Review",
            detail: "",
            note: cleanReviewNote,
            amount: amount !== null && !Number.isNaN(amount) ? amount : 0,
          },
        ];

  const adjustment = getInstallerPayAdjustmentAmount(job, amountInputs, suggestedPayByJobId);
  if (adjustment !== null) {
    lines.push({
      id: `${job.id}:adjustment`,
      work: "Reviewed pay adjustment",
      quantity: "1",
      rate: formatMoney(adjustment),
      detail: adjustment > 0 ? "Added to reviewed total" : "Deducted from reviewed total",
      note: cleanReviewNote,
      amount: adjustment,
    });
  }

  return lines;
}

export type InstallerPayStatusPayload = {
  job_id: string;
  installer_id: string;
  work_date: string;
  status: string;
  estimated_pay: number | null;
  approved_pay: number;
  review_notes: string | null;
  pay_line_notes: Record<string, string>;
  pay_line_snapshot: InstallerPayBillLine[];
  approved_at: string | null;
  exported_at: string | null;
};

export type InstallerPayWeeklySubmitScope = {
  installerId: string;
  weekStart: string;
  weekEnd: string;
};

export type InstallerPayWeeklySubmitModel =
  | {
      ok: true;
      payloads: InstallerPayStatusPayload[];
      weeklyScopes: InstallerPayWeeklySubmitScope[];
    }
  | {
      ok: false;
      error: string;
    };

export function buildInstallerPayStatusPayload({
  amountInputs,
  job,
  lineNoteInputs,
  noteInputs,
  rates,
  reviewedAt = new Date().toISOString(),
  status,
  suggestedPayByJobId,
}: {
  amountInputs: Record<string, string>;
  job: PayJob;
  lineNoteInputs: InstallerPayLineNoteInputs;
  noteInputs: Record<string, string>;
  rates: InstallerPayRate[];
  reviewedAt?: string;
  status: string;
  suggestedPayByJobId: Map<string, InstallerPaySuggestion>;
}): InstallerPayStatusPayload | null {
  const workDate = getPayDate(job);
  const installerId = getOperationalInstallerId(job, workDate || undefined);
  const amount = getInstallerPayReviewAmount(job, amountInputs, suggestedPayByJobId);
  const suggestion = suggestedPayByJobId.get(job.id);
  const reviewNote = cleanDisplayValue(noteInputs[job.id]);
  const cleanLineNotes = getCleanInstallerPayLineNotes(lineNoteInputs, job.id);
  const hasLineNote = Object.keys(cleanLineNotes).length > 0;
  const payNoteRequired =
    status !== INSTALLER_PAY_STATUS.DRAFT &&
    (((suggestion?.amount === null || suggestion?.amount === undefined) && !reviewNote && !hasLineNote) ||
      (isInstallerPayAmountOverride(job, amountInputs, suggestedPayByJobId) && !reviewNote && !hasLineNote));

  if (!installerId || !workDate || amount === null || Number.isNaN(amount)) return null;
  if (payNoteRequired) return null;

  return {
    job_id: job.id,
    installer_id: installerId,
    work_date: workDate,
    status,
    estimated_pay: suggestion?.amount ?? getInstallerPaySuggestedAmount(job, rates).amount,
    approved_pay: amount,
    review_notes: reviewNote || null,
    pay_line_notes: cleanLineNotes,
    pay_line_snapshot: buildInstallerPayBillLines({
      amountInputs,
      job,
      lineNoteInputs,
      reviewNote,
      statusRecord: null,
      suggestedPayByJobId,
    }),
    approved_at:
      status === INSTALLER_PAY_STATUS.APPROVED || status === INSTALLER_PAY_STATUS.EXPORTED
        ? reviewedAt
        : null,
    exported_at: status === INSTALLER_PAY_STATUS.EXPORTED ? reviewedAt : null,
  };
}

export function buildInstallerPayWeeklySubmitModel({
  amountInputs,
  jobsToSubmit,
  lineNoteInputs,
  noteInputs,
  rates,
  statusInputs,
  statusesByJobId,
  suggestedPayByJobId,
}: {
  amountInputs: Record<string, string>;
  jobsToSubmit: PayJob[];
  lineNoteInputs: InstallerPayLineNoteInputs;
  noteInputs: Record<string, string>;
  rates: InstallerPayRate[];
  statusInputs: Record<string, string>;
  statusesByJobId: Map<string, InstallerPayJobStatus>;
  suggestedPayByJobId: Map<string, InstallerPaySuggestion>;
}): InstallerPayWeeklySubmitModel {
  if (jobsToSubmit.length === 0) {
    return { ok: false, error: "No unexported rows are available for this installer bill." };
  }

  const uncheckedJobs = jobsToSubmit.filter((job) => {
    const currentStatus =
      statusInputs[job.id] || getStatusRecord(statusesByJobId, job.id)?.status || INSTALLER_PAY_STATUS.DRAFT;
    return !isInstallerPayReviewed(currentStatus);
  });

  if (uncheckedJobs.length > 0) {
    return { ok: false, error: "Every job in the installer bill needs to be checked before exporting." };
  }

  const payloads = jobsToSubmit
    .map((job) =>
      buildInstallerPayStatusPayload({
        amountInputs,
        job,
        lineNoteInputs,
        noteInputs,
        rates,
        status: INSTALLER_PAY_STATUS.EXPORTED,
        suggestedPayByJobId,
      })
    )
    .filter((payload): payload is InstallerPayStatusPayload => Boolean(payload));

  if (payloads.length !== jobsToSubmit.length) {
    return {
      ok: false,
      error: "Every exported job needs an installer, pay date, valid pay, and an adjustment note only when pay differs from the rate book or has no rate match.",
    };
  }

  const weeklyScopes = Array.from(
    new Map(
      payloads.map((payload) => {
        const weekStart = getWeekStart(payload.work_date);
        return [
          `${payload.installer_id}:${weekStart}`,
          {
            installerId: payload.installer_id,
            weekStart,
            weekEnd: getWeekEnd(weekStart),
          },
        ];
      })
    ).values()
  );

  return { ok: true, payloads, weeklyScopes };
}

export function getInstallerPayAdjustmentAmount(
  job: PayJob,
  amountInputs: Record<string, string>,
  suggestedPayByJobId: Map<string, InstallerPaySuggestion>
) {
  const reviewedAmount = getInstallerPayReviewAmount(job, amountInputs, suggestedPayByJobId);
  const suggestedAmount = suggestedPayByJobId.get(job.id)?.amount;
  if (reviewedAmount === null || Number.isNaN(reviewedAmount)) return null;
  if (suggestedAmount === null || suggestedAmount === undefined || Number.isNaN(suggestedAmount)) return null;

  const adjustment = reviewedAmount - suggestedAmount;
  return Math.abs(adjustment) > 0.009 ? adjustment : null;
}

export function getInstallerPayWorkOrderNumber(job: PayJob) {
  return getOperationalWorkOrderNumber(job, getPayDate(job) || undefined);
}

export function getInstallerPayJobNumberLabel(job: PayJob) {
  const jobNumber = formatJobNumber(job.job_number);
  return jobNumber ? `Job #${jobNumber}` : "Job not numbered";
}

function compareInstallerPayJobRows(left: PayJob, right: PayJob) {
  const customerCompare = getCustomerName(left).localeCompare(getCustomerName(right));
  if (customerCompare !== 0) return customerCompare;

  const leftJobNumber = left.job_number ?? 0;
  const rightJobNumber = right.job_number ?? 0;
  if (leftJobNumber !== rightJobNumber) return leftJobNumber - rightJobNumber;

  const poCompare = getInstallerPayWorkOrderNumber(left).localeCompare(getInstallerPayWorkOrderNumber(right));
  if (poCompare !== 0) return poCompare;

  return (getPayDate(left) ?? "").localeCompare(getPayDate(right) ?? "");
}

export function getInstallerPayBillLineDescription(line: InstallerPayBillLine) {
  const work = cleanDisplayValue(line.work) || "Pay line";
  const note = cleanDisplayValue(line.note);
  return note ? `${work} (${note})` : work;
}

export function getInstallerPayBillLineSummary(lines: InstallerPayBillLine[]) {
  return lines.map(getInstallerPayBillLineDescription).filter(Boolean).join("; ") || "Reviewed pay";
}

export function buildInstallerPayXeroDescription({
  job,
  payLines,
}: {
  job: PayJob;
  payLines: InstallerPayBillLine[];
}) {
  return [
    `Labor - ${getInstallerPayWorkOrderNumber(job)}`,
    getInstallerPayJobNumberLabel(job),
    getCustomerName(job),
    getInstallerPayBillLineSummary(payLines),
  ]
    .filter(Boolean)
    .join(" - ");
}

export function buildInstallerPayXeroLinesText({
  amountInputs,
  group,
  lineNoteInputs,
  noteInputs,
  periodEnd,
  periodStart,
  reference,
  statusesByJobId,
  suggestedPayByJobId,
}: {
  amountInputs: Record<string, string>;
  group: InstallerGroup;
  lineNoteInputs: InstallerPayLineNoteInputs;
  noteInputs: Record<string, string>;
  periodEnd: string;
  periodStart: string;
  reference: string;
  statusesByJobId: Map<string, InstallerPayJobStatus>;
  suggestedPayByJobId: Map<string, InstallerPaySuggestion>;
}) {
  const rows = group.jobs.map((job) => {
    const amount = getInstallerPayReviewAmount(job, amountInputs, suggestedPayByJobId);
    const price = amount !== null && !Number.isNaN(amount) ? amount.toFixed(2) : "REVIEW";
    const payLines = buildInstallerPayBillLines({
      amountInputs,
      job,
      lineNoteInputs,
      reviewNote: cleanDisplayValue(noteInputs[job.id]),
      statusRecord: getStatusRecord(statusesByJobId, job.id),
      suggestedPayByJobId,
    });

    return [
      "Labor",
      buildInstallerPayXeroDescription({ job, payLines }),
      "1",
      price,
      "5000 - Installation Wages",
      "Tax Exempt",
      price,
    ].join("\t");
  });

  return [
    `Contact: ${group.installerName}`,
    `Reference: ${reference}`,
    `Period: ${formatDateLabel(periodStart)} - ${formatDateLabel(periodEnd)}`,
    "Tax: Tax Exempt",
    "",
    "Item\tDescription\tQty\tPrice\tAccount\tTax Rate\tAmount",
    ...rows,
  ].join("\n");
}

export function formatAmountInput(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return "";
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return "";
  return numeric.toFixed(2);
}

export function formatCompactDate(value: string | null | undefined) {
  const cleanValue = cleanDisplayValue(value);
  if (!cleanValue) return "";
  const date = new Date(`${cleanValue.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return cleanValue;
  return date.toLocaleDateString("en-US", {
    month: "2-digit",
    day: "2-digit",
    year: "2-digit",
  });
}

export function getStatusRecord(
  statusesByJobId: Map<string, InstallerPayJobStatus>,
  jobId: string
) {
  return statusesByJobId.get(jobId) ?? null;
}

export function getInstallerGroupReviewSummary(
  group: InstallerGroup,
  statusesByJobId: Map<string, InstallerPayJobStatus>,
  statusInputs: Record<string, string>,
  amountInputs: Record<string, string>,
  suggestedPayByJobId: Map<string, InstallerPaySuggestion>
): InstallerGroupReviewSummary {
  const summary = group.jobs.reduce(
    (result, job) => {
      const status =
        statusInputs[job.id] || getStatusRecord(statusesByJobId, job.id)?.status || INSTALLER_PAY_STATUS.DRAFT;
      const normalized = normalizeStatus(status);
      const amount = getInstallerPayReviewAmount(job, amountInputs, suggestedPayByJobId);
      const suggestion = suggestedPayByJobId.get(job.id);
      const isExported = normalized === INSTALLER_PAY_STATUS.EXPORTED;

      result.totalJobs += 1;
      if (isExported) {
        result.exportedJobs += 1;
      } else {
        result.reviewableJobs += 1;
        if (isInstallerPayReviewed(normalized)) result.reviewedJobs += 1;
        if (amount === null || Number.isNaN(amount)) result.missingAmountJobs += 1;
        if (!isInstallerPayReviewed(normalized) && (suggestion?.missingLines.length ?? 0) > 0) {
          result.needsRateJobs += 1;
        }
      }

      if (amount !== null && !Number.isNaN(amount)) result.amountTotal += amount;
      return result;
    },
    {
      totalJobs: 0,
      reviewableJobs: 0,
      reviewedJobs: 0,
      exportedJobs: 0,
      missingAmountJobs: 0,
      needsRateJobs: 0,
      amountTotal: 0,
      reviewComplete: false,
    }
  );

  return {
    ...summary,
    reviewComplete:
      Boolean(group.installerId) &&
      summary.reviewableJobs > 0 &&
      summary.reviewedJobs === summary.reviewableJobs &&
      summary.missingAmountJobs === 0,
  };
}

export function makeJobSearchText(job: PayJob, installerName: string) {
  const workOrderNumber = getOperationalWorkOrderNumber(job, getPayDate(job) || undefined);
  const schedulePoNumbers = Array.from(
    new Set((job.schedule_entries ?? []).map(getScheduleEntryPoNumber).filter(Boolean))
  );
  return [
    workOrderNumber,
    ...schedulePoNumbers,
    formatJobNumber(job.job_number),
    `#${formatJobNumber(job.job_number)}`,
    `Job #${formatJobNumber(job.job_number)}`,
    getCustomerName(job),
    getCustomerLocation(job),
    installerName,
    getInstallerPayMaterialSummary(job),
    getInstallerPayQuantitySummary(job),
  ]
    .join(" ")
    .toLowerCase();
}

export function getInstallerPayJobsMatchingView({
  jobs,
  statusInputs,
  statusesByJobId,
  view,
}: {
  jobs: PayJob[];
  statusInputs: Record<string, string>;
  statusesByJobId: Map<string, InstallerPayJobStatus>;
  view: PayView;
}) {
  return jobs.filter((job) => {
    const status = statusInputs[job.id] || getStatusRecord(statusesByJobId, job.id)?.status || null;
    const normalized = normalizeStatus(status);

    if ((view === "review" || view === "xero") && isHistoricalUnassignedPayBacklog(job)) {
      return false;
    }

    if (
      view === "review" &&
      (normalized === INSTALLER_PAY_STATUS.APPROVED || isInstallerPayClosed(normalized))
    ) {
      return false;
    }
    if (
      view === "xero" &&
      normalized !== INSTALLER_PAY_STATUS.READY &&
      normalized !== INSTALLER_PAY_STATUS.APPROVED
    ) {
      return false;
    }
    if (view === "paid" && !isInstallerPayClosed(normalized)) return false;

    return true;
  });
}

export function getFilteredInstallerPayJobs({
  installerById,
  jobs,
  search,
  statusInputs,
  statusesByJobId,
}: {
  installerById: Map<string, InstallerOption>;
  jobs: PayJob[];
  search: string;
  statusInputs: Record<string, string>;
  statusesByJobId: Map<string, InstallerPayJobStatus>;
}) {
  const query = search.trim().toLowerCase();
  if (!query) return jobs;

  return jobs.filter((job) => {
    const installerId = getOperationalInstallerId(job, getPayDate(job) || undefined);
    const installerName = getInstallerPayName(installerId ? installerById.get(installerId) : null);
    const status = statusInputs[job.id] || getStatusRecord(statusesByJobId, job.id)?.status || null;
    const normalized = normalizeStatus(status);

    return [
      makeJobSearchText(job, installerName),
      getInstallerPayStatusLabel(normalized).toLowerCase(),
    ]
      .join(" ")
      .includes(query);
  });
}

export function groupInstallerPayJobsByInstaller({
  installerById,
  jobs,
}: {
  installerById: Map<string, InstallerOption>;
  jobs: PayJob[];
}) {
  const groups = new Map<string, InstallerGroup>();

  jobs.forEach((job) => {
    const installerId = getOperationalInstallerId(job, getPayDate(job) || undefined);
    const key = installerId || "unassigned";
    const installer = installerId ? installerById.get(installerId) : null;
    const current =
      groups.get(key) ??
      {
        key,
        installerId: installerId || null,
        installerName: getInstallerPayName(installer),
        jobs: [],
      };

    current.jobs.push(job);
    groups.set(key, current);
  });

  groups.forEach((group) => {
    group.jobs.sort(compareInstallerPayJobRows);
  });

  return Array.from(groups.values()).sort((left, right) => {
    if (left.key === "unassigned") return -1;
    if (right.key === "unassigned") return 1;
    return left.installerName.localeCompare(right.installerName);
  });
}

export function buildInstallerPaySuggestionMap(jobs: PayJob[], rates: InstallerPayRate[]) {
  return new Map(jobs.map((job) => [job.id, getInstallerPaySuggestedAmount(job, rates)] as const));
}

export function buildInstallerGroupSummaryMap({
  amountInputs,
  groupedJobs,
  statusInputs,
  statusesByJobId,
  suggestedPayByJobId,
}: {
  amountInputs: Record<string, string>;
  groupedJobs: InstallerGroup[];
  statusInputs: Record<string, string>;
  statusesByJobId: Map<string, InstallerPayJobStatus>;
  suggestedPayByJobId: Map<string, InstallerPaySuggestion>;
}) {
  return new Map(
    groupedJobs.map((group) => [
      group.key,
      getInstallerGroupReviewSummary(
        group,
        statusesByJobId,
        statusInputs,
        amountInputs,
        suggestedPayByJobId
      ),
    ])
  );
}

export function getSelectedInstallerGroup(groupedJobs: InstallerGroup[], selectedInstallerKey: string | null) {
  if (!selectedInstallerKey) return null;
  return groupedJobs.find((group) => group.key === selectedInstallerKey) ?? null;
}

export function buildInstallerPayWeekTeamSummary(
  groupedJobs: InstallerGroup[],
  groupSummaries: Map<string, InstallerGroupReviewSummary>
): InstallerPayWeekTeamSummary {
  return groupedJobs.reduce(
    (result, group) => {
      const groupSummary = groupSummaries.get(group.key);
      result.teamCount += group.installerId ? 1 : 0;
      result.unassignedJobs += group.installerId ? 0 : group.jobs.length;
      result.reviewableJobs += groupSummary?.reviewableJobs ?? 0;
      result.reviewedJobs += groupSummary?.reviewedJobs ?? 0;
      result.missingAmountJobs += groupSummary?.missingAmountJobs ?? 0;
      result.needsRateJobs += groupSummary?.needsRateJobs ?? 0;
      return result;
    },
    {
      teamCount: 0,
      unassignedJobs: 0,
      reviewableJobs: 0,
      reviewedJobs: 0,
      missingAmountJobs: 0,
      needsRateJobs: 0,
    }
  );
}

export function buildInstallerPayPageSummary({
  amountInputs,
  filteredJobs,
  statusInputs,
  statusesByJobId,
  suggestedPayByJobId,
}: {
  amountInputs: Record<string, string>;
  filteredJobs: PayJob[];
  statusInputs: Record<string, string>;
  statusesByJobId: Map<string, InstallerPayJobStatus>;
  suggestedPayByJobId: Map<string, InstallerPaySuggestion>;
}): InstallerPayPageSummary {
  return filteredJobs.reduce(
    (result, job) => {
      const status = statusInputs[job.id] || getStatusRecord(statusesByJobId, job.id)?.status || null;
      const normalized = normalizeStatus(status);
      const amount = getInstallerPayReviewAmount(job, amountInputs, suggestedPayByJobId);
      const suggestion = suggestedPayByJobId.get(job.id);

      result.total += 1;
      if (normalized === INSTALLER_PAY_STATUS.APPROVED || isInstallerPayClosed(normalized)) {
        result.alreadyHandled += 1;
      } else if (isInstallerPayReviewed(normalized)) {
        result.readyToSubmit += 1;
      } else {
        result.needsReview += 1;
      }

      if (normalized === INSTALLER_PAY_STATUS.READY || normalized === INSTALLER_PAY_STATUS.APPROVED) {
        result.xeroReady += 1;
      }

      if (amount !== null && !Number.isNaN(amount)) result.manualTotal += amount;
      if (suggestion?.amount !== null && suggestion?.amount !== undefined) result.suggested += 1;
      if (!isInstallerPayReviewed(normalized) && (suggestion?.missingLines.length ?? 0) > 0) {
        result.needsRateReview += 1;
      }
      if (amount === null || Number.isNaN(amount)) result.needsAmount += 1;
      return result;
    },
    {
      total: 0,
      needsReview: 0,
      readyToSubmit: 0,
      xeroReady: 0,
      alreadyHandled: 0,
      manualTotal: 0,
      suggested: 0,
      needsRateReview: 0,
      needsAmount: 0,
    }
  );
}

export function buildInstallerPayStatusConfirmReview({
  amountInputs,
  canWork,
  lineNoteInputs,
  noteInputs,
  payStatusConfirmAction,
  statusInputs,
  statusesByJobId,
  suggestedPayByJobId,
  trackingReady,
}: {
  amountInputs: Record<string, string>;
  canWork: boolean;
  lineNoteInputs: InstallerPayLineNoteInputs;
  noteInputs: Record<string, string>;
  payStatusConfirmAction: PayStatusConfirmAction;
  statusInputs: Record<string, string>;
  statusesByJobId: Map<string, InstallerPayJobStatus>;
  suggestedPayByJobId: Map<string, InstallerPaySuggestion>;
  trackingReady: boolean;
}): InstallerPayStatusConfirmReview | null {
  if (!payStatusConfirmAction) return null;

  const jobsToReview =
    payStatusConfirmAction.mode === "job" ? [payStatusConfirmAction.job] : payStatusConfirmAction.jobs;
  const blockers: string[] = [];
  const warnings: string[] = [];
  const invalidPayloadCount = jobsToReview.filter((job) => {
    const installerId = getOperationalInstallerId(job, getPayDate(job) || undefined);
    const workDate = getPayDate(job);
    const amount = getInstallerPayReviewAmount(job, amountInputs, suggestedPayByJobId);
    const suggestion = suggestedPayByJobId.get(job.id);
    const reviewNote = cleanDisplayValue(noteInputs[job.id]);
    const lineNotePresent = hasInstallerPayLineNotes(lineNoteInputs, job.id);
    const payNoteRequired =
      ((suggestion?.amount === null || suggestion?.amount === undefined) ||
        isInstallerPayAmountOverride(job, amountInputs, suggestedPayByJobId)) &&
      !reviewNote &&
      !lineNotePresent;

    return (
      !installerId ||
      !workDate ||
      amount === null ||
      Number.isNaN(amount) ||
      payNoteRequired
    );
  }).length;
  const notReviewedForSubmit = jobsToReview.filter((job) => {
    if (payStatusConfirmAction.mode !== "weekly-submit") return false;
    const currentStatus =
      statusInputs[job.id] || getStatusRecord(statusesByJobId, job.id)?.status || INSTALLER_PAY_STATUS.DRAFT;
    return !isInstallerPayReviewed(currentStatus);
  });
  const amountTotal = jobsToReview.reduce((total, job) => {
    const amount = getInstallerPayReviewAmount(job, amountInputs, suggestedPayByJobId);
    return amount !== null && !Number.isNaN(amount) ? total + amount : total;
  }, 0);
  const installerCount = new Set(
    jobsToReview
      .map((job) => getOperationalInstallerId(job, getPayDate(job) || undefined))
      .filter(Boolean)
  ).size;

  if (!canWork) blockers.push("Your role is view-only for installer pay.");
  if (!trackingReady) blockers.push(getOptionalFeatureMessage("Installer Pay tracking"));
  if (jobsToReview.length === 0) blockers.push("Select at least one job.");
  if (invalidPayloadCount > 0) {
    blockers.push(
      `${invalidPayloadCount} selected row${invalidPayloadCount === 1 ? "" : "s"} need an installer, pay date, valid pay, or an adjustment note for no-rate/changed pay.`
    );
  }
  if (notReviewedForSubmit.length > 0) {
    blockers.push(
      `${notReviewedForSubmit.length} bill row${notReviewedForSubmit.length === 1 ? "" : "s"} must be checked before exporting.`
    );
  }

  if (payStatusConfirmAction.status === INSTALLER_PAY_STATUS.APPROVED) {
    warnings.push("Approval records the office-reviewed bill amount but does not send payment.");
  }
  if (payStatusConfirmAction.status === INSTALLER_PAY_STATUS.EXPORTED) {
    warnings.push(
      payStatusConfirmAction.mode === "weekly-submit"
        ? "Exporting locks this installer/week. Reopen the weekly bill before adding another check for the same week."
        : "Exporting marks this installer pay row as already billed."
    );
  }

  return {
    jobs: jobsToReview,
    blockers,
    warnings,
    amountTotal,
    installerCount,
  };
}

export function escapePrintHtml(value: string | number | null | undefined) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildInstallerPayBillPrintHtml({
  group,
  reference,
  periodStart,
  periodEnd,
  amountInputs,
  noteInputs,
  statusInputs,
  statusesByJobId,
  suggestedPayByJobId,
  lineNoteInputs,
  printedDate = toDateOnly(new Date()),
}: {
  group: InstallerGroup;
  reference: string;
  periodStart: string;
  periodEnd: string;
  amountInputs: Record<string, string>;
  noteInputs?: Record<string, string>;
  statusInputs: Record<string, string>;
  statusesByJobId: Map<string, InstallerPayJobStatus>;
  suggestedPayByJobId: Map<string, InstallerPaySuggestion>;
  lineNoteInputs?: InstallerPayLineNoteInputs;
  printedDate?: string;
}) {
  type PrintableBillJob = {
    jobNumberLabel: string;
    workOrderNumber: string;
    customer: string;
    location: string;
    date: string;
    reviewed: boolean;
    lines: Array<{
      work: string;
      quantity: string;
      rate: string;
      detail: string;
      note: string;
      amount: number;
    }>;
    total: number;
  };

  const printJobMap = new Map<string, PrintableBillJob>();

  group.jobs.forEach((job) => {
    const statusRecord = getStatusRecord(statusesByJobId, job.id);
    const status = statusInputs[job.id] || statusRecord?.status || INSTALLER_PAY_STATUS.DRAFT;
    const lines = buildInstallerPayBillLines({
      amountInputs,
      job,
      lineNoteInputs,
      reviewNote: cleanDisplayValue(noteInputs?.[job.id]) || statusRecord?.review_notes || "",
      statusRecord,
      suggestedPayByJobId,
    });

    const printableJob = {
      jobNumberLabel: getInstallerPayJobNumberLabel(job),
      workOrderNumber: getInstallerPayWorkOrderNumber(job),
      customer: getCustomerName(job),
      location: getCustomerLocation(job),
      date: formatDateLabel(getPayDate(job)),
      reviewed: isInstallerPayReviewed(status),
      lines,
      total: lines.reduce((sum, line) => sum + line.amount, 0),
    };
    const key = [
      printableJob.customer,
      printableJob.jobNumberLabel,
      printableJob.workOrderNumber,
      printableJob.location,
      printableJob.date,
    ].join("::");
    const existing = printJobMap.get(key);

    if (existing) {
      existing.lines.push(...printableJob.lines);
      existing.total += printableJob.total;
      existing.reviewed = existing.reviewed && printableJob.reviewed;
    } else {
      printJobMap.set(key, printableJob);
    }
  });

  const printJobs = Array.from(printJobMap.values()).sort((left, right) => {
    const customerCompare = left.customer.localeCompare(right.customer);
    if (customerCompare !== 0) return customerCompare;
    const jobCompare = left.jobNumberLabel.localeCompare(right.jobNumberLabel);
    if (jobCompare !== 0) return jobCompare;
    return left.workOrderNumber.localeCompare(right.workOrderNumber);
  });
  const total = printJobs.reduce((sum, job) => sum + job.total, 0);
  const reviewedJobs = printJobs.filter((job) => job.reviewed).length;

  return `<!doctype html>
    <html>
      <head>
        <title>${escapePrintHtml(group.installerName)} ${escapePrintHtml(reference)}</title>
        <style>
          body { font-family: Arial, sans-serif; color: #16212a; margin: 24px; }
          .kicker { color: #697986; font-size: 10px; font-weight: 700; letter-spacing: 0.15em; text-transform: uppercase; }
          h1 { font-size: 22px; margin: 6px 0 3px; }
          .muted { color: #697986; }
          .summary {
            align-items: end;
            border-bottom: 1px solid #dbe1e4;
            border-top: 1px solid #dbe1e4;
            display: grid;
            gap: 14px;
            grid-template-columns: minmax(0, 1fr) auto;
            margin: 16px 0;
            padding: 10px 0;
          }
          .summary-details { display: flex; flex-wrap: wrap; gap: 14px 28px; }
          .summary-item strong { display: block; font-size: 13px; line-height: 1.3; margin-top: 4px; }
          .summary-total { min-width: 150px; text-align: right; }
          .summary-total strong { display: block; font-size: 17px; line-height: 1.2; margin-top: 4px; }
          .job-card { border: 1px solid #dbe1e4; margin-top: 10px; page-break-inside: avoid; }
          .job-header { align-items: start; background: #f7f9fb; border-bottom: 1px solid #dbe1e4; display: grid; gap: 10px; grid-template-columns: minmax(0, 1.5fr) minmax(104px, .5fr) minmax(96px, .4fr); padding: 9px 10px; }
          .job-title { font-size: 12px; font-weight: 700; }
          .job-total { font-size: 13px; font-weight: 700; text-align: right; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; }
          th { color: #697986; font-size: 10px; letter-spacing: 0.13em; text-align: left; text-transform: uppercase; border-bottom: 1px solid #dbe1e4; padding: 7px 8px; }
          td { border-bottom: 1px solid #e7ecef; padding: 7px 8px; vertical-align: top; }
          tr:last-child td { border-bottom: 0; }
          .amount { text-align: right; white-space: nowrap; }
          .total { margin-top: 14px; text-align: right; font-size: 16px; font-weight: 700; }
          @media (max-width: 680px) {
            .summary { grid-template-columns: 1fr; }
            .summary-total { text-align: left; }
          }
          @media print { body { margin: 16px; } button { display: none; } }
        </style>
      </head>
      <body>
        <div class="kicker">${escapePrintHtml(reference)}</div>
        <h1>${escapePrintHtml(group.installerName)}</h1>
        <div class="muted">${escapePrintHtml(formatDateLabel(periodStart))} - ${escapePrintHtml(formatDateLabel(periodEnd))}</div>
        <div class="summary">
          <div class="summary-details">
            <div class="summary-item"><span class="kicker">Job / PO Groups</span><strong>${printJobs.length}</strong></div>
            <div class="summary-item"><span class="kicker">Reviewed</span><strong>${reviewedJobs} / ${printJobs.length}</strong></div>
            <div class="summary-item"><span class="kicker">Printed</span><strong>${escapePrintHtml(formatDateLabel(printedDate))}</strong></div>
          </div>
          <div class="summary-total"><span class="kicker">Total</span><strong>${escapePrintHtml(formatMoney(total))}</strong></div>
        </div>
        ${printJobs
          .map(
            (job) => `<section class="job-card">
              <div class="job-header">
                <div>
                  <div class="job-title">${escapePrintHtml(job.customer)}</div>
                  <div class="muted">${escapePrintHtml(job.jobNumberLabel)} / ${escapePrintHtml(job.workOrderNumber)}${job.location !== "--" ? ` / ${escapePrintHtml(job.location)}` : ""}</div>
                </div>
                <div>
                  <div class="kicker">Install</div>
                  <div>${escapePrintHtml(job.date)}</div>
                </div>
                <div class="job-total">${escapePrintHtml(formatMoney(job.total))}</div>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Work Performed</th>
                    <th>Qty</th>
                    <th>Rate</th>
                    <th class="amount">Pay</th>
                  </tr>
                </thead>
                <tbody>
                  ${job.lines
                    .map(
                      (line) => `<tr>
                        <td>${escapePrintHtml(line.work)}${
                          line.detail || line.note
                            ? `<br><span class="muted">${escapePrintHtml([line.detail, line.note].filter(Boolean).join(" / "))}</span>`
                            : ""
                        }</td>
                        <td>${escapePrintHtml(line.quantity)}</td>
                        <td>${escapePrintHtml(line.rate)}</td>
                        <td class="amount">${escapePrintHtml(formatMoney(line.amount))}</td>
                      </tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            </section>`
          )
          .join("")}
        <div class="total">Weekly Bill Total: ${escapePrintHtml(formatMoney(total))}</div>
      </body>
    </html>`;
}
