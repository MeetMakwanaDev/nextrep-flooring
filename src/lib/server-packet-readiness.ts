import { withPortalDataTimeout } from "@/lib/portal-async";
import { buildSupabaseServiceClient, getSupabaseServiceRuntimeStatus } from "@/lib/server-supabase";

type RelatedInstallerRow =
  | {
      id: string | null;
      name: string | null;
      email?: string | null;
    }
  | {
      id: string | null;
      name: string | null;
      email?: string | null;
    }[]
  | null;

type PacketReadinessJobRow = {
  id: string;
  job_number: number | null;
  installer_id: string | null;
  install_address: string | null;
  arrival_window: string | null;
  route_order: number | null;
  installers?: RelatedInstallerRow;
};

type PacketReadinessScheduleRow = {
  job_id: string;
  installer_id: string | null;
  schedule_date: string;
  arrival_window: string | null;
  route_order: number | null;
  is_active: boolean | null;
  installers?: RelatedInstallerRow;
};

type PacketReadinessPoRow = {
  job_id: string;
  installer_id: string | null;
  schedule_date: string | null;
  arrival_window: string | null;
  route_order: number | null;
  include_in_packet: boolean | null;
  po_number: string | null;
  installers?: RelatedInstallerRow;
};

type ResolvedPacketJob = {
  job: PacketReadinessJobRow;
  installerKey: string;
  installerId: string;
  installerName: string;
  installerEmail: string;
  arrivalWindow: string;
  routeOrder: number | null;
  installAddress: string;
};

type ValidateInstallerPacketReadinessOptions = {
  dispatchDate?: string;
  allowUnassignedInstaller?: boolean;
  requireInstallerEmail?: boolean;
  context?: string;
};

export type InstallerPacketReadinessResult =
  | {
      ok: true;
      installerEmail: string;
      installerName: string;
      jobs: {
        id: string;
        label: string;
      }[];
    }
  | {
      ok: false;
      error: string;
      status: number;
    };

function cleanDisplayValue(value: string | null | undefined) {
  const trimmed = (value || "").trim();
  if (!trimmed || trimmed.toLowerCase() === "edit") return "";
  return trimmed;
}

function isMissingRelationError(error: { code?: string; message?: string } | null, relationName: string) {
  if (!error) return false;
  const message = error.message || "";
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    message.includes(relationName) ||
    /relation .* does not exist/i.test(message) ||
    /Could not find the table/i.test(message)
  );
}

function getRelatedInstaller(installer: RelatedInstallerRow | undefined) {
  return Array.isArray(installer) ? installer[0] : installer;
}

function getRelatedInstallerId(installer: RelatedInstallerRow | undefined) {
  return cleanDisplayValue(getRelatedInstaller(installer)?.id);
}

function getRelatedInstallerName(installer: RelatedInstallerRow | undefined) {
  return cleanDisplayValue(getRelatedInstaller(installer)?.name);
}

function getRelatedInstallerEmail(installer: RelatedInstallerRow | undefined) {
  return cleanDisplayValue(getRelatedInstaller(installer)?.email);
}

function getJobLabel(job: PacketReadinessJobRow) {
  return job.job_number ? `#${job.job_number}` : `job ${job.id}`;
}

function formatJobList(rows: ResolvedPacketJob[]) {
  return rows.map((row) => getJobLabel(row.job)).join(", ");
}

function getResolvedPacketJob(
  job: PacketReadinessJobRow,
  scheduleEntry?: PacketReadinessScheduleRow,
  poRows: PacketReadinessPoRow[] = [],
  dispatchDate = ""
): ResolvedPacketJob {
  const candidatePoRows = poRows
    .filter((po) => po.job_id === job.id && po.include_in_packet !== false)
    .filter((po) => !dispatchDate || po.schedule_date === dispatchDate)
    .sort((a, b) => {
      const routeA = a.route_order ?? Number.MAX_SAFE_INTEGER;
      const routeB = b.route_order ?? Number.MAX_SAFE_INTEGER;
      if (routeA !== routeB) return routeA - routeB;
      return cleanDisplayValue(a.po_number).localeCompare(cleanDisplayValue(b.po_number));
    });
  const primaryPo = candidatePoRows[0] ?? null;
  const installerId =
    cleanDisplayValue(primaryPo?.installer_id) ||
    getRelatedInstallerId(primaryPo?.installers) ||
    cleanDisplayValue(scheduleEntry?.installer_id) ||
    getRelatedInstallerId(scheduleEntry?.installers) ||
    cleanDisplayValue(job.installer_id) ||
    getRelatedInstallerId(job.installers);
  const installerName =
    getRelatedInstallerName(primaryPo?.installers) ||
    getRelatedInstallerName(scheduleEntry?.installers) ||
    getRelatedInstallerName(job.installers);
  const installerEmail =
    getRelatedInstallerEmail(primaryPo?.installers) ||
    getRelatedInstallerEmail(scheduleEntry?.installers) ||
    getRelatedInstallerEmail(job.installers);
  const arrivalWindow =
    cleanDisplayValue(primaryPo?.arrival_window) ||
    cleanDisplayValue(scheduleEntry?.arrival_window) ||
    cleanDisplayValue(job.arrival_window);
  const routeOrder =
    primaryPo?.route_order !== null && primaryPo?.route_order !== undefined
      ? primaryPo.route_order
      : scheduleEntry?.route_order !== null && scheduleEntry?.route_order !== undefined
        ? scheduleEntry.route_order
        : job.route_order;

  return {
    job,
    installerKey: installerId || installerName || installerEmail,
    installerId,
    installerName,
    installerEmail,
    arrivalWindow,
    routeOrder,
    installAddress: cleanDisplayValue(job.install_address),
  };
}

function blocked(message: string, status = 400): InstallerPacketReadinessResult {
  return { ok: false, error: message, status };
}

export async function validateInstallerPacketReadiness(
  ids: string[],
  options: ValidateInstallerPacketReadinessOptions = {}
): Promise<InstallerPacketReadinessResult> {
  const context = options.context || "Installer packet validation";
  const supabaseRuntime = getSupabaseServiceRuntimeStatus(context);

  if (!supabaseRuntime.ready) {
    return blocked(`${context} is missing SUPABASE_SERVICE_ROLE_KEY or NEXT_PUBLIC_SUPABASE_URL.`, 500);
  }

  const supabase = buildSupabaseServiceClient();
  const { data: jobData, error: jobError } = await withPortalDataTimeout(
    supabase
      .from("jobs")
      .select("id, job_number, installer_id, install_address, arrival_window, route_order, installers(id, name, email)")
      .in("id", ids),
    `${context} jobs`
  );

  if (jobError) {
    return blocked("Packet jobs could not be validated.", 500);
  }

  const jobs = (jobData as unknown as PacketReadinessJobRow[]) ?? [];
  if (jobs.length !== ids.length) {
    return blocked("One or more packet jobs could not be found.");
  }

  let scheduleRows: PacketReadinessScheduleRow[] = [];
  const dispatchDate = cleanDisplayValue(options.dispatchDate);

  if (dispatchDate) {
    const { data: scheduleData, error: scheduleError } = await withPortalDataTimeout(
      supabase
        .from("job_schedule_entries")
        .select("job_id, installer_id, schedule_date, arrival_window, route_order, is_active, installers(id, name, email)")
        .in("job_id", ids)
        .eq("schedule_date", dispatchDate)
        .eq("is_active", true),
      `${context} schedule`
    );

    if (scheduleError && !isMissingRelationError(scheduleError, "job_schedule_entries")) {
      return blocked("Packet schedule entries could not be validated.", 500);
    }

    scheduleRows = (scheduleData as unknown as PacketReadinessScheduleRow[]) ?? [];
  }

  let poRows: PacketReadinessPoRow[] = [];
  const { data: poData, error: poError } = await withPortalDataTimeout(
    supabase
      .from("job_pos")
      .select("job_id, installer_id, schedule_date, arrival_window, route_order, include_in_packet, po_number, installers(id, name, email)")
      .in("job_id", ids),
    `${context} job POs`
  );

  if (poError && !isMissingRelationError(poError, "job_pos")) {
    return blocked("Packet PO rows could not be validated.", 500);
  }

  poRows = (poData as unknown as PacketReadinessPoRow[]) ?? [];

  const scheduleByJobId = new Map(scheduleRows.map((row) => [row.job_id, row]));
  const resolvedJobs = jobs.map((job) =>
    getResolvedPacketJob(job, scheduleByJobId.get(job.id), poRows, dispatchDate)
  );

  const missingInstaller = resolvedJobs.filter((row) => !row.installerId || !row.installerName);
  if (!options.allowUnassignedInstaller && missingInstaller.length > 0) {
    return blocked(`Packet needs an installer on every job: ${formatJobList(missingInstaller)}.`);
  }

  const uniqueInstallerKeys = Array.from(new Set(resolvedJobs.map((row) => row.installerKey).filter(Boolean)));
  if (uniqueInstallerKeys.length > 1) {
    return blocked("Packet jobs must belong to one installer before generating one combined packet.");
  }

  const uniqueEmails = Array.from(new Set(resolvedJobs.map((row) => row.installerEmail).filter(Boolean)));
  if (options.requireInstallerEmail && uniqueEmails.length === 0) {
    return blocked("No saved installer email is available for these packet jobs.");
  }

  if (uniqueEmails.length > 1) {
    return blocked("Packet jobs must belong to one installer email before sending one combined email.");
  }

  const missingAddress = resolvedJobs.filter((row) => !row.installAddress);
  if (missingAddress.length > 0) {
    return blocked(`Packet needs a job install address on every job: ${formatJobList(missingAddress)}.`);
  }

  if (resolvedJobs.length > 1) {
    const missingRoute = resolvedJobs.filter(
      (row) => !Number.isFinite(Number(row.routeOrder)) || Number(row.routeOrder) < 1
    );
    if (missingRoute.length > 0) {
      return blocked(`Packet needs a route order on every included job: ${formatJobList(missingRoute)}.`);
    }
  }

  return {
    ok: true,
    installerEmail: uniqueEmails[0] || "",
    installerName: resolvedJobs[0]?.installerName || "Unassigned",
    jobs: resolvedJobs.map((row) => ({
      id: row.job.id,
      label: getJobLabel(row.job),
    })),
  };
}
