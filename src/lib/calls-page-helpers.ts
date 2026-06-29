import { getDisplayPhone } from "@/lib/contact-fields";
import { FOLLOW_UP_REASON_TEXT, FOLLOW_UP_RULES } from "@/lib/follow-up-rules";
import {
  CLOSEOUT_STATE,
  JOB_PHASE,
  JOB_STATUS,
  cleanDisplayValue,
  deriveJobPhase,
  getJobPhaseLabel,
  matchesJobWorkspaceView,
  toDateOnly,
} from "@/lib/job-workflow";
import { isExplicitServicePoLine } from "@/lib/job-po";
import type { SalesAppointment, SalesLead, SalesLeadActivity, SalesQuoteLine } from "@/lib/sales-workspace";
import {
  type JobLineItemRow,
  type JobScheduleEntryRow,
  type OperationalJobRecord,
  type OperationalRelatedRow,
  getOperationalRelatedEmail,
  getOperationalRelatedName,
  getOperationalRelatedPhone,
  getOperationalSummaryDate,
  getOperationalWorkOrderNumber,
} from "@/lib/operational-workspace";
export type CallsTab = "schedule" | "closeout" | "followups";

export type CallJob = OperationalJobRecord & {
  id: string;
  job_number: number | null;
  status: string | null;
  job_phase: string | null;
  job_type: string | null;
  material_type: string | null;
  material_details: string | null;
  quantity: number | null;
  unit: string | null;
  install_date: string | null;
  final_install_date: string | null;
  arrival_window: string | null;
  closeout_state: string | null;
  closed_out_at: string | null;
  completion_date: string | null;
  customer_not_ready_until: string | null;
  material_received: boolean | null;
  completion_waiver_signed: boolean | null;
  completion_spoke_to_customer: boolean | null;
  completion_no_waiver_reason: string | null;
  customers?: OperationalRelatedRow;
  installers?: OperationalRelatedRow;
  schedule_entries?: JobScheduleEntryRow[] | null;
  line_items?: JobLineItemRow[] | null;
  service_pos?: JobPoCallRow[] | null;
  service_created_po_numbers?: string[];
  waiver_document_count?: number;
  no_contact_attempt_count?: number;
  last_no_contact_reason?: string;
  last_no_contact_at?: string;
};

export type JobPoCallRow = {
  id: string;
  job_id: string;
  po_number: string | null;
  po_type: string | null;
  material_type: string | null;
  material_label: string | null;
  installer_id: string | null;
  schedule_date: string | null;
  status: string | null;
  closed_out_at: string | null;
  include_in_packet: boolean | null;
};

export type JobEventRow = {
  id: string;
  job_id: string;
  event_type: string | null;
  event_label: string | null;
  event_payload: Record<string, unknown> | null;
  event_date: string | null;
};

export type JobDocumentRow = {
  job_id: string;
  document_type: string | null;
};

export type SurveyModalState = {
  job: CallJob;
  spoke: "yes" | "no";
  hadIssue: "no" | "yes";
  issueNote: string;
  noContactReason: string;
};

export type WaiverModalState = {
  job: CallJob;
  mode: "upload" | "no-waiver";
  file: File | null;
  note: string;
};

export type ScheduleModalState = {
  job: CallJob;
  poRows: JobPoCallRow[];
  selectedPoId: string;
  scheduleDate: string;
  installerId: string;
};

export type CallScheduleEntrySyncPayload = {
  installer_id: string | null;
  schedule_date: string;
  arrival_window: null;
  route_order: null;
  stop_label: string | null;
  notes: string;
  is_active: true;
};

export type CallScheduleEntrySyncModel = {
  existingEntry: JobScheduleEntryRow | null;
  schedulePayload: CallScheduleEntrySyncPayload;
  staleEntryIds: string[];
};

export type InstallerOption = {
  id: string;
  name: string | null;
  email?: string | null;
};

export type CloseoutUpdateValues = {
  completion_spoke_to_customer?: boolean | null;
  completion_waiver_signed?: boolean | null;
  completion_no_waiver_reason?: string | null;
};

export type CloseoutUpdateResult = {
  ok: boolean;
  closedOut: boolean;
  closedOutAt: string | null;
  job: CallJob | null;
};

export type FollowUpQueueItem = {
  id: string;
  category: "Lead Follow-Up" | "Quote Follow-Up" | "Job Closeout";
  title: string;
  detail: string;
  contact: string;
  dueLabel: string;
  href: string;
  actionLabel: string;
  attemptCount?: number;
  lastAttemptLabel?: string;
  lastAttemptAt?: string | null;
};

export type FollowUpActionRow = {
  id: string;
  follow_up_key: string;
  snoozed_until: string | null;
  dismissed_at: string | null;
  updated_at: string | null;
};

export type FollowUpActionType = "snooze" | "dismiss";
export type FollowUpContactOutcome =
  | "spoke"
  | "left_voicemail"
  | "no_answer"
  | "sent_text"
  | "sent_email"
  | "wrong_number"
  | "other";
export type FollowUpQueueDisposition = "snooze" | "dismiss" | "keep";

export type FollowUpContactModalState = {
  item: FollowUpQueueItem;
  notes: string;
  outcome: FollowUpContactOutcome;
  queueDisposition: FollowUpQueueDisposition;
};

export type FollowUpAttemptSummary = {
  count: number;
  lastLabel: string;
  lastAt: string | null;
};

export const FOLLOW_UP_CONTACT_OUTCOMES: Array<{ value: FollowUpContactOutcome; label: string }> = [
  { value: "spoke", label: "Spoke with customer" },
  { value: "left_voicemail", label: "Left voicemail" },
  { value: "no_answer", label: "No answer" },
  { value: "sent_text", label: "Sent text" },
  { value: "sent_email", label: "Sent email" },
  { value: "wrong_number", label: "Wrong number" },
  { value: "other", label: "Other" },
];

export const FOLLOW_UP_QUEUE_DISPOSITIONS: Array<{ value: FollowUpQueueDisposition; label: string }> = [
  { value: "snooze", label: `Snooze ${FOLLOW_UP_RULES.snoozeDays} days` },
  { value: "dismiss", label: "Clear from Calls" },
  { value: "keep", label: "Keep in Calls" },
];

export type CallsSelectedDetail =
  | { type: "schedule" | "closeout"; job: CallJob }
  | { type: "followup"; item: FollowUpQueueItem }
  | null;

export const CALL_TABS: Array<{ id: CallsTab; label: string }> = [
  { id: "schedule", label: "Jobs to Schedule" },
  { id: "closeout", label: "Closeout Needed" },
  { id: "followups", label: "Follow-Up Calls" },
];

export const NO_CONTACT_REASONS = [
  "Left message",
  "Voicemail full",
  "No answer",
  "Wrong number",
  "Customer asked for callback",
];

export const LEAD_FOLLOW_UP_DAYS = FOLLOW_UP_RULES.leadNoNextStepDays;
export const QUOTE_FOLLOW_UP_DAYS = FOLLOW_UP_RULES.quoteOutDays;
export const SOLD_REVIEW_FOLLOW_UP_DAYS = FOLLOW_UP_RULES.approvedQuoteHandoffDays;

export function normalizeTab(value: string | null | undefined): CallsTab {
  if (value === "closeout" || value === "followups") return value;
  return "schedule";
}

export function formatDateLabel(value: string | null | undefined) {
  if (!value) return "--";
  const parsed = value.includes("T") ? new Date(value) : new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return "--";
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function parseDateValue(value: string | null | undefined) {
  if (!value) return null;
  const parsed = value.includes("T") ? new Date(value) : new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function getDateAfterDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toDateOnly(date);
}

export function buildFollowUpActionRow(item: FollowUpQueueItem, action: FollowUpActionType): FollowUpActionRow {
  return {
    id: item.id,
    follow_up_key: item.id,
    snoozed_until: action === "snooze" ? getDateAfterDays(FOLLOW_UP_RULES.snoozeDays) : null,
    dismissed_at: action === "dismiss" ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
  };
}

export function getFollowUpActionMessage(action: FollowUpActionType) {
  return action === "snooze"
    ? `Follow-up snoozed for ${FOLLOW_UP_RULES.snoozeDays} days.`
    : "Follow-up cleared from Calls. The lead, quote, or job is unchanged.";
}

export function getFollowUpContactOutcomeLabel(outcome: FollowUpContactOutcome) {
  return FOLLOW_UP_CONTACT_OUTCOMES.find((entry) => entry.value === outcome)?.label ?? "Contact attempt";
}

export function isNoContactFollowUpOutcome(outcome: FollowUpContactOutcome) {
  return outcome === "left_voicemail" || outcome === "no_answer" || outcome === "wrong_number";
}

export function getFollowUpTarget(item: FollowUpQueueItem) {
  if (item.id.startsWith("lead-")) return { type: "lead" as const, id: item.id.slice("lead-".length) };
  if (item.id.startsWith("job-")) return { type: "job" as const, id: item.id.slice("job-".length) };
  return null;
}

function getLeadActivityAttemptLabel(activity: SalesLeadActivity) {
  const summary = cleanDisplayValue(activity.summary);
  if (summary.toLowerCase().startsWith("follow-up contact:")) {
    return cleanDisplayValue(summary.slice("follow-up contact:".length)) || "Contact attempt";
  }

  return summary || activity.activity_type || "Contact attempt";
}

function isLeadFollowUpAttemptActivity(activity: SalesLeadActivity) {
  const summary = cleanDisplayValue(activity.summary).toLowerCase();
  return (
    summary.startsWith("follow-up contact:") ||
    activity.activity_type === "Call" ||
    activity.activity_type === "Follow Up"
  );
}

export function buildLeadFollowUpAttemptSummaries(activities: SalesLeadActivity[]) {
  const summaries = new Map<string, FollowUpAttemptSummary>();

  activities.forEach((activity) => {
    if (!activity.lead_id || !isLeadFollowUpAttemptActivity(activity)) return;
    const current = summaries.get(activity.lead_id) ?? { count: 0, lastLabel: "", lastAt: null };
    const attemptAt = cleanDisplayValue(activity.activity_date || activity.created_at);
    const isNewer = Boolean(attemptAt) && (!current.lastAt || attemptAt > current.lastAt);

    summaries.set(activity.lead_id, {
      count: current.count + 1,
      lastLabel: isNewer || !current.lastLabel ? getLeadActivityAttemptLabel(activity) : current.lastLabel,
      lastAt: isNewer || !current.lastAt ? attemptAt || current.lastAt : current.lastAt,
    });
  });

  return summaries;
}

export function getFollowUpAttemptCountLabel(item: FollowUpQueueItem) {
  const count = item.attemptCount ?? 0;
  if (count <= 0) return "No attempts";
  return `${count} attempt${count === 1 ? "" : "s"}`;
}

export function getFollowUpLastAttemptLabel(item: FollowUpQueueItem) {
  const label = cleanDisplayValue(item.lastAttemptLabel);
  const dateLabel = item.lastAttemptAt ? formatDateLabel(item.lastAttemptAt) : "";
  if (!label && !dateLabel) return "";
  return [label, dateLabel].filter(Boolean).join(" / ");
}

export function addDays(value: Date, days: number) {
  const next = new Date(value);
  next.setDate(next.getDate() + days);
  return next;
}

export function startOfLocalDay(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

export function formatFollowUpDueLabel(dueDate: Date) {
  const today = startOfLocalDay(new Date());
  const dueDay = startOfLocalDay(dueDate);
  const dayDiff = Math.round((today.getTime() - dueDay.getTime()) / 86_400_000);
  if (dayDiff <= 0) return "Due today";
  if (dayDiff === 1) return "1 day overdue";
  return `${dayDiff} days overdue`;
}

export function getLeadContactLabel(lead: SalesLead) {
  const phone = getDisplayPhone(lead.phone);
  const email = cleanDisplayValue(lead.email);
  return [phone, email].filter(Boolean).join(" / ") || "--";
}

export function getFollowUpCategoryLabel(category: FollowUpQueueItem["category"]) {
  if (category === "Lead Follow-Up") return "Lead";
  if (category === "Quote Follow-Up") return "Quote";
  return "Closeout";
}

export function getFollowUpCategoryDotClass(category: FollowUpQueueItem["category"]) {
  if (category === "Lead Follow-Up") return "bg-blue-500";
  if (category === "Quote Follow-Up") return "bg-violet-500";
  return "bg-emerald-500";
}

export function getFollowUpDueBadgeClass(dueLabel: string) {
  const normalized = dueLabel.toLowerCase();
  if (normalized.includes("overdue")) {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  return "border-blue-200 bg-blue-50 text-blue-700";
}

export function getCompactFollowUpDueLabel(dueLabel: string) {
  const overdueMatch = dueLabel.match(/^(\d+)\s+days?\s+overdue$/i);
  if (overdueMatch) return `${overdueMatch[1]}d overdue`;
  return dueLabel;
}

export function getMostRecentDate(values: Array<string | null | undefined>) {
  return values
    .map(parseDateValue)
    .filter((value): value is Date => Boolean(value))
    .sort((left, right) => right.getTime() - left.getTime())[0] ?? null;
}

export function buildLeadFollowUpItems(
  leads: SalesLead[],
  appointments: SalesAppointment[],
  quoteLines: SalesQuoteLine[],
  attemptSummaries: Map<string, FollowUpAttemptSummary> = new Map()
) {
  const today = startOfLocalDay(new Date());
  const appointmentsByLead = new Map<string, SalesAppointment[]>();
  const quoteLinesByLead = new Map<string, SalesQuoteLine[]>();

  appointments.forEach((appointment) => {
    const current = appointmentsByLead.get(appointment.lead_id) ?? [];
    current.push(appointment);
    appointmentsByLead.set(appointment.lead_id, current);
  });

  quoteLines.forEach((line) => {
    const current = quoteLinesByLead.get(line.lead_id) ?? [];
    current.push(line);
    quoteLinesByLead.set(line.lead_id, current);
  });

  return leads
    .flatMap((lead): FollowUpQueueItem[] => {
      if (lead.status === "Lost" || lead.status === "Approved" || lead.job_id) return [];

      const leadAppointments = appointmentsByLead.get(lead.id) ?? [];
      const leadQuoteLines = quoteLinesByLead.get(lead.id) ?? [];
      const hasFutureScheduledAppointment = leadAppointments.some((appointment) => {
        const startsAt = parseDateValue(appointment.starts_at);
        return appointment.status === "Scheduled" && startsAt !== null && startsAt >= today;
      });
      const hasFutureQuoteFollowUp = leadAppointments.some((appointment) => {
        const startsAt = parseDateValue(appointment.starts_at);
        return (
          appointment.status === "Scheduled" &&
          appointment.appointment_type === "Quote Follow-up" &&
          startsAt !== null &&
          startsAt >= today
        );
      });

      let category: FollowUpQueueItem["category"] = "Lead Follow-Up";
      let thresholdDays: number = LEAD_FOLLOW_UP_DAYS;
      let basisDate =
        getMostRecentDate([
          ...leadAppointments.map((appointment) => appointment.starts_at),
          lead.updated_at,
          lead.created_at,
        ]) ?? new Date();
      let detail: string = FOLLOW_UP_REASON_TEXT.lead;
      let workspace = "details";

      if (lead.status === "Sold Pending Review" || lead.sold_at) {
        category = "Quote Follow-Up";
        thresholdDays = SOLD_REVIEW_FOLLOW_UP_DAYS;
        basisDate = parseDateValue(lead.sold_at) ?? parseDateValue(lead.updated_at) ?? basisDate;
        detail = FOLLOW_UP_REASON_TEXT.handoff;
        workspace = "handoff";
      } else if (lead.status === "Quote Ready" || lead.status === "Quote Given" || leadQuoteLines.length > 0) {
        if (hasFutureQuoteFollowUp) return [];
        category = "Quote Follow-Up";
        thresholdDays = QUOTE_FOLLOW_UP_DAYS;
        basisDate =
          parseDateValue(lead.quote_ready_at) ??
          getMostRecentDate(leadQuoteLines.map((line) => line.updated_at || line.created_at)) ??
          parseDateValue(lead.updated_at) ??
          basisDate;
        detail = FOLLOW_UP_REASON_TEXT.quote;
        workspace = "quote";
      } else if (hasFutureScheduledAppointment) {
        return [];
      }

      const dueDate = addDays(basisDate, thresholdDays);
      if (startOfLocalDay(dueDate) > today) return [];
      const attemptSummary = attemptSummaries.get(lead.id);

      return [
        {
          id: `lead-${lead.id}`,
          category,
          title: lead.lead_name,
          detail,
          contact: getLeadContactLabel(lead),
          dueLabel: formatFollowUpDueLabel(dueDate),
          href: `/sales?leadId=${lead.id}&workspace=${workspace}`,
          actionLabel: category === "Quote Follow-Up" ? "Open Quote" : "Open Lead",
          attemptCount: attemptSummary?.count ?? 0,
          lastAttemptLabel: attemptSummary?.lastLabel ?? "",
          lastAttemptAt: attemptSummary?.lastAt ?? null,
        },
      ];
    })
    .sort((left, right) => left.dueLabel.localeCompare(right.dueLabel));
}

export function isWaiverDocumentType(type: string | null | undefined) {
  const normalized = cleanDisplayValue(type).toLowerCase();
  return normalized === "waiver" || normalized === "signed completion" || normalized.includes("waiver");
}

export function getCustomerContact(job: CallJob) {
  const phone = getOperationalRelatedPhone(job.customers);
  const email = getOperationalRelatedEmail(job.customers);
  return [phone, email].filter(Boolean).join(" / ") || "--";
}

export function isScheduleCallJob(job: CallJob) {
  const phase = deriveJobPhase(job);
  const serviceRows = getUnscheduledServicePoRows(job);
  if (serviceRows.length > 0) return true;

  if (
    isClosedOutJob(job) ||
    phase === JOB_PHASE.CLOSED ||
    phase === JOB_PHASE.CANCELLED ||
    cleanDisplayValue(job.status) === JOB_STATUS.CANCELLED
  ) {
    return false;
  }

  return (
    phase === JOB_PHASE.READY_TO_SCHEDULE ||
    matchesJobWorkspaceView({ ...job, job_phase: phase }, "needs-contact")
  );
}

export function isCloseoutCallJob(job: CallJob) {
  return matchesJobWorkspaceView(
    {
      ...job,
      job_phase: deriveJobPhase(job),
    },
    "closeout"
  );
}

export function getSurveyLabel(job: CallJob) {
  if (job.completion_spoke_to_customer === true) return "Survey done";
  const count = job.no_contact_attempt_count ?? 0;
  return count > 0 ? `${count} attempt${count === 1 ? "" : "s"}` : "Survey needed";
}

export function getWaiverLabel(job: CallJob) {
  if ((job.waiver_document_count ?? 0) > 0) return "Waiver uploaded";
  if (job.completion_waiver_signed === false) return "No waiver";
  return "Waiver needed";
}

export function getUnscheduledServicePoRows(job: CallJob) {
  const phase = deriveJobPhase(job);
  const parentClosed =
    isClosedOutJob(job) ||
    phase === JOB_PHASE.CLOSED ||
    phase === JOB_PHASE.CANCELLED ||
    cleanDisplayValue(job.status) === JOB_STATUS.CANCELLED;
  const explicitlyCreatedServicePoNumbers = new Set(
    (job.service_created_po_numbers ?? []).map((poNumber) => cleanDisplayValue(poNumber)).filter(Boolean)
  );

  return (job.service_pos ?? []).filter((po) => {
    const poType = cleanDisplayValue(po.po_type).toLowerCase();
    const material = cleanDisplayValue(po.material_type || po.material_label).toLowerCase();
    const poNumber = cleanDisplayValue(po.po_number);
    const poStatus = cleanDisplayValue(po.status).toLowerCase();
    const poClosed = poStatus === "closed_out" || poStatus === "cancelled" || Boolean(po.closed_out_at);
    if (poClosed) return false;
    if (parentClosed && !explicitlyCreatedServicePoNumbers.has(poNumber)) return false;

    const hasServiceLine = (job.line_items ?? []).some((line) => {
      return (
        isExplicitServicePoLine(line) &&
        (!line.job_po_id || line.job_po_id === po.id)
      );
    });

    return (
      po.include_in_packet !== false &&
      !po.schedule_date &&
      hasServiceLine &&
      (poType === "service" || material === "service")
    );
  });
}

export function getScheduleCallSignal(job: CallJob) {
  const serviceRows = getUnscheduledServicePoRows(job);
  if (serviceRows.length > 0) {
    const poList = serviceRows
      .map((po) => cleanDisplayValue(po.po_number) || "Service")
      .join(", ");
    return `Service needs schedule${poList ? ` (${poList})` : ""}`;
  }

  return getJobPhaseLabel(deriveJobPhase(job));
}

export function getScheduleCallWorkOrderNumber(job: CallJob) {
  const servicePoNumber = cleanDisplayValue(getUnscheduledServicePoRows(job)[0]?.po_number);
  return servicePoNumber || getOperationalWorkOrderNumber(job, getOperationalSummaryDate(job));
}

export function getCallWorkOrderNumber(job: CallJob) {
  return getOperationalWorkOrderNumber(job, getOperationalSummaryDate(job));
}

export function getScheduleCallJobs(jobs: CallJob[]) {
  return [...jobs]
    .filter(isScheduleCallJob)
    .sort((left, right) =>
      (left.customer_not_ready_until || "").localeCompare(right.customer_not_ready_until || "")
    );
}

export function getCloseoutCallJobs(jobs: CallJob[]) {
  return [...jobs]
    .filter(isCloseoutCallJob)
    .sort((left, right) => {
      const leftDate = getOperationalSummaryDate(left) || "9999-12-31";
      const rightDate = getOperationalSummaryDate(right) || "9999-12-31";
      if (leftDate !== rightDate) return leftDate.localeCompare(rightDate);
      return (left.job_number ?? 0) - (right.job_number ?? 0);
    });
}

export function getCloseoutFollowUpJobs(closeoutJobs: CallJob[]) {
  return closeoutJobs.filter(
    (job) => job.completion_spoke_to_customer !== true && (job.no_contact_attempt_count ?? 0) > 0
  );
}

export function buildJobCloseoutFollowUpItems(jobs: CallJob[]): FollowUpQueueItem[] {
  return jobs.map((job) => ({
    id: `job-${job.id}`,
    category: "Job Closeout",
    title: `${getCallWorkOrderNumber(job)} ${getOperationalRelatedName(job.customers)}`,
    detail: job.last_no_contact_reason
      ? `Closeout follow-up: ${job.last_no_contact_reason}`
      : FOLLOW_UP_REASON_TEXT.closeout,
    contact: getCustomerContact(job),
    dueLabel: `${job.no_contact_attempt_count ?? 0} attempt${
      (job.no_contact_attempt_count ?? 0) === 1 ? "" : "s"
    }`,
    href: `/jobs/${job.id}?tab=closeout&focus=closeout`,
    actionLabel: "Open Closeout",
    attemptCount: job.no_contact_attempt_count ?? 0,
    lastAttemptLabel: job.last_no_contact_reason ?? "",
    lastAttemptAt: job.last_no_contact_at ?? null,
  }));
}

export function getVisibleFollowUpItems(
  followUpItems: FollowUpQueueItem[],
  followUpActions: Record<string, FollowUpActionRow>,
  todayDate: string
) {
  return followUpItems.filter((item) => {
    const action = followUpActions[item.id];
    if (!action) return true;
    if (action.dismissed_at) return false;
    if (action.snoozed_until && action.snoozed_until >= todayDate) return false;
    return true;
  });
}

export function getSelectedCallDetail({
  currentTab,
  selectedCallKey,
  visibleJobs,
  visibleFollowUpItems,
}: {
  currentTab: CallsTab;
  selectedCallKey: string | null;
  visibleJobs: CallJob[];
  visibleFollowUpItems: FollowUpQueueItem[];
}): CallsSelectedDetail {
  if (currentTab === "followups") {
    const selectedFollowUpItem =
      visibleFollowUpItems.find((item) => `follow:${item.id}` === selectedCallKey) ??
      visibleFollowUpItems[0] ??
      null;
    return selectedFollowUpItem ? { type: "followup", item: selectedFollowUpItem } : null;
  }

  const selectedJob =
    visibleJobs.find((job) => `job:${job.id}` === selectedCallKey) ??
    visibleJobs[0] ??
    null;

  return selectedJob ? { type: currentTab, job: selectedJob } : null;
}

export function getDefaultSelectedCallKey(
  currentTab: CallsTab,
  visibleJobs: CallJob[],
  visibleFollowUpItems: FollowUpQueueItem[]
) {
  if (currentTab === "followups") {
    return visibleFollowUpItems[0] ? `follow:${visibleFollowUpItems[0].id}` : null;
  }

  return visibleJobs[0] ? `job:${visibleJobs[0].id}` : null;
}

export function hasSelectedCallKey(
  currentTab: CallsTab,
  selectedCallKey: string | null,
  visibleJobs: CallJob[],
  visibleFollowUpItems: FollowUpQueueItem[]
) {
  if (currentTab === "followups") {
    return visibleFollowUpItems.some((item) => `follow:${item.id}` === selectedCallKey);
  }

  return visibleJobs.some((job) => `job:${job.id}` === selectedCallKey);
}

export function getScheduleModalSelectedPo(modal: ScheduleModalState | null) {
  if (!modal) return null;
  return modal.poRows.find((po) => po.id === modal.selectedPoId) ?? modal.poRows[0] ?? null;
}

export function buildCallScheduleEntrySyncModel({
  installerId,
  job,
  poNumber,
  scheduleDate,
}: {
  installerId: string | null;
  job: CallJob;
  poNumber?: string | null;
  scheduleDate: string;
}): CallScheduleEntrySyncModel {
  const cleanedPoNumber = cleanDisplayValue(poNumber);
  const note = cleanedPoNumber ? `PO schedule: ${cleanedPoNumber}` : "Scheduled from calls";
  const entries = job.schedule_entries ?? [];
  const matchingEntries = entries.filter((entry) => {
    const stopLabel = cleanDisplayValue(entry.stop_label);
    const notes = cleanDisplayValue(entry.notes);
    if (cleanedPoNumber) return stopLabel === cleanedPoNumber || notes === note;
    return !stopLabel && !notes.startsWith("PO schedule:");
  });
  const existingEntry = matchingEntries[0] ?? null;

  return {
    existingEntry,
    schedulePayload: {
      installer_id: installerId,
      schedule_date: scheduleDate,
      arrival_window: null,
      route_order: null,
      stop_label: cleanedPoNumber || null,
      notes: note,
      is_active: true,
    },
    staleEntryIds: matchingEntries
      .filter((entry) => entry.id !== existingEntry?.id)
      .map((entry) => entry.id)
      .filter((id) => !id.startsWith("job-po:")),
  };
}

export function isClosedOutJob(job: CallJob) {
  return job.closeout_state === CLOSEOUT_STATE.CLOSED_OUT || Boolean(job.closed_out_at);
}

export function getCloseoutCompletionDate(job: CallJob) {
  return job.completion_date || job.final_install_date || job.install_date || toDateOnly(new Date());
}

export function buildClosedOutUpdate(job: CallJob, closedOutAt: string) {
  return {
    status: JOB_STATUS.COMPLETE,
    job_phase: JOB_PHASE.CLOSED,
    phase_updated_at: closedOutAt,
    closeout_state: CLOSEOUT_STATE.CLOSED_OUT,
    closed_out_at: closedOutAt,
    completion_date: getCloseoutCompletionDate(job),
  };
}

export function buildClosedOutEvent(job: CallJob, closedOutAt: string, actorLabel: string) {
  return {
    jobId: job.id,
    eventType: "job.closed_out",
    eventLabel: "Job closed out",
    eventDate: closedOutAt,
    eventPayload: {
      customer_name: getOperationalRelatedName(job.customers),
      job_number: getCallWorkOrderNumber(job),
      status: JOB_STATUS.COMPLETE,
      phase: getJobPhaseLabel(JOB_PHASE.CLOSED),
      closeout_state: CLOSEOUT_STATE.CLOSED_OUT,
      waiver_files: job.waiver_document_count ?? 0,
      customer_surveyed: job.completion_spoke_to_customer === true,
      closed_out_by: actorLabel,
    },
  };
}
