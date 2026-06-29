import {
  JOB_STATUS,
  cleanDisplayValue,
  formatJobNumber,
  getJobPhaseLabel,
  matchesJobWorkspaceView,
} from "@/lib/job-workflow";
import { JOB_WORKSPACE_VIEWS, type JobWorkspaceView } from "@/lib/job-views";
import { getDefaultUnitForMaterial, isLaborLineItem, normalizeMaterialUnit } from "@/lib/job-material-lines";
import {
  type JobLineItemRow,
  type JobScheduleEntryRow,
  type OperationalJobRecord,
  type OperationalRelatedRow,
  formatOperationalQty,
  getOperationalArrivalWindow,
  getOperationalInstallerId,
  getOperationalInstallerName,
  getOperationalMaterialSummary,
  getOperationalRelatedAddress,
  getOperationalRelatedCityState,
  getOperationalRelatedId,
  getOperationalRelatedName,
  getOperationalRelatedPhone,
  getOperationalRelatedPrimaryContactName,
  getOperationalSummaryDate,
  getOperationalWorkOrderNumber,
  getScheduleEntryPoNumber,
} from "@/lib/operational-workspace";
export type JobRow = OperationalJobRecord & {
  id: string;
  job_number: number | null;
  job_type: string | null;
  material_type: string | null;
  quantity: number | null;
  unit: string | null;
  install_date: string | null;
  final_install_date: string | null;
  arrival_window: string | null;
  install_address: string | null;
  customer_not_ready_until: string | null;
  status: string | null;
  job_phase: string | null;
  material_location: string | null;
  dispatch_state: string | null;
  packet_printed_at: string | null;
  dispatched_at: string | null;
  closeout_state: string | null;
  installer_id: string | null;
  material_received: boolean | null;
  closed_out_at: string | null;
  completion_date?: string | null;
  completion_no_waiver_reason?: string | null;
  completion_spoke_to_customer?: boolean | null;
  completion_waiver_signed?: boolean | null;
  customers?: OperationalRelatedRow;
  installers?: OperationalRelatedRow;
  schedule_entries?: JobScheduleEntryRow[] | null;
  line_items?: JobLineItemRow[] | null;
};

export type JobDocumentRow = {
  id: string;
  job_id: string;
  file_path: string;
};

export type JobWorkspaceRow = JobRow & {
  derivedStatus: string;
  derivedPhase: string;
};
export type InstallerOption = {
  id: string;
  name: string | null;
  company?: string | null;
};
export type JobQuickAction = "install_date" | "installer" | "arrival_window" | "quantity";
export type JobSortKey = "workOrder" | "customer" | "installer" | "schedule" | "material" | "next";
export type JobSortDirection = "asc" | "desc";
export type JobSortState = {
  key: JobSortKey;
  direction: JobSortDirection;
};
export type JobSearchSuggestion = {
  value: string;
  category: string;
  detail: string;
};
export type JobWorkspaceViewCount = (typeof JOB_WORKSPACE_VIEWS)[number] & {
  count: number;
};
export type JobWorkspaceSummaryCounts = {
  openJobsCount: number;
  scheduledJobsCount: number;
  closeoutJobsCount: number;
  closedJobsCount: number;
};
export type CustomerContactRow = {
  customer_id: string | null;
  full_name: string | null;
  is_primary?: boolean | null;
  created_at?: string | null;
};

export const JOB_SEARCH_SUGGESTION_LIMIT = 12;
export const QUICK_QUANTITY_UNIT_OPTIONS = ["SF", "SYD", "LF", "EA", "HR"];
export const DEFAULT_JOB_SORT: JobSortState = { key: "workOrder", direction: "desc" };
const ALWAYS_VISIBLE_JOB_WORK_QUEUES: JobWorkspaceView[] = [
  "open",
  "awaiting-material",
  "closeout",
];
export const JOB_SORT_LABELS: Record<JobSortKey, string> = {
  workOrder: "Work Order",
  customer: "Customer",
  installer: "Installer",
  schedule: "Schedule",
  material: "Material",
  next: "Next",
};

export function formatDateLabel(value: string | null | undefined) {
  if (!value) return "--";
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function getJobCustomerId(job: JobRow | JobWorkspaceRow) {
  const customer = Array.isArray(job.customers) ? job.customers[0] ?? null : job.customers ?? null;
  return customer?.id ?? "";
}

export function buildPrimaryContactMap(contacts: CustomerContactRow[]) {
  const map = new Map<string, string>();

  contacts.forEach((contact) => {
    const customerId = cleanDisplayValue(contact.customer_id);
    const contactName = cleanDisplayValue(contact.full_name);
    if (!customerId || !contactName || map.has(customerId)) return;
    map.set(customerId, contactName);
  });

  return map;
}

export function applyPrimaryContactsToJobs(
  jobs: JobRow[],
  primaryContactByCustomerId: Map<string, string>
) {
  if (primaryContactByCustomerId.size === 0) return jobs;

  return jobs.map((job) => {
    const customerId = getOperationalRelatedId(job.customers);
    const primaryContactName = customerId ? primaryContactByCustomerId.get(customerId) : "";
    if (!primaryContactName || !job.customers) return job;

    if (Array.isArray(job.customers)) {
      return {
        ...job,
        customers: job.customers.map((customer) => ({
          ...customer,
          primary_contact_name: primaryContactName,
        })),
      };
    }

    return {
      ...job,
      customers: {
        ...job.customers,
        primary_contact_name: primaryContactName,
      },
    };
  });
}

export function getJobLocation(job: JobRow | JobWorkspaceRow) {
  const installAddress = cleanDisplayValue(job.install_address);
  if (installAddress) return installAddress;
  const customerAddress = getOperationalRelatedAddress(job.customers);
  if (customerAddress) return customerAddress;
  return getOperationalRelatedCityState(job.customers);
}

export function getJobPrimaryLineItem(job: JobRow | JobWorkspaceRow) {
  const items = job.line_items ?? [];
  const materialItems = items.filter((item) => !isLaborLineItem(item));
  return materialItems.find((item) => item.is_primary) ?? materialItems[0] ?? null;
}

export function getJobQuantityDraft(job: JobRow | JobWorkspaceRow) {
  const primaryLine = getJobPrimaryLineItem(job);
  const quantity = primaryLine?.quantity ?? job.quantity;
  if (quantity === null || quantity === undefined) return "";
  return String(quantity);
}

export function getJobUnitDraft(job: JobRow | JobWorkspaceRow) {
  const primaryLine = getJobPrimaryLineItem(job);
  return (
    normalizeMaterialUnit(primaryLine?.unit || job.unit) ||
    getDefaultUnitForMaterial(primaryLine?.material_type || job.material_type)
  );
}

export function getJobSearchFields(job: JobWorkspaceRow) {
  const jobNumber = job.job_number ? formatJobNumber(job.job_number) : "";
  const workOrderNumber = getOperationalWorkOrderNumber(job, getOperationalSummaryDate(job));
  const schedulePoNumbers = Array.from(
    new Set((job.schedule_entries ?? []).map(getScheduleEntryPoNumber).filter(Boolean))
  );

  return [
    workOrderNumber,
    ...schedulePoNumbers,
    jobNumber,
    jobNumber ? `#${jobNumber}` : "",
    jobNumber ? `Job #${jobNumber}` : "",
    getOperationalRelatedName(job.customers),
    getOperationalRelatedPrimaryContactName(job.customers),
    getOperationalRelatedPhone(job.customers),
    getJobLocation(job),
    job.job_type ?? "",
    getOperationalMaterialSummary(job),
    job.derivedStatus,
    getJobPhaseLabel(job.derivedPhase),
    getOperationalInstallerName(job),
  ].filter((value): value is string => Boolean(value && value !== "--"));
}

export function getJobSuggestionDetail(job: JobWorkspaceRow) {
  return [
    getOperationalRelatedName(job.customers),
    getOperationalMaterialSummary(job),
    formatDateLabel(getOperationalSummaryDate(job)),
  ]
    .filter((value) => value && value !== "--")
    .join(" / ");
}

export function getJobSearchSuggestions({
  jobs,
  search,
  limit = JOB_SEARCH_SUGGESTION_LIMIT,
}: {
  jobs: JobWorkspaceRow[];
  search: string;
  limit?: number;
}): JobSearchSuggestion[] {
  const term = search.toLowerCase().trim();
  const suggestions = new Map<string, JobSearchSuggestion & { priority: number }>();

  function addSuggestion(
    value: string | null | undefined,
    category: string,
    job: JobWorkspaceRow,
    priority: number
  ) {
    const cleaned = cleanDisplayValue(value);
    if (!cleaned || cleaned === "--") return;

    const key = `${category}:${cleaned}`.toLowerCase();
    if (!suggestions.has(key)) {
      suggestions.set(key, {
        value: cleaned,
        category,
        detail: getJobSuggestionDetail(job),
        priority,
      });
    }
  }

  jobs.forEach((job) => {
    const jobNumber = job.job_number ? formatJobNumber(job.job_number) : "";
    const workOrderNumber = getOperationalWorkOrderNumber(job, getOperationalSummaryDate(job));
    const schedulePoNumbers = Array.from(
      new Set((job.schedule_entries ?? []).map(getScheduleEntryPoNumber).filter(Boolean))
    );
    if (jobNumber) {
      addSuggestion(workOrderNumber, "Work Order", job, 0);
      schedulePoNumbers.forEach((poNumber) => addSuggestion(poNumber, "Work Order", job, 0));
    }
    addSuggestion(getOperationalRelatedName(job.customers), "Customer", job, 1);
    addSuggestion(getOperationalRelatedPrimaryContactName(job.customers), "Contact", job, 2);
    addSuggestion(getOperationalRelatedPhone(job.customers), "Phone", job, 3);
    addSuggestion(getJobLocation(job), "Location", job, 4);
    addSuggestion(getOperationalInstallerName(job), "Installer", job, 5);
    addSuggestion(getOperationalMaterialSummary(job), "Material", job, 6);
    addSuggestion(job.derivedStatus, "Status", job, 7);
  });

  return Array.from(suggestions.values())
    .filter((suggestion) => {
      if (!term) return true;
      return `${suggestion.value} ${suggestion.category} ${suggestion.detail}`.toLowerCase().includes(term);
    })
    .sort((left, right) => {
      const leftValue = left.value.toLowerCase();
      const rightValue = right.value.toLowerCase();
      const leftStarts = term && leftValue.startsWith(term) ? 0 : 1;
      const rightStarts = term && rightValue.startsWith(term) ? 0 : 1;
      return leftStarts - rightStarts || left.priority - right.priority || left.value.localeCompare(right.value);
    })
    .slice(0, limit)
    .map(({ value, category, detail }) => ({ value, category, detail }));
}

export function getJobsMatchingWorkspaceView({
  jobs,
  view,
}: {
  jobs: JobWorkspaceRow[];
  view: JobWorkspaceView;
}) {
  return jobs.filter((job) => matchesJobWorkspaceView(job, view));
}

export function getJobsMatchingSearchControls({
  jobs,
  selectedCustomerId,
  statusFilter,
}: {
  jobs: JobWorkspaceRow[];
  selectedCustomerId: string;
  statusFilter: string;
}) {
  return jobs.filter((job) => {
    const matchesCustomer = !selectedCustomerId || getJobCustomerId(job) === selectedCustomerId;
    if (!matchesCustomer) return false;

    return statusFilter === "all" || job.derivedStatus === statusFilter;
  });
}

export function getJobsMatchingSearchTerm({
  jobs,
  search,
}: {
  jobs: JobWorkspaceRow[];
  search: string;
}) {
  const normalizedSearch = search.toLowerCase().trim();
  if (!normalizedSearch) return jobs;

  return jobs.filter((job) =>
    getJobSearchFields(job).some((field) => field.toLowerCase().includes(normalizedSearch))
  );
}

export function sortJobWorkspaceRows({
  jobs,
  sort,
}: {
  jobs: JobWorkspaceRow[];
  sort: JobSortState;
}) {
  return jobs
    .map((job, index) => ({ job, index }))
    .sort((left, right) => {
      const leftValue = getJobSortValue(left.job, sort.key);
      const rightValue = getJobSortValue(right.job, sort.key);
      const result = compareJobSortValues(leftValue, rightValue);

      if (result !== 0) {
        return sort.direction === "asc" ? result : -result;
      }

      return left.index - right.index;
    })
    .map(({ job }) => job);
}

export function getJobQueueCountSource({
  jobs,
  search,
  selectedCustomerId,
  statusFilter,
}: {
  jobs: JobWorkspaceRow[];
  search: string;
  selectedCustomerId: string;
  statusFilter: string;
}) {
  const filteredByControls = getJobsMatchingSearchControls({
    jobs,
    selectedCustomerId,
    statusFilter,
  });

  if (!search.toLowerCase().trim() && !selectedCustomerId && statusFilter === "all") {
    return jobs;
  }

  return getJobsMatchingSearchTerm({
    jobs: filteredByControls,
    search,
  });
}

export function getJobWorkspaceViewCounts(jobs: JobWorkspaceRow[]): JobWorkspaceViewCount[] {
  return JOB_WORKSPACE_VIEWS.map((view) => ({
    ...view,
    count: jobs.filter((job) => matchesJobWorkspaceView(job, view.id)).length,
  }));
}

export function getJobWorkspaceQueueGroups({
  currentView,
  viewCounts,
}: {
  currentView: JobWorkspaceView;
  viewCounts: JobWorkspaceViewCount[];
}) {
  return {
    workQueueCounts: viewCounts.filter((view) => {
      if (view.id === "all" || view.id === "closed") return false;
      return (
        view.count > 0 ||
        view.id === currentView ||
        ALWAYS_VISIBLE_JOB_WORK_QUEUES.includes(view.id)
      );
    }),
    historyQueueCounts: viewCounts.filter((view) => view.id === "all" || view.id === "closed"),
  };
}

export function getJobWorkspaceSummaryCounts(jobs: JobWorkspaceRow[]): JobWorkspaceSummaryCounts {
  return {
    openJobsCount: jobs.filter((job) => matchesJobWorkspaceView(job, "open")).length,
    scheduledJobsCount: jobs.filter((job) => job.derivedStatus === JOB_STATUS.SCHEDULED).length,
    closeoutJobsCount: jobs.filter((job) => matchesJobWorkspaceView(job, "closeout")).length,
    closedJobsCount: jobs.filter((job) => matchesJobWorkspaceView(job, "closed")).length,
  };
}

export function getTodayDateString(today = new Date()) {
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getJobsScheduledOnDate(jobs: JobWorkspaceRow[], dateString: string, limit = 4) {
  return jobs
    .filter((job) => getOperationalSummaryDate(job) === dateString)
    .slice(0, limit);
}

export function getJobStatusChipClass(status: string | null | undefined) {
  switch (status) {
    case JOB_STATUS.AWAITING_MATERIAL:
      return "border-[#e0b064] bg-[#fff8ea] text-[#6c4a18]";
    case JOB_STATUS.CUSTOMER_TO_CALL:
      return "border-[#a8c0c2] bg-[#f0f7f7] text-[#254f55]";
    case JOB_STATUS.CUSTOMER_NOT_READY:
      return "border-[#d6c8b2] bg-[#faf6ef] text-[#604a31]";
    case JOB_STATUS.COMPLETE:
      return "border-[#bdd7c8] bg-[#f0f7f3] text-[#285640]";
    case JOB_STATUS.CANCELLED:
      return "border-[var(--line-soft)] bg-[var(--panel-alt)] text-[var(--ink-muted)]";
    default:
      return "border-[var(--line-soft)] bg-[var(--panel-alt)] text-[var(--ink-soft)]";
  }
}

export function getJobNextActionLabel(job: JobWorkspaceRow) {
  const customerId = getJobCustomerId(job);
  const customerPhone = getOperationalRelatedPhone(job.customers);
  const materialSummary = getOperationalMaterialSummary(job);
  const materialReady = Boolean(cleanDisplayValue(materialSummary)) && materialSummary !== "--";
  const qtyLabel = formatOperationalQty(job);
  const summaryDate = getOperationalSummaryDate(job);
  const arrivalWindow = getOperationalArrivalWindow(job);
  const isOpenJob = matchesJobWorkspaceView(job, "open");

  if (isOpenJob && !materialReady) return "Add material line";
  if (isOpenJob && matchesJobWorkspaceView(job, "awaiting-material")) return "Receive material";
  if (isOpenJob && !summaryDate) return "Set date";
  if (isOpenJob && !getOperationalInstallerId(job)) return "Assign installer";
  if (isOpenJob && summaryDate && !arrivalWindow) return "Set arrival";
  if (isOpenJob && qtyLabel === "--") return "Add quantity";
  if (isOpenJob && customerPhone === "--" && customerId) return "Add phone";
  if (matchesJobWorkspaceView(job, "closeout")) return "Closeout";

  return "No blockers";
}

export function getJobSortValue(job: JobWorkspaceRow, key: JobSortKey) {
  const summaryDate = getOperationalSummaryDate(job);

  switch (key) {
    case "workOrder":
      return getOperationalWorkOrderNumber(job, summaryDate);
    case "customer":
      return getOperationalRelatedName(job.customers);
    case "installer":
      return getOperationalInstallerName(job);
    case "schedule":
      return summaryDate || "9999-12-31";
    case "material":
      return `${formatOperationalQty(job)} ${getOperationalMaterialSummary(job)}`;
    case "next":
      return getJobNextActionLabel(job);
  }
}

export function compareJobSortValues(left: string, right: string) {
  return left.localeCompare(right, undefined, {
    numeric: true,
    sensitivity: "base",
  });
}
