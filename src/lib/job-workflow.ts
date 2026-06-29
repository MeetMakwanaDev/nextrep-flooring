export const JOB_STATUS = {
  AWAITING_MATERIAL: "Awaiting Material",
  CUSTOMER_TO_CALL: "Customer to Call",
  CUSTOMER_NOT_READY: "Customer Not Ready",
  SCHEDULED: "Scheduled",
  COMPLETE: "Complete",
  CANCELLED: "Cancelled",
} as const;

export type JobStatus = (typeof JOB_STATUS)[keyof typeof JOB_STATUS];

export const STATUS = JOB_STATUS;

export const JOB_CONTACT_QUEUE_STATUSES = [
  JOB_STATUS.CUSTOMER_TO_CALL,
  JOB_STATUS.CUSTOMER_NOT_READY,
] as const;

export const JOB_PHASE = {
  INTAKE: "intake",
  AWAITING_MATERIAL: "awaiting_material",
  READY_TO_SCHEDULE: "ready_to_schedule",
  SCHEDULED: "scheduled",
  DISPATCHED: "dispatched",
  IN_PROGRESS: "in_progress",
  COMPLETION_PENDING: "completion_pending",
  CLOSED: "closed",
  ON_HOLD: "on_hold",
  CANCELLED: "cancelled",
} as const;

export type JobPhase = (typeof JOB_PHASE)[keyof typeof JOB_PHASE];

export const JOB_TERMINAL_PHASES = [
  JOB_PHASE.CLOSED,
  JOB_PHASE.CANCELLED,
] as const;

export const DISPATCH_STATE = {
  READY_FOR_DISPATCH: "ready_for_dispatch",
  PACKET_PRINTED: "packet_printed",
  DISPATCHED: "dispatched",
  CANCELLED: "cancelled",
} as const;

export const CLOSEOUT_STATE = {
  NOT_READY: "not_ready",
  PENDING_CLOSEOUT: "pending_closeout",
  AWAITING_CUSTOMER_FOLLOWUP: "awaiting_customer_followup",
  AWAITING_NO_WAIVER_REASON: "awaiting_no_waiver_reason",
  READY_TO_CLOSE: "ready_to_close",
  CLOSED_OUT: "closed_out",
  CANCELLED: "cancelled",
} as const;

export type CloseoutState =
  (typeof CLOSEOUT_STATE)[keyof typeof CLOSEOUT_STATE];

export function cleanDisplayValue(value: string | null | undefined) {
  const trimmed = (value || "").trim();
  if (!trimmed) return "";
  if (trimmed.toLowerCase() === "edit") return "";
  return trimmed;
}

const SYSTEM_WORKSPACE_NOTE_PATTERN = /^\[(?:XERO(?: IMPORT|:[^\]]+)?|DEMO WORKFLOW|NSF-QA-SEED[^\]]*)\]/i;
const SYSTEM_WORKSPACE_NOTE_LINE_PATTERN =
  /^(?:\[(?:XERO(?: IMPORT|:[^\]]+)?|DEMO WORKFLOW|NSF-QA-SEED[^\]]*|Sales Handoff)\]|Imported from\b|Invoice date:|Invoice status:|Invoice total:|Amount paid:|Balance due:|Lead:|Salesperson:|Quoted:|Approval notes:|Quote #|Invoice on conversion:|Quote total:|Quote lines:|\d+$)/i;
const HISTORICAL_SCOPE_NOTE_PATTERN =
  /\b(rip|haul|peel and stick|plywood|underlayment|skim|floor prep|prep|install|shoe|molding|baseboard|base board|gas stove|stove|fridge|refrigerator|appliance|carpet|padding|pad|hardwood|hwd|lvp|laminate|vinyl|tile|ceramic|grout|stairs?|treads?)\b/i;
const OFFICE_FOLLOWUP_NOTE_PATTERN =
  /\b(hand deliver|deliver estimate|samples?|estimate|call|email|text|appointment|appt|return to|follow up|follow-up|customer asked|office|measure|schedule with|either monday|either tuesday)\b/i;

function splitWorkspaceNoteFragments(value: string) {
  return value
    .replace(/\s*\[Sales Handoff\]\s*/gi, "\n[Sales Handoff]\n")
    .split(/\r?\n|(?<=\.)\s+|\s{2,}/)
    .map((fragment) => cleanDisplayValue(fragment.replace(/\.$/, "")))
    .filter(Boolean);
}

export function getVisibleWorkspaceNote(value: string | null | undefined) {
  const cleaned = cleanDisplayValue(value);
  if (!cleaned || SYSTEM_WORKSPACE_NOTE_PATTERN.test(cleaned)) return "";

  const visibleFragments = splitWorkspaceNoteFragments(cleaned).filter((fragment) => {
    if (SYSTEM_WORKSPACE_NOTE_LINE_PATTERN.test(fragment)) return false;
    if (OFFICE_FOLLOWUP_NOTE_PATTERN.test(fragment)) return true;
    return !HISTORICAL_SCOPE_NOTE_PATTERN.test(fragment);
  });

  return Array.from(new Set(visibleFragments)).join("\n").trim();
}

export function formatJobNumber(jobNumber: number | null | undefined) {
  if (jobNumber === null || jobNumber === undefined) return "--";
  return String(jobNumber);
}

export function toDateOnly(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isMaterialDateReady(value: string | null | undefined, today = toDateOnly(new Date())) {
  const materialDate = cleanDisplayValue(value).slice(0, 10);
  if (!materialDate) return false;
  return materialDate <= today;
}

export function hasReadyMaterialDate(
  lines: Array<{ receivedDate?: string | null; received_date?: string | null }>,
  today = toDateOnly(new Date())
) {
  return lines.some((line) => isMaterialDateReady(line.receivedDate ?? line.received_date, today));
}

function addDays(dateString: string, days: number) {
  const d = new Date(`${dateString}T00:00:00`);
  d.setDate(d.getDate() + days);
  return toDateOnly(d);
}

export function computeFinalInstallDate(
  installDate: string | null | undefined,
  isMultiDay: boolean | null | undefined,
  multiDayCount: string | number | null | undefined
) {
  if (!installDate) return null;
  if (!isMultiDay) return installDate;

  const count = Number(multiDayCount || 1);
  if (!count || count < 2) return installDate;

  return addDays(installDate, count - 1);
}

function getNextCloseoutDate(finalInstallDate: string) {
  const nextDay = new Date(`${finalInstallDate}T00:00:00`);
  nextDay.setDate(nextDay.getDate() + 1);

  if (nextDay.getDay() === 0) {
    nextDay.setDate(nextDay.getDate() + 1);
  }

  return toDateOnly(nextDay);
}

export type JobWorkflowInput = {
  schedule_entries?:
    | {
        schedule_date?: string | null;
        installer_id?: string | null;
        is_active?: boolean | null;
      }[]
    | null;

  job_phase?: string | null;
  jobPhase?: string | null;

  status?: string | null;
  currentStatus?: string | null;

  closeout_state?: string | null;
  closeoutState?: string | null;

  closed_out_at?: string | null;
  closedOutAt?: string | null;

  material_received?: boolean | null;
  materialReceived?: boolean | null;

  installer_id?: string | null;
  installerId?: string | null;

  install_date?: string | null;
  installDate?: string | null;

  final_install_date?: string | null;
  finalInstallDate?: string | null;

  dispatch_state?: string | null;
  dispatchState?: string | null;

  packet_printed_at?: string | null;
  packetPrintedAt?: string | null;

  dispatched_at?: string | null;
  dispatchedAt?: string | null;

  customer_not_ready_until?: string | null;
  customerNotReadyUntil?: string | null;

  completion_waiver_signed?: boolean | null;
  completionWaiverSigned?: boolean | null;

  completion_spoke_to_customer?: boolean | null;
  completionSpokeToCustomer?: boolean | null;

  completion_no_waiver_reason?: string | null;
  completionNoWaiverReason?: string | null;

  waiver_document_count?: number | null;
  waiverDocumentCount?: number | null;

  has_waiver_document?: boolean | null;
  hasWaiverDocument?: boolean | null;
};

function isKnownJobPhase(value: string | null | undefined): value is JobPhase {
  return Object.values(JOB_PHASE).includes(value as JobPhase);
}

function normalizeDispatchState(job: JobWorkflowInput) {
  const raw = cleanDisplayValue(job.dispatchState ?? job.dispatch_state ?? "");
  return raw ? raw.toLowerCase() : "";
}

function getActiveScheduleEntries(job: JobWorkflowInput) {
  return Array.isArray(job.schedule_entries)
    ? job.schedule_entries.filter((entry) => entry?.is_active !== false)
    : [];
}

function getNormalizedInstallDate(job: JobWorkflowInput) {
  const explicitInstallDate =
    job.installDate ?? job.install_date ?? null;
  if (explicitInstallDate) return explicitInstallDate;

  const scheduleEntries = getActiveScheduleEntries(job)
    .map((entry) => cleanDisplayValue(entry.schedule_date))
    .filter(Boolean)
    .sort();

  return scheduleEntries[0] ?? null;
}

function getNormalizedFinalInstallDate(job: JobWorkflowInput) {
  const explicitFinalDate =
    job.finalInstallDate ?? job.final_install_date ?? null;
  if (explicitFinalDate) return explicitFinalDate;

  const scheduleEntries = getActiveScheduleEntries(job)
    .map((entry) => cleanDisplayValue(entry.schedule_date))
    .filter(Boolean)
    .sort();

  if (scheduleEntries.length > 0) {
    return scheduleEntries[scheduleEntries.length - 1];
  }

  return getNormalizedInstallDate(job);
}

export function deriveJobStatus(job: JobWorkflowInput): JobStatus {
  const status = job.currentStatus ?? job.status ?? null;
  const closeoutState = job.closeoutState ?? job.closeout_state ?? null;
  const closedOutAt = job.closedOutAt ?? job.closed_out_at ?? null;
  const materialReceived = job.materialReceived ?? job.material_received ?? false;
  const installDate = getNormalizedInstallDate(job);
  const customerNotReadyUntil =
    job.customerNotReadyUntil ?? job.customer_not_ready_until ?? null;
  const hasMaterialSignal =
    job.materialReceived !== undefined || job.material_received !== undefined;
  const hasInstallSignal = Boolean(installDate);
  const materialReady = hasMaterialSignal
    ? materialReceived
    : status === JOB_STATUS.SCHEDULED ||
        status === JOB_STATUS.CUSTOMER_TO_CALL ||
        status === JOB_STATUS.COMPLETE;

  if (status === JOB_STATUS.CANCELLED) return JOB_STATUS.CANCELLED;
  if (status === JOB_STATUS.COMPLETE || closeoutState === CLOSEOUT_STATE.CLOSED_OUT || closedOutAt) {
    return JOB_STATUS.COMPLETE;
  }

  if (customerNotReadyUntil || status === JOB_STATUS.CUSTOMER_NOT_READY) {
    return JOB_STATUS.CUSTOMER_NOT_READY;
  }

  if (hasMaterialSignal || hasInstallSignal) {
    if (materialReady && installDate) {
      return JOB_STATUS.SCHEDULED;
    }

    if (materialReady) {
      return JOB_STATUS.CUSTOMER_TO_CALL;
    }

    return JOB_STATUS.AWAITING_MATERIAL;
  }

  if (
    status === JOB_STATUS.AWAITING_MATERIAL ||
    status === JOB_STATUS.CUSTOMER_TO_CALL ||
    status === JOB_STATUS.SCHEDULED
  ) {
    return status;
  }

  return JOB_STATUS.AWAITING_MATERIAL;
}

export function deriveJobPhase(job: JobWorkflowInput): JobPhase {
  const explicitPhase = cleanDisplayValue(job.jobPhase ?? job.job_phase ?? "")
    .toLowerCase();
  const status = deriveJobStatus(job);
  const finalInstallDate = getNormalizedFinalInstallDate(job);
  const today = toDateOnly(new Date());
  const dispatchState = normalizeDispatchState(job);
  const customerNotReadyUntil =
    job.customerNotReadyUntil ?? job.customer_not_ready_until ?? null;
  const materialReceived = job.materialReceived ?? job.material_received ?? false;
  const hasMaterialSignal =
    job.materialReceived !== undefined || job.material_received !== undefined;
  const materialReady = hasMaterialSignal
    ? materialReceived
    : status === JOB_STATUS.SCHEDULED ||
        status === JOB_STATUS.CUSTOMER_TO_CALL ||
        status === JOB_STATUS.COMPLETE;
  const hasPacketPrinted = Boolean(
    job.packetPrintedAt ?? job.packet_printed_at
  );
  const hasDispatched = Boolean(job.dispatchedAt ?? job.dispatched_at);

  if (status === JOB_STATUS.CANCELLED) return JOB_PHASE.CANCELLED;
  if (status === JOB_STATUS.COMPLETE || isJobClosedOut(job)) {
    return JOB_PHASE.CLOSED;
  }
  if (status === JOB_STATUS.CUSTOMER_NOT_READY || customerNotReadyUntil) return JOB_PHASE.ON_HOLD;
  if (!materialReady) {
    return isKnownJobPhase(explicitPhase) && explicitPhase === JOB_PHASE.INTAKE
      ? JOB_PHASE.INTAKE
      : JOB_PHASE.AWAITING_MATERIAL;
  }
  if (!finalInstallDate) return JOB_PHASE.READY_TO_SCHEDULE;

  if (finalInstallDate < today) return JOB_PHASE.COMPLETION_PENDING;

  if (
    finalInstallDate === today &&
    (dispatchState === DISPATCH_STATE.DISPATCHED || hasDispatched)
  ) {
    return JOB_PHASE.IN_PROGRESS;
  }

  if (
    dispatchState === DISPATCH_STATE.DISPATCHED ||
    hasDispatched ||
    dispatchState === DISPATCH_STATE.PACKET_PRINTED ||
    dispatchState === DISPATCH_STATE.READY_FOR_DISPATCH ||
    hasPacketPrinted
  ) {
    return JOB_PHASE.DISPATCHED;
  }

  return JOB_PHASE.SCHEDULED;
}

export function getStatusBadgeClass(status: string | null | undefined) {
  switch (status) {
    case JOB_STATUS.AWAITING_MATERIAL:
      return "border border-slate-300 bg-slate-50 text-slate-700";
    case JOB_STATUS.CUSTOMER_TO_CALL:
      return "border border-blue-300 bg-blue-50 text-blue-800";
    case JOB_STATUS.CUSTOMER_NOT_READY:
      return "border border-slate-300 bg-slate-50 text-slate-700";
    case JOB_STATUS.SCHEDULED:
      return "border border-slate-300 bg-slate-50 text-slate-700";
    case JOB_STATUS.COMPLETE:
      return "border border-gray-300 bg-gray-100 text-gray-800";
    case JOB_STATUS.CANCELLED:
      return "border border-gray-300 bg-gray-200 text-gray-600";
    default:
      return "border border-gray-300 bg-gray-50 text-gray-800";
  }
}

export function getJobPhaseLabel(phase: string | null | undefined) {
  switch (phase) {
    case JOB_PHASE.INTAKE:
      return "Intake";
    case JOB_PHASE.AWAITING_MATERIAL:
      return "Awaiting Material";
    case JOB_PHASE.READY_TO_SCHEDULE:
      return "Ready to Schedule";
    case JOB_PHASE.SCHEDULED:
      return "Scheduled";
    case JOB_PHASE.DISPATCHED:
      return "Dispatched";
    case JOB_PHASE.IN_PROGRESS:
      return "In Progress";
    case JOB_PHASE.COMPLETION_PENDING:
      return "Completion Pending";
    case JOB_PHASE.CLOSED:
      return "Closed";
    case JOB_PHASE.ON_HOLD:
      return "On Hold";
    case JOB_PHASE.CANCELLED:
      return "Cancelled";
    default:
      return "Open";
  }
}

export function getJobPhaseBadgeClass(phase: string | null | undefined) {
  switch (phase) {
    case JOB_PHASE.AWAITING_MATERIAL:
      return "border border-slate-300 bg-slate-50 text-slate-700";
    case JOB_PHASE.READY_TO_SCHEDULE:
      return "border border-sky-300 bg-sky-50 text-sky-800";
    case JOB_PHASE.SCHEDULED:
      return "border border-blue-300 bg-blue-50 text-blue-800";
    case JOB_PHASE.DISPATCHED:
      return "border border-violet-300 bg-violet-50 text-violet-800";
    case JOB_PHASE.IN_PROGRESS:
      return "border border-indigo-300 bg-indigo-50 text-indigo-800";
    case JOB_PHASE.COMPLETION_PENDING:
      return "border border-slate-300 bg-slate-50 text-slate-700";
    case JOB_PHASE.CLOSED:
      return "border border-slate-300 bg-slate-50 text-slate-700";
    case JOB_PHASE.ON_HOLD:
      return "border border-gray-300 bg-gray-100 text-gray-800";
    case JOB_PHASE.CANCELLED:
      return "border border-gray-300 bg-gray-200 text-gray-600";
    default:
      return "border border-gray-300 bg-gray-50 text-gray-800";
  }
}

export function isJobAssigned(job: JobWorkflowInput) {
  const directInstallerId = cleanDisplayValue(job.installerId ?? job.installer_id);
  if (directInstallerId) return true;

  return getActiveScheduleEntries(job).some((entry) =>
    Boolean(cleanDisplayValue(entry.installer_id))
  );
}

export function isJobOpen(job: JobWorkflowInput) {
  return !(JOB_TERMINAL_PHASES as readonly string[]).includes(deriveJobPhase(job));
}

export function isJobClosed(job: JobWorkflowInput) {
  return (JOB_TERMINAL_PHASES as readonly string[]).includes(deriveJobPhase(job));
}

export function needsMaterial(job: JobWorkflowInput) {
  return deriveJobPhase(job) === JOB_PHASE.AWAITING_MATERIAL;
}

export function needsCustomerContact(job: JobWorkflowInput) {
  return JOB_CONTACT_QUEUE_STATUSES.includes(
    deriveJobStatus(job) as (typeof JOB_CONTACT_QUEUE_STATUSES)[number]
  );
}

export function needsCloseout(job: JobWorkflowInput) {
  return deriveJobPhase(job) === JOB_PHASE.COMPLETION_PENDING;
}

export function matchesJobWorkspaceView(
  job: JobWorkflowInput,
  view: string | null | undefined
) {
  switch (view) {
    case "open":
      return isJobOpen(job);
    case "awaiting-material":
      return needsMaterial(job);
    case "needs-contact":
      return needsCustomerContact(job);
    case "unassigned":
      return isJobOpen(job) && !isJobAssigned(job);
    case "closeout":
      return needsCloseout(job);
    case "closed":
      return isJobClosed(job);
    case "all":
    default:
      return true;
  }
}

export function getCloseoutReadiness(job: JobWorkflowInput) {
  const today = toDateOnly(new Date());

  const finalInstallDate =
    job.finalInstallDate ??
    job.final_install_date ??
    job.installDate ??
    job.install_date ??
    null;

  const waiverSigned =
    job.completionWaiverSigned ?? job.completion_waiver_signed ?? null;
  const spokeToCustomer =
    job.completionSpokeToCustomer ?? job.completion_spoke_to_customer ?? null;
  const noWaiverReason = cleanDisplayValue(
    job.completionNoWaiverReason ?? job.completion_no_waiver_reason ?? ""
  );
  const waiverDocumentCount = Number(
    job.waiverDocumentCount ?? job.waiver_document_count ?? 0
  );
  const hasWaiverDocument =
    job.hasWaiverDocument ??
    job.has_waiver_document ??
    waiverDocumentCount > 0;

  const installDatePassed = finalInstallDate
    ? getNextCloseoutDate(finalInstallDate) <= today
    : false;

  const waiverIndicated = typeof waiverSigned === "boolean";
  const surveyed = spokeToCustomer === true;
  const spokeIndicated = surveyed;
  const noWaiverReasonFilled = waiverSigned === false && Boolean(noWaiverReason);
  const waiverDocumentReady = waiverSigned !== true || hasWaiverDocument;

  const ready =
    installDatePassed &&
    waiverIndicated &&
    spokeIndicated &&
    waiverDocumentReady &&
    (waiverSigned === true || noWaiverReasonFilled);

  let label = "Not Ready";

  if (!installDatePassed) {
    label = "Install Date Not Passed";
  } else if (!waiverIndicated) {
    label = "Waiver Decision Needed";
  } else if (waiverSigned === true && !waiverDocumentReady) {
    label = "Upload Waiver";
  } else if (!spokeIndicated) {
    label = "Customer Contact Needed";
  } else if (waiverSigned === false && !noWaiverReasonFilled) {
    label = "No Waiver Reason Needed";
  } else if (ready) {
    label = "Ready to Close Out";
  }

  return {
    installDatePassed,
    waiverIndicated,
    spokeIndicated,
    waiverDocumentCount,
    waiverDocumentReady,
    noWaiverReason,
    noWaiverReasonFilled,
    waiverSigned,
    spokeToCustomer,
    hasWaiverDocument,
    surveyed,
    ready,
    label,
  };
}

export function computeCloseoutState(job: JobWorkflowInput): CloseoutState {
  const status = job.currentStatus ?? job.status ?? null;
  const currentCloseoutState = job.closeoutState ?? job.closeout_state ?? null;
  const closedOutAt = job.closedOutAt ?? job.closed_out_at ?? null;

  if (status === JOB_STATUS.CANCELLED) return CLOSEOUT_STATE.CANCELLED;
  if (currentCloseoutState === CLOSEOUT_STATE.CLOSED_OUT || closedOutAt) {
    return CLOSEOUT_STATE.CLOSED_OUT;
  }

  const readiness = getCloseoutReadiness(job);

  if (!readiness.installDatePassed) return CLOSEOUT_STATE.NOT_READY;

  if (!readiness.spokeIndicated || readiness.spokeToCustomer === false) {
    return CLOSEOUT_STATE.AWAITING_CUSTOMER_FOLLOWUP;
  }

  if (!readiness.waiverIndicated) {
    return CLOSEOUT_STATE.PENDING_CLOSEOUT;
  }

  if (readiness.waiverSigned === false && !readiness.noWaiverReasonFilled) {
    return CLOSEOUT_STATE.AWAITING_NO_WAIVER_REASON;
  }

  if (readiness.ready) {
    return CLOSEOUT_STATE.READY_TO_CLOSE;
  }

  return CLOSEOUT_STATE.PENDING_CLOSEOUT;
}

export function getCloseoutLabel(state: string | null | undefined) {
  switch (state) {
    case CLOSEOUT_STATE.AWAITING_CUSTOMER_FOLLOWUP:
      return "Customer Contact Needed";
    case CLOSEOUT_STATE.AWAITING_NO_WAIVER_REASON:
      return "No-Waiver Reason Needed";
    case CLOSEOUT_STATE.READY_TO_CLOSE:
      return "Ready to Close";
    case CLOSEOUT_STATE.CLOSED_OUT:
      return "Closed Out";
    case CLOSEOUT_STATE.CANCELLED:
      return "Cancelled";
    case CLOSEOUT_STATE.NOT_READY:
      return "Not Ready";
    default:
      return "Waiver Decision Needed";
  }
}

export function getCloseoutBadgeClass(state: string | null | undefined) {
  switch (state) {
    case CLOSEOUT_STATE.AWAITING_CUSTOMER_FOLLOWUP:
      return "border border-slate-300 bg-slate-50 text-slate-700";
    case CLOSEOUT_STATE.AWAITING_NO_WAIVER_REASON:
      return "border border-slate-300 bg-slate-50 text-slate-700";
    case CLOSEOUT_STATE.READY_TO_CLOSE:
      return "border border-blue-300 bg-blue-50 text-blue-800";
    case CLOSEOUT_STATE.CLOSED_OUT:
      return "border border-slate-300 bg-slate-50 text-slate-700";
    case CLOSEOUT_STATE.CANCELLED:
      return "border border-gray-300 bg-gray-200 text-gray-600";
    case CLOSEOUT_STATE.NOT_READY:
      return "border border-gray-300 bg-gray-50 text-gray-800";
    default:
      return "border border-gray-300 bg-gray-50 text-gray-800";
  }
}

export function isJobClosedOut(job: JobWorkflowInput) {
  const closeoutState = job.closeoutState ?? job.closeout_state ?? null;
  const closedOutAt = job.closedOutAt ?? job.closed_out_at ?? null;
  return closeoutState === CLOSEOUT_STATE.CLOSED_OUT || Boolean(closedOutAt);
}

type MaterialBucket = "carpet" | "hsf";

type MaterialLineLike = {
  material_type?: string | null;
  material_label?: string | null;
  line_scope?: string | null;
  quantity?: number | string | null;
  unit?: string | null;
};

type JobMaterialTotals = {
  carpet: number;
  hsf: number;
  hasBreakdown: boolean;
};

function parseNumericValue(value: number | string | null | undefined) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return 0;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function classifyMaterialBucket(item: MaterialLineLike): MaterialBucket {
  const material = cleanDisplayValue(item.material_type).toLowerCase();
  const label = cleanDisplayValue(item.material_label).toLowerCase();
  const unit = cleanDisplayValue(item.unit).toUpperCase();

  if (
    unit === "SY" ||
    unit === "SYD" ||
    material.includes("carpet") ||
    material.includes("sheet vinyl") ||
    label.includes("carpet") ||
    label.includes("sheet vinyl")
  ) {
    return "carpet";
  }

  return "hsf";
}

function isLaborMaterialLine(item: MaterialLineLike) {
  const material = cleanDisplayValue(item.material_type).toLowerCase();
  const label = cleanDisplayValue(item.material_label).toLowerCase();
  const scope = cleanDisplayValue(item.line_scope).toLowerCase();

  return material === "labor" || material === "install labor" || scope === "labor" || label.includes("labor");
}

function extractTaggedMaterialTotals(details: string | null | undefined) {
  const text = details || "";
  const totals: JobMaterialTotals = {
    carpet: 0,
    hsf: 0,
    hasBreakdown: false,
  };

  const patterns = [
    /\[\[(CPT|CARPET|HS|HSF|HARD(?:\s+SURFACE)?)[:=\s-]*([0-9]+(?:\.[0-9]+)?)\s*(SY|SYD|SF)?\]\]/gi,
    /\[(CPT|CARPET|HS|HSF|HARD(?:\s+SURFACE)?)[:=\s-]*([0-9]+(?:\.[0-9]+)?)\s*(SY|SYD|SF)?\]/gi,
    /\{\{(CPT|CARPET|HS|HSF|HARD(?:\s+SURFACE)?)[:=\s-]*([0-9]+(?:\.[0-9]+)?)\s*(SY|SYD|SF)?\}\}/gi,
    /<!--\s*(CPT|CARPET|HS|HSF|HARD(?:\s+SURFACE)?)[:=\s-]*([0-9]+(?:\.[0-9]+)?)\s*(SY|SYD|SF)?\s*-->/gi,
  ];

  for (const pattern of patterns) {
    let match: RegExpExecArray | null = pattern.exec(text);
    while (match) {
      const label = (match[1] || "").toLowerCase();
      const quantity = parseNumericValue(match[2]);
      if (quantity > 0) {
        if (label === "cpt" || label === "carpet") {
          totals.carpet += quantity;
        } else {
          totals.hsf += quantity;
        }
        totals.hasBreakdown = true;
      }
      match = pattern.exec(text);
    }
  }

  return totals;
}

export function stripMaterialTotalTags(value: string | null | undefined) {
  return (value || "")
    .replace(
      /\s*(\[\[(CPT|CARPET|HS|HSF|HARD(?:\s+SURFACE)?)[^\]]*\]\]|\[(CPT|CARPET|HS|HSF|HARD(?:\s+SURFACE)?)[^\]]*\]|\{\{(CPT|CARPET|HS|HSF|HARD(?:\s+SURFACE)?)[^}]*\}\}|<!--\s*(CPT|CARPET|HS|HSF|HARD(?:\s+SURFACE)?)[\s\S]*?-->)/gi,
      " "
    )
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function getJobMaterialTotals(
  job: JobWorkflowInput & {
    material_type?: string | null;
    quantity?: number | string | null;
    unit?: string | null;
    material_details?: string | null;
    line_items?: MaterialLineLike[] | null;
  }
): JobMaterialTotals {
  const taggedTotals = extractTaggedMaterialTotals(job.material_details);
  if (taggedTotals.hasBreakdown) return taggedTotals;

  const lineItems = Array.isArray(job.line_items)
    ? job.line_items.filter((item) => !isLaborMaterialLine(item))
    : [];
  if (lineItems.length > 0) {
    return lineItems.reduce<JobMaterialTotals>(
      (totals, item) => {
        const quantity = parseNumericValue(item.quantity);
        if (quantity <= 0) return totals;
        if (classifyMaterialBucket(item) === "carpet") {
          totals.carpet += quantity;
        } else {
          totals.hsf += quantity;
        }
        totals.hasBreakdown = totals.carpet > 0 && totals.hsf > 0;
        return totals;
      },
      { carpet: 0, hsf: 0, hasBreakdown: false }
    );
  }

  const quantity = parseNumericValue(job.quantity);
  if (quantity <= 0) {
    return { carpet: 0, hsf: 0, hasBreakdown: false };
  }

  if (
    classifyMaterialBucket({
      material_type: job.material_type,
      quantity: job.quantity,
      unit: job.unit,
    }) === "carpet"
  ) {
    return { carpet: quantity, hsf: 0, hasBreakdown: false };
  }

  return { carpet: 0, hsf: quantity, hasBreakdown: false };
}
