import { JOB_STATUS, cleanDisplayValue } from "@/lib/job-workflow";
import { formatMoney } from "@/lib/optional-data";
import {
  getQuoteLineCatalogItem,
  parseQuoteLineCatalogNotes,
} from "@/lib/quote-line-catalog";

export type CustomerOption = {
  id: string;
  name: string | null;
  phone: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
};

export type SalesLeadDocument = {
  id: string;
  file_name: string;
  file_path: string;
  document_type: string | null;
  include_on_work_order: boolean;
};

export type SalesLeadHandoff = {
  id: string;
  customer_id: string | null;
  job_id: string | null;
  lead_name: string;
  phone: string | null;
  email: string | null;
  address_line1: string | null;
  city: string | null;
  state: string | null;
  desired_material_type: string | null;
  status: string | null;
  quoted_amount: number | null;
  commission_amount: number | null;
  sold_amount: number | null;
  salesperson_name: string | null;
  salesperson_email: string | null;
  notes: string | null;
};

export type SalesLeadQuoteLine = {
  id: string;
  material_type: string | null;
  product_name: string | null;
  scope: string | null;
  quantity: number | null;
  unit: string | null;
  minimum_sell: number | null;
  sell_price: number | null;
  commission_amount: number | null;
  needs_review: boolean;
  notes: string | null;
  created_at: string | null;
};

export type SalesHandoffCheck = {
  label: string;
  detail: string;
  tone: "ready" | "warning" | "blocked";
  actionLabel?: string;
  actionHref?: string;
};

export type ExistingCustomerJob = {
  id: string;
  job_number: number | null;
  status: string | null;
  install_date: string | null;
  install_address?: string | null;
  closeout_state?: string | null;
  closed_out_at?: string | null;
  created_at: string | null;
};

export const JOB_TYPE_OPTIONS = ["Install", "Repair/Service"];
export const MATERIAL_TYPE_OPTIONS = [
  "Carpet",
  "HWD",
  "LAM",
  "LVP (GD)",
  "LVP (Click)",
  "CER",
  "Sheet Vinyl",
  "Wall Base",
  "Other",
];
export const UNIT_OPTIONS = ["SF", "SYD"];
export const ADD_NEW_CUSTOMER_VALUE = "__add_new_customer__";

export function formatCustomerAddress(customer: CustomerOption | null) {
  if (!customer) return "--";

  return (
    [
      cleanDisplayValue(customer.address),
      cleanDisplayValue(customer.city),
      cleanDisplayValue(customer.state),
      cleanDisplayValue(customer.zip),
    ]
      .filter(Boolean)
      .join(", ") || "--"
  );
}

export function formatLeadAddress(lead: SalesLeadHandoff | null) {
  if (!lead) return "";

  return [lead.address_line1, lead.city, lead.state]
    .map((value) => cleanDisplayValue(value))
    .filter(Boolean)
    .join(", ");
}

export function normalizeJobMaterialType(value: string | null | undefined) {
  const normalized = cleanDisplayValue(value).toLowerCase();

  if (!normalized) return "";
  if (normalized.includes("hardwood") || normalized === "hwd") return "HWD";
  if (normalized.includes("laminate") || normalized === "lam") return "LAM";
  if (normalized.includes("glue") || normalized.includes("gd")) return "LVP (GD)";
  if (normalized.includes("click")) return "LVP (Click)";
  if (normalized.includes("ceramic") || normalized.includes("tile") || normalized === "cer") return "CER";
  if (normalized.includes("sheet")) return "Sheet Vinyl";
  if (normalized.includes("wall")) return "Wall Base";
  if (normalized.includes("carpet")) return "Carpet";
  return MATERIAL_TYPE_OPTIONS.includes(cleanDisplayValue(value)) ? cleanDisplayValue(value) : "Other";
}

export function normalizeJobHeaderUnit(value: string | null | undefined, materialType: string) {
  const normalized = cleanDisplayValue(value).toUpperCase();
  if (normalized === "SY" || normalized === "SYD") return "SYD";
  if (normalized === "SF") return "SF";
  return materialType === "Carpet" || materialType === "Sheet Vinyl" ? "SYD" : "SF";
}

export function normalizeJobLineUnit(value: string | null | undefined, materialType: string) {
  const normalized = cleanDisplayValue(value).toUpperCase();
  if (normalized === "SY") return "SYD";
  if (normalized) return normalized;
  return normalizeJobHeaderUnit(null, materialType);
}

export function formatQuantityInput(value: number | null | undefined) {
  if (value === null || value === undefined) return "";
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? String(numeric) : "";
}

export function getPrimaryQuoteLine(lines: SalesLeadQuoteLine[]) {
  return (
    lines.find((line) => !isLaborQuoteLineLike(line) && !line.needs_review && Number(line.quantity || 0) > 0) ??
    lines.find((line) => !isLaborQuoteLineLike(line) && Number(line.quantity || 0) > 0) ??
    lines.find((line) => !isLaborQuoteLineLike(line)) ??
    lines.find((line) => !line.needs_review && Number(line.quantity || 0) > 0) ??
    lines.find((line) => Number(line.quantity || 0) > 0) ??
    lines[0] ??
    null
  );
}

export function isLaborQuoteLineLike(line: SalesLeadQuoteLine) {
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

export function getQuoteLineLabel(line: SalesLeadQuoteLine) {
  return (
    [line.material_type, line.product_name].map((value) => cleanDisplayValue(value)).filter(Boolean).join(" / ") ||
    "Quote line"
  );
}

export function getQuoteLineQuantityLabel(line: SalesLeadQuoteLine) {
  const quantity = Number(line.quantity || 0);
  const unit = cleanDisplayValue(line.unit);
  return quantity > 0 ? `${quantity} ${unit || "units"}` : "--";
}

export function buildQuoteLineDetails(line: SalesLeadQuoteLine) {
  const quoteNotes = parseQuoteLineCatalogNotes(line.notes).notes;

  return [
    cleanDisplayValue(line.scope),
    cleanDisplayValue(quoteNotes),
    line.minimum_sell ? `Minimum ${formatMoney(line.minimum_sell)}` : "",
    line.sell_price ? `Sell ${formatMoney(line.sell_price)}` : "",
    line.commission_amount ? `Commission ${formatMoney(line.commission_amount)}` : "",
    line.needs_review ? "Needs sales review" : "",
  ]
    .filter(Boolean)
    .join(" / ");
}

export function buildSalesHandoffNotes(
  lead: SalesLeadHandoff | null,
  quoteLines: SalesLeadQuoteLine[],
  documents: SalesLeadDocument[],
  quoteNumber = "",
  invoiceNumber = ""
) {
  if (!lead) return "";

  const includedDocuments = documents.filter((document) => document.include_on_work_order);
  const quoteSummary = quoteLines.map((line, index) =>
    `${index + 1}. ${getQuoteLineLabel(line)} / ${getQuoteLineQuantityLabel(line)} / ${formatMoney(line.sell_price)}${
      line.needs_review ? " / review" : ""
    }`
  );

  return [
    cleanDisplayValue(lead.notes),
    "[Sales Handoff]",
    `Lead: ${lead.lead_name}`,
    lead.salesperson_name ? `Salesperson: ${lead.salesperson_name}` : "",
    quoteNumber ? `Quote #: ${quoteNumber}` : "",
    invoiceNumber ? `Invoice on conversion: ${invoiceNumber}` : "",
    lead.quoted_amount ? `Quoted: ${formatMoney(lead.quoted_amount)}` : "",
    lead.commission_amount ? `Commission: ${formatMoney(lead.commission_amount)}` : "",
    quoteSummary.length > 0 ? `Quote lines:\n${quoteSummary.join("\n")}` : "",
    includedDocuments.length > 0
      ? `Packet documents to copy: ${includedDocuments.map((document) => document.file_name).join(", ")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function getInvoiceNumberFromQuoteNumber(quoteNumber: string) {
  const digits = cleanDisplayValue(quoteNumber).match(/\d+/g)?.join("") ?? "";
  return digits ? `INV-${digits.padStart(4, "0")}` : "";
}

export function buildSalesLeadJobDocumentPath(jobId: string, document: SalesLeadDocument) {
  const sourceName = cleanDisplayValue(document.file_name) || document.file_path.split("/").pop() || document.id;
  const safeName = sourceName.replace(/[^a-z0-9._-]+/gi, "-").replace(/^-+|-+$/g, "") || `${document.id}.pdf`;
  return `${jobId}/sales-lead-${document.id}-${safeName}`;
}

export function isSalesLeadFloorPlanDocument(document: SalesLeadDocument) {
  const marker = `${document.document_type || ""} ${document.file_name || ""}`.toLowerCase();
  return marker.includes("floor plan") || marker.includes("floorplan");
}

export function buildSalesLeadHandoffChecks({
  effectiveCustomerId,
  installAddress,
  lockedCustomer,
  salesLeadHandoff,
  salesLeadPacketDocuments,
  salesLeadPacketFloorPlanDocuments,
  salesLeadQuoteLines,
  salesLeadQuoteTotal,
  salesLeadReviewCount,
}: {
  effectiveCustomerId: string;
  installAddress: string;
  lockedCustomer: CustomerOption | null;
  salesLeadHandoff: SalesLeadHandoff | null;
  salesLeadPacketDocuments: SalesLeadDocument[];
  salesLeadPacketFloorPlanDocuments: SalesLeadDocument[];
  salesLeadQuoteLines: SalesLeadQuoteLine[];
  salesLeadQuoteTotal: number;
  salesLeadReviewCount: number;
}): SalesHandoffCheck[] {
  if (!salesLeadHandoff) return [];

  const customerReady = Boolean(effectiveCustomerId || salesLeadHandoff.customer_id);
  const leadAddress = formatLeadAddress(salesLeadHandoff);
  const customerAddress = formatCustomerAddress(lockedCustomer);
  const addressReady = Boolean(cleanDisplayValue(installAddress) || cleanDisplayValue(leadAddress) || customerAddress !== "--");
  const quoteReady = salesLeadQuoteLines.length > 0 && salesLeadQuoteTotal > 0 && salesLeadReviewCount === 0;
  const packetReady = salesLeadPacketDocuments.length > 0;
  const leadStatus = cleanDisplayValue(salesLeadHandoff.status);
  const statusReady = ["Sold Pending Review", "Approved"].includes(leadStatus);
  const salesLeadHref = `/sales?leadId=${encodeURIComponent(salesLeadHandoff.id)}`;

  return [
    {
      label: "Customer",
      tone: customerReady ? "ready" : "blocked",
      detail: customerReady
        ? cleanDisplayValue(lockedCustomer?.name) || "Customer selected"
        : "Select or create the customer first.",
    },
    {
      label: "Address",
      tone: addressReady ? "ready" : "blocked",
      detail: addressReady
        ? cleanDisplayValue(installAddress) || cleanDisplayValue(leadAddress) || customerAddress
        : "Install address is required.",
    },
    {
      label: "Quote",
      tone: quoteReady ? "ready" : "warning",
      detail:
        salesLeadQuoteLines.length === 0
          ? "No quote lines will copy."
          : salesLeadReviewCount > 0
            ? `${salesLeadReviewCount} line${salesLeadReviewCount === 1 ? "" : "s"} still need sales review.`
            : salesLeadQuoteTotal > 0
              ? `${salesLeadQuoteLines.length} line${salesLeadQuoteLines.length === 1 ? "" : "s"} / ${formatMoney(salesLeadQuoteTotal)}`
              : "Sell amount is missing.",
      actionLabel: quoteReady ? undefined : "Review in Sales",
      actionHref: quoteReady ? undefined : `${salesLeadHref}&focus=quote`,
    },
    {
      label: "Packet",
      tone: packetReady ? "ready" : "warning",
      detail:
        salesLeadPacketDocuments.length === 0
          ? "No packet documents will copy."
          : salesLeadPacketFloorPlanDocuments.length === 0
            ? `${salesLeadPacketDocuments.length} document${salesLeadPacketDocuments.length === 1 ? "" : "s"} included; floor plan optional.`
            : `${salesLeadPacketDocuments.length} document${salesLeadPacketDocuments.length === 1 ? "" : "s"} / ${salesLeadPacketFloorPlanDocuments.length} floor plan${salesLeadPacketFloorPlanDocuments.length === 1 ? "" : "s"}`,
      actionLabel: packetReady ? undefined : "Review Documents",
      actionHref: packetReady ? undefined : `${salesLeadHref}&focus=documents`,
    },
    {
      label: "Lead Status",
      tone: leadStatus === "Lost" ? "blocked" : statusReady ? "ready" : "warning",
      detail: leadStatus
        ? statusReady
          ? leadStatus
          : `Currently ${leadStatus}. Confirm this should become an approved job.`
        : "No sales status found.",
      actionLabel: statusReady ? undefined : "Open Sales",
      actionHref: statusReady ? undefined : `${salesLeadHref}&focus=handoff`,
    },
  ];
}

export function getHandoffCheckClass(tone: SalesHandoffCheck["tone"]) {
  if (tone === "ready") return "border-slate-200 bg-slate-50 text-slate-700";
  if (tone === "blocked") return "border-red-200 bg-red-50 text-red-800";
  return "border-slate-200 bg-slate-50 text-slate-800";
}

export function getHandoffCheckBadge(tone: SalesHandoffCheck["tone"]) {
  if (tone === "ready") return "Ready";
  if (tone === "blocked") return "Needed";
  return "Review";
}

export function isExistingJobOpen(job: ExistingCustomerJob) {
  const status = cleanDisplayValue(job.status);
  if (status === JOB_STATUS.COMPLETE || status === JOB_STATUS.CANCELLED) return false;
  if (job.closeout_state === "closed_out" || job.closed_out_at) return false;
  return true;
}
