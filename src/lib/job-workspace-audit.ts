import type { Job } from "@/lib/job-detail-page-helpers";
import type { JobMaterialLineSummary } from "@/lib/job-material-lines";
import { summarizeJobMaterialLines, normalizeMaterialUnit } from "@/lib/job-material-lines";
import { formatDateTimeLabel } from "@/lib/job-detail-page-helpers";
import {
  CLOSEOUT_STATE,
  STATUS,
  cleanDisplayValue,
  computeCloseoutState,
  computeFinalInstallDate,
  deriveJobPhase,
  deriveJobStatus,
  formatJobNumber,
  getJobPhaseLabel,
  toDateOnly,
} from "@/lib/job-workflow";

export function buildJobEventMeta({
  actorEmail,
  customerName,
  fallbackJobType,
  jobMaterialDetails,
  jobMaterialType,
  jobNumber,
  jobType,
  materialDetails,
  materialSummary,
}: {
  actorEmail: string | null | undefined;
  customerName: string | null | undefined;
  fallbackJobType: string | null | undefined;
  jobMaterialDetails: string | null | undefined;
  jobMaterialType: string | null | undefined;
  jobNumber: number | null | undefined;
  jobType: string | null | undefined;
  materialDetails: string | null | undefined;
  materialSummary: string | null | undefined;
}) {
  return {
    customerName: cleanDisplayValue(customerName) || "Customer",
    jobNumber: formatJobNumber(jobNumber),
    actorEmail: actorEmail || "Portal user",
    scopeLabel:
      cleanDisplayValue(materialSummary) ||
      cleanDisplayValue(materialDetails) ||
      cleanDisplayValue(jobMaterialDetails) ||
      cleanDisplayValue(jobMaterialType) ||
      cleanDisplayValue(jobType) ||
      cleanDisplayValue(fallbackJobType) ||
      "Job workspace",
  };
}

export type JobWorkspaceSnapshotInput = {
  status: string;
  phase: string;
  closeoutState: string | null;
  closedOutAt: string | null;
  waiverDocumentCount: number;
  jobTypeValue: string;
  materialSummaryValue: string;
  quantitySummaryValue: string;
  materialReceivedValue: boolean;
  ripHaulRequiredValue: boolean;
  ripHaulQuantityValue: string;
  furnitureRequiredValue: boolean;
  furnitureDetailsValue: string;
  floorPrepRequiredValue: boolean;
  floorPrepDetailsValue: string;
  installerInstructionsValue: string;
  installAddressValue: string;
  installDateValue: string;
  finalInstallDateValue: string | null;
  arrivalWindowValue: string;
  installerLabelValue: string;
  routeOrderValue: string;
  materialLocationValue: string;
  customerNotReadyUntilValue: string;
  customerNotReadyNoteValue: string;
  completionWaiverSignedValue: string;
  completionSpokeToCustomerValue: string;
  completionNoWaiverReasonValue: string;
};

export type JobWorkspaceSnapshot = Record<string, string>;

export function buildJobWorkspaceSnapshot(args: JobWorkspaceSnapshotInput): JobWorkspaceSnapshot {
  return {
    status: args.status || "Not set",
    phase: getJobPhaseLabel(args.phase),
    job_type: cleanDisplayValue(args.jobTypeValue) || "Not set",
    material_type: cleanDisplayValue(args.materialSummaryValue) || "Not set",
    quantity: cleanDisplayValue(args.quantitySummaryValue) || "Not set",
    material_received: args.materialReceivedValue ? "Received" : "Not received",
    rip_haul_required: args.ripHaulRequiredValue ? "Yes" : "No",
    rip_haul_quantity: cleanDisplayValue(args.ripHaulQuantityValue) || "Not set",
    furniture_required: args.furnitureRequiredValue ? "Yes" : "No",
    furniture_details: cleanDisplayValue(args.furnitureDetailsValue) || "Not set",
    floor_prep_required: args.floorPrepRequiredValue ? "Yes" : "No",
    floor_prep_details: cleanDisplayValue(args.floorPrepDetailsValue) || "Not set",
    installer_instructions: cleanDisplayValue(args.installerInstructionsValue) || "Not set",
    install_address: cleanDisplayValue(args.installAddressValue) || "Not set",
    install_date: args.installDateValue || "Not set",
    final_install_date: args.finalInstallDateValue || "Not set",
    arrival_window: cleanDisplayValue(args.arrivalWindowValue) || "Not set",
    installer: cleanDisplayValue(args.installerLabelValue) || "Unassigned",
    route_order: args.routeOrderValue.trim() || "Not set",
    material_location: cleanDisplayValue(args.materialLocationValue) || "Not set",
    customer_not_ready_until: args.customerNotReadyUntilValue || "Not set",
    customer_not_ready_note: cleanDisplayValue(args.customerNotReadyNoteValue) || "Not set",
    completion_waiver_signed:
      args.completionWaiverSignedValue === "yes"
        ? "Waiver on file"
        : args.completionWaiverSignedValue === "no"
          ? "No waiver"
          : "Not set",
    completion_spoke_to_customer: args.completionSpokeToCustomerValue === "yes" ? "Completed" : "Pending",
    completion_no_waiver_reason: cleanDisplayValue(args.completionNoWaiverReasonValue) || "Not set",
    closeout_state: cleanDisplayValue(args.closeoutState) || "Not set",
    closed_out_at: args.closedOutAt ? formatDateTimeLabel(args.closedOutAt) : "Not set",
    waiver_files: String(args.waiverDocumentCount),
  };
}

export function getJobWorkspaceChangedFields(
  previousSnapshot: JobWorkspaceSnapshot,
  nextSnapshot: JobWorkspaceSnapshot
) {
  return Object.entries(nextSnapshot)
    .filter(([field, value]) => previousSnapshot[field] !== value)
    .map(([field, value]) => ({
      field,
      previous: previousSnapshot[field] ?? "Not set",
      next: value,
    }));
}

export type JobWorkspaceChangedField = ReturnType<typeof getJobWorkspaceChangedFields>[number];

export type JobWorkspaceSaveEvent = {
  jobId: string;
  eventType: string;
  eventLabel: string;
  eventDate?: string | null;
  eventPayload: Record<string, unknown>;
};

export function buildJobWorkspaceSaveEvents({
  arrivalWindow,
  changedFields,
  closeOut,
  computedFinalInstallDate,
  completionSpokeToCustomer,
  eventMeta,
  installDate,
  installerLabel,
  jobId,
  nextCloseoutState,
  nextClosedOutAt,
  nextPhase,
  nextStatus,
  previousCloseoutState,
  previousPhase,
  previousStatus,
  routeOrder,
  waiverDocumentCount,
}: {
  arrivalWindow: string;
  changedFields: JobWorkspaceChangedField[];
  closeOut: boolean;
  computedFinalInstallDate: string | null;
  completionSpokeToCustomer: boolean | null;
  eventMeta: Record<string, unknown> & { actorEmail?: string | null };
  installDate: string;
  installerLabel: string;
  jobId: string;
  nextCloseoutState: string | null;
  nextClosedOutAt: string | null;
  nextPhase: string;
  nextStatus: string;
  previousCloseoutState: string | null;
  previousPhase: string;
  previousStatus: string;
  routeOrder: string;
  waiverDocumentCount: number;
}): JobWorkspaceSaveEvent[] {
  const workflowFieldNames = ["status", "phase", "closeout_state", "closed_out_at"];
  const scheduleFieldNames = [
    "install_date",
    "final_install_date",
    "arrival_window",
    "installer",
    "route_order",
  ];
  const scheduleOnly =
    changedFields.length > 0 &&
    changedFields.every((field) => scheduleFieldNames.includes(field.field || ""));
  const phaseChanged = previousPhase !== nextPhase;
  const statusChanged = previousStatus !== nextStatus || (previousCloseoutState || null) !== nextCloseoutState;
  const workflowOnly =
    changedFields.length > 0 &&
    changedFields.every((field) => workflowFieldNames.includes(field.field || ""));
  const closeoutChanged = (previousCloseoutState || null) !== nextCloseoutState;
  const nextPhaseLabel = getJobPhaseLabel(nextPhase);
  const previousPhaseLabel = getJobPhaseLabel(previousPhase);
  const previousCloseoutSummary = previousCloseoutState || "Not set";
  const nextCloseoutSummary = nextCloseoutState || "Not set";

  if (closeOut) {
    return [
      {
        jobId,
        eventType: "job.closed_out",
        eventLabel: "Job closed out",
        eventDate: nextClosedOutAt,
        eventPayload: {
          ...eventMeta,
          status: nextStatus,
          phase: nextPhaseLabel,
          closeout_state: nextCloseoutSummary,
          previous_status: previousStatus,
          next_status: nextStatus,
          previous_phase: previousPhaseLabel,
          next_phase: nextPhaseLabel,
          previous_closeout_state: previousCloseoutSummary,
          next_closeout_state: nextCloseoutSummary,
          waiver_files: waiverDocumentCount,
          customer_surveyed: completionSpokeToCustomer === true,
          closed_out_by: eventMeta.actorEmail,
          changed_fields: changedFields,
        },
      },
    ];
  }

  if (changedFields.length === 0) return [];

  return [
    {
      jobId,
      eventType: scheduleOnly
        ? "job.schedule_updated"
        : workflowOnly
          ? "job.workflow_updated"
          : "job.updated",
      eventLabel: scheduleOnly
        ? "Schedule updated"
        : workflowOnly
          ? "Workflow updated"
          : "Job updated",
      eventPayload: {
        ...eventMeta,
        ...(statusChanged
          ? {
              previous_status: previousStatus,
              next_status: nextStatus,
            }
          : {}),
        ...(phaseChanged
          ? {
              previous_phase: previousPhaseLabel,
              next_phase: nextPhaseLabel,
            }
          : {}),
        ...(closeoutChanged
          ? {
              previous_closeout_state: previousCloseoutSummary,
              next_closeout_state: nextCloseoutSummary,
            }
          : {}),
        ...(scheduleOnly
          ? {
              install_date: installDate || "Not set",
              final_install_date: computedFinalInstallDate || "Not set",
              arrival_window: cleanDisplayValue(arrivalWindow) || "Not set",
              installer: installerLabel,
              route_order: routeOrder.trim() || "Not set",
            }
          : {}),
        ...(workflowOnly
          ? {
              status: nextStatus,
              phase: nextPhaseLabel,
              closeout_state: nextCloseoutSummary,
            }
          : {}),
        changed_fields: changedFields,
      },
    },
  ];
}

export type JobWorkspaceSaveState = {
  completionWaiverBoolean: boolean | null;
  completionSpokeBoolean: boolean | null;
  dispatchState: string | null;
  nextStatus: string;
  nextClosedOutAt: string | null;
  nextCloseoutState: string | null;
  completionDateValue: string | null;
  nextPhase: string;
  nextPhaseUpdatedAt: string;
  parsedRouteOrder: number | null;
  previousComputedFinalInstallDate: string | null;
  previousStatus: string;
  previousPhase: string;
  previousMaterialSummary: JobMaterialLineSummary;
};

export function buildJobWorkspaceSaveState({
  closeOut,
  completionNoWaiverReason,
  completionSpokeToCustomer,
  completionWaiverSigned,
  computedFinalInstallDate,
  currentWaiverDocumentCount,
  customerNotReadyUntil,
  installDate,
  installerId,
  job,
  materialReceived,
  routeOrder,
  waiverDocumentCount,
}: {
  closeOut: boolean;
  completionNoWaiverReason: string;
  completionSpokeToCustomer: string;
  completionWaiverSigned: string;
  computedFinalInstallDate: string | null;
  currentWaiverDocumentCount: number;
  customerNotReadyUntil: string;
  installDate: string;
  installerId: string;
  job: Job;
  materialReceived: boolean;
  routeOrder: string;
  waiverDocumentCount: number;
}): JobWorkspaceSaveState {
  const completionWaiverBoolean =
    completionWaiverSigned === "" ? null : completionWaiverSigned === "yes";
  const completionSpokeBoolean =
    completionSpokeToCustomer === "" ? null : completionSpokeToCustomer === "yes";
  const closeoutTimestamp = closeOut ? job.closed_out_at || new Date().toISOString() : null;
  const derivedStatus = deriveJobStatus({
    currentStatus: job.status,
    closeoutState: closeOut ? CLOSEOUT_STATE.CLOSED_OUT : job.closeout_state,
    closedOutAt: closeOut ? closeoutTimestamp : job.closed_out_at,
    materialReceived,
    installDate,
    customerNotReadyUntil,
    completionWaiverSigned: completionWaiverBoolean,
    completionSpokeToCustomer: completionSpokeBoolean,
    finalInstallDate: computedFinalInstallDate,
  });
  const nextStatus = closeOut ? STATUS.COMPLETE : derivedStatus;
  const nextClosedOutAt = closeOut ? closeoutTimestamp : job.closed_out_at || null;
  const nextCloseoutState = closeOut
    ? CLOSEOUT_STATE.CLOSED_OUT
    : computeCloseoutState({
        status: nextStatus,
        finalInstallDate: computedFinalInstallDate,
        installDate,
        completionWaiverSigned: completionWaiverBoolean,
        completionSpokeToCustomer: completionSpokeBoolean,
        completionNoWaiverReason,
        closedOutAt: nextClosedOutAt,
        closeoutState: job.closeout_state,
        waiverDocumentCount,
      });
  const dispatchState = getNextJobDispatchState({
    cancelledStatus: STATUS.CANCELLED,
    dispatchedAt: job.dispatched_at,
    nextStatus,
    packetPrintedAt: job.packet_printed_at,
    scheduledStatus: STATUS.SCHEDULED,
  });
  const completionDateValue = closeOut
    ? job.completion_date || computedFinalInstallDate || installDate || toDateOnly(new Date())
    : job.completion_date || null;
  const nextPhase = deriveJobPhase({
    jobPhase: job.job_phase,
    currentStatus: nextStatus,
    closeoutState: nextCloseoutState,
    closedOutAt: nextClosedOutAt,
    materialReceived,
    installDate,
    finalInstallDate: computedFinalInstallDate,
    installerId,
    packetPrintedAt: job.packet_printed_at,
    dispatchedAt: job.dispatched_at,
    dispatchState,
    customerNotReadyUntil,
    completionWaiverSigned: completionWaiverBoolean,
    completionSpokeToCustomer: completionSpokeBoolean,
    waiverDocumentCount,
  });
  const nextPhaseUpdatedAt =
    !job.job_phase || job.job_phase !== nextPhase
      ? new Date().toISOString()
      : job.phase_updated_at || new Date().toISOString();
  const parsedRouteOrder = routeOrder.trim() === "" ? null : Number.parseInt(routeOrder, 10);
  const previousComputedFinalInstallDate = computeFinalInstallDate(
    job.install_date ?? "",
    Boolean(job.is_multi_day),
    job.multi_day_count !== null && job.multi_day_count !== undefined
      ? String(job.multi_day_count)
      : ""
  );
  const previousStatus = deriveJobStatus({
    currentStatus: job.status,
    closeoutState: job.closeout_state,
    closedOutAt: job.closed_out_at,
    materialReceived: Boolean(job.material_received),
    installDate: job.install_date ?? "",
    customerNotReadyUntil: job.customer_not_ready_until ?? "",
    completionWaiverSigned:
      job.completion_waiver_signed === null || job.completion_waiver_signed === undefined
        ? null
        : job.completion_waiver_signed,
    completionSpokeToCustomer:
      job.completion_spoke_to_customer === null ||
      job.completion_spoke_to_customer === undefined
        ? null
        : job.completion_spoke_to_customer,
    finalInstallDate: previousComputedFinalInstallDate,
  });
  const previousPhase = deriveJobPhase({
    jobPhase: job.job_phase,
    currentStatus: job.status,
    closeoutState: job.closeout_state,
    closedOutAt: job.closed_out_at,
    materialReceived: Boolean(job.material_received),
    installDate: job.install_date ?? "",
    finalInstallDate: previousComputedFinalInstallDate,
    installerId: job.installer_id ?? "",
    packetPrintedAt: job.packet_printed_at,
    dispatchedAt: job.dispatched_at,
    dispatchState: job.dispatch_state,
    customerNotReadyUntil: job.customer_not_ready_until ?? "",
    completionWaiverSigned:
      job.completion_waiver_signed === null || job.completion_waiver_signed === undefined
        ? null
        : job.completion_waiver_signed,
    completionSpokeToCustomer:
      job.completion_spoke_to_customer === null ||
      job.completion_spoke_to_customer === undefined
        ? null
        : job.completion_spoke_to_customer,
    waiverDocumentCount: currentWaiverDocumentCount,
  });
  const previousMaterialSummary = summarizeJobMaterialLines(job.line_items ?? [], {
    material_type: job.material_type,
    quantity: job.quantity,
    unit: job.unit,
    material_details: job.material_details,
  });

  return {
    completionWaiverBoolean,
    completionSpokeBoolean,
    dispatchState,
    nextStatus,
    nextClosedOutAt,
    nextCloseoutState,
    completionDateValue,
    nextPhase,
    nextPhaseUpdatedAt,
    parsedRouteOrder: Number.isNaN(parsedRouteOrder as number) ? null : parsedRouteOrder,
    previousComputedFinalInstallDate,
    previousStatus,
    previousPhase,
    previousMaterialSummary,
  };
}

export function buildJobWorkspaceUpdatePayload({
  arrivalWindow,
  cleanNotes,
  completionNoWaiverReason,
  completionDateValue,
  completionSpokeBoolean,
  completionWaiverBoolean,
  completionWaiverSigned,
  computedFinalInstallDate,
  customerNotReadyNote,
  customerNotReadyUntil,
  dispatchState,
  floorPrepDetails,
  floorPrepRequired,
  furnitureDetails,
  furnitureRequired,
  installAddress,
  installDate,
  installerId,
  installerInstructions,
  isMultiDay,
  jobType,
  materialLocation,
  materialReceived,
  multiDayCount,
  nextCloseoutState,
  nextClosedOutAt,
  nextMaterialSummary,
  nextPhase,
  nextPhaseUpdatedAt,
  nextStatus,
  parsedRouteOrder,
  ripHaulQuantity,
  ripHaulRequired,
}: {
  arrivalWindow: string;
  cleanNotes: string;
  completionNoWaiverReason: string;
  completionDateValue: string | null;
  completionSpokeBoolean: boolean | null;
  completionWaiverBoolean: boolean | null;
  completionWaiverSigned: string;
  computedFinalInstallDate: string | null;
  customerNotReadyNote: string;
  customerNotReadyUntil: string;
  dispatchState: string | null;
  floorPrepDetails: string;
  floorPrepRequired: boolean;
  furnitureDetails: string;
  furnitureRequired: boolean;
  installAddress: string;
  installDate: string;
  installerId: string;
  installerInstructions: string;
  isMultiDay: boolean;
  jobType: string;
  materialLocation: string;
  materialReceived: boolean;
  multiDayCount: string;
  nextCloseoutState: string | null;
  nextClosedOutAt: string | null;
  nextMaterialSummary: JobMaterialLineSummary;
  nextPhase: string;
  nextPhaseUpdatedAt: string;
  nextStatus: string;
  parsedRouteOrder: number | null;
  ripHaulQuantity: string;
  ripHaulRequired: boolean;
}) {
  return {
    status: nextStatus,
    job_phase: nextPhase,
    phase_updated_at: nextPhaseUpdatedAt,
    job_type: cleanDisplayValue(jobType) || null,
    material_type: cleanDisplayValue(nextMaterialSummary.materialType) || null,
    quantity: nextMaterialSummary.quantity,
    unit: normalizeMaterialUnit(nextMaterialSummary.unit) || null,
    material_received: materialReceived,
    install_address: cleanDisplayValue(installAddress) || null,
    install_date: installDate || null,
    final_install_date: computedFinalInstallDate || null,
    arrival_window: arrivalWindow || null,
    time_block: null,
    installer_id: installerId || null,
    route_order: parsedRouteOrder,
    material_details: cleanDisplayValue(nextMaterialSummary.materialDetails) || null,
    material_location: materialLocation || null,
    installer_instructions: cleanDisplayValue(installerInstructions) || null,
    notes: cleanDisplayValue(cleanNotes) || null,
    dispatch_state: dispatchState,
    closeout_state: nextCloseoutState,
    closed_out_at: nextClosedOutAt,
    rip_haul_required: ripHaulRequired,
    rip_haul_quantity: ripHaulRequired && ripHaulQuantity ? Number(ripHaulQuantity) : null,
    furniture_required: furnitureRequired,
    furniture_details: furnitureRequired ? cleanDisplayValue(furnitureDetails) || null : null,
    floor_prep_required: floorPrepRequired,
    floor_prep_details: floorPrepRequired ? cleanDisplayValue(floorPrepDetails) || null : null,
    is_multi_day: isMultiDay,
    multi_day_count: isMultiDay && multiDayCount ? Number(multiDayCount) : null,
    customer_not_ready_until:
      nextStatus === STATUS.CUSTOMER_NOT_READY ? customerNotReadyUntil || null : null,
    customer_not_ready_note:
      nextStatus === STATUS.CUSTOMER_NOT_READY
        ? cleanDisplayValue(customerNotReadyNote) || null
        : null,
    completion_date: completionDateValue,
    completion_waiver_signed: completionWaiverBoolean,
    completion_spoke_to_customer: completionSpokeBoolean,
    completion_no_waiver_reason:
      completionWaiverSigned === "no"
        ? cleanDisplayValue(completionNoWaiverReason) || null
        : null,
  };
}

export function getNextJobDispatchState({
  cancelledStatus,
  dispatchedAt,
  nextStatus,
  packetPrintedAt,
  scheduledStatus,
}: {
  cancelledStatus: string;
  dispatchedAt: string | null | undefined;
  nextStatus: string;
  packetPrintedAt: string | null | undefined;
  scheduledStatus: string;
}) {
  if (nextStatus === cancelledStatus) return "cancelled";
  if (nextStatus === scheduledStatus && dispatchedAt) return "dispatched";
  if (nextStatus === scheduledStatus && packetPrintedAt) return "packet_printed";
  if (nextStatus === scheduledStatus) return "ready_for_dispatch";
  return null;
}
