import { cleanDisplayValue } from "@/lib/job-workflow";
import {
  type JobLineItemRow,
  type JobScheduleEntryRow,
  type OperationalJobRecord,
  type OperationalRelatedRow,
  buildOperationalEventLabel,
  getOperationalArrivalWindow,
  getOperationalInstallerEmail,
  getOperationalInstallerId,
  getOperationalInstallerName,
  getOperationalRelatedName,
  getOperationalRouteOrder,
  getOperationalWorkOrderNumber,
  sortOperationalJobsForRoute,
} from "@/lib/operational-workspace";
export type DispatchJob = OperationalJobRecord & {
  install_date: string | null;
  final_install_date: string | null;
  arrival_window: string | null;
  status: string | null;
  material_type: string | null;
  material_details: string | null;
  material_location: string | null;
  install_address: string | null;
  installer_instructions: string | null;
  route_order: number | null;
  packet_printed_at: string | null;
  dispatched_at: string | null;
  dispatch_state: string | null;
  quantity: number | null;
  unit: string | null;
  is_multi_day?: boolean | null;
  multi_day_count?: number | null;
  customers?: OperationalRelatedRow;
  installers?: OperationalRelatedRow;
  schedule_entries?: JobScheduleEntryRow[] | null;
  line_items?: JobLineItemRow[] | null;
};

export type DispatchMissingItem = {
  label: string;
  href: string;
};

export type InstallerOption = {
  id: string;
  name: string;
  company: string | null;
};

export type DispatchActionType = "email" | "dispatch";

export type PendingDispatchAction = {
  type: DispatchActionType;
  installerName: string;
  jobs: DispatchJob[];
} | null;

export type DispatchStatusResetType = "dispatch";

export type PendingDispatchStatusReset = {
  type: DispatchStatusResetType;
  job: DispatchJob;
} | null;

export type DispatchInstallerGroup = {
  installerName: string;
  jobs: DispatchJob[];
  readyCount: number;
};

export type DispatchReadyJobsModel = {
  readyJobs: DispatchJob[];
  message: string | null;
};

export type DispatchPacketEmailTargetModel = {
  installerEmail: string;
  installerId: string;
};

export type PacketEmailRuntime = {
  ready: boolean;
  provider: string;
  fromEmail: string;
  detail: string;
};

export type PacketEmailRuntimePayload = Partial<PacketEmailRuntime> & {
  error?: string;
};
export type PacketEmailResponsePayload = {
  error?: string;
  provider?: string;
  from?: string;
  to?: string;
};

export type DispatchJobEventInput = {
  jobId: string;
  eventType: string;
  eventLabel: string;
  eventPayload: Record<string, unknown>;
};

export const DISPATCH_JOB_SELECT =
  "id, job_number, installer_id, install_date, final_install_date, arrival_window, status, material_type, material_details, material_location, install_address, installer_instructions, route_order, packet_printed_at, dispatched_at, dispatch_state, quantity, unit, is_multi_day, multi_day_count, customers(id, name, phone, address, city, state, email), installers(id, name, email)";
export const JOB_PO_SCHEDULE_SELECT =
  "id, job_id, po_number, po_type, material_type, material_label, status, installer_id, schedule_date, arrival_window, route_order, include_in_packet, notes, installers(id, name, email)";

export const ARRIVAL_WINDOW_OPTIONS = [
  "",
  "7:00-9:00",
  "8:00-10:00",
  "9:00-11:00",
  "10:00-12:00",
  "11:00-1:00",
  "12:00-2:00",
  "1:00-3:00",
  "2:00-4:00",
  "All Day",
  "To Be Confirmed",
];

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

export function getNextBusinessDate(startDate = new Date()) {
  const d = new Date(startDate);
  d.setDate(d.getDate() + 1);
  if (d.getDay() === 0) d.setDate(d.getDate() + 1);
  return toDateOnly(d);
}

export function getRouteInputKey(jobId: string, selectedDate: string) {
  return `${jobId}:${selectedDate}`;
}

export function getDispatchInstallerKey(job: DispatchJob, selectedDate: string) {
  return (
    cleanDisplayValue(getOperationalInstallerId(job, selectedDate)) ||
    cleanDisplayValue(getOperationalInstallerName(job, selectedDate)) ||
    "--"
  );
}

export function getDispatchMissingItems({
  installerJobCounts,
  job,
  selectedDate,
}: {
  installerJobCounts: Map<string, number>;
  job: DispatchJob;
  selectedDate: string;
}) {
  const missing: DispatchMissingItem[] = [];
  if (!getOperationalInstallerId(job, selectedDate) || getOperationalInstallerName(job, selectedDate) === "--") {
    missing.push({ label: "Installer", href: `#dispatch-installer-${job.id}` });
  }
  if (!getOperationalArrivalWindow(job, selectedDate)) {
    missing.push({ label: "Arrival Window", href: `#dispatch-arrival-${job.id}` });
  }
  if (!cleanDisplayValue(job.install_address)) {
    missing.push({ label: "Job Address", href: `/jobs/${job.id}?tab=overview&focus=install_address` });
  }
  const installerKey = getDispatchInstallerKey(job, selectedDate);
  const routeOrder = getOperationalRouteOrder(job, selectedDate);
  if (
    installerKey !== "--" &&
    (installerJobCounts.get(installerKey) || 0) > 1 &&
    (!Number.isFinite(Number(routeOrder)) || Number(routeOrder) < 1)
  ) {
    missing.push({ label: "Route Order", href: `#dispatch-route-${job.id}` });
  }
  return missing;
}

export function getDispatchInstallerJobCounts(jobs: DispatchJob[], selectedDate: string) {
  const counts = new Map<string, number>();
  jobs.forEach((job) => {
    const installerKey = getDispatchInstallerKey(job, selectedDate);
    if (installerKey === "--") return;
    counts.set(installerKey, (counts.get(installerKey) || 0) + 1);
  });
  return counts;
}

export function isDispatchJobReady(
  job: DispatchJob,
  selectedDate: string,
  installerJobCounts: Map<string, number>
) {
  return getDispatchMissingItems({ installerJobCounts, job, selectedDate }).length === 0;
}

export function buildDispatchReadyJobsModel({
  actionType,
  installerJobCounts,
  installerName,
  jobs,
  selectedDate,
}: {
  actionType: DispatchActionType;
  installerJobCounts: Map<string, number>;
  installerName: string;
  jobs: DispatchJob[];
  selectedDate: string;
}): DispatchReadyJobsModel {
  const readyJobs = jobs.filter((job) => isDispatchJobReady(job, selectedDate, installerJobCounts));

  if (readyJobs.length > 0) {
    return { readyJobs, message: null };
  }

  return {
    readyJobs,
    message:
      actionType === "email"
        ? `No jobs are ready for packet actions for ${installerName}.`
        : `No dispatch-ready jobs for ${installerName}.`,
  };
}

export function getDispatchPacketEmailTarget({
  jobs,
  readyJobs,
  selectedDate,
}: {
  jobs: DispatchJob[];
  readyJobs: DispatchJob[];
  selectedDate: string;
}): DispatchPacketEmailTargetModel {
  const targetJob = readyJobs[0] || jobs[0] || null;

  return {
    installerEmail: targetJob ? getOperationalInstallerEmail(targetJob, selectedDate) || "" : "",
    installerId: targetJob ? getOperationalInstallerId(targetJob, selectedDate) || "" : "",
  };
}

export function getDispatchInstallerGroups({
  installerJobCounts,
  jobs,
  selectedDate,
}: {
  installerJobCounts: Map<string, number>;
  jobs: DispatchJob[];
  selectedDate: string;
}): DispatchInstallerGroup[] {
  const byInstaller: Record<string, DispatchJob[]> = {};

  sortOperationalJobsForRoute(jobs, selectedDate).forEach((job) => {
    const installerName = getOperationalInstallerName(job, selectedDate);
    if (!byInstaller[installerName]) byInstaller[installerName] = [];
    byInstaller[installerName].push(job);
  });

  return Object.entries(byInstaller)
    .map(([installerName, rows]) => ({
      installerName,
      jobs: sortOperationalJobsForRoute(rows, selectedDate),
      readyCount: rows.filter((job) => isDispatchJobReady(job, selectedDate, installerJobCounts)).length,
    }))
    .sort((a, b) => {
      const leftUnassigned = a.installerName === "--";
      const rightUnassigned = b.installerName === "--";
      if (leftUnassigned !== rightUnassigned) return leftUnassigned ? 1 : -1;
      return a.installerName.localeCompare(b.installerName);
    });
}

export function formatDispatchTimestamp(value: string | null | undefined) {
  const cleaned = cleanDisplayValue(value);
  if (!cleaned) return "";

  const date = new Date(cleaned);
  if (Number.isNaN(date.getTime())) return cleaned;

  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function getPacketEmailRuntimeError(detail: string): PacketEmailRuntime {
  return {
    ready: false,
    provider: "Resend",
    fromEmail: "",
    detail,
  };
}

export function normalizePacketEmailRuntime(payload: PacketEmailRuntimePayload): PacketEmailRuntime {
  return {
    ready: Boolean(payload.ready),
    provider: cleanDisplayValue(payload.provider) || "Resend",
    fromEmail: cleanDisplayValue(payload.fromEmail),
    detail: cleanDisplayValue(payload.detail) || "Packet email status checked.",
  };
}

function buildDispatchEventPayloadBase(job: DispatchJob, selectedDate: string) {
  return {
    customer_name: getOperationalRelatedName(job.customers),
    job_number: getOperationalWorkOrderNumber(job, selectedDate),
    scope: buildOperationalEventLabel(job),
    schedule_date: selectedDate,
  };
}

export function buildDispatchMarkedJobEvents({
  installerName,
  jobs,
  selectedDate,
}: {
  installerName: string;
  jobs: DispatchJob[];
  selectedDate: string;
}): DispatchJobEventInput[] {
  return jobs.map((job) => ({
    jobId: job.id,
    eventType: "dispatch.marked_dispatched",
    eventLabel: "Work reviewed/dispatched",
    eventPayload: {
      ...buildDispatchEventPayloadBase(job, selectedDate),
      installer_id: getOperationalInstallerId(job, selectedDate),
      installer_name: installerName,
      dispatched: true,
    },
  }));
}

export function buildDispatchPacketEmailedJobEvents({
  installerEmail,
  installerName,
  jobs,
  selectedDate,
}: {
  installerEmail: string;
  installerName: string;
  jobs: DispatchJob[];
  selectedDate: string;
}): DispatchJobEventInput[] {
  return jobs.map((job) => ({
    jobId: job.id,
    eventType: "dispatch.packet_emailed",
    eventLabel: "Packet emailed",
    eventPayload: {
      ...buildDispatchEventPayloadBase(job, selectedDate),
      installer_id: getOperationalInstallerId(job, selectedDate),
      installer_name: installerName,
      installer_email: installerEmail,
      packet_emailed: true,
    },
  }));
}

export function buildPacketEmailSuccessMessage({
  installerEmail,
  installerName,
  payload,
}: {
  installerEmail: string;
  installerName: string;
  payload: PacketEmailResponsePayload;
}) {
  const sentTo = cleanDisplayValue(payload.to) || installerEmail;
  const sentFrom = cleanDisplayValue(payload.from);
  return sentFrom
    ? `Packet email sent to ${installerName} at ${sentTo} from ${sentFrom}.`
    : `Packet email sent to ${installerName} at ${sentTo}.`;
}

export function buildDispatchStatusResetPatch(job: DispatchJob) {
  return {
    dispatched_at: null,
    dispatch_state: job.packet_printed_at ? "packet_printed" : "ready_for_dispatch",
  };
}

export function buildDispatchStatusResetJobEvent({
  job,
  selectedDate,
}: {
  job: DispatchJob;
  selectedDate: string;
}): DispatchJobEventInput {
  return {
    jobId: job.id,
    eventType: "dispatch.reset_dispatched",
    eventLabel: "Reviewed/dispatched mark reset",
    eventPayload: {
      ...buildDispatchEventPayloadBase(job, selectedDate),
      previous_dispatch_state: job.dispatch_state,
      previous_packet_printed_at: job.packet_printed_at,
      previous_dispatched_at: job.dispatched_at,
    },
  };
}

export function buildDispatchStatusResetSuccessMessage(job: DispatchJob, selectedDate: string) {
  return `Reviewed/dispatched mark cleared for ${getOperationalWorkOrderNumber(job, selectedDate)}.`;
}
