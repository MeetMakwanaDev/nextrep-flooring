import type { ReactNode } from "react";
import {
  getCustomerDuplicateMatches,
  type CustomerDuplicateCandidate,
  type CustomerDuplicateMatch,
} from "@/lib/customer-duplicates";
import {
  buildPrimaryCustomerAddressPayload,
  buildPrimaryCustomerContactPayload,
  type PrimaryCustomerAddressPayload,
  type PrimaryCustomerContactPayload,
} from "@/lib/customer-profile-model";
import { getDisplayPhone, getOptionalEmailError, getOptionalPhoneError } from "@/lib/contact-fields";
import { formatMoney } from "@/lib/optional-data";
import type { RateBookLineCatalogItem } from "@/lib/rate-book-line-catalog";
import {
  buildQuoteLineCatalogNotes,
  getQuoteLineCatalogItem,
  parseQuoteLineCatalogNotes,
} from "@/lib/quote-line-catalog";
import { createQuoteWorkGroupId, isQuoteWorkGroupUuid } from "@/lib/sales-quote-work-groups";
import {
  formatLaborPoNumber,
  getLaborPoMaterialLabel,
  getLaborPoMaterialForLine,
  getLaborPoType,
  type JobPoCandidate,
} from "@/lib/job-po";
import { JOB_STATUS } from "@/lib/job-workflow";
import {
  SALES_LEAD_STATUSES,
  SALES_QUOTE_UNITS,
  type SalesActivityType,
  type SalesAppointment,
  type SalesAppointmentType,
  type SalesLead,
  type SalesLeadActivity,
  type SalesLeadDocument,
  type SalesLeadStatus,
  type SalesPriceRule,
  type SalespersonProfile,
  type SalesQuoteLine,
  type SalesQuoteTaxMode,
  type SalesQuoteUnit,
} from "@/lib/sales-workspace";

export type CustomerJobSummary = {
  id: string;
  customer_id: string | null;
  job_number: number | null;
  status: string | null;
  created_at: string | null;
};
export type QuoteLineFilter = "all" | "review";
export type SalesLeadWorkspace = "details" | "pipeline" | "documents" | "touchpoints" | "handoff";
export type SalesWorkspaceRouteState = SalesLeadWorkspace | "quote";
export type LeadIntakeMode = "lead" | "quote";
export type SalesPipelineFilter =
  | "all"
  | "open"
  | "quote_ready_group"
  | "customer_no_job"
  | "quote_review"
  | "document_gap"
  | "follow_up"
  | SalesLeadStatus;
export type QuoteAmountField = "minimum" | "sell" | "commission";
export const SALES_QUOTE_TAX_MODES: Array<{ value: SalesQuoteTaxMode; label: string; detail: string }> = [
  { value: "none", label: "No tax", detail: "No sales tax line on this quote." },
  { value: "add", label: "Add tax", detail: "Tax is added to the quote subtotal." },
  { value: "included", label: "Tax included", detail: "Total already includes applicable sales tax." },
];
export const SALES_QUOTE_TAX_RATE_PRESETS = [
  { key: "ct", label: "CT", rate: 6.35 },
  { key: "ma", label: "MA", rate: 6.25 },
] as const;
export type QuoteWorkspaceTab =
  | "overview"
  | "customer"
  | "scope"
  | "materials"
  | "labor"
  | "pricing"
  | "notes"
  | "documents"
  | "approval"
  | "handoff"
  | "history";
export type VisibleQuoteWorkspaceTab = Exclude<QuoteWorkspaceTab, "labor" | "notes">;
export type QuoteProductSource =
  | "unknown"
  | "customer_supplied"
  | "selected_at_measure"
  | "needs_samples_follow_up";
export type QuoteLineKind = "material" | "labor";
export type QuotePaddingMode =
  | "not_applicable"
  | "supply_install"
  | "customer_supplied"
  | "existing_no_pad";
export type SalesQuoteCatalogLineInput = RateBookLineCatalogItem & {
  pickerNotes?: string;
  pickerQuantity?: string;
};
export type SalesQuoteCatalogLineInsertRow = {
  lead_id: string;
  quote_work_group_id: string;
  material_type: string;
  product_name: string;
  scope: string;
  quantity: number | null;
  unit: SalesQuoteUnit;
  minimum_sell: null;
  sell_price: null;
  commission_amount: null;
  needs_review: boolean;
  notes: string | null;
};
export type QuoteWorkGroup = {
  key: string;
  label: string;
  material: string;
  poSequence: number;
  quoteWorkGroupId: string | null;
  laborLines: SalesQuoteLine[];
  materialLines: SalesQuoteLine[];
};
export type MaterialQuoteWorkGroupOptionModel = {
  detail: string;
  key: string;
  label: string;
  materialType: string;
  quoteWorkGroupId: string | null;
  quantity: string;
  scope: string;
  unit: SalesQuoteUnit;
  workOrderLabel: string;
};
export type MaterialQuoteWorkGroupApplyDraft = {
  materialType: string | null;
  quantity: string | null;
  scope: string | null;
  unit: SalesQuoteUnit | null;
  workGroupKey: string;
};
export type MaterialQuoteWorkGroupIdentityModel = {
  groupLineIds: string[];
  needsPersistence: boolean;
  quoteWorkGroupId: string;
};
export type PipelineSignalTone = "ready" | "review" | "warning" | "info";
export type PipelineSignal = { label: string; tone: PipelineSignalTone };
export type PipelineRepairAction = "contact" | "address" | "quote" | "product" | "documents" | "appointment" | "job";
export type PipelineSignalNextAction = {
  title: string;
  detail: string;
  buttonLabel: string;
};
export type SalesLeadPipelineHealth = {
  quoteReviewCount: number;
  quoteLineCount: number;
  quoteTotal: number;
  quoteExpirationLabel: string;
  quoteExpirationDaysUntil: number | null;
  quoteExpirationState: "none" | "active" | "expiring" | "expired";
  packetDocumentCount: number;
  hasPacketFloorPlan: boolean;
  documentGap: boolean;
  overdueAppointmentCount: number;
  followUpNeeded: boolean;
  waitingOnJob: boolean;
  nextAppointmentLabel: string;
  signals: PipelineSignal[];
};

export type SalesWorkspaceDeepLinkTarget = {
  quoteLineFilter: QuoteLineFilter;
  targetId: string;
  workspace: SalesWorkspaceRouteState | null;
};

export const QUOTE_WORKSPACE_TABS: Array<{ id: VisibleQuoteWorkspaceTab; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "customer", label: "Customer" },
  { id: "scope", label: "Work Scope" },
  { id: "materials", label: "Materials" },
  { id: "pricing", label: "Pricing" },
  { id: "documents", label: "Documents" },
  { id: "approval", label: "Approval" },
  { id: "handoff", label: "Handoff" },
  { id: "history", label: "History" },
];

export function getSalesWorkspaceDeepLinkTarget({
  focus,
  workspace,
}: {
  focus: string | null;
  workspace: string | null;
}): SalesWorkspaceDeepLinkTarget {
  const nextWorkspace: SalesWorkspaceRouteState | null =
    workspace === "quote" || focus === "quote"
      ? "quote"
      : workspace === "details" || focus === "details"
        ? "details"
        : workspace === "pipeline"
          ? "pipeline"
          : workspace === "documents" || focus === "documents"
            ? "documents"
            : workspace === "touchpoints" || focus === "appointment"
              ? "touchpoints"
              : workspace === "handoff" || focus === "handoff"
                ? "handoff"
                : null;

  const targetId =
    nextWorkspace === "documents"
      ? "sales-lead-documents"
      : nextWorkspace === "handoff"
        ? "sales-customer-handoff"
        : nextWorkspace === "touchpoints"
          ? "sales-appointments"
          : nextWorkspace === "details"
            ? "sales-lead-details"
            : nextWorkspace === "pipeline"
              ? "sales-conversion-readiness"
              : nextWorkspace === "quote"
                ? "sales-quote-lines"
                : "sales-quote-workspace";

  return {
    quoteLineFilter: focus === "quote" ? "review" : "all",
    targetId,
    workspace: nextWorkspace,
  };
}

export function buildSalesWorkspacePath({
  currentSearch,
  leadId,
  workspace,
}: {
  currentSearch: string;
  leadId?: string | null;
  workspace: SalesWorkspaceRouteState | null;
}) {
  const params = new URLSearchParams(currentSearch);
  params.delete("newLead");
  params.delete("newQuote");

  if (leadId) params.set("leadId", leadId);
  if (leadId === null) params.delete("leadId");

  if (workspace) {
    params.set("workspace", workspace);
    params.delete("focus");
  } else {
    params.delete("workspace");
  }

  const query = params.toString();
  return query ? `/sales?${query}` : "/sales";
}

export function buildSalesPipelineFilterPath({
  clearLeadSelection = true,
  currentSearch,
  filter,
}: {
  clearLeadSelection?: boolean;
  currentSearch: string;
  filter: SalesPipelineFilter;
}) {
  const params = new URLSearchParams(currentSearch);
  params.delete("newLead");
  params.delete("newQuote");

  if (clearLeadSelection) {
    params.delete("leadId");
    params.delete("workspace");
    params.delete("focus");
  }

  if (filter === "open") {
    params.delete("filter");
  } else {
    params.set("filter", filter);
  }

  const query = params.toString();
  return query ? `/sales?${query}` : "/sales";
}

export function buildSalesIntakeClearedPath(currentSearch: string) {
  const params = new URLSearchParams(currentSearch);
  const hadIntakeFlag = params.has("newLead") || params.has("newQuote");
  params.delete("newLead");
  params.delete("newQuote");

  const query = params.toString();
  return {
    hadIntakeFlag,
    path: query ? `/sales?${query}` : "/sales",
  };
}

export {
  getQuoteHandoffPreviewItems,
  getQuoteReadinessItems,
  getQuoteStatusTimelineSteps,
  getSelectedQuoteWorkspaceModel,
  type SelectedQuoteNextActionKey,
  type SelectedQuoteWorkspaceModel,
} from "@/lib/sales-quote-workspace-model";
export type QuoteDraftDiscardIntent = {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
};
export type RecentLeadStatusChange = {
  leadId: string;
  leadName: string;
  previousStatus: SalesLeadStatus;
  nextStatus: SalesLeadStatus;
};
export type QuoteLineEditOptions = {
  force?: boolean;
  focusAmount?: QuoteAmountField;
  openEditorModal?: boolean;
};
export type QuoteLineEditDraft = {
  catalogKey: string;
  commission: string;
  hasAmount: boolean;
  kind: QuoteLineKind;
  materialType: string;
  minimumSell: string;
  needsReview: boolean;
  notes: string;
  paddingDetails: string;
  paddingMode: QuotePaddingMode;
  productName: string;
  productSource: QuoteProductSource;
  quantity: string;
  sellPrice: string;
  scope: string;
  unit: SalesQuoteUnit;
  workGroupKey: string;
};
export type QuoteCatalogItemDraft = {
  catalogKey: string;
  kind: QuoteLineKind;
  materialType: string;
  notes: string;
  productName: string;
  scope: string;
  shouldResetPadding: boolean;
  unit: SalesQuoteUnit | null;
  workGroupKey: string;
};
export type QuoteLineResetDraft = Omit<QuoteLineEditDraft, "unit"> & {
  editingQuoteLineId: null;
};
export type QuoteLineEditorOpenDraft = {
  catalogKey: string | null;
  kind: QuoteLineKind;
  materialType: string | null;
  materialWorkGroupKeyToApply: string | null;
  paddingDetails: string | null;
  paddingMode: QuotePaddingMode | null;
  productName: string | null;
  productSource: QuoteProductSource | null;
  quantity: string | null;
  unit: SalesQuoteUnit | null;
  workGroupKey: string | null;
};
export type QuoteMaterialChangeDraft = {
  catalogKey: string;
  kind: "material";
  materialType: string;
  paddingDetails: string | null;
  paddingMode: QuotePaddingMode | null;
  workGroupKey: string;
};
export type QuoteProductNameChangeDraft = {
  productName: string;
  productSource: QuoteProductSource | null;
  quantity: string | null;
  unit: SalesQuoteUnit | null;
};
export type QuotePaddingModeChangeDraft = {
  paddingDetails: string | null;
  paddingMode: QuotePaddingMode;
};
export type QuoteLineAmountToggleDraft = {
  commission: string | null;
  hasAmount: boolean;
  minimumSell: string | null;
  sellPrice: string | null;
};
export type QuoteAmountsClearDraft = {
  commission: string;
  message: string;
  minimumSell: string;
  needsReview: boolean;
  sellPrice: string;
};
export type PriceRuleEditDraft = {
  commissionRate: string;
  materialType: string;
  minimumRate: string;
  notes: string;
  productName: string;
  suggestedRate: string;
  unit: SalesQuoteUnit;
};
export type PriceRuleResetDraft = PriceRuleEditDraft & {
  editingPriceRuleId: null;
};
export type PriceRuleAmountsClearDraft = {
  commissionRate: string;
  message: string;
  minimumRate: string;
  suggestedRate: string;
};
export type PriceRuleMinimumCopyModel =
  | { error: string; message: null; suggestedRate: null }
  | { error: null; message: string; suggestedRate: string };
export type PriceRuleSavePayload = {
  commission_rate: number | null;
  effective_end: null;
  is_active: true;
  material_type: string;
  minimum_rate: number | null;
  notes: string | null;
  product_name: string | null;
  suggested_rate: number | null;
  unit: SalesQuoteUnit;
};
export type PriceRuleSaveModel =
  | { error: string; payload: null }
  | { error: null; payload: PriceRuleSavePayload };
export type PriceRuleSaveWritePayload = PriceRuleSavePayload & {
  effective_start?: string;
};
export type PriceRuleSavePersistenceModel = {
  isEditingPriceRule: boolean;
  payload: PriceRuleSaveWritePayload;
  priceRuleIdToUpdate: string | null;
  queryLabel: string;
  successMessage: string;
};
export type PriceRuleDeactivatePayload = {
  effective_end: string;
  is_active: false;
};
export type PriceRuleDeactivateResultModel = {
  payload: PriceRuleDeactivatePayload;
  shouldResetDraft: boolean;
  successMessage: string;
};
export type CommissionRateClosePayload = {
  effective_end: string;
  is_active: false;
};
export type CommissionRateInsertPayload = {
  commission_rate: number;
  notes: string | null;
  salesperson_email: string;
  salesperson_user_id: string;
};
export type CommissionRateSaveModel =
  | {
      closeActivePayload: null;
      error: string;
      insertPayload: null;
      successMessage: null;
    }
  | {
      closeActivePayload: CommissionRateClosePayload;
      error: null;
      insertPayload: CommissionRateInsertPayload;
      successMessage: string;
    };
export type AppointmentEditDraft = {
  appointmentType: SalesAppointmentType;
  notes: string;
  startsAt: string;
};
export type AppointmentResetDraft = AppointmentEditDraft & {
  editingAppointmentId: null;
};
export const SALES_SEARCH_SUGGESTION_LIMIT = 12;
export const SALES_LEAD_DOCUMENT_TYPES = [
  "Floor Plan",
  "Quote",
  "Customer Approval/Doc",
  "Other",
] as const;
export const SALES_PIPELINE_FILTER_OPTIONS: Array<{ value: SalesPipelineFilter; label: string }> = [
  { value: "all", label: "All active" },
  { value: "open", label: "Open leads" },
  { value: "quote_review", label: "Quote review" },
  { value: "quote_ready_group", label: "Quote ready" },
  { value: "follow_up", label: "Follow-up" },
  { value: "Approved", label: "Approved" },
  { value: "Lost", label: "Lost" },
];
export const QUOTE_VALID_DAYS = 30;
export const QUOTE_EXPIRING_SOON_DAYS = 3;
export type SalesLeadDocumentType = (typeof SALES_LEAD_DOCUMENT_TYPES)[number];
export type LeadDocumentUploadOptions = {
  documentType?: SalesLeadDocumentType;
  includeInPacket?: boolean;
};
export type SalesLeadDocumentInsertRow = {
  appointment_id: string | null;
  document_type: SalesLeadDocumentType;
  file_name: string;
  file_path: string;
  include_on_work_order: boolean;
  lead_id: string;
};
export type SalesLeadDocumentUploadModel = {
  activity: { notes: string; summary: string; type: SalesActivityType };
  filePath: string;
  insertRow: SalesLeadDocumentInsertRow;
  successMessage: string;
};
export type SalesLeadDocumentPacketToggleModel = {
  activity: { notes: string; summary: string; type: SalesActivityType };
  patch: Pick<SalesLeadDocument, "include_on_work_order">;
  successMessage: string;
};
export type LeadDocumentRepairItem = {
  label: string;
  detail: string;
  tone: "blocked" | "warning" | "ready";
  actionLabel: string;
  disabled?: boolean;
  onAction: () => void;
};
export type SalesLeadDocumentGroups = {
  packetDocuments: SalesLeadDocument[];
  approvalDocuments: SalesLeadDocument[];
  floorPlanDocuments: SalesLeadDocument[];
  packetFloorPlanDocuments: SalesLeadDocument[];
  floorPlanPacketCandidate: SalesLeadDocument | null;
  packetDocumentCandidate: SalesLeadDocument | null;
};
export type QuoteLineAmountRepair = {
  label: string;
  detail: string;
  tone: "danger" | "warning";
  canUseMinimum: boolean;
};
export const PRODUCT_SOURCE_NOTE_PREFIX = "Product source:";
export const PADDING_NOTE_PREFIX = "Padding:";
export const QUOTE_WORK_TYPE_NOTE_PREFIX = "Quote work type:";
export const MATERIAL_ONLY_QUOTE_WORK_GROUP_KEY = "__material_only_sale__";
export const MATERIAL_ONLY_QUOTE_WORK_TYPE_LABEL = "Material-only sale";
export const CUSTOMER_APPROVAL_NOTE_MARKER = "Customer approval sign-off";
export const QUOTE_PRODUCT_SOURCE_OPTIONS: Array<{
  value: QuoteProductSource;
  label: string;
  detail: string;
  aliases?: string[];
}> = [
  {
    value: "unknown",
    label: "Material TBD",
    detail: "Source and product not chosen yet",
    aliases: ["TBD", "Undecided", "Not Sure", "Needs Product", "Open Product"],
  },
  {
    value: "needs_samples_follow_up",
    label: "Selection needed",
    detail: "Samples or product/color follow-up needed",
    aliases: [
      "Needs Samples",
      "Sample Follow-up",
      "Needs Product Follow-up",
      "Needs Selection",
      "Needs Product Selection",
      "Awaiting Selection",
      "Samples During Measure",
      "Bring Samples",
      "Measure Samples",
      "Samples at Measure",
      "Samples On Measure",
      "Samples Brought",
      "Separate Selection Visit",
      "Selection Visit",
      "Selection Appointment",
      "Product Selection Appointment",
      "Selection Appt",
    ],
  },
  {
    value: "selected_at_measure",
    label: "Next Step provides",
    detail: "Product/style/color selected and supplied by Next Step",
    aliases: ["Selected at Measure", "Chosen at Measure", "Picked at Measure", "Choose at Measure", "Decide at Measure"],
  },
  {
    value: "customer_supplied",
    label: "Customer provides",
    detail: "Owner-supplied material; Next Step installs only",
    aliases: [
      "Customer Supplied",
      "Customer Product",
      "Customer Provided",
      "Customer Has Product",
      "Customer Own Product",
      "Customer Material",
      "Customer Own Material",
      "Own Product",
      "Own Material",
      "Owner Supplied",
      "Homeowner Supplied",
      "Using Own Product",
    ],
  },
];
export const QUOTE_PADDING_OPTIONS: Array<{
  value: QuotePaddingMode;
  label: string;
  detail: string;
  aliases?: string[];
}> = [
  {
    value: "not_applicable",
    label: "Not applicable",
    detail: "No padding line needed",
    aliases: ["none", "n/a", "not needed"],
  },
  {
    value: "supply_install",
    label: "Supply & install padding",
    detail: "Next Step supplies and installs pad",
    aliases: ["supply padding", "install padding", "padding install", "pad install"],
  },
  {
    value: "customer_supplied",
    label: "Customer supplied padding",
    detail: "Customer provides the pad",
    aliases: ["customer supplied", "customer pad", "customer provided padding", "owner supplied"],
  },
  {
    value: "existing_no_pad",
    label: "Existing / no pad",
    detail: "Install over existing or no pad; warranty note applies",
    aliases: ["existing pad", "no pad", "over existing", "warranty void"],
  },
];

export function cleanDisplayValue(value: string | null | undefined) {
  const trimmed = (value || "").trim();
  if (!trimmed || trimmed.toLowerCase() === "edit") return "";
  return trimmed;
}

export function getSalesLeadDocumentGroups(documents: SalesLeadDocument[]): SalesLeadDocumentGroups {
  const floorPlanDocuments = documents.filter(
    (document) => cleanDisplayValue(document.document_type).toLowerCase() === "floor plan"
  );

  return {
    packetDocuments: documents.filter((document) => document.include_on_work_order),
    approvalDocuments: documents.filter(
      (document) => cleanDisplayValue(document.document_type).toLowerCase() === "customer approval/doc"
    ),
    floorPlanDocuments,
    packetFloorPlanDocuments: floorPlanDocuments.filter((document) => document.include_on_work_order),
    floorPlanPacketCandidate: floorPlanDocuments.find((document) => !document.include_on_work_order) ?? null,
    packetDocumentCandidate: documents.find((document) => !document.include_on_work_order) ?? null,
  };
}

export function getSelectedSalesLeadCollections({
  appointments,
  leadActivities,
  leadDocuments,
  quoteLines,
  selectedLead,
  selectedLeadId,
}: {
  appointments: SalesAppointment[];
  leadActivities: SalesLeadActivity[];
  leadDocuments: SalesLeadDocument[];
  quoteLines: SalesQuoteLine[];
  selectedLead: SalesLead | null | undefined;
  selectedLeadId: string | null;
}) {
  const selectedQuoteLines = quoteLines.filter((line) => line.lead_id === selectedLeadId);
  const selectedMaterialQuoteLines = selectedQuoteLines.filter((line) => !isLaborQuoteLineLike(line));
  const selectedLaborQuoteLines = selectedQuoteLines.filter(isLaborQuoteLineLike);
  const selectedLeadDocuments = leadDocuments.filter((document) => document.lead_id === selectedLeadId);

  return {
    selectedQuoteLines,
    selectedMaterialQuoteLines,
    selectedLaborQuoteLines,
    selectedQuoteWorkGroups: buildQuoteWorkGroups(selectedQuoteLines, selectedLead?.desired_material_type),
    sharedInstallQuoteQuantity: getSharedInstallQuoteQuantity(selectedLaborQuoteLines),
    selectedLeadAppointments: appointments.filter((appointment) => appointment.lead_id === selectedLeadId),
    selectedLeadActivities: getDedupedSalesLeadActivities({ leadActivities, selectedLeadId }),
    selectedLeadDocuments,
    selectedLeadDocumentGroups: getSalesLeadDocumentGroups(selectedLeadDocuments),
  };
}

export function getStructuredNoteValue(notes: string | null | undefined, label: string) {
  const normalizedLabel = label.toLowerCase();

  return (
    (notes || "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.toLowerCase().startsWith(normalizedLabel))
      ?.slice(label.length)
      .replace(/^[:#\s]+/, "")
      .trim() || ""
  );
}

export function hasLeadContact(lead: Pick<SalesLead, "phone" | "email">) {
  return Boolean(getDisplayPhone(lead.phone) || cleanDisplayValue(lead.email));
}

export function getCustomerIntakeDetail(customer: CustomerDuplicateCandidate) {
  return (
    [
      getDisplayPhone(customer.phone),
      cleanDisplayValue(customer.email),
      [cleanDisplayValue(customer.address), cleanDisplayValue(customer.city), cleanDisplayValue(customer.state)]
        .filter(Boolean)
        .join(", "),
    ]
      .filter(Boolean)
      .join(" / ") || "Existing customer"
  );
}

export function getCustomerIntakeSearchText(customer: CustomerDuplicateCandidate) {
  return [
    customer.name,
    customer.phone,
    customer.email,
    customer.address,
    customer.city,
    customer.state,
  ]
    .map((value) => cleanDisplayValue(value).toLowerCase())
    .filter(Boolean)
    .join(" ");
}

export function getQuoteProductSourceOption(source: QuoteProductSource) {
  return QUOTE_PRODUCT_SOURCE_OPTIONS.find((option) => option.value === source) ?? QUOTE_PRODUCT_SOURCE_OPTIONS[0];
}

export function getQuoteProductSourceDisplayText(
  source: QuoteProductSource,
  context: "internal" | "customer" = "internal"
) {
  switch (source) {
    case "selected_at_measure":
      return context === "customer" ? "Material provided by Next Step" : "Source: Next Step provides";
    case "customer_supplied":
      return context === "customer" ? "Customer-supplied material" : "Source: Customer provides";
    case "needs_samples_follow_up":
      return context === "customer" ? "Product selection pending" : "Product selection follow-up needed";
    case "unknown":
    default:
      return "";
  }
}

export function getQuoteProductSourceFromLabel(label: string) {
  const sourceLabel = cleanDisplayValue(label).toLowerCase();
  if (!sourceLabel) return "unknown" as QuoteProductSource;

  return (
    QUOTE_PRODUCT_SOURCE_OPTIONS.find((option) => {
      const labels = [option.label, ...(option.aliases ?? [])].map((value) => value.toLowerCase());
      return labels.includes(sourceLabel);
    })?.value ?? "unknown"
  );
}

export function getQuotePaddingOption(mode: QuotePaddingMode) {
  return QUOTE_PADDING_OPTIONS.find((option) => option.value === mode) ?? QUOTE_PADDING_OPTIONS[0];
}

export function getQuotePaddingModeFromLabel(label: string) {
  const paddingLabel = cleanDisplayValue(label).toLowerCase();
  if (!paddingLabel) return "not_applicable" as QuotePaddingMode;

  return (
    QUOTE_PADDING_OPTIONS.find((option) => {
      const labels = [option.label, ...(option.aliases ?? [])].map((value) => value.toLowerCase());
      return labels.includes(paddingLabel);
    })?.value ?? "not_applicable"
  );
}

export function isCarpetMaterial(value: string | null | undefined) {
  const material = cleanDisplayValue(value).toLowerCase();
  return material.includes("carpet") || material === "cpt";
}

export function parseQuoteLineNotesForProductSource(notes: string | null | undefined) {
  const catalogNotes = parseQuoteLineCatalogNotes(notes);
  const cleanNotes = cleanDisplayValue(catalogNotes.notes);
  const lines = cleanNotes.split(/\r?\n/);
  let productSource: QuoteProductSource = "unknown";
  let paddingMode: QuotePaddingMode = "not_applicable";
  let paddingDetails = "";
  let materialOnlySale = false;
  const remainingLines: string[] = [];

  lines.forEach((line) => {
    const cleaned = cleanDisplayValue(line);
    if (!cleaned) return;

    if (cleaned.toLowerCase().startsWith(PRODUCT_SOURCE_NOTE_PREFIX.toLowerCase())) {
      const sourceLabel = cleanDisplayValue(cleaned.slice(PRODUCT_SOURCE_NOTE_PREFIX.length));
      productSource = getQuoteProductSourceFromLabel(sourceLabel);
      return;
    }

    if (cleaned.toLowerCase().startsWith(PADDING_NOTE_PREFIX.toLowerCase())) {
      const paddingLabel = cleanDisplayValue(cleaned.slice(PADDING_NOTE_PREFIX.length));
      const [modeLabel, ...detailParts] = paddingLabel.split(" - ");
      paddingMode = getQuotePaddingModeFromLabel(modeLabel);
      paddingDetails = cleanDisplayValue(detailParts.join(" - "));
      return;
    }

    if (cleaned.toLowerCase().startsWith(QUOTE_WORK_TYPE_NOTE_PREFIX.toLowerCase())) {
      const workTypeLabel = cleanDisplayValue(cleaned.slice(QUOTE_WORK_TYPE_NOTE_PREFIX.length)).toLowerCase();
      materialOnlySale = workTypeLabel === MATERIAL_ONLY_QUOTE_WORK_TYPE_LABEL.toLowerCase();
      return;
    }

    remainingLines.push(cleaned);
  });

  return {
    catalogKey: catalogNotes.catalogKey,
    catalogLabel: catalogNotes.catalogLabel,
    productSource,
    paddingMode,
    paddingDetails,
    materialOnlySale,
    notes: remainingLines.join("\n").trim(),
  };
}

export function buildQuoteLineNotesWithProductSource(
  notes: string,
  productSource: QuoteProductSource,
  paddingMode: QuotePaddingMode = "not_applicable",
  paddingDetails = "",
  catalogItem: RateBookLineCatalogItem | null = null,
  materialOnlySale = false
) {
  const cleanNotes = cleanDisplayValue(notes);
  const cleanPaddingDetails = cleanDisplayValue(paddingDetails);
  const metadataLines = [];

  if (productSource !== "unknown") {
    metadataLines.push(`${PRODUCT_SOURCE_NOTE_PREFIX} ${getQuoteProductSourceOption(productSource).label}`);
  }

  if (paddingMode !== "not_applicable") {
    metadataLines.push(
      `${PADDING_NOTE_PREFIX} ${getQuotePaddingOption(paddingMode).label}${
        cleanPaddingDetails ? ` - ${cleanPaddingDetails}` : ""
      }`
    );
  }

  if (materialOnlySale) {
    metadataLines.push(`${QUOTE_WORK_TYPE_NOTE_PREFIX} ${MATERIAL_ONLY_QUOTE_WORK_TYPE_LABEL}`);
  }

  const quoteNotes = [...metadataLines, cleanNotes]
    .filter(Boolean)
    .join("\n");

  return buildQuoteLineCatalogNotes(quoteNotes, catalogItem);
}

export type LeadNotesPrefill = {
  leadName?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  materialType?: string;
  appointmentType?: SalesAppointmentType;
  appointmentStartsAt?: string;
};

export type LeadNotesPrefillModel = {
  draft: LeadNotesPrefill;
};

export type QuoteNotesPrefill = {
  materialType?: string;
  productName?: string;
  productSource?: QuoteProductSource;
  scope?: string;
  quantity?: string;
  unit?: SalesQuoteUnit;
  sellPrice?: string;
};

export type SalesQuoteNotesPrefillModel = {
  draft: {
    catalogKey?: string;
    lineKind?: QuoteLineKind;
    materialType?: string;
    productName?: string;
    productSource?: QuoteProductSource;
    quantity?: string;
    scope?: string;
    sellPrice?: string;
    unit?: SalesQuoteUnit;
  };
  filled: boolean;
  message: string;
};

export function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function getLabeledNoteValue(notes: string, labels: string[]) {
  const lines = notes
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (const label of labels) {
    const labelPattern = escapeRegExp(label);
    const matcher = new RegExp(`^${labelPattern}\\s*[:=-]\\s*(.+)$`, "i");
    const found = lines.find((line) => matcher.test(line));
    const value = found?.match(matcher)?.[1];
    if (value) return cleanDisplayValue(value);
  }

  return "";
}

export function getNotesPhone(notes: string) {
  const labeled =
    getLabeledNoteValue(notes, ["phone", "cell", "mobile", "customer phone", "contact phone"]) ||
    notes.match(/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/)?.[0] ||
    "";

  return cleanDisplayValue(labeled);
}

export function getNotesEmail(notes: string) {
  const labeled = getLabeledNoteValue(notes, ["email", "e-mail", "customer email", "contact email"]);
  return cleanDisplayValue(labeled || notes.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || "");
}

export function getNotesAddress(notes: string) {
  const labeled = getLabeledNoteValue(notes, ["address", "job address", "site address", "measure address"]);
  if (labeled) return labeled;

  const streetLine = notes
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => /^\d+\s+.+\b(st|street|ave|avenue|rd|road|dr|drive|ln|lane|ct|court|blvd|way|pkwy|parkway)\b/i.test(line));

  return cleanDisplayValue(streetLine);
}


export type CustomerIntakeSuggestion = {
  value: string;
  category: string;
  detail: string;
  key: string;
  href: string;
};

export function getCustomerIntakeSuggestions({
  address,
  city,
  customerDirectory,
  email,
  leadName,
  phone,
  selectedExistingCustomerId,
  state,
}: {
  address: string;
  city: string;
  customerDirectory: CustomerDuplicateCandidate[];
  email: string;
  leadName: string;
  phone: string;
  selectedExistingCustomerId: string;
  state: string;
}): CustomerIntakeSuggestion[] {
  const queryTokens = [leadName, phone, email, address, city, state]
    .map((value) => cleanDisplayValue(value).toLowerCase())
    .join(" ")
    .split(/\s+/)
    .filter((token) => token.length >= 2);

  return customerDirectory
    .map((customer, index) => {
      const searchText = getCustomerIntakeSearchText(customer);
      const selectedScore = customer.id === selectedExistingCustomerId ? 500 : 0;
      const score =
        queryTokens.length === 0
          ? selectedScore + Math.max(0, 80 - index)
          : queryTokens.every((token) => searchText.includes(token))
            ? selectedScore + queryTokens.reduce((total, token) => total + (searchText.startsWith(token) ? 12 : 6), 0)
            : 0;

      return score > 0 ? { customer, score } : null;
    })
    .filter((match): match is { customer: CustomerDuplicateCandidate; score: number } => Boolean(match))
    .sort((left, right) => right.score - left.score)
    .slice(0, 10)
    .map(({ customer }) => ({
      value: cleanDisplayValue(customer.name) || "Unnamed Customer",
      category: "Customer",
      detail: getCustomerIntakeDetail(customer),
      key: `customer:${customer.id}`,
      href: `/customers/${customer.id}`,
    }));
}

export function getIntakeCustomerDropdownCustomers({
  customerDirectory,
  selectedExistingCustomer,
  limit = 250,
}: {
  customerDirectory: CustomerDuplicateCandidate[];
  selectedExistingCustomer: CustomerDuplicateCandidate | null;
  limit?: number;
}) {
  const recentCustomers = customerDirectory.slice(0, limit);
  if (!selectedExistingCustomer || recentCustomers.some((customer) => customer.id === selectedExistingCustomer.id)) {
    return recentCustomers;
  }
  return [selectedExistingCustomer, ...recentCustomers];
}

export function getLeadConversionDuplicateMatches({
  customerDirectory,
  selectedLead,
}: {
  customerDirectory: CustomerDuplicateCandidate[];
  selectedLead: SalesLead | null;
}): CustomerDuplicateMatch[] {
  if (!selectedLead || selectedLead.customer_id) return [];

  return getCustomerDuplicateMatches(
    {
      name: selectedLead.lead_name,
      phone: getDisplayPhone(selectedLead.phone),
      email: selectedLead.email,
      address: selectedLead.address_line1,
      city: selectedLead.city,
      state: selectedLead.state,
    },
    customerDirectory
  );
}

export function getSharedInstallQuoteQuantity(selectedLaborQuoteLines: SalesQuoteLine[]) {
  const installLine =
    selectedLaborQuoteLines.find((line) => {
      if (!isInstallLaborQuantitySource(line)) return false;
      const quantity = Number(line.quantity || 0);
      return Number.isFinite(quantity) && quantity > 0;
    }) ?? null;

  if (!installLine) return null;

  return {
    quantity: formatQuoteNumberInput(installLine.quantity),
    unit: normalizeQuoteQuantityUnit(installLine.unit) as SalesQuoteUnit,
  };
}

export function getDedupedSalesLeadActivities({
  leadActivities,
  selectedLeadId,
}: {
  leadActivities: SalesLeadActivity[];
  selectedLeadId: string | null;
}) {
  const seen = new Set<string>();

  return leadActivities
    .filter((activity) => activity.lead_id === selectedLeadId)
    .filter((activity) => {
      const activityDate = activity.activity_date ? new Date(activity.activity_date) : null;
      const dateKey =
        activityDate && !Number.isNaN(activityDate.getTime())
          ? activityDate.toISOString().slice(0, 16)
          : cleanDisplayValue(activity.activity_date);
      const key = [
        activity.activity_type,
        cleanDisplayValue(activity.summary),
        cleanDisplayValue(activity.notes),
        dateKey,
      ].join("|");

      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export function parseLeadIntakeNotes(notes: string): LeadNotesPrefill {
  const parsed: LeadNotesPrefill = {
    leadName: getLabeledNoteValue(notes, ["name", "customer", "customer name", "lead", "lead name"]),
    phone: getNotesPhone(notes),
    email: getNotesEmail(notes),
    address: getNotesAddress(notes),
    city: getLabeledNoteValue(notes, ["city"]),
    state: getLabeledNoteValue(notes, ["state"]),
    materialType: getLabeledNoteValue(notes, ["material", "material type", "flooring", "product"]),
  };

  const cityState =
    getLabeledNoteValue(notes, ["city state", "city/state", "location"]) ||
    notes.match(/\b([A-Za-z][A-Za-z .'-]+),\s*([A-Z]{2})\b/)?.[0] ||
    "";

  if (cityState && (!parsed.city || !parsed.state)) {
    const parts = cityState.split(",");
    parsed.city ||= cleanDisplayValue(parts[0]);
    parsed.state ||= cleanDisplayValue(parts[1]);
  }

  const lowerNotes = notes.toLowerCase();
  if (
    /(?:product selection|selection)\s+(?:appointment|appt|visit)\b/i.test(notes) ||
    /\b(?:appointment|appt|visit).*(?:product selection|selection)/i.test(notes)
  ) {
    parsed.appointmentType = "Product Selection";
  } else if (lowerNotes.includes("follow")) {
    parsed.appointmentType = "Quote Follow-up";
  } else if (lowerNotes.includes("inspection")) {
    parsed.appointmentType = "Inspection";
  } else if (lowerNotes.includes("measure")) {
    parsed.appointmentType = "Measure";
  }

  const appointmentText = getLabeledNoteValue(notes, ["appointment", "appt", "measure", "measure date", "date"]);
  if (appointmentText) {
    const appointmentDate = new Date(appointmentText);
    if (!Number.isNaN(appointmentDate.getTime())) {
      parsed.appointmentStartsAt = toLocalDateTimeInput(appointmentDate);
    }
  }

  return parsed;
}

export function buildLeadNotesPrefillModel({
  currentAddress,
  currentCity,
  currentEmail,
  currentLeadName,
  currentMaterialType,
  currentPhone,
  currentState,
  notes,
}: {
  currentAddress: string;
  currentCity: string;
  currentEmail: string;
  currentLeadName: string;
  currentMaterialType: string;
  currentPhone: string;
  currentState: string;
  notes: string;
}): LeadNotesPrefillModel {
  const parsed = parseLeadIntakeNotes(notes);
  const draft: LeadNotesPrefill = {};

  if (parsed.leadName && !cleanDisplayValue(currentLeadName)) draft.leadName = parsed.leadName;
  if (parsed.phone && !cleanDisplayValue(currentPhone)) draft.phone = parsed.phone;
  if (parsed.email && !cleanDisplayValue(currentEmail)) draft.email = parsed.email;
  if (parsed.address && !cleanDisplayValue(currentAddress)) draft.address = parsed.address;
  if (parsed.city && !cleanDisplayValue(currentCity)) draft.city = parsed.city;
  if (parsed.state && !cleanDisplayValue(currentState)) draft.state = parsed.state;
  if (parsed.materialType && !cleanDisplayValue(currentMaterialType)) draft.materialType = parsed.materialType;
  if (parsed.appointmentType) draft.appointmentType = parsed.appointmentType;
  if (parsed.appointmentStartsAt) draft.appointmentStartsAt = parsed.appointmentStartsAt;

  return { draft };
}

export function parseMoneyTotal(notes: string) {
  const matches = Array.from(notes.matchAll(/\$\s*([\d,]+(?:\.\d+)?)/g));
  const total = matches.reduce((sum, match) => {
    return sum + Number(match[1].replace(/,/g, ""));
  }, 0);

  return total > 0 ? String(Number(total.toFixed(2))) : "";
}

export function normalizeQuoteUnit(value: string | undefined): SalesQuoteUnit | undefined {
  const unit = cleanDisplayValue(value).toUpperCase();
  if (unit === "SYD") return "SY";
  if (SALES_QUOTE_UNITS.includes(unit as SalesQuoteUnit)) return unit as SalesQuoteUnit;
  return undefined;
}

export function getFirstQuantityMatch(notes: string) {
  const match = notes.match(/([\d,]+(?:\.\d+)?)\s*(SF|SYD?|LF|EA|LS)\b/i);
  if (!match) return null;

  return {
    quantity: match[1].replace(/,/g, ""),
    unit: normalizeQuoteUnit(match[2]),
  };
}

export function getInstallProductName(notes: string) {
  const match = notes.match(
    /(?:[\d,]+(?:\.\d+)?\s*(?:SF|SYD?|LF|EA|LS)\s+(?:of\s+)?install\s+)(.+?)(?:\.{2,}|,\s*\d|;\s*\d|\s+[\d,]+(?:\.\d+)?\s*(?:SF|SYD?|LF|EA|LS)\b|$)/i
  );

  return cleanDisplayValue(match?.[1]);
}

export function getProductNameFromNotes(notes: string) {
  return (
    getLabeledNoteValue(notes, [
      "product name",
      "product/style",
      "product style",
      "selected product",
      "style",
      "color",
    ]) || getInstallProductName(notes)
  );
}

export function inferProductSourceFromNotes(notes: string): QuoteProductSource | undefined {
  const lowerNotes = notes.toLowerCase();
  if (
    /\b(customer|cust|owner|homeowner).*(supplied|provided|has|have|bringing|using|own(?:s)?|their).*(product|material|flooring)\b/i.test(notes) ||
    /\b(customer|cust|owner|homeowner).*(supplied|provided|own product|own material)\b/i.test(notes) ||
    /\b(customer'?s?|cust'?s?|owner'?s?|homeowner'?s?)\s+(product|material|flooring)\b/i.test(notes) ||
    /\bown\s+(product|material|flooring)\b/i.test(notes)
  ) {
    return "customer_supplied";
  }
  if (
    /\b(samples?|sample boards?).*(measure|bring|bringing|brought|show|showing|with us)\b/i.test(notes) ||
    /\b(bring|bringing|brought|show|showing).*(samples?|sample boards?)\b/i.test(notes)
  ) {
    return "needs_samples_follow_up";
  }
  if (/\b(selected|chose|choose|picked|pick|decide|decided).*(at|during).*(measure)\b/i.test(notes)) {
    return "selected_at_measure";
  }
  if (
    /\b(needs?|need|wants?|want).*(samples?|sample boards?|selection|product|style|color|follow[-\s]?up)\b/i.test(notes) ||
    /\b(samples?|sample boards?).*(later|follow[-\s]?up|needed|requested|undecided|tbd)\b/i.test(notes) ||
    /\b(product|style|color).*(undecided|tbd|not decided|unknown|not sure|unsure|later)\b/i.test(notes) ||
    /\b(undecided|not sure|unsure|tbd).*(product|style|color|selection)\b/i.test(notes)
  ) {
    return "needs_samples_follow_up";
  }
  if (
    lowerNotes.includes("separate selection") ||
    lowerNotes.includes("selection appointment") ||
    lowerNotes.includes("selection appt") ||
    lowerNotes.includes("selection visit") ||
    lowerNotes.includes("product selection appointment")
  ) {
    return "needs_samples_follow_up";
  }
  return undefined;
}

export function inferMaterialFromNotes(notes: string, fallback: string | null | undefined) {
  const fallbackValue = cleanDisplayValue(fallback);
  if (fallbackValue) return fallbackValue;

  const lowerNotes = notes.toLowerCase();
  if (lowerNotes.includes("hardwood") || lowerNotes.includes("nail down")) return "Hardwood";
  if (lowerNotes.includes("carpet")) return "Carpet";
  if (lowerNotes.includes("lvp")) return "LVP";
  if (lowerNotes.includes("laminate")) return "Laminate";
  if (lowerNotes.includes("tile") || lowerNotes.includes("ceramic")) return "Ceramic";
  return "";
}

export function parseQuoteNotes(notes: string, lead: SalesLead | null): QuoteNotesPrefill {
  const quantityMatch = getFirstQuantityMatch(notes);

  return {
    materialType: inferMaterialFromNotes(notes, lead?.desired_material_type),
    productName: getProductNameFromNotes(notes),
    productSource: inferProductSourceFromNotes(notes),
    scope: cleanDisplayValue(notes),
    quantity: quantityMatch?.quantity,
    unit: quantityMatch?.unit,
    sellPrice: parseMoneyTotal(notes),
  };
}

export function buildSalesQuoteNotesPrefillModel({
  currentMaterialType,
  currentProductName,
  currentProductSource,
  currentQuantity,
  currentScope,
  currentSellPrice,
  selectedLead,
}: {
  currentMaterialType: string;
  currentProductName: string;
  currentProductSource: QuoteProductSource;
  currentQuantity: string;
  currentScope: string;
  currentSellPrice: string;
  selectedLead: SalesLead | null;
}): SalesQuoteNotesPrefillModel {
  if (!selectedLead) {
    return {
      draft: {},
      filled: false,
      message: "Select a lead before filling quote fields.",
    };
  }

  const parsed = parseQuoteNotes(selectedLead.notes || "", selectedLead);
  const draft: SalesQuoteNotesPrefillModel["draft"] = {};
  let filled = false;

  if (parsed.materialType && !cleanDisplayValue(currentMaterialType)) {
    draft.lineKind = "material";
    draft.catalogKey = "";
    draft.materialType = parsed.materialType;
    filled = true;
  }

  if (parsed.productName && !cleanDisplayValue(currentProductName)) {
    draft.productName = parsed.productName;
    filled = true;
  }

  if (parsed.productSource && currentProductSource === "unknown") {
    draft.productSource = parsed.productSource;
    filled = true;
  }

  if (parsed.scope && !cleanDisplayValue(currentScope)) {
    draft.scope = parsed.scope;
    filled = true;
  }

  if (parsed.quantity && !cleanDisplayValue(currentQuantity)) {
    draft.quantity = parsed.quantity;
    filled = true;
  }

  if (parsed.unit) {
    draft.unit = parsed.unit;
  }

  if (parsed.sellPrice && !cleanDisplayValue(currentSellPrice)) {
    draft.sellPrice = parsed.sellPrice;
    filled = true;
  }

  return {
    draft,
    filled,
    message: filled ? "Quote fields filled from lead notes." : "No empty quote fields matched the lead notes.",
  };
}

export function buildStorageFileName(file: File) {
  return `${Date.now()}-${file.name.replace(/\s+/g, "-")}`;
}

export function buildMeasureFloorPlanUploadModel({
  appointment,
  file,
  leadId,
}: {
  appointment: Pick<SalesAppointment, "id">;
  file: File;
  leadId: string;
}): SalesLeadDocumentUploadModel {
  const filePath = `sales-leads/${leadId}/${buildStorageFileName(file)}`;

  return {
    activity: {
      type: "Measure",
      summary: "Floor plan uploaded",
      notes: file.name,
    },
    filePath,
    insertRow: {
      lead_id: leadId,
      appointment_id: appointment.id,
      file_name: file.name,
      file_path: filePath,
      document_type: "Floor Plan",
      include_on_work_order: true,
    },
    successMessage: "Floor plan uploaded and included in the packet.",
  };
}

export function buildSalesLeadDocumentUploadModel({
  documentType,
  file,
  includeInPacket,
  leadId,
}: {
  documentType: SalesLeadDocumentType;
  file: File;
  includeInPacket: boolean;
  leadId: string;
}): SalesLeadDocumentUploadModel {
  const filePath = `sales-leads/${leadId}/${buildStorageFileName(file)}`;

  return {
    activity: {
      type: "Internal Note",
      summary: `${documentType} uploaded`,
      notes: file.name,
    },
    filePath,
    insertRow: {
      lead_id: leadId,
      appointment_id: null,
      file_name: file.name,
      file_path: filePath,
      document_type: documentType,
      include_on_work_order: includeInPacket,
    },
    successMessage: includeInPacket ? `${documentType} uploaded and included in the packet.` : `${documentType} uploaded.`,
  };
}

export function buildSalesLeadDocumentPacketToggleModel({
  document,
  includeInPacket,
}: {
  document: Pick<SalesLeadDocument, "file_name">;
  includeInPacket: boolean;
}): SalesLeadDocumentPacketToggleModel {
  return {
    activity: {
      type: "Internal Note",
      summary: includeInPacket ? "Document included in packet" : "Document removed from packet",
      notes: document.file_name,
    },
    patch: { include_on_work_order: includeInPacket },
    successMessage: includeInPacket ? "Document included in packet." : "Document removed from packet.",
  };
}

export function getSelectOptionsWithCurrent(options: readonly string[], current: string | null | undefined) {
  const value = cleanDisplayValue(current);
  return value && !options.includes(value) ? [value, ...options] : [...options];
}

export function parseOptionalNumber(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function isValidParsedNumber(value: number | null): value is number {
  return value !== null && !Number.isNaN(value);
}

function roundQuoteCurrency(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function normalizeQuoteTaxMode(value: string | null | undefined): SalesQuoteTaxMode {
  return value === "add" || value === "included" ? value : "none";
}

export function calculateQuoteTaxAmount({
  mode,
  rate,
  total,
}: {
  mode: SalesQuoteTaxMode;
  rate: number;
  total: number;
}) {
  if (mode === "none" || !Number.isFinite(rate) || rate <= 0 || !Number.isFinite(total) || total <= 0) return 0;
  if (mode === "included") return roundQuoteCurrency(total - total / (1 + rate / 100));
  return roundQuoteCurrency(total * (rate / 100));
}

export function formatQuoteTaxRate(rate: number | null | undefined) {
  const numeric = Number(rate || 0);
  if (!Number.isFinite(numeric) || numeric <= 0) return "";
  return `${Number(numeric.toFixed(4))}%`;
}

export function getQuoteTaxLabel({
  label,
  rate,
}: {
  label?: string | null;
  rate?: number | null;
}) {
  const cleanLabel = cleanDisplayValue(label);
  const rateLabel = formatQuoteTaxRate(rate);
  if (cleanLabel && rateLabel && !cleanLabel.includes(rateLabel)) return `${cleanLabel} ${rateLabel}`;
  if (cleanLabel) return cleanLabel;
  return rateLabel ? `Sales Tax ${rateLabel}` : "Sales Tax";
}

export function buildSalesQuoteCatalogLineInsertModel({
  desiredMaterialType,
  items,
  leadId,
}: {
  desiredMaterialType?: string | null;
  items: SalesQuoteCatalogLineInput[];
  leadId: string;
}): { error: string | null; rows: SalesQuoteCatalogLineInsertRow[] } {
  if (items.length === 0) {
    return { error: "Choose at least one line item to add.", rows: [] };
  }

  const lineQuantities = new Map(
    items.map((item) => [item.materialKey, parseOptionalNumber(item.pickerQuantity || "")] as const)
  );
  const invalidLine = items.find((item) => {
    const quantity = lineQuantities.get(item.materialKey) ?? null;
    const customNote = cleanDisplayValue(item.pickerNotes);
    const customWorkLine = item.group.toLowerCase() === "custom" || item.materialKey.includes("custom");
    if (customWorkLine && customNote && quantity === null) return false;
    return !isValidParsedNumber(quantity) || quantity <= 0;
  });

  if (invalidLine) {
    return {
      error: "Line item quantities must be valid numbers unless custom work has a note.",
      rows: [],
    };
  }

  const workGroupIdsByMaterial = new Map<string, string>();
  const rows = items.map((item) => {
    const workGroupMaterial =
      normalizeSalesLeadJobMaterial(item.jobMaterialType || item.salesMaterialType || desiredMaterialType) ||
      item.salesMaterialType ||
      "Other";
    const workGroupKey = workGroupMaterial.toLowerCase();
    const quoteWorkGroupId = workGroupIdsByMaterial.get(workGroupKey) ?? createQuoteWorkGroupId();
    workGroupIdsByMaterial.set(workGroupKey, quoteWorkGroupId);

    return {
      lead_id: leadId,
      quote_work_group_id: quoteWorkGroupId,
      material_type: item.salesMaterialType,
      product_name: item.materialLabel,
      scope: item.group,
      quantity: lineQuantities.get(item.materialKey) ?? null,
      unit: item.quoteUnit,
      minimum_sell: null,
      sell_price: null,
      commission_amount: null,
      needs_review: false,
      notes: buildQuoteLineCatalogNotes(cleanDisplayValue(item.pickerNotes), item),
    };
  });

  return { error: null, rows };
}

export function getSelectedLeadSalesperson({
  salespeople,
  selectedLead,
}: {
  salespeople: SalespersonProfile[];
  selectedLead: SalesLead | null | undefined;
}) {
  if (!selectedLead) return null;

  return (
    salespeople.find((person) => person.userId === selectedLead.salesperson_user_id) ??
    salespeople.find(
      (person) => person.email.toLowerCase() === (selectedLead.salesperson_email || "").toLowerCase()
    ) ??
    null
  );
}

export function getPriceRuleAmountCheck({
  ruleCommissionRate,
  ruleMinimumRate,
  ruleSuggestedRate,
}: {
  ruleCommissionRate: string;
  ruleMinimumRate: string;
  ruleSuggestedRate: string;
}) {
  const minimumRate = parseOptionalNumber(ruleMinimumRate);
  const suggestedRate = parseOptionalNumber(ruleSuggestedRate);
  const commissionRate = parseOptionalNumber(ruleCommissionRate);
  const hasMinimum = isValidParsedNumber(minimumRate);
  const hasSuggested = isValidParsedNumber(suggestedRate);
  const gap = hasMinimum && hasSuggested ? Number((suggestedRate - minimumRate).toFixed(2)) : null;

  return {
    minimumRate,
    suggestedRate,
    commissionRate,
    gap,
    belowMinimum: gap !== null && gap < 0,
    hasInvalidAmount: [minimumRate, suggestedRate, commissionRate].some((value) => Number.isNaN(value)),
  };
}

export function formatQuoteNumberInput(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return "";
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return "";
  return String(numeric);
}

export function getQuoteLineTotals(lines: SalesQuoteLine[]) {
  return lines.reduce(
    (summary, line) => {
      summary.minimum += Number(line.minimum_sell || 0);
      summary.sell += Number(line.sell_price || 0);
      summary.commission += Number(line.commission_amount || 0);
      summary.review += line.needs_review ? 1 : 0;
      return summary;
    },
    { minimum: 0, sell: 0, commission: 0, review: 0 }
  );
}

export function buildLeadQuoteTotalsPatch({
  nextLines,
  selectedLead,
  selectedQuoteTotals,
}: {
  nextLines: SalesQuoteLine[];
  selectedLead: Pick<SalesLead, "commission_amount" | "quote_ready_at" | "quoted_amount" | "status">;
  selectedQuoteTotals: Pick<ReturnType<typeof getQuoteLineTotals>, "commission" | "sell">;
}): Partial<SalesLead> {
  const totals = getQuoteLineTotals(nextLines);
  const hasQuoteLines = nextLines.length > 0;
  const currentQuoteSell = Number(selectedLead.quoted_amount || 0);
  const currentQuoteCommission = Number(selectedLead.commission_amount || 0);
  const hasManualQuoteSell =
    currentQuoteSell > 0 && Math.abs(currentQuoteSell - selectedQuoteTotals.sell) > 0.009;
  const hasManualQuoteCommission =
    currentQuoteCommission > 0 && Math.abs(currentQuoteCommission - selectedQuoteTotals.commission) > 0.009;
  const quoteSell = hasManualQuoteSell ? currentQuoteSell : totals.sell;
  const quoteCommission = hasManualQuoteCommission ? currentQuoteCommission : totals.commission;
  const hasReadyQuote = hasQuoteLines && quoteSell > 0 && !nextLines.some((line) => line.needs_review);
  const patch: Partial<SalesLead> = {
    commission_amount: quoteCommission || null,
    quoted_amount: quoteSell || null,
  };

  if (!hasQuoteLines || quoteSell <= 0) {
    patch.quote_tax_mode = "none";
    patch.quote_tax_label = null;
    patch.quote_tax_rate = null;
    patch.quote_tax_amount = null;
  }

  if (hasReadyQuote && (selectedLead.status === "New Lead" || selectedLead.status === "Measured")) {
    patch.status = "Quote Ready";
    patch.quote_ready_at = selectedLead.quote_ready_at || new Date().toISOString();
  } else if ((!hasQuoteLines || !hasReadyQuote) && selectedLead.status === "Quote Ready") {
    patch.status = "Measured";
    patch.quote_ready_at = null;
  }

  return patch;
}

export type QuoteDisplayTotals = {
  minimum: number;
  sell: number;
  subtotal: number;
  commission: number;
  review: number;
  taxAmount: number;
  taxApplies: boolean;
  taxIncluded: boolean;
  taxLineLabel: string;
  taxMode: SalesQuoteTaxMode;
  taxRate: number | null;
};
export type SalesQuoteApprovalValidationModel =
  | {
      approvalMethod: string;
      approvedBy: string;
      error: null;
    }
  | {
      approvalMethod: null;
      approvedBy: null;
      error: string;
    };
export type SalesQuoteApprovalSaveModel = {
  activity: {
    activityDate: string;
    notes: string;
    quiet: false;
    summary: string;
    type: SalesActivityType;
  };
  leadPatch: Partial<SalesLead>;
  successMessage: string;
};
export type SalesQuoteTotalEditorDraft = {
  commission: string;
  sell: string;
  taxAmount: string;
  taxLabel: string;
  taxMode: SalesQuoteTaxMode;
  taxRate: string;
};
export type SalesQuoteNotesEditorDraft = {
  notes: string;
};
export type SalesQuoteApprovalEditorDraft = {
  approvalMethod: string;
  approvalName: string;
  approvalNotes: string;
};
export type SalesQuoteTotalsSaveModel =
  | {
      activity: null;
      error: string;
      patch: null;
      successMessage: null;
    }
  | {
      activity: { notes: string; summary: string; type: SalesActivityType };
      error: null;
      patch: Partial<SalesLead>;
      successMessage: string;
    };
export type SalesQuoteNotesSaveModel = {
  activity: { notes: string; summary: string; type: SalesActivityType };
  patch: Pick<SalesLead, "notes">;
  successMessage: string;
};

export function getQuoteDisplayTotals({
  quoteTotals,
  selectedLead,
}: {
  quoteTotals: { minimum: number; sell: number; commission: number; review: number };
  selectedLead: SalesLead | null;
}): QuoteDisplayTotals {
  const taxMode = normalizeQuoteTaxMode(selectedLead?.quote_tax_mode);
  const taxRateValue = Number(selectedLead?.quote_tax_rate || 0);
  const taxRate = Number.isFinite(taxRateValue) && taxRateValue > 0 ? taxRateValue : null;
  const savedTaxAmount = Number(selectedLead?.quote_tax_amount || 0);
  const savedQuoteTotal = Number(selectedLead?.quoted_amount || 0);
  const baseTotal = savedQuoteTotal || quoteTotals.sell;
  const calculatedTaxAmount =
    taxMode === "none"
      ? 0
      : savedTaxAmount > 0
        ? roundQuoteCurrency(savedTaxAmount)
        : calculateQuoteTaxAmount({ mode: taxMode, rate: taxRate || 0, total: baseTotal });
  const taxAmount = taxMode === "none" ? 0 : calculatedTaxAmount;
  const finalTotal =
    taxMode === "add"
      ? savedQuoteTotal || roundQuoteCurrency(quoteTotals.sell + taxAmount)
      : baseTotal;

  return {
    minimum: quoteTotals.minimum,
    sell: finalTotal,
    subtotal: quoteTotals.sell,
    commission: Number(selectedLead?.commission_amount || 0) || quoteTotals.commission,
    review: quoteTotals.review,
    taxAmount,
    taxApplies: taxMode !== "none" && taxAmount > 0,
    taxIncluded: taxMode === "included",
    taxLineLabel: getQuoteTaxLabel({ label: selectedLead?.quote_tax_label, rate: taxRate }),
    taxMode,
    taxRate,
  };
}

export function buildSalesQuoteApprovalValidationModel({
  approvedByInput,
  approvalMethodInput,
  quoteReviewLineCount,
  quoteSellTotal,
}: {
  approvedByInput: string;
  approvalMethodInput: string;
  quoteReviewLineCount: number;
  quoteSellTotal: number;
}): SalesQuoteApprovalValidationModel {
  const approvedBy = cleanDisplayValue(approvedByInput);
  const approvalMethod = cleanDisplayValue(approvalMethodInput);

  if (!approvedBy) {
    return { approvalMethod: null, approvedBy: null, error: "Enter the customer name for approval." };
  }

  if (quoteSellTotal <= 0) {
    return { approvalMethod: null, approvedBy: null, error: "Enter the quote total before approving the quote." };
  }

  if (quoteReviewLineCount > 0) {
    return {
      approvalMethod: null,
      approvedBy: null,
      error: `Review ${quoteReviewLineCount} flagged quote line${
        quoteReviewLineCount === 1 ? "" : "s"
      } before approving the quote.`,
    };
  }

  return { approvalMethod, approvedBy, error: null };
}

export function buildSalesQuoteApprovalSaveModel({
  approvalMethod,
  approvalNotes,
  approvedAt,
  approvedBy,
  approvedQuoteNumber,
  lead,
  quoteDateLabel,
  quoteExpirationLabel,
  quoteTotals,
  shouldAdvanceToSoldReview,
}: {
  approvalMethod: string;
  approvalNotes: string;
  approvedAt: string;
  approvedBy: string;
  approvedQuoteNumber: number | string;
  lead: SalesLead;
  quoteDateLabel: string;
  quoteExpirationLabel: string;
  quoteTotals: Pick<QuoteDisplayTotals, "sell" | "commission" | "taxAmount" | "taxApplies" | "taxIncluded" | "taxLineLabel">;
  shouldAdvanceToSoldReview: boolean;
}): SalesQuoteApprovalSaveModel {
  const approvalNotesText = [
    CUSTOMER_APPROVAL_NOTE_MARKER,
    `Quote #: ${approvedQuoteNumber}`,
    `Quote date: ${quoteDateLabel}`,
    `Quote valid through: ${quoteExpirationLabel}`,
    `Quote total: ${formatMoney(quoteTotals.sell)}`,
    quoteTotals.taxApplies
      ? `${quoteTotals.taxIncluded ? "Included" : "Added"} ${quoteTotals.taxLineLabel}: ${formatMoney(quoteTotals.taxAmount)}`
      : "",
    `Approved by: ${approvedBy}`,
    `Approval method: ${approvalMethod || "Approved quote"}`,
    cleanDisplayValue(approvalNotes) ? `Approval notes: ${cleanDisplayValue(approvalNotes)}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    activity: {
      activityDate: approvedAt,
      notes: approvalNotesText,
      quiet: false,
      summary: `Quote approved for ${approvedQuoteNumber}`,
      type: "Quote Sent",
    },
    leadPatch: buildLeadCustomerApprovalPatch({
      approvedAt,
      lead,
      quoteTotals,
      shouldAdvanceToSoldReview,
    }),
    successMessage: shouldAdvanceToSoldReview
      ? "Quote approved and lead sent to job review."
      : "Quote approval saved.",
  };
}

export function buildSalesQuoteTotalEditorDraft({
  selectedLead,
  selectedQuoteTotals,
}: {
  selectedLead:
    | Pick<
        SalesLead,
        "commission_amount" | "quoted_amount" | "quote_tax_amount" | "quote_tax_label" | "quote_tax_mode" | "quote_tax_rate"
      >
    | null
    | undefined;
  selectedQuoteTotals: Pick<QuoteDisplayTotals, "commission" | "sell">;
}): SalesQuoteTotalEditorDraft {
  const taxMode = normalizeQuoteTaxMode(selectedLead?.quote_tax_mode);
  const taxAmount = Number(selectedLead?.quote_tax_amount || 0);
  const savedTotal = Number(selectedLead?.quoted_amount || 0) || selectedQuoteTotals.sell;
  const editableTotal = taxMode === "add" && taxAmount > 0 ? Math.max(0, savedTotal - taxAmount) : savedTotal;

  return {
    commission: formatQuoteNumberInput(selectedLead?.commission_amount || selectedQuoteTotals.commission || ""),
    sell: formatQuoteNumberInput(editableTotal || ""),
    taxAmount: formatQuoteNumberInput(taxAmount || ""),
    taxLabel: cleanDisplayValue(selectedLead?.quote_tax_label),
    taxMode,
    taxRate: formatQuoteNumberInput(selectedLead?.quote_tax_rate || ""),
  };
}

export function buildSalesQuoteNotesEditorDraft({
  selectedLead,
}: {
  selectedLead: Pick<SalesLead, "notes">;
}): SalesQuoteNotesEditorDraft {
  return {
    notes: getVisibleQuoteWorkspaceNotes(selectedLead.notes),
  };
}

export function buildSalesQuoteApprovalEditorDraft({
  selectedLead,
  selectedQuoteApproval,
}: {
  selectedLead: Pick<SalesLead, "lead_name">;
  selectedQuoteApproval: {
    approvedBy: string;
    method: string;
    note: string;
  } | null;
}): SalesQuoteApprovalEditorDraft {
  return {
    approvalMethod: selectedQuoteApproval?.method || "Customer approved quote",
    approvalName: selectedQuoteApproval?.approvedBy || selectedLead.lead_name,
    approvalNotes: selectedQuoteApproval?.note || "",
  };
}

export function buildSalesQuoteTotalsSaveModel({
  quoteTaxAmount,
  quoteTaxLabel,
  quoteTaxMode,
  quoteTaxRate,
  quoteTotalCommission,
  quoteTotalSell,
  savedAt = new Date(),
  selectedLead,
  selectedQuoteLineCount,
  selectedQuoteReviewLineCount,
}: {
  quoteTaxAmount: string;
  quoteTaxLabel: string;
  quoteTaxMode: SalesQuoteTaxMode;
  quoteTaxRate: string;
  quoteTotalCommission: string;
  quoteTotalSell: string;
  savedAt?: Date;
  selectedLead: Pick<SalesLead, "quote_ready_at" | "status">;
  selectedQuoteLineCount: number;
  selectedQuoteReviewLineCount: number;
}): SalesQuoteTotalsSaveModel {
  const quoteTotal = parseOptionalNumber(quoteTotalSell);
  const quoteCommissionTotal = parseOptionalNumber(quoteTotalCommission);
  const taxMode = normalizeQuoteTaxMode(quoteTaxMode);
  const quoteTaxRateValue = parseOptionalNumber(quoteTaxRate);
  const typedQuoteTaxAmount = parseOptionalNumber(quoteTaxAmount);

  if ([quoteTotal, quoteCommissionTotal, quoteTaxRateValue, typedQuoteTaxAmount].some((value) => Number.isNaN(value))) {
    return {
      activity: null,
      error: "Quote totals must be valid numbers.",
      patch: null,
      successMessage: null,
    };
  }

  if (taxMode !== "none" && (!isValidParsedNumber(quoteTotal) || quoteTotal <= 0)) {
    return {
      activity: null,
      error: "Enter the quote subtotal or total before applying tax.",
      patch: null,
      successMessage: null,
    };
  }

  if (
    taxMode !== "none" &&
    !isValidParsedNumber(typedQuoteTaxAmount) &&
    (!isValidParsedNumber(quoteTaxRateValue) || quoteTaxRateValue <= 0)
  ) {
    return {
      activity: null,
      error: "Enter a tax amount or choose a tax rate.",
      patch: null,
      successMessage: null,
    };
  }

  const taxableTotal = quoteTotal || 0;
  const taxRate = taxMode === "none" ? null : isValidParsedNumber(quoteTaxRateValue) ? quoteTaxRateValue : null;
  const taxAmount =
    taxMode === "none"
      ? null
      : isValidParsedNumber(typedQuoteTaxAmount)
        ? roundQuoteCurrency(typedQuoteTaxAmount)
        : calculateQuoteTaxAmount({ mode: taxMode, rate: taxRate || 0, total: taxableTotal });
  const quoteTotalWithTax = taxMode === "add" ? roundQuoteCurrency(taxableTotal + (taxAmount || 0)) : quoteTotal;
  const taxLabel = cleanDisplayValue(quoteTaxLabel) || (taxMode === "none" ? "" : "Sales Tax");

  const patch: Partial<SalesLead> = {
    quoted_amount: quoteTotalWithTax || null,
    commission_amount: quoteCommissionTotal || null,
    quote_tax_mode: taxMode,
    quote_tax_label: taxMode === "none" ? null : taxLabel,
    quote_tax_rate: taxMode === "none" ? null : taxRate,
    quote_tax_amount: taxMode === "none" ? null : taxAmount,
  };

  if (
    selectedQuoteLineCount > 0 &&
    isValidParsedNumber(quoteTotalWithTax) &&
    quoteTotalWithTax > 0 &&
    selectedQuoteReviewLineCount === 0 &&
    (selectedLead.status === "New Lead" || selectedLead.status === "Measured")
  ) {
    patch.status = "Quote Ready";
    patch.quote_ready_at = selectedLead.quote_ready_at || savedAt.toISOString();
  }

  return {
    activity: {
      type: "Product Selected",
      summary: "Quote pricing updated",
      notes:
        quoteTotalWithTax && taxMode !== "none" && taxAmount
          ? [
              `Quote total ${formatMoney(quoteTotalWithTax)}`,
              `${taxMode === "included" ? "Includes" : "Adds"} ${getQuoteTaxLabel({ label: taxLabel, rate: taxRate })}: ${formatMoney(taxAmount)}`,
            ].join("\n")
          : quoteTotalWithTax
            ? `Quote total ${formatMoney(quoteTotalWithTax)}`
            : "Quote total cleared.",
    },
    error: null,
    patch,
    successMessage: "Quote total saved.",
  };
}

export function buildSalesQuoteNotesSaveModel({
  quoteLeadNotesDraft,
}: {
  quoteLeadNotesDraft: string;
}): SalesQuoteNotesSaveModel {
  const nextNotes = cleanDisplayValue(quoteLeadNotesDraft);

  return {
    activity: {
      type: "Internal Note",
      summary: "Quote notes updated",
      notes: nextNotes || "Notes cleared.",
    },
    patch: { notes: nextNotes || null },
    successMessage: "Quote notes saved.",
  };
}

export function shouldCreateJobFromQuoteTotals({
  customerApprovalReady,
  materialOnlyQuoteWorkGroupCount = 0,
  quoteLineCount,
  quoteSellTotal,
}: {
  customerApprovalReady: boolean;
  materialOnlyQuoteWorkGroupCount?: number;
  quoteLineCount: number;
  quoteSellTotal: number;
}) {
  return customerApprovalReady && materialOnlyQuoteWorkGroupCount === 0 && quoteLineCount > 0 && quoteSellTotal > 0;
}

export function shouldCreateApprovedLeadJob({
  customerApprovalReady,
  lead,
  materialOnlyQuoteWorkGroupCount = 0,
  quoteLineCount,
  quoteSellTotal,
}: {
  customerApprovalReady: boolean;
  lead: SalesLead | null;
  materialOnlyQuoteWorkGroupCount?: number;
  quoteLineCount: number;
  quoteSellTotal: number;
}) {
  return Boolean(
    lead?.customer_id &&
      !lead.job_id &&
      shouldCreateJobFromQuoteTotals({
        customerApprovalReady,
        materialOnlyQuoteWorkGroupCount,
        quoteLineCount,
        quoteSellTotal,
      })
  );
}

export type SalesLeadStatusUpdateModel = {
  patch: Partial<SalesLead>;
  previousStatus: SalesLeadStatus;
  shouldCancelOpenAppointments: boolean;
  shouldCreateApprovedJob: boolean;
};
export type SalesLeadStatusUndoModel =
  | {
      activity: null;
      error: string;
      patch: null;
      shouldClearRecentStatusChange: boolean;
      successMessage: null;
    }
  | {
      activity: { type: SalesActivityType; summary: string; notes: string };
      error: null;
      patch: Pick<SalesLead, "status">;
      shouldClearRecentStatusChange: false;
      successMessage: string;
    };

export function buildSalesLeadStatusUpdateModel({
  customerApprovalReady,
  lead,
  materialOnlyQuoteWorkGroupCount = 0,
  nowIso,
  quoteLineCount,
  quoteSellTotal,
  quoteTotals,
  status,
}: {
  customerApprovalReady: boolean;
  lead: SalesLead;
  materialOnlyQuoteWorkGroupCount?: number;
  nowIso: string;
  quoteLineCount: number;
  quoteSellTotal: number;
  quoteTotals: Pick<QuoteDisplayTotals, "sell" | "commission">;
  status: SalesLeadStatus;
}): SalesLeadStatusUpdateModel {
  const patch: Partial<SalesLead> = { status };
  const previousStatus = lead.status;

  if (status === "Quote Ready" || status === "Quote Given") {
    patch.quote_ready_at = previousStatus === "Lost" ? nowIso : lead.quote_ready_at || nowIso;
    Object.assign(
      patch,
      buildLeadQuoteValuePatch({
        lead,
        quoteTotals,
      })
    );
  }

  if (status === "Sold Pending Review") {
    Object.assign(
      patch,
      buildLeadSoldReviewPatch({
        lead,
        quoteTotals,
        soldAt: nowIso,
      })
    );
  }

  if (status === "Approved") {
    patch.office_approved_at = nowIso;
    patch.sold_amount = lead.sold_amount || quoteTotals.sell || lead.quoted_amount;
  }

  return {
    patch,
    previousStatus,
    shouldCancelOpenAppointments: status === "Lost",
    shouldCreateApprovedJob:
      status === "Approved" &&
      shouldCreateApprovedLeadJob({
        customerApprovalReady,
        lead,
        materialOnlyQuoteWorkGroupCount,
        quoteLineCount,
        quoteSellTotal,
      }),
  };
}

export function buildSalesLeadStatusUndoModel({
  canManageSales,
  currentLead,
  recentChange,
}: {
  canManageSales: boolean;
  currentLead: Pick<SalesLead, "status"> | null;
  recentChange: RecentLeadStatusChange;
}): SalesLeadStatusUndoModel {
  if (!currentLead) {
    return {
      activity: null,
      error: "Select that lead again before undoing the stage change.",
      patch: null,
      shouldClearRecentStatusChange: false,
      successMessage: null,
    };
  }

  if (currentLead.status !== recentChange.nextStatus) {
    return {
      activity: null,
      error: "Stage changed again, so the previous undo is no longer available.",
      patch: null,
      shouldClearRecentStatusChange: true,
      successMessage: null,
    };
  }

  if (recentChange.previousStatus === "Approved" && !canManageSales) {
    return {
      activity: null,
      error: "Office staff must approve sold work.",
      patch: null,
      shouldClearRecentStatusChange: false,
      successMessage: null,
    };
  }

  return {
    activity: {
      type: "Status Change",
      summary: `Stage restored to ${recentChange.previousStatus}`,
      notes: `${recentChange.nextStatus} -> ${recentChange.previousStatus}`,
    },
    error: null,
    patch: { status: recentChange.previousStatus },
    shouldClearRecentStatusChange: false,
    successMessage: `Lead stage restored to ${recentChange.previousStatus}.`,
  };
}

export function buildSalesLeadStatusChangeActivity({
  canceledAppointmentCount,
  status,
}: {
  canceledAppointmentCount: number;
  status: SalesLeadStatus;
}): { type: SalesActivityType; summary: string; notes: string | null } {
  return {
    type: "Status Change",
    summary: `Stage changed to ${status}`,
    notes:
      status === "Lost" && canceledAppointmentCount > 0
        ? `${canceledAppointmentCount} open visit/follow-up${
            canceledAppointmentCount === 1 ? "" : "s"
          } canceled.`
        : null,
  };
}

export function getLeadStatusSuccessMessage({
  canceledAppointmentCount,
  createdJobId,
  leadName,
  previousStatus,
  status,
}: {
  canceledAppointmentCount: number;
  createdJobId: string;
  leadName: string;
  previousStatus: SalesLeadStatus;
  status: SalesLeadStatus;
}) {
  if (status === "Lost") {
    return `${leadName} moved to Lost Quotes.${
      canceledAppointmentCount > 0 ? " Open visits/follow-ups were canceled." : ""
    } Use the Lost filter to view it.`;
  }

  if (previousStatus === "Lost") {
    return `Quote reopened for ${leadName}. It is back in the active pipeline.`;
  }

  return createdJobId ? "Lead approved and job created from quote." : `Lead moved to ${status}.`;
}

export function buildLeadQuoteValuePatch({
  lead,
  quoteTotals,
}: {
  lead: SalesLead;
  quoteTotals: Pick<QuoteDisplayTotals, "sell" | "commission">;
}): Partial<SalesLead> {
  return {
    quoted_amount: quoteTotals.sell || lead.quoted_amount,
    commission_amount: quoteTotals.commission || lead.commission_amount,
  };
}

export function buildLeadSoldReviewPatch({
  lead,
  quoteTotals,
  soldAt,
}: {
  lead: SalesLead;
  quoteTotals: Pick<QuoteDisplayTotals, "sell" | "commission">;
  soldAt: string;
}): Partial<SalesLead> {
  return {
    status: "Sold Pending Review",
    sold_at: soldAt,
    sold_amount: quoteTotals.sell || lead.sold_amount || lead.quoted_amount,
    ...buildLeadQuoteValuePatch({ lead, quoteTotals }),
  };
}

export function buildLeadCustomerApprovalPatch({
  approvedAt,
  lead,
  quoteTotals,
  shouldAdvanceToSoldReview,
}: {
  approvedAt: string;
  lead: SalesLead;
  quoteTotals: Pick<QuoteDisplayTotals, "sell" | "commission">;
  shouldAdvanceToSoldReview: boolean;
}): Partial<SalesLead> {
  return {
    ...(shouldAdvanceToSoldReview ? { status: "Sold Pending Review" as SalesLeadStatus } : {}),
    sold_at: lead.sold_at || approvedAt,
    sold_amount: quoteTotals.sell || lead.sold_amount || lead.quoted_amount,
    ...buildLeadQuoteValuePatch({ lead, quoteTotals }),
  };
}

export function buildLeadApprovedJobPatch({
  approvedAt,
  customerId,
  jobId,
  lead,
  quoteTotals,
}: {
  approvedAt: string;
  customerId: string;
  jobId: string;
  lead: SalesLead;
  quoteTotals: Pick<QuoteDisplayTotals, "sell" | "commission">;
}): Partial<SalesLead> {
  return {
    customer_id: customerId,
    job_id: jobId,
    status: "Approved",
    office_approved_at: lead.office_approved_at || approvedAt,
    sold_at: lead.sold_at || approvedAt,
    sold_amount: quoteTotals.sell || lead.sold_amount || lead.quoted_amount,
    ...buildLeadQuoteValuePatch({ lead, quoteTotals }),
  };
}

export type LeadCustomerProfileInsert = {
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  notes: string | null;
};

export function buildLeadCustomerProfileInsert(lead: SalesLead): LeadCustomerProfileInsert {
  return {
    name: lead.lead_name,
    phone: getDisplayPhone(lead.phone) || null,
    email: cleanDisplayValue(lead.email) || null,
    address: cleanDisplayValue(lead.address_line1) || null,
    city: cleanDisplayValue(lead.city) || null,
    state: cleanDisplayValue(lead.state) || null,
    notes: cleanDisplayValue(lead.notes) || null,
  };
}

export type SalesLeadCustomerContactInsertRow = PrimaryCustomerContactPayload & {
  customer_id: string;
};

export type SalesLeadCustomerAddressInsertRow = PrimaryCustomerAddressPayload & {
  customer_id: string;
};

export type SalesLeadCustomerActivityModel = {
  type: Extract<SalesActivityType, "Customer Created">;
  summary: string;
  notes: string | null;
};

export function buildSalesLeadCustomerContactInsertRow({
  customerId,
  lead,
}: {
  customerId: string;
  lead: Pick<SalesLead, "email" | "phone">;
}): SalesLeadCustomerContactInsertRow | null {
  const contactPayload = buildPrimaryCustomerContactPayload({
    contactName: "",
    email: lead.email || "",
    phone: lead.phone || "",
  });

  if (!contactPayload.phone && !contactPayload.email) return null;

  return {
    customer_id: customerId,
    ...contactPayload,
  };
}

export function buildSalesLeadCustomerAddressInsertRow({
  customerId,
  lead,
}: {
  customerId: string;
  lead: Pick<SalesLead, "address_line1" | "city" | "state">;
}): SalesLeadCustomerAddressInsertRow | null {
  const addressPayload = buildPrimaryCustomerAddressPayload({
    address: lead.address_line1 || "",
    city: lead.city || "",
    state: lead.state || "",
  });

  if (!addressPayload.address_line_1) return null;

  return {
    customer_id: customerId,
    ...addressPayload,
  };
}

export function buildSalesLeadCustomerCreatedActivity(
  lead: Pick<SalesLead, "lead_name">
): SalesLeadCustomerActivityModel {
  return {
    type: "Customer Created",
    summary: "Customer profile created",
    notes: lead.lead_name,
  };
}

export function buildSalesLeadExistingCustomerLinkedActivity({
  customerId,
  matchedCustomer,
}: {
  customerId: string;
  matchedCustomer: Pick<CustomerDuplicateCandidate, "name"> | null | undefined;
}): SalesLeadCustomerActivityModel {
  return {
    type: "Customer Created",
    summary: "Existing customer profile linked",
    notes: matchedCustomer?.name || customerId,
  };
}

export function getLeadCustomerLinkSoldAt({
  approvalActivityDate,
  lead,
  nowIso,
}: {
  approvalActivityDate?: string | null;
  lead: Pick<SalesLead, "sold_at">;
  nowIso: string;
}) {
  return lead.sold_at || approvalActivityDate || nowIso;
}

export function buildLeadCustomerLinkPatch({
  customerId,
  lead,
  quoteTotals,
  shouldAdvanceToSoldReview,
  soldAt,
}: {
  customerId: string;
  lead: SalesLead;
  quoteTotals: Pick<QuoteDisplayTotals, "sell" | "commission">;
  shouldAdvanceToSoldReview: boolean;
  soldAt: string;
}): Partial<SalesLead> {
  return {
    customer_id: customerId,
    ...(shouldAdvanceToSoldReview
      ? buildLeadSoldReviewPatch({
          lead,
          quoteTotals,
          soldAt,
        })
      : {}),
  };
}

export function getLeadCustomerConversionSuccessMessage({
  createdJobId,
  shouldAdvanceToSoldReview,
}: {
  createdJobId: string;
  shouldAdvanceToSoldReview: boolean;
}) {
  if (createdJobId) return "Customer profile and job created from approved quote.";
  if (shouldAdvanceToSoldReview) return "Customer profile created and lead sent to sold review.";
  return "Customer profile created.";
}

export type SalesLeadJobCreatePayload = {
  customer_id: string;
  job_type: string;
  material_type: string;
  quantity: number | null;
  unit: string;
  install_address: string;
  status: string;
  material_received: boolean;
  install_date: string | null;
  final_install_date: string | null;
  arrival_window: string | null;
  time_block: string | null;
  material_details: string | null;
  material_location: string | null;
  installer_instructions: string | null;
  notes: string | null;
  dispatch_state: string | null;
  closeout_state: string | null;
  closed_out_at: string | null;
  route_order: number | null;
  packet_printed_at: string | null;
  dispatched_at: string | null;
  is_multi_day: boolean;
  multi_day_count: number | null;
  rip_haul_required: boolean;
  rip_haul_quantity: number | null;
  furniture_required: boolean;
  furniture_details: string | null;
  floor_prep_required: boolean;
  floor_prep_details: string | null;
  completion_date: string | null;
  completion_waiver_signed: boolean | null;
  completion_spoke_to_customer: boolean | null;
  completion_no_waiver_reason: string | null;
  customer_not_ready_until: string | null;
  customer_not_ready_note: string | null;
};

export type SalesLeadJobCreateModel = {
  installAddress: string;
  payload: SalesLeadJobCreatePayload;
};

export function buildSalesLeadJobCreateModel({
  customerId,
  invoiceNumber,
  lead,
  packetDocuments,
  quoteLead,
  quoteLines,
  quoteNumber,
  quoteTotals,
}: {
  customerId: string;
  invoiceNumber: string;
  lead: SalesLead;
  packetDocuments: SalesLeadDocument[];
  quoteLead: SalesLead;
  quoteLines: SalesQuoteLine[];
  quoteNumber: string;
  quoteTotals: Pick<QuoteDisplayTotals, "sell" | "commission">;
}): SalesLeadJobCreateModel {
  const installAddress = formatSalesLeadJobAddress(lead);
  if (!installAddress) {
    throw new Error("Add the job address before creating the job.");
  }

  const primaryQuoteLine = getPrimarySalesLeadJobQuoteLine(quoteLines);
  const laborQuoteLines = quoteLines.filter(isLaborQuoteLineLike);
  const materialQuoteLines = quoteLines.filter((line) => !isLaborQuoteLineLike(line));
  const pureMaterialOnlySale = isPureMaterialOnlySaleQuote({
    materialLines: materialQuoteLines,
    laborLines: laborQuoteLines,
  });
  const materialType =
    normalizeSalesLeadJobMaterial(
      primaryQuoteLine?.material_type || lead.desired_material_type || primaryQuoteLine?.product_name
    ) || "Other";
  const quantityValue = Number(primaryQuoteLine?.quantity || 0);

  return {
    installAddress,
    payload: {
      customer_id: customerId,
      job_type: pureMaterialOnlySale ? "Material Sale" : "Install",
      material_type: materialType,
      quantity: quantityValue > 0 ? Number(quantityValue.toFixed(2)) : null,
      unit: normalizeSalesLeadJobHeaderUnit(primaryQuoteLine?.unit, materialType),
      install_address: installAddress,
      status: JOB_STATUS.AWAITING_MATERIAL,
      material_received: false,
      install_date: null,
      final_install_date: null,
      arrival_window: null,
      time_block: null,
      material_details: null,
      material_location: null,
      installer_instructions: null,
      notes:
        buildSalesLeadJobNotes(
          quoteLead,
          quoteLines,
          packetDocuments,
          quoteNumber,
          invoiceNumber,
          quoteTotals.sell,
          quoteTotals.commission
        ) || null,
      dispatch_state: null,
      closeout_state: null,
      closed_out_at: null,
      route_order: null,
      packet_printed_at: null,
      dispatched_at: null,
      is_multi_day: false,
      multi_day_count: null,
      rip_haul_required: false,
      rip_haul_quantity: null,
      furniture_required: false,
      furniture_details: null,
      floor_prep_required: false,
      floor_prep_details: null,
      completion_date: null,
      completion_waiver_signed: null,
      completion_spoke_to_customer: null,
      completion_no_waiver_reason: null,
      customer_not_ready_until: null,
      customer_not_ready_note: null,
    },
  };
}

export type SalesLeadJobLineCopyRow = {
  poNumber: string | null;
  job_id: string;
  line_order: number;
  material_type: string | null;
  material_label: string | null;
  quantity: number | null;
  unit: string;
  line_scope: string | null;
  line_details: string | null;
  include_in_packet: boolean;
  is_primary: boolean;
};

export type SalesLeadJobLineCopyModel = {
  fallbackJobMaterial: string;
  poCandidates: JobPoCandidate[];
  rows: SalesLeadJobLineCopyRow[];
};

export type SalesLeadJobPoUpsertRow = {
  job_id: string;
  po_number: string;
  po_type: string;
  material_type: string;
  material_label: string;
  status: "draft";
  include_in_packet: boolean;
};

export type SalesLeadJobLineInsertRow = Omit<SalesLeadJobLineCopyRow, "poNumber"> & {
  job_po_id?: string;
};

export type SalesLeadJobLineFallbackRow = Omit<SalesLeadJobLineCopyRow, "poNumber">;

export function buildSalesLeadJobPoUpsertRows({
  jobId,
  poCandidates,
}: {
  jobId: string;
  poCandidates: JobPoCandidate[];
}): SalesLeadJobPoUpsertRow[] {
  return poCandidates.map((candidate) => ({
    job_id: jobId,
    po_number: candidate.poNumber,
    po_type: candidate.poType,
    material_type: candidate.material,
    material_label: candidate.label,
    status: "draft",
    include_in_packet: true,
  }));
}

export function buildSalesLeadJobLineInsertRows({
  jobPoMap,
  rows,
}: {
  jobPoMap: Map<string, string>;
  rows: SalesLeadJobLineCopyRow[];
}): SalesLeadJobLineInsertRow[] {
  return rows.map(({ poNumber, ...row }) => {
    const jobPoId = poNumber ? jobPoMap.get(poNumber) : null;
    return jobPoId ? { ...row, job_po_id: jobPoId } : row;
  });
}

export function buildSalesLeadJobLineFallbackRows(
  rows: SalesLeadJobLineCopyRow[]
): SalesLeadJobLineFallbackRow[] {
  return rows.map((row) => {
    const { poNumber, ...fallbackRow } = row;
    void poNumber;
    return fallbackRow;
  });
}

export function buildSalesLeadJobLineCopyModel({
  jobId,
  jobNumber,
  quoteLines,
  selectedLead,
}: {
  jobId: string;
  jobNumber: number | string | null | undefined;
  quoteLines: SalesQuoteLine[];
  selectedLead: SalesLead | null;
}): SalesLeadJobLineCopyModel {
  if (quoteLines.length === 0) {
    return { fallbackJobMaterial: "Other", poCandidates: [], rows: [] };
  }

  const primaryQuoteLine = getPrimarySalesLeadJobQuoteLine(quoteLines);
  const fallbackJobMaterial =
    normalizeSalesLeadJobMaterial(primaryQuoteLine?.material_type || selectedLead?.desired_material_type) || "Other";
  const quoteWorkGroups = buildQuoteWorkGroups(quoteLines, selectedLead?.desired_material_type);
  const poBackedQuoteWorkGroups = quoteWorkGroups.filter(
    (group) => group.laborLines.length > 0 || isMaterialOnlySaleQuoteWorkGroup(group)
  );
  const quoteGroupPoNumbers = new Map(
    poBackedQuoteWorkGroups.map((group, index) => [
      group.key,
      jobNumber
        ? getQuoteWorkOrderPreviewLabel({
            group,
            index,
            linkedJobNumber: jobNumber,
            quoteNumber: String(jobNumber),
          })
        : null,
    ])
  );
  const quoteLineGroupKeys = new Map<string, string>();

  quoteWorkGroups.forEach((group) => {
    [...group.laborLines, ...group.materialLines].forEach((line) => {
      quoteLineGroupKeys.set(line.id, group.key);
    });
  });

  const primaryMaterialIndex = Math.max(
    quoteLines.findIndex((line) => !isLaborQuoteLineLike(line)),
    0
  );
  const rows = quoteLines
    .map((line, index) => {
      const isLaborLine = isLaborQuoteLineLike(line);
      const catalogItem = getQuoteLineCatalogItem(line);
      const rawMaterialType = normalizeSalesLeadJobMaterial(
        catalogItem?.jobMaterialType || line.material_type || selectedLead?.desired_material_type
      );
      const materialLabel =
        cleanDisplayValue(catalogItem?.materialLabel) ||
        cleanDisplayValue(line.product_name) ||
        cleanDisplayValue(line.material_type) ||
        cleanDisplayValue(rawMaterialType) ||
        null;
      const lineScope = cleanDisplayValue(catalogItem?.group) || cleanDisplayValue(line.scope) || null;
      const lineDetails = buildSalesLeadJobLineDetails(line) || null;
      const nextMaterialType = isLaborLine
        ? getLaborPoMaterialForLine(
            {
              material_type: rawMaterialType,
              material_label: materialLabel,
              line_scope: lineScope,
              line_details: lineDetails,
            },
            fallbackJobMaterial
          )
        : rawMaterialType;
      const quantityValue = Number(line.quantity || 0);
      const poNumber =
        quoteGroupPoNumbers.get(quoteLineGroupKeys.get(line.id) || "") ??
        (jobNumber && isLaborLine ? formatLaborPoNumber(jobNumber, nextMaterialType) : null);

      return {
        poNumber,
        job_id: jobId,
        line_order: index + 1,
        material_type: cleanDisplayValue(nextMaterialType) || null,
        material_label: materialLabel,
        quantity: quantityValue > 0 ? Number(quantityValue.toFixed(2)) : null,
        unit: normalizeSalesLeadJobLineUnit(catalogItem?.quoteUnit || line.unit, nextMaterialType),
        line_scope: lineScope,
        line_details: lineDetails,
        include_in_packet: true,
        is_primary: index === primaryMaterialIndex,
      };
    })
    .filter(
      (row) =>
        row.material_type ||
        row.material_label ||
        row.quantity ||
        row.line_scope ||
        row.line_details
    );

  return {
    fallbackJobMaterial,
    poCandidates: jobNumber
      ? poBackedQuoteWorkGroups.map((group, index) => {
          const material = group.material || fallbackJobMaterial;
          const materialOnlySale = isMaterialOnlySaleQuoteWorkGroup(group);
          return {
            material,
            label: materialOnlySale ? `${getLaborPoMaterialLabel(material)} Material Sale` : getLaborPoMaterialLabel(material),
            poNumber:
              getQuoteWorkOrderPreviewLabel({
                group,
                index,
                linkedJobNumber: jobNumber,
                quoteNumber: String(jobNumber),
              }) || formatLaborPoNumber(jobNumber, material),
            poType: materialOnlySale ? "material" : getLaborPoType(material),
          };
        })
      : [],
    rows,
  };
}

export type SalesLeadDetailsSavePatch = {
  phone: string | null;
  email: string | null;
  address_line1: string | null;
  city: string | null;
  state: string | null;
  desired_material_type: string | null;
  notes: string | null;
};

export type SalesLeadDetailsSaveFocusField = "phone" | "email";

export type SalesLeadDetailsSaveModel = {
  activity: { type: SalesActivityType; summary: string; notes: string | null } | null;
  errorMessage: string | null;
  focusField: SalesLeadDetailsSaveFocusField | null;
  patch: SalesLeadDetailsSavePatch | null;
  successMessage: string;
};

export function buildSalesLeadDetailsSaveModel({
  addressLine1,
  city,
  desiredMaterialType,
  email,
  notes,
  phone,
  state,
}: {
  addressLine1: string;
  city: string;
  desiredMaterialType: string;
  email: string;
  notes: string;
  phone: string;
  state: string;
}): SalesLeadDetailsSaveModel {
  const cleanedPhone = cleanDisplayValue(phone);
  const cleanedEmail = cleanDisplayValue(email);
  const phoneError = getOptionalPhoneError(cleanedPhone, "Lead phone");

  if (phoneError) {
    return {
      activity: null,
      errorMessage: phoneError,
      focusField: "phone",
      patch: null,
      successMessage: "",
    };
  }

  const emailError = getOptionalEmailError(cleanedEmail, "Lead email");

  if (emailError) {
    return {
      activity: null,
      errorMessage: emailError,
      focusField: "email",
      patch: null,
      successMessage: "",
    };
  }

  return {
    activity: {
      type: "Internal Note",
      summary: "Lead details saved",
      notes: "Contact, material, or internal note details were updated.",
    },
    errorMessage: null,
    focusField: null,
    patch: {
      phone: cleanedPhone || null,
      email: cleanedEmail || null,
      address_line1: cleanDisplayValue(addressLine1) || null,
      city: cleanDisplayValue(city) || null,
      state: cleanDisplayValue(state) || null,
      desired_material_type: cleanDisplayValue(desiredMaterialType) || null,
      notes: cleanDisplayValue(notes) || null,
    },
    successMessage: "Lead details saved.",
  };
}

export type SalesLeadCreatePayload = {
  lead_name: string;
  phone: string | null;
  email: string | null;
  address_line1: string | null;
  city: string | null;
  state: string | null;
  desired_material_type: string | null;
  salesperson_user_id: string | null;
  salesperson_name: string;
  salesperson_email: string | null;
  customer_id: string | null;
  status: SalesLeadStatus;
  notes: string | null;
};

export type SalesLeadIntakeCreateModel = {
  errorMessage: string | null;
  existingCustomerId: string;
  hasAppointment: boolean;
  parsedInitialAppointmentDate: Date | null;
  payload: SalesLeadCreatePayload | null;
  salespersonEmail: string | null;
  salespersonName: string;
  salespersonUserId: string | null;
  startQuoteAfterSave: boolean;
};

export function buildSalesLeadCreatePayload({
  address,
  city,
  email,
  existingCustomerId,
  hasAppointment,
  leadName,
  leadNotes,
  materialType,
  phone,
  salespersonEmail,
  salespersonName,
  salespersonUserId,
  state,
}: {
  address: string;
  city: string;
  email: string;
  existingCustomerId: string;
  hasAppointment: boolean;
  leadName: string;
  leadNotes: string;
  materialType: string;
  phone: string;
  salespersonEmail: string | null;
  salespersonName: string;
  salespersonUserId: string | null;
  state: string;
}): SalesLeadCreatePayload {
  return {
    lead_name: leadName.trim(),
    phone: cleanDisplayValue(phone) || null,
    email: cleanDisplayValue(email) || null,
    address_line1: cleanDisplayValue(address) || null,
    city: cleanDisplayValue(city) || null,
    state: cleanDisplayValue(state) || null,
    desired_material_type: cleanDisplayValue(materialType) || null,
    salesperson_user_id: salespersonUserId,
    salesperson_name: salespersonName,
    salesperson_email: salespersonEmail,
    customer_id: existingCustomerId || null,
    status: hasAppointment ? "Appointment Set" : "New Lead",
    notes: cleanDisplayValue(leadNotes) || null,
  };
}

export function buildSalesLeadIntakeCreateModel({
  address,
  appointmentStartsAt,
  city,
  email,
  fallbackDisplayName,
  fallbackEmail,
  fallbackUserId,
  leadIntakeMode,
  leadName,
  leadNotes,
  materialType,
  phone,
  selectedExistingCustomer,
  selectedSalesperson,
  state,
}: {
  address: string;
  appointmentStartsAt: string;
  city: string;
  email: string;
  fallbackDisplayName: string;
  fallbackEmail: string;
  fallbackUserId: string | null;
  leadIntakeMode: LeadIntakeMode;
  leadName: string;
  leadNotes: string;
  materialType: string;
  phone: string;
  selectedExistingCustomer: Pick<CustomerDuplicateCandidate, "id"> | null | undefined;
  selectedSalesperson: Pick<SalespersonProfile, "displayName" | "email" | "userId"> | null | undefined;
  state: string;
}): SalesLeadIntakeCreateModel {
  const hasAppointment = Boolean(appointmentStartsAt);
  const parsedInitialAppointmentDate = hasAppointment ? new Date(appointmentStartsAt) : null;
  const existingCustomerId = selectedExistingCustomer?.id || "";
  const salespersonUserId = selectedSalesperson?.userId ?? fallbackUserId ?? null;
  const salespersonName = selectedSalesperson?.displayName || getSalespersonName(fallbackDisplayName, fallbackEmail);
  const salespersonEmail = selectedSalesperson?.email || fallbackEmail;
  const startQuoteAfterSave = leadIntakeMode === "quote";
  const emptyResult = {
    existingCustomerId,
    hasAppointment,
    parsedInitialAppointmentDate,
    payload: null,
    salespersonEmail,
    salespersonName,
    salespersonUserId,
    startQuoteAfterSave,
  };

  if (!leadName.trim()) {
    return {
      ...emptyResult,
      errorMessage: "Lead name is required.",
    };
  }

  if (parsedInitialAppointmentDate && Number.isNaN(parsedInitialAppointmentDate.getTime())) {
    return {
      ...emptyResult,
      errorMessage: "Appointment time is required.",
    };
  }

  const phoneError = getOptionalPhoneError(phone, "Lead phone");
  if (phoneError) {
    return {
      ...emptyResult,
      errorMessage: phoneError,
    };
  }

  const emailError = getOptionalEmailError(email, "Lead email");
  if (emailError) {
    return {
      ...emptyResult,
      errorMessage: emailError,
    };
  }

  return {
    ...emptyResult,
    errorMessage: null,
    payload: buildSalesLeadCreatePayload({
      address,
      city,
      email,
      existingCustomerId,
      hasAppointment,
      leadName,
      leadNotes,
      materialType,
      phone,
      salespersonEmail,
      salespersonName,
      salespersonUserId,
      state,
    }),
  };
}

export type InitialLeadAppointmentPayload = {
  lead_id: string;
  appointment_type: SalesAppointmentType;
  starts_at: string;
  salesperson_user_id: string | null;
  salesperson_name: string;
  salesperson_email: string | null;
  notes: string | null;
};

export type SalesLeadActivitySaveModel = {
  activity: {
    type: SalesActivityType;
    summary: string;
    notes: string | null;
    activityDate: string;
  } | null;
  errorMessage: string | null;
  shouldMarkLeadMeasured: boolean;
};

export type SalesLeadActivityInsertRow = {
  lead_id: string;
  activity_type: SalesActivityType;
  activity_date: string;
  summary: string | null;
  notes: string | null;
  created_by_email: string | null;
};

export type SalesAppointmentSavePayload = {
  lead_id: string;
  appointment_type: SalesAppointmentType;
  starts_at: string;
  salesperson_user_id: string | null;
  salesperson_name: string;
  salesperson_email: string | null;
  notes: string | null;
};

export type SalesAppointmentSaveModel = {
  activity: { type: SalesActivityType; summary: string; notes: string | null } | null;
  appointmentIdToUpdate: string | null;
  errorMessage: string | null;
  isEditingAppointment: boolean;
  payload: SalesAppointmentSavePayload | null;
  queryLabel: string;
  shouldMarkLeadAppointmentSet: boolean;
  successMessage: string;
};

export type SalesAppointmentStatusResultModel = {
  activity: { type: SalesActivityType; summary: string; notes: string | null };
  shouldMarkLeadMeasured: boolean;
  successMessage: string;
};

export function buildInitialLeadAppointmentPayload({
  appointmentStartsAt,
  appointmentType,
  leadId,
  leadNotes,
  salespersonEmail,
  salespersonName,
  salespersonUserId,
}: {
  appointmentStartsAt: Date | null;
  appointmentType: SalesAppointmentType;
  leadId: string;
  leadNotes: string;
  salespersonEmail: string | null;
  salespersonName: string;
  salespersonUserId: string | null;
}): InitialLeadAppointmentPayload {
  return {
    lead_id: leadId,
    appointment_type: appointmentType,
    starts_at: appointmentStartsAt?.toISOString() || new Date().toISOString(),
    salesperson_user_id: salespersonUserId,
    salesperson_name: salespersonName,
    salesperson_email: salespersonEmail,
    notes: cleanDisplayValue(leadNotes) || null,
  };
}

export function buildSalesLeadCreateActivityModel({
  appointmentDate,
  appointmentSaved,
  appointmentType,
  existingCustomerId,
  leadNotes,
}: {
  appointmentDate: Date | null;
  appointmentSaved: boolean;
  appointmentType: SalesAppointmentType;
  existingCustomerId: string;
  leadNotes: string;
}): { type: SalesActivityType; summary: string; notes: string | null } {
  return {
    type: appointmentSaved ? getActivityTypeForAppointment(appointmentType) : "Internal Note",
    summary: getLeadCreateActivitySummary({
      appointmentDate,
      appointmentSaved,
      appointmentType,
      existingCustomerId,
    }),
    notes: cleanDisplayValue(leadNotes) || null,
  };
}

export function buildSalesLeadActivitySaveModel({
  activityDate,
  activityNotes,
  activitySummary,
  activityType,
  leadStatus,
}: {
  activityDate: string;
  activityNotes: string;
  activitySummary: string;
  activityType: SalesActivityType;
  leadStatus: SalesLeadStatus;
}): SalesLeadActivitySaveModel {
  if (!cleanDisplayValue(activitySummary) && !cleanDisplayValue(activityNotes)) {
    return {
      activity: null,
      errorMessage: "Add a short activity summary or note.",
      shouldMarkLeadMeasured: false,
    };
  }

  const parsedActivityDate = new Date(activityDate);
  if (Number.isNaN(parsedActivityDate.getTime())) {
    return {
      activity: null,
      errorMessage: "Activity date is required.",
      shouldMarkLeadMeasured: false,
    };
  }

  return {
    activity: {
      type: activityType,
      summary: cleanDisplayValue(activitySummary) || activityType,
      notes: cleanDisplayValue(activityNotes) || null,
      activityDate: parsedActivityDate.toISOString(),
    },
    errorMessage: null,
    shouldMarkLeadMeasured:
      activityType === "Measure" && (leadStatus === "New Lead" || leadStatus === "Appointment Set"),
  };
}

export function buildSalesLeadActivityInsertRow({
  activityDate,
  createdByEmail,
  leadId,
  notes,
  summary,
  type,
}: {
  activityDate?: string;
  createdByEmail: string | null | undefined;
  leadId: string;
  notes?: string | null;
  summary: string | null;
  type: SalesActivityType;
}): SalesLeadActivityInsertRow {
  return {
    lead_id: leadId,
    activity_type: type,
    activity_date: activityDate || new Date().toISOString(),
    summary: cleanDisplayValue(summary) || null,
    notes: cleanDisplayValue(notes) || null,
    created_by_email: cleanDisplayValue(createdByEmail) || null,
  };
}

export function buildSalesAppointmentSaveModel({
  appointmentNotes,
  appointmentStartsAt,
  appointmentType,
  editingAppointmentId,
  fallbackDisplayName,
  fallbackEmail,
  fallbackUserId,
  lead,
  selectedSalesperson,
}: {
  appointmentNotes: string;
  appointmentStartsAt: string;
  appointmentType: SalesAppointmentType;
  editingAppointmentId: string | null;
  fallbackDisplayName: string;
  fallbackEmail: string;
  fallbackUserId: string | null;
  lead: Pick<
    SalesLead,
    "id" | "salesperson_email" | "salesperson_name" | "salesperson_user_id" | "status"
  >;
  selectedSalesperson: Pick<SalespersonProfile, "displayName" | "email" | "userId"> | null | undefined;
}): SalesAppointmentSaveModel {
  if (!appointmentStartsAt) {
    return {
      activity: null,
      appointmentIdToUpdate: editingAppointmentId,
      errorMessage: "Appointment time is required.",
      isEditingAppointment: Boolean(editingAppointmentId),
      payload: null,
      queryLabel: "Appointment save",
      shouldMarkLeadAppointmentSet: false,
      successMessage: "Appointment saved.",
    };
  }

  const parsedAppointmentDate = new Date(appointmentStartsAt);
  const isEditingAppointment = Boolean(editingAppointmentId);

  if (Number.isNaN(parsedAppointmentDate.getTime())) {
    return {
      activity: null,
      appointmentIdToUpdate: editingAppointmentId,
      errorMessage: "Appointment time is required.",
      isEditingAppointment,
      payload: null,
      queryLabel: isEditingAppointment ? "Appointment update" : "Appointment save",
      shouldMarkLeadAppointmentSet: false,
      successMessage: isEditingAppointment ? "Appointment updated." : "Appointment saved.",
    };
  }

  const appointmentSalespersonUserId =
    lead.salesperson_user_id || selectedSalesperson?.userId || fallbackUserId || null;
  const appointmentSalespersonName =
    lead.salesperson_name ||
    selectedSalesperson?.displayName ||
    getSalespersonName(fallbackDisplayName, fallbackEmail);
  const appointmentSalespersonEmail = lead.salesperson_email || selectedSalesperson?.email || fallbackEmail;
  const cleanedNotes = cleanDisplayValue(appointmentNotes) || null;

  return {
    activity: {
      type: getActivityTypeForAppointment(appointmentType),
      summary: `${getSalesAppointmentTypeLabel(appointmentType)} ${
        isEditingAppointment ? "updated" : "scheduled"
      } for ${parsedAppointmentDate.toLocaleString()}`,
      notes: cleanedNotes,
    },
    appointmentIdToUpdate: editingAppointmentId,
    errorMessage: null,
    isEditingAppointment,
    payload: {
      lead_id: lead.id,
      appointment_type: appointmentType,
      starts_at: parsedAppointmentDate.toISOString(),
      salesperson_user_id: appointmentSalespersonUserId,
      salesperson_name: appointmentSalespersonName,
      salesperson_email: appointmentSalespersonEmail,
      notes: cleanedNotes,
    },
    queryLabel: isEditingAppointment ? "Appointment update" : "Appointment save",
    shouldMarkLeadAppointmentSet: !isEditingAppointment && lead.status === "New Lead",
    successMessage: isEditingAppointment ? "Appointment updated." : "Appointment saved.",
  };
}

export function buildSalesAppointmentStatusResultModel({
  appointment,
  selectedLeadStatus,
  status,
}: {
  appointment: SalesAppointment;
  selectedLeadStatus: SalesLeadStatus | null | undefined;
  status: SalesAppointment["status"];
}): SalesAppointmentStatusResultModel {
  return {
    activity: {
      type: getActivityTypeForAppointment(appointment.appointment_type),
      summary: `${getSalesAppointmentTypeLabel(appointment.appointment_type)} marked ${status.toLowerCase()}`,
      notes: appointment.notes,
    },
    shouldMarkLeadMeasured:
      status === "Complete" &&
      appointment.appointment_type === "Measure" &&
      (selectedLeadStatus === "New Lead" || selectedLeadStatus === "Appointment Set"),
    successMessage: `Appointment ${status.toLowerCase()}.`,
  };
}

export function getLeadCreateActivitySummary({
  appointmentDate,
  appointmentSaved,
  appointmentType,
  existingCustomerId,
}: {
  appointmentDate: Date | null;
  appointmentSaved: boolean;
  appointmentType: SalesAppointmentType;
  existingCustomerId: string;
}) {
  if (appointmentSaved) {
    return `${appointmentType} scheduled for ${appointmentDate?.toLocaleString() || ""}`;
  }
  if (existingCustomerId) return "Quote intake linked to existing customer";
  return "Lead created";
}

export function getLeadCreateSuccessMessage({
  appointmentSaveError,
  existingCustomerId,
  startQuoteAfterSave,
}: {
  appointmentSaveError: string | null;
  existingCustomerId: string;
  startQuoteAfterSave: boolean;
}) {
  if (appointmentSaveError) {
    return `Lead saved, but the appointment could not be scheduled: ${appointmentSaveError}`;
  }
  if (!startQuoteAfterSave) return "Lead saved.";
  if (existingCustomerId) return "Existing customer linked. Quote workspace ready.";
  return "Lead saved. Quote workspace ready.";
}

export type SalesQuoteLineSavePayload = {
  lead_id: string;
  quote_work_group_id: string | null;
  material_type: string | null;
  product_name: string | null;
  scope: string | null;
  quantity: number | null;
  unit: SalesQuoteUnit;
  minimum_sell: number | null;
  sell_price: number | null;
  commission_amount: number | null;
  needs_review: boolean;
  notes: string | null;
};

export type SalesQuoteLineSaveModel = {
  cleanScope: string;
  isLaborDraft: boolean;
  lineNeedsReview: boolean;
  payload: SalesQuoteLineSavePayload;
  quoteLineNotes: string | null;
  savedMaterialType: string | null;
  savedProductName: string | null;
};

export type SalesQuoteLineSaveResultModel = {
  activity: { type: SalesActivityType; summary: string; notes: string | null };
  nextQuoteLines: SalesQuoteLine[];
  recentlyUpdatedQuoteLine: SalesQuoteLine | null;
};

export type SalesQuoteLineDeleteResultModel = {
  activity: { type: SalesActivityType; summary: string; notes: string | null };
  nextQuoteLines: SalesQuoteLine[];
  recentlyRemovedQuoteLine: SalesQuoteLine;
  recentlyUpdatedQuoteLine: SalesQuoteLine | null;
  shouldResetQuoteDraft: boolean;
};

export type SalesQuoteLineRestoreResultModel = {
  activity: { type: SalesActivityType; summary: string; notes: string | null };
  nextQuoteLines: SalesQuoteLine[];
};

export type SalesQuoteLineUpdateRestoreResultModel = {
  activity: { type: SalesActivityType; summary: string; notes: string | null };
  nextQuoteLines: SalesQuoteLine[];
  shouldRestartEditing: boolean;
};

export type SalesQuoteLineReviewResolveResultModel = {
  activity: { type: SalesActivityType; summary: string; notes: string | null };
  shouldClearDraftReview: boolean;
};

export type SalesQuoteLineRestorePayload = {
  lead_id: string;
  quote_work_group_id: string | null;
  material_type: string | null;
  product_name: string | null;
  scope: string | null;
  quantity: number | null;
  unit: SalesQuoteUnit | null;
  minimum_sell: number | null;
  sell_price: number | null;
  commission_amount: number | null;
  needs_review: boolean;
  notes: string | null;
};
export type SalesQuoteLineRestoreUpdatePayload = Omit<SalesQuoteLineRestorePayload, "lead_id">;

export function buildSalesQuoteLineRemovalActivity(
  line: Pick<SalesQuoteLine, "material_type" | "product_name">
): { type: SalesActivityType; summary: string; notes: string | null } {
  return {
    type: "Product Selected",
    summary: "Quote line removed",
    notes: [line.material_type, line.product_name].filter(Boolean).join(" / ") || null,
  };
}

export function buildSalesQuoteLinesAddedResultModel({
  schemaFallbackUsed = false,
  savedLines,
}: {
  schemaFallbackUsed?: boolean;
  savedLines: SalesQuoteLine[];
}) {
  const lineCount = savedLines.length;
  const summary = `${lineCount} quote line item${lineCount === 1 ? "" : "s"} added`;

  return {
    activity: {
      type: "Product Selected" as SalesActivityType,
      summary,
      notes: savedLines.map((line) => getQuoteLineLabel(line)).join("\n") || null,
    },
    successMessage: schemaFallbackUsed
      ? "Quote lines added. Run the quote work-group SQL to enable exact material-to-work-order linking."
      : `${summary}.`,
  };
}

export function buildSalesQuoteLineRestorePayload({
  leadId,
  line,
}: {
  leadId: string;
  line: SalesQuoteLine;
}): SalesQuoteLineRestorePayload {
  return {
    lead_id: leadId,
    quote_work_group_id: line.quote_work_group_id,
    material_type: line.material_type,
    product_name: line.product_name,
    scope: line.scope,
    quantity: line.quantity,
    unit: line.unit,
    minimum_sell: line.minimum_sell,
    sell_price: line.sell_price,
    commission_amount: line.commission_amount,
    needs_review: line.needs_review,
    notes: line.notes,
  };
}

export function buildSalesQuoteLineRestoreUpdatePayload(
  line: SalesQuoteLine
): SalesQuoteLineRestoreUpdatePayload {
  return {
    quote_work_group_id: line.quote_work_group_id,
    material_type: line.material_type,
    product_name: line.product_name,
    scope: line.scope,
    quantity: line.quantity,
    unit: line.unit,
    minimum_sell: line.minimum_sell,
    sell_price: line.sell_price,
    commission_amount: line.commission_amount,
    needs_review: line.needs_review,
    notes: line.notes,
  };
}

export function buildSalesQuoteLineRestoreActivity(
  line: Pick<SalesQuoteLine, "material_type" | "product_name">
): { type: SalesActivityType; summary: string; notes: string } {
  return {
    type: "Product Selected",
    summary: "Quote line restored",
    notes: getQuoteLineLabel(line),
  };
}

export function buildSalesQuoteLineDeleteResultModel({
  deletedQuoteLine,
  editingQuoteLineId,
  recentlyUpdatedQuoteLine,
  selectedQuoteLines,
}: {
  deletedQuoteLine: SalesQuoteLine;
  editingQuoteLineId: string | null;
  recentlyUpdatedQuoteLine: SalesQuoteLine | null;
  selectedQuoteLines: SalesQuoteLine[];
}): SalesQuoteLineDeleteResultModel {
  return {
    activity: buildSalesQuoteLineRemovalActivity(deletedQuoteLine),
    nextQuoteLines: selectedQuoteLines.filter((line) => line.id !== deletedQuoteLine.id),
    recentlyRemovedQuoteLine: deletedQuoteLine,
    recentlyUpdatedQuoteLine:
      recentlyUpdatedQuoteLine?.id === deletedQuoteLine.id ? null : recentlyUpdatedQuoteLine,
    shouldResetQuoteDraft: editingQuoteLineId === deletedQuoteLine.id,
  };
}

export function buildSalesQuoteLineRestoreResultModel({
  restoredQuoteLine,
  selectedQuoteLines,
}: {
  restoredQuoteLine: SalesQuoteLine;
  selectedQuoteLines: SalesQuoteLine[];
}): SalesQuoteLineRestoreResultModel {
  return {
    activity: buildSalesQuoteLineRestoreActivity(restoredQuoteLine),
    nextQuoteLines: [...selectedQuoteLines, restoredQuoteLine],
  };
}

export function buildSalesQuoteLineUpdateRestoreResultModel({
  editingQuoteLineId,
  restoredQuoteLine,
  selectedQuoteLines,
}: {
  editingQuoteLineId: string | null;
  restoredQuoteLine: SalesQuoteLine;
  selectedQuoteLines: SalesQuoteLine[];
}): SalesQuoteLineUpdateRestoreResultModel {
  return {
    activity: {
      type: "Product Selected",
      summary: "Quote line update undone",
      notes: getQuoteLineLabel(restoredQuoteLine),
    },
    nextQuoteLines: selectedQuoteLines.map((line) =>
      line.id === restoredQuoteLine.id ? restoredQuoteLine : line
    ),
    shouldRestartEditing: editingQuoteLineId === restoredQuoteLine.id,
  };
}

export function buildSalesQuoteLineReviewResolveResultModel({
  editingQuoteLineId,
  reviewedQuoteLine,
}: {
  editingQuoteLineId: string | null;
  reviewedQuoteLine: Pick<SalesQuoteLine, "id" | "material_type" | "product_name">;
}): SalesQuoteLineReviewResolveResultModel {
  return {
    activity: {
      type: "Product Selected",
      summary: "Quote review cleared",
      notes: getQuoteLineLabel(reviewedQuoteLine),
    },
    shouldClearDraftReview: editingQuoteLineId === reviewedQuoteLine.id,
  };
}

export function mergeSavedSalesQuoteLine({
  quoteLines,
  savedQuoteLine,
}: {
  quoteLines: SalesQuoteLine[];
  savedQuoteLine: SalesQuoteLine;
}) {
  const currentHasLine = quoteLines.some((line) => line.id === savedQuoteLine.id);
  if (currentHasLine) {
    return quoteLines.map((line) => (line.id === savedQuoteLine.id ? savedQuoteLine : line));
  }

  return [...quoteLines, savedQuoteLine];
}

export function buildSalesQuoteLineSaveResultModel({
  cleanScope,
  isEditingQuoteLine,
  previousQuoteLine,
  quoteLineNotes,
  savedMaterialType,
  savedProductName,
  savedQuoteLine,
  selectedQuoteLines,
}: {
  cleanScope: string;
  isEditingQuoteLine: boolean;
  previousQuoteLine: SalesQuoteLine | null;
  quoteLineNotes: string | null;
  savedMaterialType: string | null;
  savedProductName: string | null;
  savedQuoteLine: SalesQuoteLine;
  selectedQuoteLines: SalesQuoteLine[];
}): SalesQuoteLineSaveResultModel {
  const nextQuoteLines = isEditingQuoteLine
    ? selectedQuoteLines.map((line) => (line.id === savedQuoteLine.id ? savedQuoteLine : line))
    : [...selectedQuoteLines, savedQuoteLine];

  return {
    activity: {
      type: "Product Selected",
      summary:
        [savedMaterialType, savedProductName]
          .filter(Boolean)
          .join(" / ") || (isEditingQuoteLine ? "Quote line updated" : "Quote line added"),
      notes:
        quoteLineNotes ||
        cleanScope ||
        (isEditingQuoteLine ? "Quote line updated." : null),
    },
    nextQuoteLines,
    recentlyUpdatedQuoteLine: isEditingQuoteLine ? previousQuoteLine : null,
  };
}

export function buildSalesQuoteLineSaveModel({
  catalogItem,
  leadId,
  quoteWorkGroupId,
  quoteCommission,
  quoteLineHasAmount,
  quoteLineKind,
  quoteMaterialType,
  quoteMaterialWorkGroupKey,
  quoteNeedsReview,
  quoteNotes,
  quotePaddingDetails,
  quotePaddingMode,
  quoteProductName,
  quoteProductSource,
  quoteQuantity,
  quoteScope,
  quoteSellPrice,
  quoteUnit,
  selectedLeadCommissionRate,
}: {
  catalogItem: RateBookLineCatalogItem | null;
  leadId: string;
  quoteWorkGroupId: string | null;
  quoteCommission: string;
  quoteLineHasAmount: boolean;
  quoteLineKind: QuoteLineKind;
  quoteMaterialType: string;
  quoteMaterialWorkGroupKey: string;
  quoteNeedsReview: boolean;
  quoteNotes: string;
  quotePaddingDetails: string;
  quotePaddingMode: QuotePaddingMode;
  quoteProductName: string;
  quoteProductSource: QuoteProductSource;
  quoteQuantity: string;
  quoteScope: string;
  quoteSellPrice: string;
  quoteUnit: SalesQuoteUnit;
  selectedLeadCommissionRate: number | null;
}): SalesQuoteLineSaveModel {
  const quantity = parseOptionalNumber(quoteQuantity);
  const sellPrice = parseOptionalNumber(quoteSellPrice);
  const typedCommission = parseOptionalNumber(quoteCommission);

  if ([quantity, sellPrice, typedCommission].some((value) => Number.isNaN(value))) {
    throw new Error("Quote amounts must be valid numbers.");
  }

  const commission =
    quoteLineHasAmount && typedCommission === null && sellPrice && selectedLeadCommissionRate !== null
      ? Number((Number(sellPrice) * (Number(selectedLeadCommissionRate) / 100)).toFixed(2))
      : quoteLineHasAmount
      ? typedCommission
      : null;
  const lineNeedsReview = quoteNeedsReview || (quoteLineHasAmount && !sellPrice);
  const isLaborDraft = quoteLineKind === "labor";
  const cleanScope = cleanDisplayValue(quoteScope);
  const cleanProductName = cleanDisplayValue(quoteProductName);
  const cleanMaterialType = cleanDisplayValue(quoteMaterialType);
  const shouldSavePadding = !isLaborDraft && isCarpetMaterial(cleanMaterialType);
  const isMaterialOnlySale =
    !isLaborDraft && quoteMaterialWorkGroupKey === MATERIAL_ONLY_QUOTE_WORK_GROUP_KEY;
  const savedMaterialType = catalogItem ? catalogItem.salesMaterialType : isLaborDraft ? "Labor" : cleanMaterialType || null;
  const savedProductName = isLaborDraft
    ? catalogItem?.materialLabel || cleanProductName || cleanMaterialType || "Install Labor"
    : cleanProductName || null;
  const savedScope = catalogItem ? catalogItem.group : cleanScope || null;
  const quoteNotesBody = isLaborDraft && !catalogItem ? "" : quoteNotes;
  const quoteLineNotes =
    buildQuoteLineNotesWithProductSource(
      quoteNotesBody,
      isLaborDraft ? "unknown" : quoteProductSource,
      shouldSavePadding ? quotePaddingMode : "not_applicable",
      shouldSavePadding ? quotePaddingDetails : "",
      catalogItem,
      isMaterialOnlySale
    ) || null;

  return {
    cleanScope,
    isLaborDraft,
    lineNeedsReview,
    payload: {
      lead_id: leadId,
      quote_work_group_id: quoteWorkGroupId,
      material_type: savedMaterialType,
      product_name: savedProductName,
      scope: savedScope,
      quantity,
      unit: catalogItem ? catalogItem.quoteUnit : quoteUnit,
      minimum_sell: null,
      sell_price: quoteLineHasAmount ? sellPrice : null,
      commission_amount: commission,
      needs_review: lineNeedsReview,
      notes: quoteLineNotes,
    },
    quoteLineNotes,
    savedMaterialType,
    savedProductName,
  };
}

export function getSalesQuoteLineMaterialSaveBlocker({
  quoteLineKind,
  quoteMaterialType,
  quoteMaterialWorkGroupKey,
  selectedMaterialWorkGroup,
  workGroupOptionCount,
}: {
  quoteLineKind: QuoteLineKind;
  quoteMaterialType: string;
  quoteMaterialWorkGroupKey: string;
  selectedMaterialWorkGroup: MaterialQuoteWorkGroupOptionModel | null | undefined;
  workGroupOptionCount: number;
}) {
  if (quoteLineKind !== "material") return "";
  const isMaterialOnlySale = quoteMaterialWorkGroupKey === MATERIAL_ONLY_QUOTE_WORK_GROUP_KEY;

  if (workGroupOptionCount === 0 && !isMaterialOnlySale) {
    return "Add a labor/install line before attaching material to a work order.";
  }

  if (!quoteMaterialWorkGroupKey) {
    return "Select which work order this material belongs to before saving.";
  }

  if (!cleanDisplayValue(quoteMaterialType)) {
    return "Select a work order group or material type before saving material.";
  }

  if (!selectedMaterialWorkGroup && !isMaterialOnlySale) {
    return "Select a valid work order group before saving material.";
  }

  return "";
}

export function resolveSalesQuoteLineWorkGroupId({
  editingQuoteLineWorkGroupId,
  ensuredMaterialWorkGroupId,
  quoteLineKind,
  quoteMaterialWorkGroupKey,
  selectedMaterialWorkGroup,
}: {
  editingQuoteLineWorkGroupId?: string | null;
  ensuredMaterialWorkGroupId?: string | null;
  quoteLineKind: QuoteLineKind;
  quoteMaterialWorkGroupKey: string;
  selectedMaterialWorkGroup: MaterialQuoteWorkGroupOptionModel | null | undefined;
}) {
  if (quoteLineKind !== "material") {
    return editingQuoteLineWorkGroupId || createQuoteWorkGroupId();
  }

  if (quoteMaterialWorkGroupKey === MATERIAL_ONLY_QUOTE_WORK_GROUP_KEY) {
    return editingQuoteLineWorkGroupId || createQuoteWorkGroupId();
  }

  return (
    ensuredMaterialWorkGroupId ||
    selectedMaterialWorkGroup?.quoteWorkGroupId ||
    (isQuoteWorkGroupUuid(quoteMaterialWorkGroupKey) ? quoteMaterialWorkGroupKey : null)
  );
}

export function getQuoteMaterialSummary({
  selectedLead,
  selectedMaterialQuoteLines,
}: {
  selectedLead: SalesLead | null;
  selectedMaterialQuoteLines: SalesQuoteLine[];
}) {
  if (selectedMaterialQuoteLines.length === 0) {
    return cleanDisplayValue(selectedLead?.desired_material_type) || "No material selected";
  }

  const materialLabels = Array.from(
    new Set(
      selectedMaterialQuoteLines
        .map((line) => cleanDisplayValue(line.product_name) || cleanDisplayValue(line.material_type))
        .filter(Boolean)
    )
  );

  return materialLabels.slice(0, 2).join(" + ") || "Material selected";
}

export function getQuotePrimaryQuantity({
  selectedLaborQuoteLines,
  selectedMaterialQuoteLines,
  selectedQuoteLines,
}: {
  selectedLaborQuoteLines: SalesQuoteLine[];
  selectedMaterialQuoteLines: SalesQuoteLine[];
  selectedQuoteLines: SalesQuoteLine[];
}) {
  const hasPositiveQuantity = (line: SalesQuoteLine) => {
    const quantity = Number(line.quantity || 0);
    return Number.isFinite(quantity) && quantity > 0;
  };
  const primaryQuantityLine =
    selectedLaborQuoteLines.find((line) => isInstallLaborQuantitySource(line) && hasPositiveQuantity(line)) ??
    selectedLaborQuoteLines.find(hasPositiveQuantity) ??
    selectedMaterialQuoteLines.find(hasPositiveQuantity) ??
    selectedQuoteLines.find(hasPositiveQuantity) ??
    null;

  if (!primaryQuantityLine) return "No quantity";

  const quantity =
    primaryQuantityLine.quantity === null || primaryQuantityLine.quantity === undefined
      ? ""
      : formatQuoteNumberInput(primaryQuantityLine.quantity);

  return quantity ? `${quantity} ${primaryQuantityLine.unit || ""}`.trim() : "No quantity";
}

export function shouldShowQuotePadding({
  selectedLead,
  selectedMaterialQuoteLines,
}: {
  selectedLead: SalesLead | null;
  selectedMaterialQuoteLines: SalesQuoteLine[];
}) {
  if (
    selectedMaterialQuoteLines.some(
      (line) => isCarpetMaterial(line.material_type) || isCarpetMaterial(line.product_name)
    )
  ) {
    return true;
  }

  return selectedMaterialQuoteLines.length === 0 && isCarpetMaterial(selectedLead?.desired_material_type);
}

export function getQuoteAddressLine(selectedLead: SalesLead | null) {
  if (!selectedLead) return "--";
  return [selectedLead.address_line1, selectedLead.city, selectedLead.state].filter(Boolean).join(", ") || "--";
}

export function toLocalDateTimeInput(value: Date) {
  const offset = value.getTimezoneOffset();
  const local = new Date(value.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 16);
}

export function getTodayAppointmentDefault() {
  const date = new Date();
  date.setHours(date.getHours() + 2, 0, 0, 0);
  return toLocalDateTimeInput(date);
}

export function getAppointmentDraftDefault(daysFromNow = 1, hour = 9) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  date.setHours(hour, 0, 0, 0);
  return toLocalDateTimeInput(date);
}

export function toDateKey(value: Date | string) {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addMonths(value: Date, amount: number) {
  return new Date(value.getFullYear(), value.getMonth() + amount, 1);
}

export function getMonthCalendarDays(monthDate: Date) {
  const firstOfMonth = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
  const start = new Date(firstOfMonth);
  start.setDate(firstOfMonth.getDate() - firstOfMonth.getDay());

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

export function formatMonthLabel(value: Date) {
  return value.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

export function formatTimeLabel(value: string | null | undefined) {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function formatAppointmentDateTime(value: string | null | undefined) {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatSimpleDateLabel(value: string | Date | null | undefined) {
  if (!value) return "--";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function getStartOfLocalDay(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

function addCalendarDays(value: Date, days: number) {
  const next = new Date(value);
  next.setDate(next.getDate() + days);
  return next;
}

export function getQuoteIssuedDate(lead: Pick<SalesLead, "quote_ready_at" | "updated_at" | "created_at">) {
  const source = lead.quote_ready_at || lead.updated_at || lead.created_at;
  if (!source) return null;
  const date = new Date(source);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function getLeadQuoteExpirationInfo({
  lead,
  nowSnapshot,
}: {
  lead: Pick<SalesLead, "quote_ready_at" | "updated_at" | "created_at">;
  nowSnapshot: number;
}) {
  const quoteDate = getQuoteIssuedDate(lead);
  if (!quoteDate) {
    return {
      expiresAt: null,
      label: `${QUOTE_VALID_DAYS} days from quote date`,
      daysUntilExpiration: null,
      state: "none" as const,
    };
  }

  const expiresAt = addCalendarDays(quoteDate, QUOTE_VALID_DAYS);
  const today = getStartOfLocalDay(new Date(nowSnapshot));
  const expirationDay = getStartOfLocalDay(expiresAt);
  const daysUntilExpiration = Math.ceil((expirationDay.getTime() - today.getTime()) / 86_400_000);
  const state: SalesLeadPipelineHealth["quoteExpirationState"] =
    daysUntilExpiration < 0
      ? "expired"
      : daysUntilExpiration <= QUOTE_EXPIRING_SOON_DAYS
        ? "expiring"
        : "active";

  return {
    expiresAt,
    label: formatSimpleDateLabel(expiresAt),
    daysUntilExpiration,
    state,
  };
}

export function shouldAutoExpireLeadQuote({
  lead,
  nowSnapshot,
  quoteLineCount,
}: {
  lead: Pick<
    SalesLead,
    "status" | "customer_id" | "job_id" | "sold_at" | "office_approved_at" | "quote_ready_at" | "updated_at" | "created_at"
  >;
  nowSnapshot: number;
  quoteLineCount: number;
}) {
  if (lead.status !== "Quote Given") return false;
  if (lead.customer_id || lead.job_id || lead.sold_at || lead.office_approved_at) return false;
  if (quoteLineCount <= 0) return false;
  return getLeadQuoteExpirationInfo({ lead, nowSnapshot }).state === "expired";
}

export function getAutoExpiredQuoteLeads({
  leads,
  quoteLines,
  nowSnapshot,
}: {
  leads: SalesLead[];
  quoteLines: SalesQuoteLine[];
  nowSnapshot: number;
}) {
  const quoteLineCountByLead = new Map<string, number>();
  quoteLines.forEach((line) => {
    quoteLineCountByLead.set(line.lead_id, (quoteLineCountByLead.get(line.lead_id) ?? 0) + 1);
  });

  return leads.filter((lead) =>
    shouldAutoExpireLeadQuote({
      lead,
      nowSnapshot,
      quoteLineCount: quoteLineCountByLead.get(lead.id) ?? 0,
    })
  );
}

export function buildAutoExpiredQuoteActivityRows({
  leads,
  expiredAt,
  createdByEmail,
}: {
  leads: SalesLead[];
  expiredAt: string;
  createdByEmail: string | null;
}) {
  return leads.map((lead) => ({
    lead_id: lead.id,
    activity_type: "Status Change" as SalesActivityType,
    activity_date: expiredAt,
    summary: "Quote expired and moved to Lost Quotes",
    notes: `Sent quote was open for more than ${QUOTE_VALID_DAYS} days. Quote lines, documents, customer links, and job links were preserved for reopening.`,
    created_by_email: createdByEmail,
  }));
}

export function buildAutoExpiredQuotePersistenceModel({
  createdByEmail,
  leads,
  nowSnapshot,
}: {
  createdByEmail: string | null;
  leads: SalesLead[];
  nowSnapshot: number;
}) {
  const expiredAt = new Date(nowSnapshot).toISOString();
  const expiredLeadIds = leads.map((lead) => lead.id);
  const activityRows = buildAutoExpiredQuoteActivityRows({
    createdByEmail,
    expiredAt,
    leads,
  });

  return {
    activityRows,
    expiredAt,
    expiredLeadIds,
  };
}

export function applyAutoExpiredQuoteLeadStatuses({
  expiredLeadIds,
  leads,
}: {
  expiredLeadIds: string[];
  leads: SalesLead[];
}) {
  if (expiredLeadIds.length === 0) return leads;
  const expiredLeadIdSet = new Set(expiredLeadIds);
  return leads.map((lead) => (expiredLeadIdSet.has(lead.id) ? { ...lead, status: "Lost" as const } : lead));
}

export function applyAutoExpiredQuoteAppointmentCleanup({
  appointments,
  expiredLeadIds,
}: {
  appointments: SalesAppointment[];
  expiredLeadIds: string[];
}) {
  if (expiredLeadIds.length === 0) return appointments;
  const expiredLeadIdSet = new Set(expiredLeadIds);
  return appointments.map((appointment) =>
    expiredLeadIdSet.has(appointment.lead_id) && appointment.status === "Scheduled"
      ? { ...appointment, status: "Canceled" as const }
      : appointment
  );
}

export function buildAutoExpiredQuoteSuccessMessage(count: number) {
  return `${count} expired quote${count === 1 ? "" : "s"} moved to Lost Quotes. Use the Lost filter to reopen if the customer comes back.`;
}

export function getQuoteDateLabels({
  approvalActivityDate,
  nowSnapshot,
}: {
  approvalActivityDate: string | null | undefined;
  nowSnapshot: string | number | Date;
}) {
  const quoteDate = approvalActivityDate ? new Date(approvalActivityDate) : new Date(nowSnapshot);
  const selectedQuoteDateLabel = formatSimpleDateLabel(quoteDate);

  if (Number.isNaN(quoteDate.getTime())) {
    return {
      selectedQuoteDateLabel,
      selectedQuoteExpirationLabel: `${QUOTE_VALID_DAYS} days from quote date`,
    };
  }

  const expires = addCalendarDays(quoteDate, QUOTE_VALID_DAYS);

  return {
    selectedQuoteDateLabel,
    selectedQuoteExpirationLabel: formatSimpleDateLabel(expires),
  };
}

export function getQuoteExpirationStatusLabel({
  fallbackExpirationLabel,
  health,
  leadStatus,
}: {
  fallbackExpirationLabel?: string;
  health: SalesLeadPipelineHealth | undefined;
  leadStatus: SalesLeadStatus;
}) {
  const expirationLabel = health?.quoteExpirationLabel || fallbackExpirationLabel || "";
  if (!expirationLabel || expirationLabel === "--") return "";

  if (health?.quoteExpirationState === "expired") {
    return `Expired ${expirationLabel}`;
  }

  if (health?.quoteExpirationState === "expiring") {
    if (health.quoteExpirationDaysUntil === 0) return `Expires today (${expirationLabel})`;
    if (health.quoteExpirationDaysUntil === 1) return `Expires tomorrow (${expirationLabel})`;
    if (typeof health.quoteExpirationDaysUntil === "number") {
      return `Expires in ${health.quoteExpirationDaysUntil} days (${expirationLabel})`;
    }
    return `Expires soon (${expirationLabel})`;
  }

  if (leadStatus === "Lost") {
    return `Lost quote; valid through ${expirationLabel}`;
  }

  return `Valid through ${expirationLabel}`;
}

export function getSelectedScheduledAppointments(appointments: SalesAppointment[]) {
  return appointments
    .filter((appointment) => appointment.status === "Scheduled")
    .slice()
    .sort((left, right) => new Date(left.starts_at).getTime() - new Date(right.starts_at).getTime());
}

export function getSelectedOpenQuoteFollowUp(appointments: SalesAppointment[]) {
  return appointments.find(
    (appointment) => appointment.appointment_type === "Quote Follow-up" && appointment.status === "Scheduled"
  ) ?? null;
}

export function formatSimpleDateTimeLabel(value: string | Date | null | undefined) {
  if (!value) return "--";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function escapeHtml(value: string | number | null | undefined) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function getSalespersonName(identityName: string, fallbackEmail: string) {
  return cleanDisplayValue(identityName) || cleanDisplayValue(fallbackEmail)?.split("@")[0] || "";
}

export function getLeadStatusConfirmLabel(status: SalesLeadStatus) {
  switch (status) {
    case "Quote Ready":
      return "Mark Quote Ready";
    case "Quote Given":
      return "Mark Quote Given";
    case "Sold Pending Review":
      return "Send To Review";
    case "Approved":
      return "Approve Lead";
    case "Lost":
      return "Lost Quote";
    default:
      return "Change Stage";
  }
}

export function getLeadStatusConfirmTone(status: SalesLeadStatus): "danger" | "primary" | "neutral" {
  if (status === "Lost") return "danger";
  if (status === "Quote Ready" || status === "Quote Given" || status === "Sold Pending Review" || status === "Approved") {
    return "primary";
  }
  return "neutral";
}

export function shouldAutoAdvanceLeadToSoldReview(status: SalesLeadStatus) {
  const currentIndex = SALES_LEAD_STATUSES.indexOf(status);
  const soldReviewIndex = SALES_LEAD_STATUSES.indexOf("Sold Pending Review");
  return currentIndex >= 0 && currentIndex < soldReviewIndex;
}

export function isLeadApprovedForCustomerHandoff(
  lead: Pick<SalesLead, "status" | "sold_at" | "office_approved_at">,
  approvalActivity: SalesLeadActivity | null | undefined
) {
  return Boolean(
    lead.office_approved_at ||
      lead.sold_at ||
      approvalActivity ||
      lead.status === "Sold Pending Review" ||
      lead.status === "Approved"
  );
}

export function getPipelineRepairAction(signal: PipelineSignal): PipelineRepairAction | null {
  if (signal.tone === "ready") return null;
  if (signal.label === "Contact") return "contact";
  if (signal.label === "Address") return "address";
  if (signal.label.startsWith("Review")) return "quote";
  if (signal.label === "Product" || signal.label === "Product Handling") return "product";
  if (signal.label === "Floor Plan" || signal.label === "Packet Docs") return "documents";
  if (
    signal.label.startsWith("Overdue") ||
    signal.label === "Follow-Up" ||
    signal.label.startsWith("Expires") ||
    signal.label === "Expired"
  ) return "appointment";
  if (signal.label === "No Job") return "job";
  return null;
}

export function getPipelineSignalActionLabel(signal: PipelineSignal) {
  const action = getPipelineRepairAction(signal);
  if (action === "contact") return "Open contact fields";
  if (action === "address") return "Open address field";
  if (action === "quote") return "Open quote review";
  if (action === "product") {
    if (signal.label === "Product Handling") return "Set product handling";
    return "Set product selection";
  }
  if (action === "documents") return "Open lead documents";
  if (action === "appointment") return "Open visits";
  if (action === "job") return "Open job handoff";
  return undefined;
}

export function getPipelineSignalNextAction(signal: PipelineSignal): PipelineSignalNextAction | null {
  const action = getPipelineRepairAction(signal);

  if (action === "contact") {
    return {
      title: "Add contact method",
      detail: "Add a phone number or email before moving the quote forward.",
      buttonLabel: "Fix Contact",
    };
  }

  if (action === "address") {
    return {
      title: "Add job address",
      detail: "The lead needs an address before it can move cleanly into job handoff.",
      buttonLabel: "Fix Address",
    };
  }

  if (action === "quote") {
    return {
      title: signal.label.startsWith("Review") ? "Clear quote review" : "Add quote detail",
      detail: signal.label.startsWith("Review")
        ? "Review the flagged quote lines before sold review or approval."
        : "Add quote lines and sell amounts before marking this lead quoted.",
      buttonLabel: signal.label.startsWith("Review") ? "Review flagged lines" : "Open Quote",
    };
  }

  if (action === "product") {
    return {
      title: "Set product",
      detail: "Mark customer product, samples during measure, selected during measure, follow-up, or a separate selection visit only when needed.",
      buttonLabel: "Set Product",
    };
  }

  if (action === "documents") {
    return {
      title: "Include packet documents",
      detail:
        "Choose which lead documents should be included in the packet. Floor plans can be added when available, but they are not required.",
      buttonLabel: "Open Packet Docs",
    };
  }

  if (action === "appointment") {
    const isExpirationSignal = signal.label.startsWith("Expires") || signal.label === "Expired";
    return {
      title: signal.label.startsWith("Overdue")
        ? "Resolve overdue visit"
        : isExpirationSignal
          ? "Quote expiration follow-up"
          : "Schedule follow-up",
      detail: signal.label.startsWith("Overdue")
          ? "Complete, edit, or cancel the overdue touchpoint so the lead is current."
          : isExpirationSignal
            ? "Follow up before the quote ages out or reopen it from Lost Quotes if the customer comes back."
          : "Schedule the next quote follow-up before the lead goes cold.",
      buttonLabel: signal.label.startsWith("Overdue") ? "Open Visits" : "Schedule Follow-Up",
    };
  }

  if (action === "job") {
    return {
      title: "Finish job handoff",
      detail: "The lead has a customer profile but no linked job yet.",
      buttonLabel: "Open Handoff",
    };
  }

  return null;
}

export function getPipelinePrioritySignal(health: SalesLeadPipelineHealth | undefined) {
  return health?.signals.find((signal) => getPipelineRepairAction(signal)) ?? null;
}

export function buildSalesLeadPipelineHealth({
  appointments,
  leadDocuments,
  leads,
  nowSnapshot,
  quoteLines,
}: {
  appointments: SalesAppointment[];
  leadDocuments: SalesLeadDocument[];
  leads: SalesLead[];
  nowSnapshot: number;
  quoteLines: SalesQuoteLine[];
}) {
  const quoteLinesByLead = new Map<string, SalesQuoteLine[]>();
  const documentsByLead = new Map<string, SalesLeadDocument[]>();
  const appointmentsByLead = new Map<string, SalesAppointment[]>();

  quoteLines.forEach((line) => {
    const current = quoteLinesByLead.get(line.lead_id) ?? [];
    current.push(line);
    quoteLinesByLead.set(line.lead_id, current);
  });

  leadDocuments.forEach((document) => {
    const current = documentsByLead.get(document.lead_id) ?? [];
    current.push(document);
    documentsByLead.set(document.lead_id, current);
  });

  appointments.forEach((appointment) => {
    const current = appointmentsByLead.get(appointment.lead_id) ?? [];
    current.push(appointment);
    appointmentsByLead.set(appointment.lead_id, current);
  });

  return new Map(
    leads.map((lead) => {
      const leadQuoteLines = quoteLinesByLead.get(lead.id) ?? [];
      const quoteTotals = getQuoteLineTotals(leadQuoteLines);
      const leadDocs = documentsByLead.get(lead.id) ?? [];
      const packetDocs = leadDocs.filter((document) => document.include_on_work_order);
      const hasPacketFloorPlan = packetDocs.some(
        (document) => cleanDisplayValue(document.document_type).toLowerCase() === "floor plan"
      );
      const leadAppointments = (appointmentsByLead.get(lead.id) ?? [])
        .filter((appointment) => appointment.status === "Scheduled")
        .slice()
        .sort((left, right) => new Date(left.starts_at).getTime() - new Date(right.starts_at).getTime());
      const overdueAppointments = leadAppointments.filter(
        (appointment) => new Date(appointment.starts_at).getTime() < nowSnapshot
      );
      const openQuoteFollowUp = leadAppointments.find(
        (appointment) => appointment.appointment_type === "Quote Follow-up"
      );
      const quoteReviewCount = leadQuoteLines.filter((line) => line.needs_review).length;
      const quoteExpiration = getLeadQuoteExpirationInfo({ lead, nowSnapshot });
      const productPathNeedsAction =
        leadQuoteLines.length > 0 && getQuoteProductPathSummary(leadQuoteLines).needsAction;
      const waitingOnJob = isSalesLeadWaitingOnJob(lead);
      const hasContact = hasLeadContact(lead);
      const hasAddress = Boolean(cleanDisplayValue(lead.address_line1));
      const detailsRequired =
        leadQuoteLines.length > 0 ||
        Boolean(lead.customer_id) ||
        ["Appointment Set", "Measured", "Quote Ready", "Quote Given", "Sold Pending Review", "Approved"].includes(
          lead.status
        );
      const documentRequired = ["Quote Given", "Sold Pending Review", "Approved"].includes(lead.status) || Boolean(lead.customer_id);
      const documentGap = documentRequired && packetDocs.length === 0;
      const followUpNeeded =
        overdueAppointments.length > 0 ||
        (["Quote Ready", "Quote Given"].includes(lead.status) && !openQuoteFollowUp && !lead.customer_id);
      const signals: SalesLeadPipelineHealth["signals"] = [];

      if (detailsRequired && !hasContact) {
        signals.push({ label: "Contact", tone: "warning" });
      }

      if (detailsRequired && !hasAddress) {
        signals.push({ label: "Address", tone: "warning" });
      }

      if (quoteReviewCount > 0) {
        signals.push({ label: `Review ${quoteReviewCount}`, tone: "warning" });
      }

      if (productPathNeedsAction) {
        signals.push({ label: "Product", tone: "info" });
      }

      if (documentGap) {
        signals.push({ label: "Packet Docs", tone: "review" });
      }

      if (overdueAppointments.length > 0) {
        signals.push({ label: `Overdue ${overdueAppointments.length}`, tone: "warning" });
      } else if (lead.status === "Quote Given" && quoteExpiration.state === "expiring") {
        const dayLabel =
          quoteExpiration.daysUntilExpiration === 0
            ? "today"
            : `${quoteExpiration.daysUntilExpiration}d`;
        signals.push({ label: `Expires ${dayLabel}`, tone: "warning" });
      } else if (lead.status === "Quote Given" && quoteExpiration.state === "expired") {
        signals.push({ label: "Expired", tone: "warning" });
      } else if (followUpNeeded) {
        signals.push({ label: "Follow-Up", tone: "info" });
      }

      if (waitingOnJob) {
        signals.push({ label: "No Job", tone: "review" });
      }

      if (lead.status === "Lost") {
        signals.push({ label: "Lost Quote", tone: "review" });
      }

      if (signals.length === 0 && lead.status !== "Lost") {
        signals.push({ label: "Clear", tone: "ready" });
      }

      const health: SalesLeadPipelineHealth = {
        quoteReviewCount,
        quoteLineCount: leadQuoteLines.length,
        quoteTotal: quoteTotals.sell,
        quoteExpirationLabel: quoteExpiration.label,
        quoteExpirationDaysUntil: quoteExpiration.daysUntilExpiration,
        quoteExpirationState: quoteExpiration.state,
        packetDocumentCount: packetDocs.length,
        hasPacketFloorPlan,
        documentGap,
        overdueAppointmentCount: overdueAppointments.length,
        followUpNeeded,
        waitingOnJob,
        nextAppointmentLabel: leadAppointments[0] ? formatAppointmentDateTime(leadAppointments[0].starts_at) : "--",
        signals,
      };

      return [lead.id, health] as const;
    })
  );
}

export function getLeadsMatchingPipelineFilter({
  leadPipelineHealth,
  leads,
  statusFilter,
}: {
  leadPipelineHealth: Map<string, SalesLeadPipelineHealth>;
  leads: SalesLead[];
  statusFilter: SalesPipelineFilter;
}) {
  return leads.filter((lead) => {
    const health = leadPipelineHealth.get(lead.id);

    if (statusFilter === "all" && lead.status === "Lost") return false;
    if (statusFilter === "open" && ["Approved", "Lost"].includes(lead.status)) return false;
    if (
      statusFilter === "quote_ready_group" &&
      (!["Quote Ready", "Quote Given"].includes(lead.status) || (health?.quoteReviewCount ?? 0) > 0)
    ) {
      return false;
    }
    if (statusFilter === "customer_no_job" && !isSalesLeadWaitingOnJob(lead)) return false;
    if (statusFilter === "quote_review" && !health?.quoteReviewCount) return false;
    if (statusFilter === "document_gap" && !health?.documentGap) return false;
    if (statusFilter === "follow_up" && (lead.status === "Lost" || !health?.followUpNeeded)) return false;
    if (
      statusFilter !== "all" &&
      statusFilter !== "open" &&
      statusFilter !== "quote_ready_group" &&
      statusFilter !== "customer_no_job" &&
      statusFilter !== "quote_review" &&
      statusFilter !== "document_gap" &&
      statusFilter !== "follow_up" &&
      lead.status !== statusFilter
    ) {
      return false;
    }
    return true;
  });
}

export function getSalesPipelineSummary({
  leadPipelineHealth,
  leads,
}: {
  leadPipelineHealth: Map<string, SalesLeadPipelineHealth>;
  leads: SalesLead[];
}) {
  return {
    open: leads.filter((lead) => !["Approved", "Lost"].includes(lead.status)).length,
    quoteReady: leads.filter((lead) => {
      const health = leadPipelineHealth.get(lead.id);
      return ["Quote Ready", "Quote Given"].includes(lead.status) && (health?.quoteReviewCount ?? 0) === 0;
    }).length,
    quoteReview: leads.filter((lead) => (leadPipelineHealth.get(lead.id)?.quoteReviewCount ?? 0) > 0).length,
    documentGap: leads.filter((lead) => leadPipelineHealth.get(lead.id)?.documentGap).length,
    followUp: leads.filter((lead) => lead.status !== "Lost" && leadPipelineHealth.get(lead.id)?.followUpNeeded).length,
    soldReview: leads.filter((lead) => lead.status === "Sold Pending Review").length,
    approved: leads.filter((lead) => lead.status === "Approved").length,
    customerNoJob: leads.filter((lead) => isSalesLeadWaitingOnJob(lead)).length,
  };
}

export type SalesBoardColumn = {
  label: string;
  leads: SalesLead[];
};

export function buildSalesBoardColumns(filteredLeads: SalesLead[]): SalesBoardColumn[] {
  const lostLeads = filteredLeads.filter((lead) => lead.status === "Lost");
  const activeSalesBoardStatuses = new Set<string>([
    "New Lead",
    "Lead",
    "Open",
    "Contacted",
    "Appointment Set",
    "Measured",
    "Measure Scheduled",
    "Quote Given",
    "Quote Ready",
    "Sold Pending Review",
    "Lost",
  ]);
  const columns: SalesBoardColumn[] = [
    {
      label: "Open Lead",
      leads: filteredLeads.filter((lead) => ["New Lead", "Lead", "Open"].includes(lead.status)),
    },
    {
      label: "Measure / Contacted",
      leads: filteredLeads.filter((lead) =>
        ["Contacted", "Appointment Set", "Measured", "Measure Scheduled"].includes(lead.status)
      ),
    },
    {
      label: "Quote Ready / Sent",
      leads: filteredLeads.filter((lead) => ["Quote Given", "Quote Ready"].includes(lead.status)),
    },
    {
      label: "Follow-Up / Review",
      leads: filteredLeads.filter((lead) => lead.status === "Sold Pending Review"),
    },
    {
      label: lostLeads.length > 0 ? "Lost Quotes" : "Customer / Job",
      leads:
        lostLeads.length > 0
          ? lostLeads
          : filteredLeads.filter((lead) =>
              !activeSalesBoardStatuses.has(lead.status) &&
              (["Approved", "Won", "Converted"].includes(lead.status) || Boolean(lead.customer_id || lead.job_id))
            ),
    },
  ];

  return columns.map((column, index) =>
    index === columns.length - 1
      ? {
          ...column,
          leads:
            lostLeads.length > 0
              ? column.leads
              : column.leads.concat(
                  filteredLeads.filter((lead) => !columns.slice(0, -1).some((group) => group.leads.includes(lead)))
                ),
        }
      : column
  );
}
export type SalesSearchSuggestion = {
  value: string;
  category: string;
  detail: string;
  priority: number;
};

export function getSalesSearchSuggestions({
  leads,
  search,
}: {
  leads: SalesLead[];
  search: string;
}): SalesSearchSuggestion[] {
  const term = search.trim().toLowerCase();
  const suggestions = new Map<string, SalesSearchSuggestion>();

  function addSuggestion(
    value: string | null | undefined,
    category: string,
    lead: SalesLead,
    priority: number
  ) {
    const cleaned = cleanDisplayValue(value);
    if (!cleaned) return;

    const key = `${category}:${cleaned}`.toLowerCase();
    if (!suggestions.has(key)) {
      suggestions.set(key, {
        value: cleaned,
        category,
        detail: getSalesLeadSuggestionDetail(lead),
        priority,
      });
    }
  }

  leads.forEach((lead) => {
    addSuggestion(lead.lead_name, "Lead", lead, 0);
    addSuggestion(getDisplayPhone(lead.phone), "Phone", lead, 1);
    addSuggestion(lead.email, "Email", lead, 2);
    addSuggestion(lead.city, "City", lead, 3);
    addSuggestion(lead.state, "State", lead, 4);
    addSuggestion(lead.desired_material_type, "Material", lead, 5);
    addSuggestion(lead.salesperson_name, "Salesperson", lead, 6);
    addSuggestion(lead.status, "Stage", lead, 7);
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
    .slice(0, SALES_SEARCH_SUGGESTION_LIMIT);
}

export function getFilteredSalesLeads({
  leads,
  search,
}: {
  leads: SalesLead[];
  search: string;
}) {
  const term = search.trim().toLowerCase();
  if (!term) return leads;

  return leads.filter((lead) =>
    getSalesLeadSearchFields(lead).some((value) => value.toLowerCase().includes(term))
  );
}
export function getSalesAppointmentTypeLabel(type: string | null | undefined) {
  if (type === "Product Selection") return "Selection Visit";
  return cleanDisplayValue(type) || "Touchpoint";
}

export function getSalesAppointmentOptionLabel(type: SalesAppointmentType) {
  return type === "Product Selection" ? "Selection Visit (if needed)" : type;
}

export function getActivityTypeForAppointment(type: SalesAppointmentType): SalesActivityType {
  if (type === "Measure") return "Measure";
  if (type === "Product Selection") return "Product Selected";
  if (type === "Quote Follow-up") return "Follow Up";
  return "Internal Note";
}

export function getSalesActivityTypeLabel(type: string | null | undefined) {
  const activityType = cleanDisplayValue(type);
  if (activityType === "Status Change") return "Stage Change";
  return activityType || "Activity";
}

export function formatJobLabel(job: CustomerJobSummary | null | undefined) {
  if (!job) return "--";
  return job.job_number ? `Job #${job.job_number}` : "Job created";
}

export const QUOTE_SEQUENCE_START = 340;

export type ClaimedQuoteIdentity = {
  quote_number: number | string | null;
  converted_invoice_number: string | null;
};

export function formatQuoteSequenceNumber(sequence: number) {
  return `Q-${String(sequence).padStart(4, "0")}`;
}

export function getLeadQuoteSequence(lead: SalesLead | null | undefined, leads: SalesLead[]) {
  if (!lead) return QUOTE_SEQUENCE_START;
  const savedSequence = Number(lead.quote_number || 0);
  if (Number.isFinite(savedSequence) && savedSequence > 0) return savedSequence;

  const orderedLeads = [...leads].sort((left, right) => {
    const leftTime = left.created_at ? new Date(left.created_at).getTime() : Number.MAX_SAFE_INTEGER;
    const rightTime = right.created_at ? new Date(right.created_at).getTime() : Number.MAX_SAFE_INTEGER;
    const safeLeftTime = Number.isFinite(leftTime) ? leftTime : Number.MAX_SAFE_INTEGER;
    const safeRightTime = Number.isFinite(rightTime) ? rightTime : Number.MAX_SAFE_INTEGER;
    return safeLeftTime - safeRightTime || left.id.localeCompare(right.id);
  });
  const index = orderedLeads.findIndex((item) => item.id === lead.id);

  return QUOTE_SEQUENCE_START + Math.max(index, 0);
}

export function getLeadQuoteNumber(lead: SalesLead | null | undefined, leads: SalesLead[]) {
  if (!lead) return "--";
  return formatQuoteSequenceNumber(getLeadQuoteSequence(lead, leads));
}

export function getInvoiceNumberFromQuoteNumber(quoteNumber: string) {
  const digits = cleanDisplayValue(quoteNumber).match(/\d+/g)?.join("") ?? "";
  return digits ? `INV-${digits.padStart(4, "0")}` : "INV-PENDING";
}

export function getLeadInvoiceNumber(lead: SalesLead | null | undefined, leads: SalesLead[]) {
  return cleanDisplayValue(lead?.converted_invoice_number) || getInvoiceNumberFromQuoteNumber(getLeadQuoteNumber(lead, leads));
}

export function isQuoteIdentitySchemaError(error: { message?: string; code?: string } | null | undefined) {
  const message = (error?.message || "").toLowerCase();
  return (
    error?.code === "PGRST202" ||
    message.includes("quote_number") ||
    message.includes("converted_invoice_number") ||
    message.includes("claim_sales_lead_quote_identity") ||
    message.includes("schema cache")
  );
}

export function isSalesLeadWaitingOnJob(lead: SalesLead) {
  if (!lead.customer_id || lead.status === "Lost") return false;
  if (lead.job_id) return false;
  return true;
}

export function getSalesLeadSearchFields(lead: SalesLead) {
  return [
    lead.lead_name,
    getDisplayPhone(lead.phone),
    lead.email,
    lead.address_line1,
    lead.city,
    lead.state,
    lead.desired_material_type,
    lead.salesperson_name,
    lead.status,
    lead.notes,
  ].filter((value): value is string => Boolean(value));
}

export function getSalesLeadSuggestionDetail(lead: SalesLead) {
  return [
    cleanDisplayValue(lead.salesperson_name),
    cleanDisplayValue(lead.desired_material_type),
    lead.quoted_amount ? formatMoney(lead.quoted_amount) : "",
    lead.status,
  ]
    .filter(Boolean)
    .join(" / ");
}

export function getQuoteLineLabel(line: Pick<SalesQuoteLine, "material_type" | "product_name">) {
  return [cleanDisplayValue(line.material_type), cleanDisplayValue(line.product_name)]
    .filter(Boolean)
    .join(" / ") || "Quote line";
}

export function getCustomerFacingQuoteLineLabel(
  line: Pick<SalesQuoteLine, "material_type" | "product_name" | "scope" | "notes">
) {
  const catalogItem = getQuoteLineCatalogItem(line);
  const catalogLabel = cleanDisplayValue(catalogItem?.materialLabel);
  const productName = cleanDisplayValue(line.product_name);
  const scope = cleanDisplayValue(line.scope);
  const materialType = cleanDisplayValue(line.material_type);

  return (
    catalogLabel ||
    productName ||
    (!isGenericQuoteLineScope(scope) ? scope : "") ||
    materialType ||
    "Quote line"
  );
}

export function getQuoteWorkOrderPreviewLabel({
  group,
  index,
  linkedJobNumber,
  quoteNumber,
}: {
  group: QuoteWorkGroup;
  index: number;
  linkedJobNumber?: number | string | null;
  quoteNumber: string;
}) {
  const base = linkedJobNumber || quoteNumber.replace(/^Q-/, "Q");
  const poNumber = formatLaborPoNumber(base, group.material || group.label);
  const duplicateSuffix = group.poSequence > 1 ? `-${group.poSequence}` : "";
  if (!poNumber.endsWith("-GEN") && !poNumber.endsWith("-OTHER")) return `${poNumber}${duplicateSuffix}`;
  return `${base}-WO${index + 1}`;
}

export function buildMaterialQuoteWorkGroupOptions({
  desiredMaterialType,
  linkedJobNumber,
  quoteNumber,
  quoteWorkGroups,
}: {
  desiredMaterialType: string | null | undefined;
  linkedJobNumber?: number | string | null;
  quoteNumber: string;
  quoteWorkGroups: QuoteWorkGroup[];
}): MaterialQuoteWorkGroupOptionModel[] {
  return quoteWorkGroups.flatMap((group, index) => {
    if (group.laborLines.length === 0) return [];

    const groupLines = [...group.materialLines, ...group.laborLines];
    const quantitySource =
      group.laborLines.find((line) => {
        if (!isInstallLaborQuantitySource(line)) return false;
        const quantity = Number(line.quantity || 0);
        return Number.isFinite(quantity) && quantity > 0;
      }) ??
      groupLines.find((line) => {
        const quantity = Number(line.quantity || 0);
        return Number.isFinite(quantity) && quantity > 0;
      }) ??
      null;
    const materialType =
      normalizeSalesLeadJobMaterial(group.material || group.label || desiredMaterialType) ||
      cleanDisplayValue(group.material) ||
      cleanDisplayValue(group.label) ||
      "Other";
    const fallbackUnit: SalesQuoteUnit =
      materialType === "Carpet" || materialType === "Sheet Vinyl" ? "SY" : "SF";
    const quantity = quantitySource ? formatQuoteNumberInput(quantitySource.quantity) : "";
    const unit = (quantitySource?.unit ? normalizeQuoteQuantityUnit(quantitySource.unit) : fallbackUnit) as SalesQuoteUnit;
    const areaSummary = getQuoteWorkGroupAreaSummary(groupLines);
    const scope = areaSummary === "Area not set" ? "" : areaSummary;
    const workOrderLabel = getQuoteWorkOrderPreviewLabel({
      group,
      index,
      linkedJobNumber,
      quoteNumber,
    });

    return {
      detail: [
        materialType,
        scope,
        quantity ? `${quantity} ${unit}` : "",
      ].filter(Boolean).join(" / "),
      key: group.key,
      label: `${workOrderLabel} - Install work order`,
      materialType,
      quoteWorkGroupId: group.quoteWorkGroupId,
      quantity,
      scope,
      unit,
      workOrderLabel,
    };
  });
}

export function getMaterialQuoteWorkGroupKey({
  materialType,
  options,
  quoteWorkGroupId,
  scope,
}: {
  materialType?: string | null;
  options: MaterialQuoteWorkGroupOptionModel[];
  quoteWorkGroupId?: string | null;
  scope?: string | null;
}) {
  const durableId = cleanDisplayValue(quoteWorkGroupId);
  if (durableId) {
    const durableMatch = options.find(
      (option) => option.quoteWorkGroupId === durableId || option.key === durableId
    );
    if (durableMatch) return durableMatch.key;
  }

  const normalizedMaterial = normalizeSalesLeadJobMaterial(materialType);
  const normalizedScope = cleanDisplayValue(scope).toLowerCase();
  const exactMatch = options.find((option) => {
    const optionMaterial = normalizeSalesLeadJobMaterial(option.materialType);
    const optionScope = cleanDisplayValue(option.scope).toLowerCase();
    return optionMaterial === normalizedMaterial && Boolean(normalizedScope) && optionScope === normalizedScope;
  });

  if (exactMatch) return exactMatch.key;

  const materialMatch = options.find(
    (option) => normalizeSalesLeadJobMaterial(option.materialType) === normalizedMaterial
  );
  return materialMatch?.key || "";
}

export function buildMaterialQuoteWorkGroupApplyDraft({
  currentMaterialType,
  currentProductName,
  currentQuantity,
  currentScope,
  currentUnit,
  key,
  options,
  replaceQuantity = false,
  replaceScope = false,
}: {
  currentMaterialType?: string | null;
  currentProductName?: string | null;
  currentQuantity: string;
  currentScope: string;
  currentUnit: string;
  key: string;
  options: MaterialQuoteWorkGroupOptionModel[];
  replaceQuantity?: boolean;
  replaceScope?: boolean;
}): MaterialQuoteWorkGroupApplyDraft {
  const selectedGroup = options.find((option) => option.key === key);
  const draft: MaterialQuoteWorkGroupApplyDraft = {
    materialType: null,
    quantity: null,
    scope: null,
    unit: null,
    workGroupKey: key,
  };

  if (!selectedGroup) return draft;

  draft.materialType = selectedGroup.materialType;
  const accessoryUnit = getAccessoryMaterialUnitSuggestion({
    materialType: currentMaterialType || selectedGroup.materialType,
    productName: currentProductName,
  });

  if (selectedGroup.scope && (replaceScope || !cleanDisplayValue(currentScope))) {
    draft.scope = selectedGroup.scope;
  }

  if (accessoryUnit) {
    if (isInheritedWorkGroupQuantity({ currentQuantity, currentUnit, selectedGroup })) {
      draft.quantity = "";
    }
    draft.unit = accessoryUnit;
    return draft;
  }

  if (selectedGroup.quantity && (replaceQuantity || !cleanDisplayValue(currentQuantity))) {
    draft.quantity = selectedGroup.quantity;
    draft.unit = selectedGroup.unit;
  } else if (!cleanDisplayValue(currentUnit)) {
    draft.unit = selectedGroup.unit;
  }

  return draft;
}

function isInheritedWorkGroupQuantity({
  currentQuantity,
  currentUnit,
  selectedGroup,
}: {
  currentQuantity: string;
  currentUnit: string;
  selectedGroup: MaterialQuoteWorkGroupOptionModel;
}) {
  const current = cleanDisplayValue(currentQuantity);
  const group = cleanDisplayValue(selectedGroup.quantity);
  if (!current || !group || currentUnit !== selectedGroup.unit) return false;

  const currentNumber = Number(current);
  const groupNumber = Number(group);
  if (Number.isFinite(currentNumber) && Number.isFinite(groupNumber)) {
    return Math.abs(currentNumber - groupNumber) < 0.005;
  }

  return current === group;
}

export function getAccessoryMaterialUnitSuggestion({
  materialType,
  productName,
}: {
  materialType?: string | null;
  productName?: string | null;
}): SalesQuoteUnit | null {
  const text = cleanDisplayValue(`${productName || ""} ${materialType || ""}`).toLowerCase();
  if (!text) return null;

  if (
    /\b(?:tack\s*strips?|tackstrip|tack|metals?|transition|threshold|reducer|stair\s*nose|stairnose|nosing|quarter\s*round|shoe\s*mold|shoe\s*mould|base(?:board)?|trim|moldings?|mouldings?|flat\s*bar|cap)\b/.test(
      text
    )
  ) {
    return "LF";
  }

  if (
    /\b(?:patch|leveler|levelor|self\s*level|thinset|mortar|grout|adhesive|glue|primer|skim|bag|bags|box|boxes|bucket|carton|tube)\b/.test(
      text
    )
  ) {
    return "EA";
  }

  return null;
}

export function buildMaterialQuoteWorkGroupIdentityModel({
  option,
  quoteWorkGroups,
}: {
  option: MaterialQuoteWorkGroupOptionModel;
  quoteWorkGroups: QuoteWorkGroup[];
}): MaterialQuoteWorkGroupIdentityModel {
  const existingId = cleanDisplayValue(option.quoteWorkGroupId);
  if (existingId) {
    return {
      groupLineIds: [],
      needsPersistence: false,
      quoteWorkGroupId: existingId,
    };
  }

  const selectedGroup = quoteWorkGroups.find((group) => group.key === option.key);
  const groupLineIds = [
    ...(selectedGroup?.laborLines ?? []),
    ...(selectedGroup?.materialLines ?? []),
  ].map((line) => line.id);
  const quoteWorkGroupId = createQuoteWorkGroupId();

  return {
    groupLineIds,
    needsPersistence: groupLineIds.length > 0,
    quoteWorkGroupId,
  };
}

export function mergeQuoteWorkGroupIdIntoLines({
  groupLineIds,
  quoteLines,
  quoteWorkGroupId,
}: {
  groupLineIds: string[];
  quoteLines: SalesQuoteLine[];
  quoteWorkGroupId: string;
}) {
  if (groupLineIds.length === 0) return quoteLines;
  const groupLineIdSet = new Set(groupLineIds);

  return quoteLines.map((line) =>
    groupLineIdSet.has(line.id) ? { ...line, quote_work_group_id: quoteWorkGroupId } : line
  );
}

export function getQuoteLineBadge(
  line: SalesQuoteLine,
  desiredMaterialType?: string | null
) {
  const candidate = getQuoteWorkGroupCandidate(line, desiredMaterialType);
  const suffix = formatLaborPoNumber("Q", candidate.material || candidate.label).replace(/^Q-/, "");
  return suffix || (getQuoteLineKind(line) === "labor" ? "LAB" : "MAT");
}

export function getQuoteLineUnitPriceLabel(line: SalesQuoteLine) {
  const sell = Number(line.sell_price || 0);
  const quantity = Number(line.quantity || 0);
  const unit = cleanDisplayValue(line.unit) || "line";

  if (sell <= 0) return `${formatMoney(0)} / ${unit}`;
  if (Number.isFinite(quantity) && quantity > 0) {
    return `${formatMoney(sell / quantity)} / ${unit}`;
  }
  return formatMoney(sell);
}

export function getQuoteLineCompactLabel(line: Pick<SalesQuoteLine, "material_type" | "product_name" | "scope" | "notes">) {
  const catalogItem = getQuoteLineCatalogItem(line);
  return (
    cleanDisplayValue(catalogItem?.materialLabel) ||
    cleanDisplayValue(line.product_name) ||
    cleanDisplayValue(line.material_type) ||
    cleanDisplayValue(line.scope) ||
    "Quote line"
  );
}

function isGenericQuoteLineScope(value: string | null | undefined) {
  const normalized = cleanDisplayValue(value).toLowerCase();
  if (!normalized) return true;

  return (
    [
      "install",
      "material",
      "labor",
      "labor line",
      "general",
      "general / prep",
      "rip & haul",
      "rip and haul",
      "remove",
      "removal",
      "service",
      "custom work",
      "floor prep",
    ].includes(normalized) ||
    /^(cer|hwd|cpt|lvp|lam|vinyl|sheet vinyl|carpet)$/i.test(normalized)
  );
}

export function getQuoteLineAreaText(line: Pick<SalesQuoteLine, "scope" | "notes" | "material_type" | "product_name">) {
  const catalogItem = getQuoteLineCatalogItem(line);
  const scope = cleanDisplayValue(line.scope);
  if (!scope) return "";
  if (catalogItem && scope === catalogItem.group) return "";
  if (isGenericQuoteLineScope(scope)) return "";
  return scope;
}

export function getQuoteLineSupportingText(line: Pick<SalesQuoteLine, "scope" | "notes" | "material_type" | "product_name">) {
  const parsedNotes = parseQuoteLineNotesForProductSource(line.notes);
  const sourceLabel = getQuoteProductSourceDisplayText(parsedNotes.productSource, "internal");
  const paddingLabel =
    parsedNotes.paddingMode === "not_applicable"
      ? ""
      : `Padding: ${getQuotePaddingOption(parsedNotes.paddingMode).label}`;
  const paddingText = [paddingLabel, parsedNotes.paddingDetails].filter(Boolean).join(" - ");
  const visibleNotes = sanitizeCustomerQuoteText(parsedNotes.notes);
  const areaText = getQuoteLineAreaText(line);

  return [areaText ? `Area: ${areaText}` : "", sourceLabel, paddingText, visibleNotes].filter(Boolean).join(" / ") || "--";
}

export function sanitizeCustomerQuoteText(value: string | null | undefined) {
  const internalMarkerPattern =
    /\b(nsf-qa-seed|codex|quote workspace qa|handoff qa|quote grouping|open quote lead|seeded qa|test fixture)\b/i;

  return cleanDisplayValue(value)
    .split(/\r?\n/)
    .map((line) => cleanDisplayValue(line))
    .filter(Boolean)
    .map((line) => line.replace(/\[[^\]]*(?:qa|seed|test|codex)[^\]]*\]\s*/gi, "").trim())
    .filter((line) => {
      if (!line) return false;
      if (internalMarkerPattern.test(line)) return false;
      if (/\b(primary|removal|sample|seed)\b.*\bquote line\b/i.test(line)) return false;
      if (/^(internal|office|admin|sales handoff)\s*:/i.test(line)) return false;
      return true;
    })
    .join("\n")
    .trim();
}

export function getVisibleQuoteWorkspaceNotes(value: string | null | undefined) {
  const internalMarkerPattern =
    /\b(nsf-qa-seed|quote workspace qa|handoff qa|seeded qa|test fixture)\b/i;

  return cleanDisplayValue(value)
    .split(/\r?\n/)
    .map((line) => cleanDisplayValue(line))
    .filter(Boolean)
    .map((line) => line.replace(/\[[^\]]*(?:qa|seed|test|codex)[^\]]*\]\s*/gi, "").trim())
    .filter((line) => line && !internalMarkerPattern.test(line))
    .join("\n")
    .trim();
}

export function getCustomerFacingQuoteLineSupportingText(line: Pick<SalesQuoteLine, "scope" | "notes" | "material_type" | "product_name">) {
  const parsedNotes = parseQuoteLineNotesForProductSource(line.notes);
  const sourceLabel = getQuoteProductSourceDisplayText(parsedNotes.productSource, "customer");
  const paddingLabel =
    parsedNotes.paddingMode === "not_applicable"
      ? ""
      : `Padding: ${getQuotePaddingOption(parsedNotes.paddingMode).label}`;
  const paddingText = [paddingLabel, parsedNotes.paddingDetails].filter(Boolean).join(" - ");
  const customerNotes = sanitizeCustomerQuoteText(parsedNotes.notes);
  const areaText = getQuoteLineAreaText(line);

  return [areaText ? `Area: ${areaText}` : "", sourceLabel, paddingText, customerNotes].filter(Boolean).join(" / ") || "--";
}

export function getQuoteLineStandaloneNotes(line: Pick<SalesQuoteLine, "notes">) {
  return cleanDisplayValue(parseQuoteLineNotesForProductSource(line.notes).notes);
}

export function formatSalesLeadJobAddress(lead: SalesLead | null | undefined) {
  if (!lead) return "";

  return [lead.address_line1, lead.city, lead.state]
    .map((value) => cleanDisplayValue(value))
    .filter(Boolean)
    .join(", ");
}

export function normalizeSalesLeadJobMaterial(value: string | null | undefined) {
  const normalized = cleanDisplayValue(value).toLowerCase();

  if (!normalized) return "";
  if (normalized.includes("hardwood") || normalized === "hwd") return "HWD";
  if (normalized.includes("laminate") || normalized === "lam") return "LAM";
  if (normalized.includes("glue") || normalized.includes("gd")) return "LVP (GD)";
  if (normalized.includes("click")) return "LVP (Click)";
  if (normalized.includes("lvp")) return "LVP (Click)";
  if (normalized.includes("ceramic") || normalized.includes("tile") || normalized === "cer") return "CER";
  if (normalized.includes("sheet")) return "Sheet Vinyl";
  if (normalized.includes("wall")) return "Wall Base";
  if (normalized.includes("carpet")) return "Carpet";
  return "Other";
}

export function normalizeSalesLeadJobHeaderUnit(value: string | null | undefined, materialType: string) {
  const normalized = cleanDisplayValue(value).toUpperCase();
  if (normalized === "SY" || normalized === "SYD") return "SYD";
  if (normalized === "SF") return "SF";
  return materialType === "Carpet" || materialType === "Sheet Vinyl" ? "SYD" : "SF";
}

export function normalizeSalesLeadJobLineUnit(value: string | null | undefined, materialType: string) {
  const normalized = cleanDisplayValue(value).toUpperCase();
  if (normalized === "SY") return "SYD";
  return normalized || normalizeSalesLeadJobHeaderUnit(null, materialType);
}

export function getPrimarySalesLeadJobQuoteLine(lines: SalesQuoteLine[]) {
  return (
    lines.find((line) => !isLaborQuoteLineLike(line) && !line.needs_review && Number(line.quantity || 0) > 0) ??
    lines.find((line) => !line.needs_review && Number(line.quantity || 0) > 0) ??
    lines.find((line) => Number(line.quantity || 0) > 0) ??
    lines[0] ??
    null
  );
}

export function formatSalesLeadQuoteLineQuantity(line: Pick<SalesQuoteLine, "quantity" | "unit">) {
  const quantity = Number(line.quantity || 0);
  return quantity > 0 ? `${quantity} ${line.unit || ""}`.trim() : "--";
}

export function buildSalesLeadJobLineDetails(line: SalesQuoteLine) {
  const supportingText = getQuoteLineSupportingText(line);

  return [
    supportingText === "--" ? "" : supportingText,
    line.minimum_sell ? `Minimum ${formatMoney(line.minimum_sell)}` : "",
    line.sell_price ? `Sell ${formatMoney(line.sell_price)}` : "",
    line.commission_amount ? `Commission ${formatMoney(line.commission_amount)}` : "",
    line.needs_review ? "Needs sales review" : "",
  ]
    .filter((value) => value && value !== "--")
    .join(" / ");
}

export function buildSalesLeadJobNotes(
  lead: SalesLead,
  quoteLines: SalesQuoteLine[],
  packetDocuments: SalesLeadDocument[],
  quoteNumber: string,
  invoiceNumber: string,
  quoteTotal: number,
  commissionTotal: number
) {
  const quoteSummary = quoteLines.map(
    (line, index) =>
      `${index + 1}. ${getQuoteLineLabel(line)} / ${formatSalesLeadQuoteLineQuantity(line)} / ${
        line.sell_price ? formatMoney(line.sell_price) : "Included"
      }${line.needs_review ? " / review" : ""}`
  );

  return [
    cleanDisplayValue(lead.notes),
    "[Sales Handoff]",
    `Lead: ${lead.lead_name}`,
    lead.salesperson_name ? `Salesperson: ${lead.salesperson_name}` : "",
    quoteNumber ? `Quote #: ${quoteNumber}` : "",
    invoiceNumber ? `Invoice on conversion: ${invoiceNumber}` : "",
    quoteTotal ? `Quoted: ${formatMoney(quoteTotal)}` : "",
    commissionTotal ? `Commission: ${formatMoney(commissionTotal)}` : "",
    quoteSummary.length > 0 ? `Quote lines:\n${quoteSummary.join("\n")}` : "",
    packetDocuments.length > 0
      ? `Packet documents copied from sales: ${packetDocuments.map((document) => document.file_name).join(", ")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildSalesLeadJobDocumentPath(jobId: string, document: SalesLeadDocument) {
  const sourceName = cleanDisplayValue(document.file_name) || document.file_path.split("/").pop() || document.id;
  const safeName = sourceName.replace(/[^a-z0-9._-]+/gi, "-").replace(/^-+|-+$/g, "") || `${document.id}.pdf`;
  return `${jobId}/sales-lead-${document.id}-${safeName}`;
}

export type SalesLeadJobDocumentInsertRow = {
  job_id: string;
  file_name: string;
  file_path: string;
  document_type: string;
  include_on_work_order: boolean;
};

export type SalesLeadJobDocumentCopyModel = {
  sourcePath: string;
  targetPath: string;
  insertRow: SalesLeadJobDocumentInsertRow;
};

export function buildSalesLeadJobDocumentCopyModel({
  defaultDocumentType = "Sales Handoff",
  document,
  jobId,
}: {
  defaultDocumentType?: string;
  document: SalesLeadDocument;
  jobId: string;
}): SalesLeadJobDocumentCopyModel {
  const targetPath = buildSalesLeadJobDocumentPath(jobId, document);

  return {
    sourcePath: document.file_path,
    targetPath,
    insertRow: {
      job_id: jobId,
      file_name: document.file_name,
      file_path: targetPath,
      document_type: document.document_type || defaultDocumentType,
      include_on_work_order: true,
    },
  };
}

export type SalesLeadJobDocumentCopyResult = {
  copied: number;
  failed: number;
};

export type SalesLeadJobCreatedActivityModel = {
  type: "Job Created";
  summary: string;
  notes: string | null;
  quiet: boolean;
};

export function buildSalesLeadJobCreatedActivity({
  copiedDocuments,
  copiedQuoteLineCount,
  installAddress,
  invoiceNumber,
  preparedPoCount,
  quoteNumber,
}: {
  copiedDocuments: SalesLeadJobDocumentCopyResult;
  copiedQuoteLineCount: number;
  installAddress: string;
  invoiceNumber: string;
  preparedPoCount: number;
  quoteNumber: string;
}): SalesLeadJobCreatedActivityModel {
  const notes =
    [
      installAddress,
      quoteNumber ? `Quote #: ${quoteNumber}` : "",
      invoiceNumber ? `Invoice on conversion: ${invoiceNumber}` : "",
      preparedPoCount > 0 ? `${preparedPoCount} PO/work order row(s) prepared.` : "",
      copiedQuoteLineCount > 0 ? `${copiedQuoteLineCount} quote line(s) copied to job materials.` : "",
      copiedDocuments.copied > 0 ? `${copiedDocuments.copied} packet document(s) copied.` : "",
      copiedDocuments.failed > 0 ? `${copiedDocuments.failed} packet document(s) failed to copy.` : "",
    ]
      .filter(Boolean)
      .join("\n") || null;

  return {
    type: "Job Created",
    summary: "Job created from approved quote",
    notes,
    quiet: true,
  };
}

export function getQuoteLineAmountRepair(
  line: Pick<SalesQuoteLine, "minimum_sell" | "sell_price" | "needs_review">
): QuoteLineAmountRepair | null {
  if (line.needs_review) {
    return {
      label: "Marked for review",
      detail: "Review this line before handoff.",
      tone: "warning",
      canUseMinimum: false,
    };
  }

  return null;
}

export function isLaborQuoteLineLike(
  line: Pick<SalesQuoteLine, "material_type" | "product_name" | "scope" | "notes">
) {
  if (getQuoteLineCatalogItem(line)) return true;

  const materialType = cleanDisplayValue(line.material_type).toLowerCase();
  if (materialType === "labor" || materialType === "labor item") return true;

  const haystack = [line.product_name, line.scope, line.notes]
    .map((value) => cleanDisplayValue(value))
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return /\b(install|labor|rip|haul|remove|furniture|floor prep|repair|service|custom work|stair|stairs)\b/.test(
    haystack
  );
}

export function isInstallLaborQuantitySource(
  line: Pick<SalesQuoteLine, "material_type" | "product_name" | "scope" | "notes" | "quantity" | "unit">
) {
  const catalogItem = getQuoteLineCatalogItem(line);
  const unit = cleanDisplayValue(line.unit);

  if (catalogItem) {
    return catalogItem.group === "Install" && ["SF", "SY", "SYD", "LF"].includes(unit || catalogItem.quoteUnit);
  }

  const haystack = [line.material_type, line.product_name, line.scope, line.notes]
    .map((value) => cleanDisplayValue(value))
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return (
    /\binstall\b/.test(haystack) &&
    !/\b(rip|haul|remove|demo|furniture|appliance|toilet|prep|skim|step|stair|baseboard|trim|travel|inspection)\b/.test(
      haystack
    ) &&
    ["SF", "SY", "SYD", "LF"].includes(unit)
  );
}

export function normalizeQuoteQuantityUnit(unit: string | null | undefined) {
  const cleanUnit = cleanDisplayValue(unit).toUpperCase();
  if (cleanUnit === "SYD") return "SY";
  return cleanUnit;
}

export function getQuoteLineKind(line: Pick<SalesQuoteLine, "material_type" | "product_name" | "scope" | "notes">): QuoteLineKind {
  return isLaborQuoteLineLike(line) ? "labor" : "material";
}

export function isMaterialOnlySaleQuoteLine(
  line: Pick<SalesQuoteLine, "material_type" | "product_name" | "scope" | "notes">
) {
  return !isLaborQuoteLineLike(line) && parseQuoteLineNotesForProductSource(line.notes).materialOnlySale;
}

export function isMaterialOnlySaleQuoteWorkGroup(group: QuoteWorkGroup) {
  return group.laborLines.length === 0 && group.materialLines.some(isMaterialOnlySaleQuoteLine);
}

export function hasMaterialOnlySaleQuoteLines(lines: Array<Pick<SalesQuoteLine, "material_type" | "product_name" | "scope" | "notes">>) {
  return lines.some(isMaterialOnlySaleQuoteLine);
}

export function isPureMaterialOnlySaleQuote({
  materialLines,
  laborLines,
}: {
  materialLines: Array<Pick<SalesQuoteLine, "material_type" | "product_name" | "scope" | "notes">>;
  laborLines: Array<Pick<SalesQuoteLine, "material_type" | "product_name" | "scope" | "notes">>;
}) {
  return laborLines.length === 0 && materialLines.length > 0 && materialLines.every(isMaterialOnlySaleQuoteLine);
}

export function getCustomerQuoteMaterialSectionTitle(
  lines: Array<Pick<SalesQuoteLine, "material_type" | "product_name" | "scope" | "notes">>
) {
  return hasMaterialOnlySaleQuoteLines(lines) ? "Material Supply" : "Material Items";
}

export function getCustomerQuoteProjectSummaryLines({
  desiredMaterialType,
  laborLines,
  materialLines,
}: {
  desiredMaterialType?: string | null;
  laborLines: SalesQuoteLine[];
  materialLines: SalesQuoteLine[];
}) {
  const sourceLines = laborLines.length > 0 ? laborLines : materialLines;
  const summaryByBadge = new Map<string, { quantity: number; unit: string }>();

  sourceLines.forEach((line) => {
    const quantity = Number(line.quantity || 0);
    if (!Number.isFinite(quantity) || quantity <= 0) return;

    const badge = getQuoteLineBadge(line, desiredMaterialType);
    const unit = cleanDisplayValue(line.unit);
    const key = `${badge}|${unit}`;
    const current = summaryByBadge.get(key) ?? { quantity: 0, unit };

    current.quantity += quantity;
    summaryByBadge.set(key, current);
  });

  const summaryLines = Array.from(summaryByBadge.entries()).map(([key, summary]) => {
    const [badge] = key.split("|");
    const quantity = formatQuoteNumberInput(Number(summary.quantity.toFixed(2)));
    return [badge, quantity, summary.unit].filter(Boolean).join(" ");
  });

  if (summaryLines.length > 0) return summaryLines;

  if (laborLines.length > 0) {
    return laborLines.map((line) => getCustomerFacingQuoteLineLabel(line)).filter(Boolean);
  }

  if (materialLines.length > 0) {
    return materialLines.map((line) => getCustomerFacingQuoteLineLabel(line)).filter(Boolean);
  }

  return ["Project scope pending"];
}

export function buildQuoteCatalogItemDraft(
  item: RateBookLineCatalogItem | null
): QuoteCatalogItemDraft {
  if (!item) {
    return {
      catalogKey: "",
      kind: "labor",
      materialType: "Labor",
      notes: "",
      productName: "",
      scope: "",
      shouldResetPadding: false,
      unit: null,
      workGroupKey: "",
    };
  }

  return {
    catalogKey: item.materialKey,
    kind: "labor",
    materialType: item.salesMaterialType,
    notes: "",
    productName: item.materialLabel,
    scope: item.group,
    shouldResetPadding: item.salesMaterialType !== "Carpet",
    unit: item.quoteUnit,
    workGroupKey: "",
  };
}

export function buildQuoteLineResetDraft(): QuoteLineResetDraft {
  return {
    catalogKey: "",
    commission: "",
    editingQuoteLineId: null,
    hasAmount: false,
    kind: "material",
    materialType: "",
    minimumSell: "",
    needsReview: false,
    notes: "",
    paddingDetails: "",
    paddingMode: "not_applicable",
    productName: "",
    productSource: "unknown",
    quantity: "",
    scope: "",
    sellPrice: "",
    workGroupKey: "",
  };
}

export function buildQuoteLineEditorOpenDraft({
  editingQuoteLineId,
  kind,
  quoteCatalogKey,
  quoteMaterialType,
  quoteMaterialWorkGroupKey,
  quoteQuantity,
  quoteScope,
  sharedInstallQuoteQuantity,
  workGroupOptions,
}: {
  editingQuoteLineId: string | null;
  kind: QuoteLineKind;
  quoteCatalogKey: string;
  quoteMaterialType: string;
  quoteMaterialWorkGroupKey: string;
  quoteQuantity: string;
  quoteScope: string;
  sharedInstallQuoteQuantity: { quantity: string; unit: SalesQuoteUnit } | null;
  workGroupOptions: MaterialQuoteWorkGroupOptionModel[];
}): QuoteLineEditorOpenDraft {
  const draft: QuoteLineEditorOpenDraft = {
    catalogKey: null,
    kind,
    materialType: null,
    materialWorkGroupKeyToApply: null,
    paddingDetails: null,
    paddingMode: null,
    productName: null,
    productSource: null,
    quantity: null,
    unit: null,
    workGroupKey: null,
  };

  if (kind === "labor") {
    draft.workGroupKey = "";
    draft.materialType = quoteCatalogKey ? null : "Labor";
    draft.productSource = "unknown";
    draft.paddingMode = "not_applicable";
    draft.paddingDetails = "";
    return draft;
  }

  if (quoteMaterialType === "Labor") {
    draft.workGroupKey = "";
    draft.catalogKey = "";
    draft.materialType = "";
    draft.productName = "";
  }

  if (!editingQuoteLineId) {
    const currentGroupKey =
      quoteMaterialWorkGroupKey ||
      getMaterialQuoteWorkGroupKey({
        materialType: quoteMaterialType,
        options: workGroupOptions,
        scope: quoteScope,
      }) ||
      workGroupOptions[0]?.key ||
      "";

    if (currentGroupKey) {
      draft.materialWorkGroupKeyToApply = currentGroupKey;
    } else if (!cleanDisplayValue(quoteQuantity) && sharedInstallQuoteQuantity) {
      draft.quantity = sharedInstallQuoteQuantity.quantity;
      draft.unit = sharedInstallQuoteQuantity.unit;
    }
  }

  return draft;
}

export function buildQuoteMaterialChangeDraft(nextMaterial: string): QuoteMaterialChangeDraft {
  const shouldResetPadding = !isCarpetMaterial(nextMaterial);

  return {
    catalogKey: "",
    kind: "material",
    materialType: nextMaterial,
    paddingDetails: shouldResetPadding ? "" : null,
    paddingMode: shouldResetPadding ? "not_applicable" : null,
    workGroupKey: "",
  };
}

export function buildQuoteProductNameChangeDraft({
  currentMaterialType,
  currentProductSource,
  currentQuantity,
  currentUnit,
  nextProductName,
  selectedMaterialWorkGroup,
}: {
  currentMaterialType?: string | null;
  currentProductSource: QuoteProductSource;
  currentQuantity?: string | null;
  currentUnit?: SalesQuoteUnit | null;
  nextProductName: string;
  selectedMaterialWorkGroup?: MaterialQuoteWorkGroupOptionModel | null;
}): QuoteProductNameChangeDraft {
  const shouldPromoteMaterialSource =
    Boolean(cleanDisplayValue(nextProductName)) &&
    (currentProductSource === "unknown" || currentProductSource === "needs_samples_follow_up");
  const accessoryUnit = getAccessoryMaterialUnitSuggestion({
    materialType: currentMaterialType,
    productName: nextProductName,
  });
  const inheritedWorkGroupQuantity =
    accessoryUnit && selectedMaterialWorkGroup
      ? isInheritedWorkGroupQuantity({
          currentQuantity: currentQuantity || "",
          currentUnit: currentUnit || "",
          selectedGroup: selectedMaterialWorkGroup,
        })
      : false;

  return {
    productName: nextProductName,
    productSource: shouldPromoteMaterialSource ? "selected_at_measure" : null,
    quantity: inheritedWorkGroupQuantity ? "" : null,
    unit: accessoryUnit,
  };
}

export function buildQuotePaddingModeChangeDraft(
  nextPaddingMode: QuotePaddingMode
): QuotePaddingModeChangeDraft {
  return {
    paddingDetails: nextPaddingMode === "not_applicable" ? "" : null,
    paddingMode: nextPaddingMode,
  };
}

export function buildQuoteLineAmountToggleDraft(checked: boolean): QuoteLineAmountToggleDraft {
  return {
    commission: checked ? null : "",
    hasAmount: checked,
    minimumSell: checked ? null : "",
    sellPrice: checked ? null : "",
  };
}

export function buildQuoteAmountsClearDraft(): QuoteAmountsClearDraft {
  return {
    commission: "",
    message: "Quote amounts cleared.",
    minimumSell: "",
    needsReview: false,
    sellPrice: "",
  };
}

export function buildQuoteLineEditDraft({
  line,
  workGroupOptions,
}: {
  line: SalesQuoteLine;
  workGroupOptions: MaterialQuoteWorkGroupOptionModel[];
}): QuoteLineEditDraft {
  const parsedNotes = parseQuoteLineNotesForProductSource(line.notes);
  const catalogItem = getQuoteLineCatalogItem(line);
  const kind = getQuoteLineKind(line);
  const matchedMaterialWorkGroupKey =
    kind === "material"
      ? getMaterialQuoteWorkGroupKey({
          materialType: line.material_type,
          options: workGroupOptions,
          quoteWorkGroupId: line.quote_work_group_id,
          scope: line.scope,
        })
      : "";
  const materialWorkGroupKey =
    kind === "material" && parsedNotes.materialOnlySale
      ? MATERIAL_ONLY_QUOTE_WORK_GROUP_KEY
      : kind === "material" && matchedMaterialWorkGroupKey
        ? matchedMaterialWorkGroupKey
        : kind === "material" && workGroupOptions.length === 0
          ? MATERIAL_ONLY_QUOTE_WORK_GROUP_KEY
          : "";

  return {
    catalogKey: kind === "labor" ? catalogItem?.materialKey ?? parsedNotes.catalogKey : "",
    commission: formatQuoteNumberInput(line.commission_amount),
    hasAmount: Boolean(line.minimum_sell || line.sell_price || line.commission_amount),
    kind,
    materialType:
      kind === "labor" && catalogItem
        ? catalogItem.salesMaterialType
        : cleanDisplayValue(line.material_type),
    minimumSell: formatQuoteNumberInput(line.minimum_sell),
    needsReview: Boolean(line.needs_review),
    notes: parsedNotes.notes,
    paddingDetails: kind === "labor" ? "" : parsedNotes.paddingDetails,
    paddingMode: kind === "labor" ? "not_applicable" : parsedNotes.paddingMode,
    productName:
      kind === "labor" && catalogItem
        ? catalogItem.materialLabel
        : cleanDisplayValue(line.product_name),
    productSource: kind === "labor" ? "unknown" : parsedNotes.productSource,
    quantity: formatQuoteNumberInput(line.quantity),
    scope:
      kind === "labor" && catalogItem
        ? catalogItem.group
        : cleanDisplayValue(line.scope),
    sellPrice: formatQuoteNumberInput(line.sell_price),
    unit: (line.unit || "SF") as SalesQuoteUnit,
    workGroupKey: materialWorkGroupKey,
  };
}

export function buildPriceRuleEditDraft(rule: SalesPriceRule): PriceRuleEditDraft {
  return {
    commissionRate: formatQuoteNumberInput(rule.commission_rate),
    materialType: cleanDisplayValue(rule.material_type),
    minimumRate: formatQuoteNumberInput(rule.minimum_rate),
    notes: cleanDisplayValue(rule.notes),
    productName: cleanDisplayValue(rule.product_name),
    suggestedRate: formatQuoteNumberInput(rule.suggested_rate),
    unit: normalizeQuoteUnit(rule.unit || undefined) || "SF",
  };
}

export function buildPriceRuleResetDraft(): PriceRuleResetDraft {
  return {
    commissionRate: "",
    editingPriceRuleId: null,
    materialType: "",
    minimumRate: "",
    notes: "",
    productName: "",
    suggestedRate: "",
    unit: "SF",
  };
}

export function buildPriceRuleMinimumCopyModel(ruleMinimumRate: string): PriceRuleMinimumCopyModel {
  const minimumRate = parseOptionalNumber(ruleMinimumRate);

  if (minimumRate === null) {
    return {
      error: "Enter a minimum sell before using it as the default quote.",
      message: null,
      suggestedRate: null,
    };
  }

  if (Number.isNaN(minimumRate)) {
    return {
      error: "Minimum sell must be a valid number.",
      message: null,
      suggestedRate: null,
    };
  }

  return {
    error: null,
    message: "Default quote matched to minimum sell.",
    suggestedRate: formatQuoteNumberInput(minimumRate),
  };
}

export function buildPriceRuleAmountsClearDraft(): PriceRuleAmountsClearDraft {
  return {
    commissionRate: "",
    message: "Pricing rule amounts cleared.",
    minimumRate: "",
    suggestedRate: "",
  };
}

export function buildPriceRuleSaveModel({
  commissionRateInput,
  materialType,
  minimumRateInput,
  notes,
  productName,
  suggestedRateInput,
  unit,
}: {
  commissionRateInput: string;
  materialType: string;
  minimumRateInput: string;
  notes: string;
  productName: string;
  suggestedRateInput: string;
  unit: SalesQuoteUnit;
}): PriceRuleSaveModel {
  const cleanMaterial = materialType.trim();
  if (!cleanMaterial) {
    return { error: "Material is required before saving a price rule.", payload: null };
  }

  const amountCheck = getPriceRuleAmountCheck({
    ruleCommissionRate: commissionRateInput,
    ruleMinimumRate: minimumRateInput,
    ruleSuggestedRate: suggestedRateInput,
  });

  if (amountCheck.hasInvalidAmount) {
    return { error: "Rate book amounts must be valid numbers.", payload: null };
  }

  if (amountCheck.belowMinimum) {
    return { error: "Default quote cannot be below minimum sell.", payload: null };
  }

  return {
    error: null,
    payload: {
      commission_rate: amountCheck.commissionRate,
      effective_end: null,
      is_active: true,
      material_type: cleanMaterial,
      minimum_rate: amountCheck.minimumRate,
      notes: cleanDisplayValue(notes) || null,
      product_name: cleanDisplayValue(productName) || null,
      suggested_rate: amountCheck.suggestedRate,
      unit,
    },
  };
}

export function buildPriceRuleSavePersistenceModel({
  editingPriceRuleId,
  payload,
  savedAt = new Date(),
}: {
  editingPriceRuleId: string | null;
  payload: PriceRuleSavePayload;
  savedAt?: Date;
}): PriceRuleSavePersistenceModel {
  const isEditingPriceRule = Boolean(editingPriceRuleId);

  return {
    isEditingPriceRule,
    payload: isEditingPriceRule
      ? payload
      : { ...payload, effective_start: savedAt.toISOString().slice(0, 10) },
    priceRuleIdToUpdate: editingPriceRuleId,
    queryLabel: isEditingPriceRule ? "Price rule update" : "Price rule save",
    successMessage: isEditingPriceRule ? "Price rule updated." : "Price rule saved.",
  };
}

export function buildPriceRuleDeactivateResultModel({
  deactivatedAt = new Date(),
  editingPriceRuleId,
  priceRule,
}: {
  deactivatedAt?: Date;
  editingPriceRuleId: string | null;
  priceRule: Pick<SalesPriceRule, "id">;
}): PriceRuleDeactivateResultModel {
  return {
    payload: {
      effective_end: deactivatedAt.toISOString().slice(0, 10),
      is_active: false,
    },
    shouldResetDraft: editingPriceRuleId === priceRule.id,
    successMessage: "Price rule deactivated.",
  };
}

export function buildCommissionRateSaveModel({
  commissionNotes,
  commissionPerson,
  commissionRateValue,
  savedAt = new Date(),
}: {
  commissionNotes: string;
  commissionPerson: Pick<SalespersonProfile, "email" | "userId"> | null | undefined;
  commissionRateValue: string;
  savedAt?: Date;
}): CommissionRateSaveModel {
  if (!commissionPerson) {
    return {
      closeActivePayload: null,
      error: "Select a salesperson before saving commission.",
      insertPayload: null,
      successMessage: null,
    };
  }

  const commissionRate = parseOptionalNumber(commissionRateValue);

  if (commissionRate === null || Number.isNaN(commissionRate)) {
    return {
      closeActivePayload: null,
      error: "Commission rate must be a valid percent.",
      insertPayload: null,
      successMessage: null,
    };
  }

  return {
    closeActivePayload: {
      effective_end: savedAt.toISOString().slice(0, 10),
      is_active: false,
    },
    error: null,
    insertPayload: {
      salesperson_user_id: commissionPerson.userId,
      salesperson_email: commissionPerson.email,
      commission_rate: commissionRate,
      notes: cleanDisplayValue(commissionNotes) || null,
    },
    successMessage: "Commission rate saved.",
  };
}

export function buildAppointmentEditDraft(appointment: SalesAppointment): AppointmentEditDraft {
  const appointmentDate = new Date(appointment.starts_at);

  return {
    appointmentType: appointment.appointment_type,
    notes: cleanDisplayValue(appointment.notes),
    startsAt: Number.isNaN(appointmentDate.getTime())
      ? getTodayAppointmentDefault()
      : toLocalDateTimeInput(appointmentDate),
  };
}

export function buildAppointmentResetDraft(): AppointmentResetDraft {
  return {
    appointmentType: "Measure",
    editingAppointmentId: null,
    notes: "",
    startsAt: getTodayAppointmentDefault(),
  };
}

export function buildAppointmentShortcutDraft({
  daysFromNow = 1,
  notes = "",
  type,
}: {
  daysFromNow?: number;
  notes?: string;
  type: SalesAppointmentType;
}): AppointmentResetDraft {
  return {
    appointmentType: type,
    editingAppointmentId: null,
    notes,
    startsAt: getAppointmentDraftDefault(daysFromNow),
  };
}

export function buildQuoteFollowUpAppointmentDraft({
  quoteSell,
}: {
  quoteSell: number;
}): AppointmentResetDraft {
  const quoteLabel = quoteSell ? ` on ${formatMoney(quoteSell)}` : "";

  return buildAppointmentShortcutDraft({
    daysFromNow: 2,
    notes: `Follow up${quoteLabel}.`,
    type: "Quote Follow-up",
  });
}

function getQuoteWorkGroupFallbackKey(label: string) {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "general";
}

export function getQuoteWorkGroupCandidate(line: SalesQuoteLine, fallbackMaterial: string | null | undefined) {
  const catalogItem = getQuoteLineCatalogItem(line);
  const lineKind = getQuoteLineKind(line);
  const rawMaterialType = normalizeSalesLeadJobMaterial(
    catalogItem?.jobMaterialType || line.material_type || fallbackMaterial
  );
  const productName = cleanDisplayValue(line.product_name);
  const scope = cleanDisplayValue(line.scope);
  const material =
    lineKind === "labor"
      ? getLaborPoMaterialForLine(
          {
            material_type: rawMaterialType,
            material_label:
              cleanDisplayValue(catalogItem?.materialLabel) ||
              productName ||
              cleanDisplayValue(line.material_type) ||
              null,
            line_scope: cleanDisplayValue(catalogItem?.group) || scope || null,
            line_details: getQuoteLineSupportingText(line),
          },
          fallbackMaterial
        )
      : rawMaterialType || normalizeSalesLeadJobMaterial(fallbackMaterial) || "Other";
  let label = material || catalogItem?.salesMaterialType || productName || scope || "General Work";

  if (label.toLowerCase() === "labor") label = catalogItem?.salesMaterialType || scope || "General Work";

  const quoteWorkGroupId = cleanDisplayValue(line.quote_work_group_id) || null;
  const key = quoteWorkGroupId || getQuoteWorkGroupFallbackKey(label);
  return { key, label, material, quoteWorkGroupId };
}

export function buildQuoteWorkGroups(lines: SalesQuoteLine[], fallbackMaterial: string | null | undefined): QuoteWorkGroup[] {
  const groups = new Map<string, QuoteWorkGroup>();
  const durableGroupLineCounts = new Map<string, { labor: number; laborMaterials: Set<string>; material: number }>();

  lines.forEach((line) => {
    const quoteWorkGroupId = cleanDisplayValue(line.quote_work_group_id);
    if (!quoteWorkGroupId) return;

    const current = durableGroupLineCounts.get(quoteWorkGroupId) ?? {
      labor: 0,
      laborMaterials: new Set<string>(),
      material: 0,
    };
    if (getQuoteLineKind(line) === "labor") {
      current.labor += 1;
      const candidate = getQuoteWorkGroupCandidate(line, fallbackMaterial);
      current.laborMaterials.add(
        getQuoteWorkGroupFallbackKey(candidate.material || candidate.label || "General Work")
      );
    } else {
      current.material += 1;
    }
    durableGroupLineCounts.set(quoteWorkGroupId, current);
  });

  lines.forEach((line) => {
    const rawCandidate = getQuoteWorkGroupCandidate(line, fallbackMaterial);
    const durableCounts = rawCandidate.quoteWorkGroupId
      ? durableGroupLineCounts.get(rawCandidate.quoteWorkGroupId)
      : null;
    const lineKind = getQuoteLineKind(line);
    const shouldUseDurableGroup =
      Boolean(rawCandidate.quoteWorkGroupId) &&
      Boolean(durableCounts) &&
      (Number(durableCounts?.material || 0) > 0 || Number(durableCounts?.labor || 0) > 1) &&
      (lineKind !== "labor" || Number(durableCounts?.laborMaterials.size || 0) <= 1);
    const candidate = shouldUseDurableGroup
      ? rawCandidate
      : {
          ...rawCandidate,
          key: getQuoteWorkGroupFallbackKey(rawCandidate.label),
          quoteWorkGroupId: null,
        };
    const current =
      groups.get(candidate.key) ??
      {
        key: candidate.key,
        label: candidate.label,
        material: candidate.material,
        poSequence: 1,
        quoteWorkGroupId: candidate.quoteWorkGroupId,
        laborLines: [],
        materialLines: [],
      };

    if (lineKind === "labor") {
      if (current.laborLines.length === 0) {
        current.label = candidate.label;
        current.material = candidate.material;
        current.quoteWorkGroupId = candidate.quoteWorkGroupId || current.quoteWorkGroupId;
      }
      current.laborLines.push(line);
    } else {
      current.materialLines.push(line);
    }

    groups.set(candidate.key, current);
  });

  const sortedGroups = Array.from(groups.values()).sort((left, right) => {
    if (left.laborLines.length !== right.laborLines.length) return right.laborLines.length - left.laborLines.length;
    return left.label.localeCompare(right.label);
  });

  const poCounts = new Map<string, number>();
  return sortedGroups.map((group) => {
    const poBase = formatLaborPoNumber("Q", group.material || group.label);
    const nextSequence = (poCounts.get(poBase) ?? 0) + 1;
    poCounts.set(poBase, nextSequence);
    return { ...group, poSequence: nextSequence };
  });
}

export function getQuoteMaterialOnlyWorkGroupCount(quoteWorkGroups: QuoteWorkGroup[]) {
  return quoteWorkGroups.filter(
    (group) =>
      group.materialLines.length > 0 &&
      group.laborLines.length === 0 &&
      !isMaterialOnlySaleQuoteWorkGroup(group)
  ).length;
}

export function getQuoteMaterialOnlyWorkGroupBlocker(materialOnlyQuoteWorkGroupCount: number) {
  if (materialOnlyQuoteWorkGroupCount <= 0) return "";
  return `Attach ${materialOnlyQuoteWorkGroupCount} material-only quote group${
    materialOnlyQuoteWorkGroupCount === 1 ? "" : "s"
  } to a labor/work-order line before approval.`;
}

export function getQuoteProductPathSummary(lines: SalesQuoteLine[]) {
  const productLines = lines.filter((line) => !isLaborQuoteLineLike(line));

  if (productLines.length === 0) {
    return {
      label: "Product Open",
      detail: "Choose Selection needed, Next Step provides, or Customer provides.",
      needsAction: true,
    };
  }

  const sourceCounts = productLines.reduce(
    (counts, line) => {
      const source = parseQuoteLineNotesForProductSource(line.notes).productSource;
      counts[source] = (counts[source] ?? 0) + 1;
      return counts;
    },
    {} as Partial<Record<QuoteProductSource, number>>
  );
  const openCount = sourceCounts.unknown ?? 0;
  const needsSelectionCount = sourceCounts.needs_samples_follow_up ?? 0;
  const activeSources = QUOTE_PRODUCT_SOURCE_OPTIONS.filter(
    (option) => option.value !== "unknown" && (sourceCounts[option.value] ?? 0) > 0
  );

  if (openCount > 0) {
    return {
      label: `${openCount} Product Open${openCount === 1 ? "" : "s"}`,
      detail: "Choose Selection needed, Next Step provides, or Customer provides.",
      needsAction: true,
    };
  }

  if (needsSelectionCount > 0) {
    return {
      label: `${needsSelectionCount} Selection Needed${needsSelectionCount === 1 ? "" : "s"}`,
      detail: "Schedule selection or update product/color.",
      needsAction: true,
    };
  }

  return {
    label: activeSources.map((option) => option.label).join(" + ") || "Product Set",
    detail: `${productLines.length} material line${productLines.length === 1 ? "" : "s"} have product source set.`,
    needsAction: false,
  };
}

export function getQuotePaddingSummary(lines: SalesQuoteLine[]) {
  const paddingItems = lines
    .filter((line) => !isLaborQuoteLineLike(line))
    .map((line) => parseQuoteLineNotesForProductSource(line.notes))
    .filter((parsed) => parsed.paddingMode !== "not_applicable");

  if (paddingItems.length === 0) return "No padding line";

  const labels = Array.from(
    new Set(
      paddingItems.map((item) =>
        [getQuotePaddingOption(item.paddingMode).label, item.paddingDetails].filter(Boolean).join(" - ")
      )
    )
  );

  return labels.slice(0, 2).join(" + ");
}

export function getQuoteWorkGroupAreaSummary(lines: SalesQuoteLine[]) {
  const areas = Array.from(
    new Set(lines.map((line) => getQuoteLineAreaText(line)).filter(Boolean))
  );

  return areas.slice(0, 3).join(", ") || "Area not set";
}

export function isCustomerApprovalActivity(activity: SalesLeadActivity) {
  const marker = `${activity.summary || ""}\n${activity.notes || ""}`.toLowerCase();
  return (
    marker.includes(CUSTOMER_APPROVAL_NOTE_MARKER.toLowerCase()) ||
    marker.includes("customer approval recorded")
  );
}

export function getCustomerApprovalDetails(activity: SalesLeadActivity | null | undefined) {
  if (!activity) return null;

  return {
    approvedBy: getStructuredNoteValue(activity.notes, "Approved by") || "Customer",
    method: getStructuredNoteValue(activity.notes, "Approval method") || "Recorded approval",
    quoteNumber: getStructuredNoteValue(activity.notes, "Quote #"),
    quoteTotal: getStructuredNoteValue(activity.notes, "Quote total"),
    expires: getStructuredNoteValue(activity.notes, "Quote valid through"),
    note: getStructuredNoteValue(activity.notes, "Approval notes"),
    activityDate: activity.activity_date,
  };
}
export type SalesConversionReadiness = {
  items: Record<"lead" | "quote" | "approval" | "documents" | "customer" | "job", { ready: boolean; detail: string }>;
  readyCount: number;
  totalCount: number;
  percent: number;
  label: string;
};

export function getSalesConversionReadiness({
  materialOnlyQuoteWorkGroupCount = 0,
  selectedLead,
  selectedQuoteLines,
  selectedQuoteDisplaySell,
  selectedQuoteReviewCount,
  selectedLeadCustomerApprovalReady,
  selectedQuoteApproval,
  selectedLeadApprovalDocumentCount,
  selectedLeadDocumentCount,
  selectedLeadPacketDocumentCount,
  selectedLeadLinkedJob,
}: {
  materialOnlyQuoteWorkGroupCount?: number;
  selectedLead: SalesLead | null | undefined;
  selectedQuoteLines: SalesQuoteLine[];
  selectedQuoteDisplaySell: number;
  selectedQuoteReviewCount: number;
  selectedLeadCustomerApprovalReady: boolean;
  selectedQuoteApproval: ReturnType<typeof getCustomerApprovalDetails>;
  selectedLeadApprovalDocumentCount: number;
  selectedLeadDocumentCount: number;
  selectedLeadPacketDocumentCount: number;
  selectedLeadLinkedJob: CustomerJobSummary | null | undefined;
}): SalesConversionReadiness | null {
  if (!selectedLead) return null;

  const hasContact = hasLeadContact(selectedLead);
  const hasAddress = Boolean(cleanDisplayValue(selectedLead.address_line1));
  const hasQuote = selectedQuoteLines.length > 0 && selectedQuoteDisplaySell > 0;
  const quoteReady = hasQuote && selectedQuoteReviewCount === 0 && materialOnlyQuoteWorkGroupCount === 0;
  const approvalReady = selectedLeadCustomerApprovalReady;
  const documentsReady = selectedLeadPacketDocumentCount > 0;
  const customerReady = Boolean(selectedLead.customer_id);
  const jobReady = Boolean(selectedLeadLinkedJob);

  const items: SalesConversionReadiness["items"] = {
    lead: {
      ready: hasContact && hasAddress,
      detail: !hasContact
        ? "Phone or email missing"
        : !hasAddress
          ? "Address missing"
          : "Contact and address ready",
    },
    quote: {
      ready: quoteReady,
      detail:
        selectedQuoteLines.length === 0
          ? "No quote lines"
          : selectedQuoteReviewCount > 0
            ? `${selectedQuoteReviewCount} line${selectedQuoteReviewCount === 1 ? "" : "s"} need review`
            : materialOnlyQuoteWorkGroupCount > 0
              ? getQuoteMaterialOnlyWorkGroupBlocker(materialOnlyQuoteWorkGroupCount)
            : selectedQuoteDisplaySell > 0
              ? `${selectedQuoteLines.length} line${selectedQuoteLines.length === 1 ? "" : "s"} / ${formatMoney(selectedQuoteDisplaySell)}`
              : "Quote total missing",
    },
    approval: {
      ready: approvalReady,
      detail: selectedLead.status === "Approved"
        ? "Office approved"
        : selectedQuoteApproval
          ? `Quote approved ${formatSimpleDateLabel(selectedQuoteApproval.activityDate)}`
          : selectedLeadApprovalDocumentCount > 0
            ? `${selectedLeadApprovalDocumentCount} approval doc${selectedLeadApprovalDocumentCount === 1 ? "" : "s"}`
            : selectedLead.sold_at
              ? "Sent to sold review"
              : "Approve quote",
    },
    documents: {
      ready: documentsReady,
      detail:
        selectedLeadPacketDocumentCount > 0
          ? `${selectedLeadPacketDocumentCount} packet doc${selectedLeadPacketDocumentCount === 1 ? "" : "s"} ready`
          : selectedLeadDocumentCount > 0
            ? "Documents uploaded, none included"
            : "No lead documents",
    },
    customer: {
      ready: customerReady,
      detail: customerReady ? "Customer profile linked" : "Customer profile not created",
    },
    job: {
      ready: jobReady,
      detail: selectedLeadLinkedJob
        ? `${formatJobLabel(selectedLeadLinkedJob)} / ${selectedLeadLinkedJob.status || "--"}`
        : customerReady
          ? "Ready to create job"
          : "Create customer first",
    },
  };

  const readyCount = Object.values(items).filter((item) => item.ready).length;
  const totalCount = Object.values(items).length;
  const percent = Math.round((readyCount / totalCount) * 100);

  return {
    items,
    readyCount,
    totalCount,
    percent,
    label: jobReady
      ? "Job Linked"
      : quoteReady && approvalReady && customerReady
        ? "Ready for Job"
        : quoteReady && approvalReady
          ? "Ready for Customer"
          : "Needs Prep",
  };
}
export type LeadReviewReadiness = {
  blockers: string[];
  warnings: string[];
  quoteTotal: number;
  hasQuote?: boolean;
};

export function getPendingLeadStatusReview({
  canManageSales,
  leadStatusPending,
  materialOnlyQuoteWorkGroupCount = 0,
  selectedLead,
  selectedQuoteLineCount,
  selectedQuoteDisplaySell,
  selectedQuoteReviewCount,
  selectedLeadCustomerApprovalReady,
  selectedLeadLinkedJob,
  selectedLeadPacketDocumentCount,
  hasSelectedOpenQuoteFollowUp,
}: {
  canManageSales: boolean;
  leadStatusPending: SalesLeadStatus | null;
  materialOnlyQuoteWorkGroupCount?: number;
  selectedLead: SalesLead | null | undefined;
  selectedQuoteLineCount: number;
  selectedQuoteDisplaySell: number;
  selectedQuoteReviewCount: number;
  selectedLeadCustomerApprovalReady: boolean;
  selectedLeadLinkedJob: CustomerJobSummary | null | undefined;
  selectedLeadPacketDocumentCount: number;
  hasSelectedOpenQuoteFollowUp: boolean;
}): LeadReviewReadiness | null {
  if (!selectedLead || !leadStatusPending) return null;

  const hasQuote = selectedQuoteLineCount > 0 && selectedQuoteDisplaySell > 0;
  const hasContact = hasLeadContact(selectedLead);
  const blockers: string[] = [];
  const warnings: string[] = [];
  const quoteRequired =
    leadStatusPending === "Quote Ready" ||
    leadStatusPending === "Quote Given" ||
    leadStatusPending === "Sold Pending Review" ||
    leadStatusPending === "Approved";

  if (quoteRequired && !hasQuote) {
    blockers.push("Add at least one quote line and a quote total.");
  }

  if (quoteRequired && selectedQuoteReviewCount > 0) {
    blockers.push(
      `Clear ${selectedQuoteReviewCount} quote line${selectedQuoteReviewCount === 1 ? "" : "s"} marked for review.`
    );
  }

  if (quoteRequired && materialOnlyQuoteWorkGroupCount > 0) {
    blockers.push(getQuoteMaterialOnlyWorkGroupBlocker(materialOnlyQuoteWorkGroupCount));
  }

  if (
    (leadStatusPending === "Quote Given" ||
      leadStatusPending === "Sold Pending Review" ||
      leadStatusPending === "Approved") &&
    !hasContact
  ) {
    blockers.push("Add a phone number or email before moving this lead forward.");
  }

  if (leadStatusPending === "Approved" && !canManageSales) {
    blockers.push("Office staff must approve sold work.");
  }

  if (leadStatusPending === "Approved" && !selectedLeadCustomerApprovalReady) {
    blockers.push("Approve the quote before office approval.");
  }

  if (leadStatusPending === "Approved" && !selectedLead.customer_id) {
    blockers.push("Create or link the customer profile before approval.");
  }

  if (leadStatusPending === "Quote Given" && !hasSelectedOpenQuoteFollowUp) {
    warnings.push("No quote follow-up is scheduled.");
  }

  if (
    (leadStatusPending === "Sold Pending Review" || leadStatusPending === "Approved") &&
    selectedLeadPacketDocumentCount === 0
  ) {
    warnings.push("No lead documents are included in the packet.");
  }

  if (leadStatusPending === "Approved" && !selectedLeadLinkedJob) {
    warnings.push("No job is linked yet; approval will create the job from this quote.");
  }

  if (leadStatusPending === "Lost" && selectedLeadLinkedJob) {
    warnings.push(`${formatJobLabel(selectedLeadLinkedJob)} is already linked to this lead.`);
  }

  if (selectedLead.status === "Lost" && leadStatusPending !== "Lost") {
    warnings.push("This reopens the quote into the active sales pipeline; quote lines, documents, and history stay linked.");
  }

  const currentStatusIndex = SALES_LEAD_STATUSES.indexOf(selectedLead.status);
  const nextStatusIndex = SALES_LEAD_STATUSES.indexOf(leadStatusPending);
  if (nextStatusIndex < currentStatusIndex && leadStatusPending !== "Lost") {
    warnings.push("This moves the lead backward in the pipeline.");
  }

  return {
    blockers,
    warnings,
    hasQuote,
    quoteTotal: selectedQuoteDisplaySell,
  };
}
export function getPendingLeadConversionReview({
  canManageSales,
  leadConversionPending,
  leadConversionDuplicateMatches,
  materialOnlyQuoteWorkGroupCount = 0,
  selectedLead,
  selectedQuoteLineCount,
  selectedQuoteDisplaySell,
  selectedQuoteReviewCount,
  selectedLeadCustomerApprovalReady,
  selectedLeadLinkedJob,
  selectedLeadPacketDocumentCount,
}: {
  canManageSales: boolean;
  leadConversionPending: boolean;
  leadConversionDuplicateMatches: CustomerDuplicateMatch[];
  materialOnlyQuoteWorkGroupCount?: number;
  selectedLead: SalesLead | null | undefined;
  selectedQuoteLineCount: number;
  selectedQuoteDisplaySell: number;
  selectedQuoteReviewCount: number;
  selectedLeadCustomerApprovalReady: boolean;
  selectedLeadLinkedJob: CustomerJobSummary | null | undefined;
  selectedLeadPacketDocumentCount: number;
}): LeadReviewReadiness | null {
  if (!selectedLead || !leadConversionPending) return null;

  const hasContact = hasLeadContact(selectedLead);
  const hasAddress = Boolean(cleanDisplayValue(selectedLead.address_line1));
  const hasQuote = selectedQuoteLineCount > 0 && selectedQuoteDisplaySell > 0;
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (!canManageSales) {
    blockers.push("Office staff must create customer profiles from leads.");
  }

  if (selectedLead.customer_id) {
    blockers.push("This lead already has a customer profile.");
  }

  if (!hasContact) {
    blockers.push("Add a phone number or email before creating the customer profile.");
  }

  if (!hasAddress) {
    blockers.push("Add the job address before creating the customer profile.");
  }

  if (!hasQuote) {
    blockers.push("Add at least one quote line and a quote total.");
  }

  if (selectedQuoteReviewCount > 0) {
    blockers.push(
      `Clear ${selectedQuoteReviewCount} quote line${selectedQuoteReviewCount === 1 ? "" : "s"} marked for review.`
    );
  }

  if (materialOnlyQuoteWorkGroupCount > 0) {
    blockers.push(getQuoteMaterialOnlyWorkGroupBlocker(materialOnlyQuoteWorkGroupCount));
  }

  if (!selectedLeadCustomerApprovalReady) {
    blockers.push("Approve the quote before creating the customer profile.");
  }

  if (selectedLeadPacketDocumentCount === 0) {
    warnings.push("No lead documents are included in the packet.");
  }

  if (leadConversionDuplicateMatches.length > 0) {
    const strongestMatch = leadConversionDuplicateMatches[0];
    warnings.push(
      `Possible existing customer: ${strongestMatch.customer.name || "Unnamed Customer"} (${strongestMatch.reasons.join(", ")}).`
    );
  }

  if (!selectedLeadLinkedJob) {
    warnings.push("No job is linked yet; the job will be created from this quote.");
  }

  return {
    blockers,
    warnings,
    quoteTotal: selectedQuoteDisplaySell,
  };
}
