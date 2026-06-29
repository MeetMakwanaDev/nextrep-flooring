import {
  cleanDisplayValue,
  CLOSEOUT_STATE,
  deriveJobPhase,
  deriveJobStatus,
  getCloseoutBadgeClass,
  getCloseoutLabel,
  getJobPhaseBadgeClass,
  getJobPhaseLabel,
  getStatusBadgeClass,
  isJobClosed,
  JOB_PHASE,
  JOB_STATUS,
  needsCloseout,
  needsMaterial,
  type JobWorkflowInput,
} from "@/lib/job-workflow";
import {
  getInvoiceSourceLabel,
  isInvoiceCredit,
  isInvoiceOpen,
  isInvoiceOverdue,
  isInvoicePaid,
  type InvoiceRow,
} from "@/lib/customer-financials";
import {
  formatOperationalQty,
  getOperationalMaterialSummary,
  getOperationalWorkOrderNumber,
  type JobLineItemRow,
  type OperationalJobRecord,
} from "@/lib/operational-workspace";

export type CustomerDetailJobPo = {
  id: string;
  job_id: string;
  po_number: string | null;
  po_type: string | null;
  material_type: string | null;
  material_label: string | null;
  status: string | null;
  installer_id: string | null;
  schedule_date: string | null;
  arrival_window?: string | null;
  route_order?: number | null;
  include_in_packet?: boolean | null;
  packet_printed_at?: string | null;
  dispatched_at?: string | null;
  closed_out_at?: string | null;
};

export type CustomerDetailInstallerRelation =
  | {
      name: string | null;
    }
  | {
      name: string | null;
    }[]
  | null;

export type CustomerDetailWorkOrderJob = OperationalJobRecord & {
  id: string;
  job_number: number | null;
  status: string | null;
  closeout_state: string | null;
  closed_out_at: string | null;
  packet_printed_at: string | null;
  dispatched_at: string | null;
  install_date: string | null;
  completion_date: string | null;
  material_type: string | null;
  quantity: number | null;
  unit: string | null;
  derivedStatus?: string;
  derivedPhase?: string;
  job_pos?: CustomerDetailJobPo[] | null;
  line_items?: JobLineItemRow[] | null;
  installers?: CustomerDetailInstallerRelation;
};

export type CustomerJobFocus = "all" | "open" | "awaiting_material" | "closeout" | "completed";
export type CustomerInvoiceFocus = "all" | "open" | "overdue" | "paid" | "credit";
export type CustomerAccountSignalStatus = "ready" | "warning" | "blocked";
export type CustomerAccountActionTarget =
  | "profile"
  | "open_jobs"
  | "awaiting_material"
  | "closeout"
  | "open_invoices"
  | "overdue";
export type CustomerProfileFocus = "name" | "contact" | "phone" | "email" | "address" | "notes";
export type CustomerAccountSignal = {
  label: string;
  value: string;
  status: CustomerAccountSignalStatus;
  target: CustomerAccountActionTarget;
  profileFocus?: CustomerProfileFocus;
};
export type CustomerJobWithDerived = CustomerDetailWorkOrderJob &
  JobWorkflowInput & {
    derivedStatus: string;
    derivedPhase: string;
  };
export type CustomerWorkflowBadge = {
  label: string;
  className: string;
};

export type CustomerWorkOrderRow = {
  id: string;
  installerLabel: string;
  materialLabel: string;
  needsPoSetup?: boolean;
  openHref: string;
  poNumber: string;
  quantityLabel: string;
  scheduleLabel: string;
  statusClassName: string;
  statusLabel: string;
};

export function formatCustomerWorkOrderDate(value: string | null | undefined) {
  if (!value) return "--";

  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatCustomerDateLabel(value: string | null | undefined) {
  return formatCustomerWorkOrderDate(value);
}

export function isCustomerProfileFocus(value: string | null): value is CustomerProfileFocus {
  return (
    value === "name" ||
    value === "contact" ||
    value === "phone" ||
    value === "email" ||
    value === "address" ||
    value === "notes"
  );
}

export function getCustomerJobsWithDerived<T extends CustomerDetailWorkOrderJob & JobWorkflowInput>(
  jobs: T[]
): Array<T & CustomerJobWithDerived> {
  return jobs.map((job) => ({
    ...job,
    derivedStatus: deriveJobStatus(job),
    derivedPhase: deriveJobPhase(job),
  })) as Array<T & CustomerJobWithDerived>;
}

export function filterCustomerJobsByFocus<T extends CustomerJobWithDerived>(jobs: T[], focus: CustomerJobFocus) {
  switch (focus) {
    case "open":
      return jobs.filter((job) => !isJobClosed(job));
    case "awaiting_material":
      return jobs.filter((job) => needsMaterial(job));
    case "closeout":
      return jobs.filter((job) => needsCloseout(job));
    case "completed":
      return jobs.filter((job) => isJobClosed(job));
    default:
      return jobs;
  }
}

export function filterCustomerInvoicesByFocus(invoices: InvoiceRow[], focus: CustomerInvoiceFocus) {
  switch (focus) {
    case "open":
      return invoices.filter((invoice) => isInvoiceOpen(invoice));
    case "overdue":
      return invoices.filter((invoice) => isInvoiceOverdue(invoice));
    case "paid":
      return invoices.filter((invoice) => isInvoicePaid(invoice));
    case "credit":
      return invoices.filter((invoice) => isInvoiceCredit(invoice));
    default:
      return invoices;
  }
}

export function countCustomerPaidInvoices(invoices: InvoiceRow[]) {
  return invoices.filter((invoice) => isInvoicePaid(invoice)).length;
}

export function countCustomerOpenJobs(jobs: CustomerJobWithDerived[]) {
  return jobs.filter((job) => !isJobClosed(job)).length;
}

export function countCustomerAwaitingMaterialJobs(jobs: CustomerJobWithDerived[]) {
  return jobs.filter((job) => needsMaterial(job)).length;
}

export function countCustomerCloseoutJobs(jobs: CustomerJobWithDerived[]) {
  return jobs.filter((job) => needsCloseout(job)).length;
}

export function getCustomerJobWorkflowBadges(job: CustomerJobWithDerived): CustomerWorkflowBadge[] {
  if (job.closeout_state === CLOSEOUT_STATE.CLOSED_OUT) {
    return [
      {
        label: getCloseoutLabel(job.closeout_state),
        className: getCloseoutBadgeClass(job.closeout_state),
      },
    ];
  }

  if (
    job.derivedStatus === JOB_STATUS.CANCELLED ||
    job.derivedPhase === JOB_PHASE.CANCELLED ||
    job.closeout_state === CLOSEOUT_STATE.CANCELLED
  ) {
    return [
      {
        label: JOB_STATUS.CANCELLED,
        className: getStatusBadgeClass(JOB_STATUS.CANCELLED),
      },
    ];
  }

  if (job.derivedStatus === JOB_STATUS.COMPLETE || job.derivedPhase === JOB_PHASE.CLOSED) {
    return [
      {
        label: JOB_STATUS.COMPLETE,
        className: getStatusBadgeClass(JOB_STATUS.COMPLETE),
      },
    ];
  }

  const badges = [
    {
      label: job.derivedStatus || "--",
      className: getStatusBadgeClass(job.derivedStatus),
    },
  ];

  const phaseLabel = getJobPhaseLabel(job.derivedPhase);
  if (
    job.derivedPhase &&
    job.derivedPhase !== JOB_PHASE.CLOSED &&
    job.derivedPhase !== JOB_PHASE.CANCELLED &&
    phaseLabel !== (job.derivedStatus || "--")
  ) {
    badges.push({
      label: phaseLabel,
      className: getJobPhaseBadgeClass(job.derivedPhase),
    });
  }

  if (
    job.closeout_state &&
    job.closeout_state !== CLOSEOUT_STATE.NOT_READY &&
    job.closeout_state !== CLOSEOUT_STATE.CANCELLED
  ) {
    const closeoutLabel = getCloseoutLabel(job.closeout_state);
    const hasMatchingBadge = badges.some((badge) => badge.label === closeoutLabel);

    if (!hasMatchingBadge) {
      badges.push({
        label: closeoutLabel,
        className: getCloseoutBadgeClass(job.closeout_state),
      });
    }
  }

  return badges;
}

export function getCustomerJobFocusTitle(focus: CustomerJobFocus) {
  switch (focus) {
    case "open":
      return "Open Jobs";
    case "awaiting_material":
      return "Awaiting Material";
    case "closeout":
      return "Closeout Needed";
    case "completed":
      return "Completed Jobs";
    default:
      return "All Jobs";
  }
}

export function getCustomerJobFocusHelper(focus: CustomerJobFocus) {
  switch (focus) {
    case "open":
      return "Current and upcoming work for this customer.";
    case "awaiting_material":
      return "Jobs that cannot move forward until material is received.";
    case "closeout":
      return "Jobs that still need customer contact, waiver, or closeout follow-through.";
    case "completed":
      return "Closed, cancelled, or fully closed-out work.";
    default:
      return "Every job connected to this customer.";
  }
}

export function getCustomerInvoiceFocusTitle(focus: CustomerInvoiceFocus) {
  switch (focus) {
    case "open":
      return "Open Invoices";
    case "overdue":
      return "Overdue Invoices";
    case "paid":
      return "Paid / $0 Invoices";
    case "credit":
      return "Credit Records";
    default:
      return "Invoice Activity";
  }
}

export function getCustomerAccountSignalDotClass(status: CustomerAccountSignalStatus) {
  switch (status) {
    case "ready":
      return "bg-slate-500";
    case "warning":
      return "bg-slate-500";
    case "blocked":
    default:
      return "bg-red-500";
  }
}

export function getCustomerAccountSummaryClass(summary: string) {
  if (summary === "Clear") return "bg-slate-50 text-slate-700";
  if (summary.includes("required item")) return "bg-red-50 text-red-700";
  return "bg-slate-50 text-slate-700";
}

export function getCustomerAccountSignalSummary(signals: CustomerAccountSignal[]) {
  const blockerCount = signals.filter((item) => item.status === "blocked").length;
  const warningCount = signals.filter((item) => item.status === "warning").length;

  if (blockerCount > 0) {
    return `${blockerCount} required item${blockerCount === 1 ? "" : "s"}`;
  }

  if (warningCount > 0) {
    return `${warningCount} review item${warningCount === 1 ? "" : "s"}`;
  }

  return "Clear";
}

export function getCustomerInvoiceSourceClass(source: string) {
  if (source === "Preserved Snapshot") {
    return "border-[#cfd8e6] bg-[#f2f6fb] text-[#2f557f]";
  }

  if (source === "Mixed") {
    return "border-[#e3c47c] bg-[#fff8e6] text-[#8a6415]";
  }

  return "border-slate-200 bg-slate-50 text-slate-700";
}

export function getCustomerInvoiceSourceDisplayLabel(invoice: InvoiceRow) {
  const sourceLabel = getInvoiceSourceLabel([invoice]);
  return {
    className: getCustomerInvoiceSourceClass(sourceLabel),
    label: sourceLabel === "Invoice" ? "Invoice record" : sourceLabel,
    source: sourceLabel,
  };
}

export function resolveCustomerJobInstallerName(job: CustomerDetailWorkOrderJob) {
  if (!job.installers) return "--";
  if (Array.isArray(job.installers)) {
    return cleanDisplayValue(job.installers[0]?.name) || "--";
  }
  return cleanDisplayValue(job.installers.name) || "--";
}

export function getCustomerWorkOrderStatus(
  job: CustomerDetailWorkOrderJob,
  po?: CustomerDetailJobPo | null
) {
  if (po?.closed_out_at || job.closed_out_at || job.closeout_state === CLOSEOUT_STATE.CLOSED_OUT) {
    return "Completed";
  }

  if (po?.dispatched_at || job.dispatched_at) return "Dispatched";
  if (po?.packet_printed_at || job.packet_printed_at) return "Packet Ready";
  if (po?.schedule_date || job.install_date) return "Scheduled";

  return cleanDisplayValue(po?.status) || job.derivedStatus || deriveJobStatus(job) || "--";
}

export function getCustomerWorkOrderStatusClass(status: string) {
  const normalized = status.toLowerCase();
  if (normalized.includes("complete") || normalized.includes("ready")) {
    return "border-[#bdd7c8] bg-[#f0f7f3] text-[#285640]";
  }
  if (normalized.includes("schedule") || normalized.includes("dispatch")) {
    return "border-[#b7cdf8] bg-[#eef5ff] text-[#244e8a]";
  }
  if (normalized.includes("hold") || normalized.includes("pending")) {
    return "border-[#e7cf95] bg-[#fff8e5] text-[#6f4f14]";
  }
  return getStatusBadgeClass(status);
}

export function getCustomerWorkOrderRows(job: CustomerDetailWorkOrderJob): CustomerWorkOrderRow[] {
  const lineItems = job.line_items ?? [];
  const activePos = [...(job.job_pos ?? [])]
    .filter((po) => cleanDisplayValue(po.status).toLowerCase() !== "cancelled")
    .filter((po) => !isEmptyDraftCustomerPo(po, lineItems))
    .sort((left, right) => {
      const leftRoute = left.route_order ?? 999999;
      const rightRoute = right.route_order ?? 999999;
      if (leftRoute !== rightRoute) return leftRoute - rightRoute;
      return cleanDisplayValue(left.po_number).localeCompare(cleanDisplayValue(right.po_number));
    });

  if (activePos.length === 0) {
    return [
      {
        id: `${job.id}-needs-po-setup`,
        installerLabel: resolveCustomerJobInstallerName(job),
        materialLabel: "Create PO/work order rows",
        needsPoSetup: true,
        openHref: `/jobs/${job.id}?tab=workorders`,
        poNumber: "Needs PO",
        quantityLabel: "Review",
        scheduleLabel: "--",
        statusClassName: "border-[#e7cf95] bg-[#fff8e5] text-[#6f4f14]",
        statusLabel: "Needs PO setup",
      },
    ];
  }

  return activePos.map((po) => {
    const scopedLineItems = lineItems.filter((line) => line.job_po_id === po.id);
    const scopedJob: CustomerDetailWorkOrderJob = {
      ...job,
      material_type: cleanDisplayValue(po.material_label) || cleanDisplayValue(po.material_type) || job.material_type,
      quantity: null,
      unit: null,
      line_items: scopedLineItems,
    };
    const statusLabel = getCustomerWorkOrderStatus(job, po);
    const materialSummary = getOperationalMaterialSummary(scopedJob);
    const materialLabel =
      materialSummary !== "--"
        ? materialSummary
        : cleanDisplayValue(po.material_label) || cleanDisplayValue(po.material_type) || "--";

    return {
      id: po.id,
      installerLabel: resolveCustomerJobInstallerName(job),
      materialLabel,
      openHref: `/jobs/${job.id}?tab=workorders&po=${encodeURIComponent(
        cleanDisplayValue(po.po_number) || getOperationalWorkOrderNumber(scopedJob)
      )}`,
      poNumber: cleanDisplayValue(po.po_number) || getOperationalWorkOrderNumber(scopedJob),
      quantityLabel: formatOperationalQty(scopedJob),
      scheduleLabel: formatCustomerWorkOrderDate(po.schedule_date || job.install_date || job.completion_date),
      statusClassName: getCustomerWorkOrderStatusClass(statusLabel),
      statusLabel,
    };
  });
}

function isEmptyDraftCustomerPo(po: CustomerDetailJobPo, lineItems: JobLineItemRow[]) {
  const status = cleanDisplayValue(po.status).toLowerCase();
  const hasLines = lineItems.some((line) => line.job_po_id === po.id);

  return (
    !hasLines &&
    (!status || status === "draft") &&
    !cleanDisplayValue(po.installer_id) &&
    !cleanDisplayValue(po.schedule_date) &&
    !cleanDisplayValue(po.packet_printed_at) &&
    !cleanDisplayValue(po.dispatched_at) &&
    !cleanDisplayValue(po.closed_out_at)
  );
}
