import {
  extractDescriptionQuantities,
  getCsvValue,
  getNameMatchKeys,
  normalizeInvoiceStatus,
  normalizeMatchKey,
  normalizePhoneKey,
  parseCurrencyValue,
  parseQuantityValue,
  parseXeroDate,
  roundMoney,
} from "@/lib/xero-financial-import-parser";
import {
  type CsvRow,
  type CustomerFinancialImportRow,
  type ExistingJobForImport,
  type ExistingJobLineForImport,
  type ImportedJobLineCandidate,
  type InvoiceImportRow,
  type XeroImportGroup,
  type XeroImportImpact,
  type XeroImportPreview,
  type XeroInvoiceImportCandidate,
  type XeroInvoiceJobMatch,
} from "@/lib/xero-financial-import-types";

type XeroImportCustomerOption = {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
};

function cleanDisplayValue(value: string | null | undefined) {
  const trimmed = (value || "").trim();
  if (!trimmed || trimmed.toLowerCase() === "edit") return "";
  return trimmed;
}

function isPastDueDate(dateString: string | null | undefined) {
  if (!dateString) return false;
  return dateString < new Date().toISOString().slice(0, 10);
}

function getXeroInvoiceFinancialStatus(invoice: XeroInvoiceImportCandidate) {
  const due = roundMoney(invoice.due);
  const paid = roundMoney(invoice.paid);
  const total = roundMoney(invoice.total);
  const normalizedStatus = normalizeInvoiceStatus(invoice.status);

  if (due < -0.01 || normalizedStatus === "Credit") return "Credit";
  if (due <= 0.01 || (total > 0 && paid >= total - 0.01)) return "Paid";
  if (isPastDueDate(invoice.dueDate) || normalizedStatus === "Overdue") return "Overdue";
  if (paid > 0 || normalizedStatus === "Partially Paid") return "Partially Paid";
  return "Awaiting Payment";
}

function getCustomerFinancialStatusFromInvoices(invoices: XeroInvoiceImportCandidate[]) {
  const netDue = roundMoney(invoices.reduce((sum, invoice) => sum + roundMoney(invoice.due), 0));
  const openInvoices = invoices.filter((invoice) => roundMoney(invoice.due) > 0.01);
  if (openInvoices.length === 0) return netDue < -0.01 ? "Credit" : "Paid";

  if (
    openInvoices.some(
      (invoice) => isPastDueDate(invoice.dueDate) || getXeroInvoiceFinancialStatus(invoice) === "Overdue"
    )
  ) {
    return "Overdue";
  }

  if (openInvoices.some((invoice) => roundMoney(invoice.paid) > 0)) return "Partially Paid";
  return "Awaiting Payment";
}

function compactAddress(parts: Array<string | null | undefined>) {
  return parts.map(cleanDisplayValue).filter(Boolean).join(", ");
}

const GENERIC_IMPORTED_LINE_CODES = new Set([
  "additional",
  "additonal",
  "add-on",
  "addon",
  "general",
  "labor",
  "labour",
  "material",
  "materials",
  "mixed",
  "misc",
  "other",
  "product",
  "service",
  "supply",
  "trv",
  "travel",
]);

function isGenericImportedLineCode(code: string) {
  const normalized = cleanDisplayValue(code).toLowerCase();
  if (!normalized) return false;
  if (GENERIC_IMPORTED_LINE_CODES.has(normalized)) return true;
  return /^(additional|additonal|material|mixed|misc|travel|trv)\b/.test(normalized);
}

function inferLineMaterialType(code: string, description: string) {
  const text = `${code} ${description}`.toLowerCase();
  if (text.includes("wall base")) return "Wall Base";
  if (text.includes("pinnacle base") || text.includes("rubber base")) return "Rubber Base";
  if (text.includes("cpt") || text.includes("carpet")) return "Carpet";
  if (text.includes("hwd") || text.includes("hardwood")) return "HWD";
  if (text.includes("lam") || text.includes("laminate")) return "LAM";
  if (
    (text.includes("lvp") || text.includes("luxury vinyl") || text.includes("vinyl plank")) &&
    (text.includes("gd") || text.includes("glue") || text.includes("gluedown") || text.includes("glue-down"))
  ) {
    return "LVP (GD)";
  }
  if (text.includes("lvp") || text.includes("luxury vinyl") || text.includes("vinyl plank")) return "LVP (Click)";
  if (text.includes("cer") || text.includes("tile")) return "CER";
  if (text.includes("vct")) return "VCT";
  if (text.includes("sheet vinyl") || text.includes("vinyl sheet") || text.includes("sheet goods")) return "Sheet Vinyl";
  if (isNonMaterialInvoiceLine(code, description)) return "Labor";
  if (isGenericImportedLineCode(code)) return "Other";
  return "Other";
}

function isNonMaterialInvoiceLine(code: string, description: string) {
  const normalizedCode = cleanDisplayValue(code).toLowerCase();
  const text = `${normalizedCode} ${description}`.toLowerCase();

  if (
    ["labor", "labour", "install labor", "installation labor"].includes(normalizedCode) ||
    normalizedCode.includes("labor") ||
    normalizedCode.includes("labour")
  ) {
    return true;
  }

  return [
    "labor",
    "labour",
    "labor charge",
    "labour charge",
    "installation charge",
    "freight",
    "delivery",
    "shipping",
    "discount",
    "deposit",
    "payment",
    "sales tax",
    "tax adjustment",
  ].some((token) => text.includes(token));
}

function isExplicitImportedServiceRequest(code: string, description: string) {
  const normalizedCode = cleanDisplayValue(code).toLowerCase();
  const text = cleanDisplayValue(description);

  if (normalizedCode === "service") return true;
  return /^service\s*(po|for|[-:])/i.test(text);
}

function isImportedServiceWorkLine(code: string, description: string) {
  const normalizedCode = cleanDisplayValue(code).toLowerCase();
  const text = cleanDisplayValue(description).toLowerCase();
  const combined = `${normalizedCode} ${text}`;

  if (!combined.trim()) return false;
  if (/\b(additional labor|travel fee|freight|delivery|shipping|material only|supply risers?)\b/.test(combined)) {
    return false;
  }

  if (isExplicitImportedServiceRequest(code, description)) return true;
  if (
    normalizedCode === "service" &&
    /\bcustom labor\b/.test(combined) &&
    /\b(weave|patch|change\s*out|replace|repair|scratch|scratching|touch[-\s]*up|restretch|callback|call\s*back|return trip|warranty|bed\s+was\s+removed)\b/.test(
      combined
    )
  ) {
    return true;
  }

  return normalizedCode === "service" && /\b(service|repair|callback|call\s*back|touch[-\s]*up|restretch|warranty|courtesy|return trip)\b/.test(
    combined
  );
}

function getUnitForMaterial(materialType: string) {
  const normalized = materialType.toLowerCase();
  if (
    normalized.includes("wall base") ||
    normalized.includes("rubber base")
  ) {
    return "LF";
  }
  if (normalized.includes("carpet") || normalized.includes("sheet vinyl")) return "SYD";
  if (
    normalized.includes("mixed") ||
    normalized.includes("service") ||
    normalized.includes("labor") ||
    normalized.includes("other")
  ) {
    return null;
  }
  return "SF";
}

function splitImportedDescriptionSegments(description: string | null | undefined) {
  return cleanDisplayValue(description)
    .replace(/\r?\n+/g, "; ")
    .split(/\s*;\s*/)
    .map((segment) => cleanDisplayValue(segment))
    .filter(Boolean);
}

function stripImportedMaterialTag(value: string) {
  return value.replace(/^\[(?:cpt|carpet|hsf|hard(?:\s+surface)?)[^\]]*\]\s*/i, "").trim();
}

function inferImportedLineScope(code: string, description: string) {
  const normalizedCode = cleanDisplayValue(code).toLowerCase();
  const text = cleanDisplayValue(description).toLowerCase();

  if (isImportedServiceWorkLine(code, description)) return "Service";

  if (
    normalizedCode.includes("labor") ||
    normalizedCode.includes("labour") ||
    /^labor\s*[-:]/i.test(description) ||
    /^labour\s*[-:]/i.test(description)
  ) {
    if (text.includes("supply & install") || text.includes("supply and install")) {
      return "Labor / Supply & Install";
    }
    return "Labor";
  }

  if (text.includes("supply & install") || text.includes("supply and install")) {
    return "Supply & Install";
  }

  if (text.includes("install only")) return "Install Only";
  if (text.includes("material only")) return "Material Only";
  if (/\b(travel|trv)\b/.test(`${normalizedCode} ${text}`)) return "Travel";
  if (isNonMaterialInvoiceLine(code, description)) {
    return /\b(install|labor|labour)\b/.test(`${normalizedCode} ${text}`) ? "Labor" : "Add-on";
  }

  return "Material";
}

function buildImportedLineLabel(materialType: string | null, description: string) {
  const stripped = stripImportedMaterialTag(cleanDisplayValue(description))
    .replace(/^labor\s*[-:]\s*/i, "")
    .replace(/^labour\s*[-:]\s*/i, "")
    .replace(/^(?:supply\s*&\s*install|supply\s+and\s+install|install only|material only)\s*/i, "")
    .replace(/^[-:]\s*/, "")
    .replace(
      /\b\d+(?:\.\d+)?\s*(?:sq\.?\s*y(?:d|ard)s?|square\s+yards?|syds?|syd|sy|yds?|yards?|sq\.?\s*f(?:t|oot)?|square\s+feet|sqft|s\.?f\.?|sf|ft2|l\.?f\.?|lf|linear\s+feet|linear\s+foot|lineal\s+feet|lineal\s+foot)\b/gi,
      ""
    )
    .replace(/\s{2,}/g, " ")
    .replace(/\s*-\s*/g, " - ")
    .replace(/\s{2,}/g, " ")
    .trim();

  return stripped || cleanDisplayValue(materialType) || "Line Item";
}

function isPrimaryImportedMaterialType(materialType: string | null | undefined) {
  const normalized = cleanDisplayValue(materialType).toLowerCase();
  if (!normalized) return false;

  return !(
    normalized.includes("wall base") ||
    normalized.includes("rubber base") ||
    normalized === "other" ||
    normalized.includes("service") ||
    normalized.includes("labor")
  );
}

function buildImportedLineItems(code: string, description: string, csvQuantity: number) {
  const segments = splitImportedDescriptionSegments(description);
  const sourceSegments = segments.length > 0 ? segments : [cleanDisplayValue(description)].filter(Boolean);

  const items = sourceSegments
    .map<ImportedJobLineCandidate | null>((segment, index) => {
      const materialType = inferLineMaterialType(code, segment);
      const expectedUnit = getUnitForMaterial(materialType);
      const quantityMatches = extractDescriptionQuantities(segment);
      const matchedQuantity =
        (expectedUnit
          ? quantityMatches.find((match) => match.unit === expectedUnit)
          : quantityMatches[0]) ?? null;
      const nonMaterialLine = isNonMaterialInvoiceLine(code, segment);
      const fallbackQuantity =
        !nonMaterialLine && index === 0 && csvQuantity > 0 ? csvQuantity : null;
      const quantity = matchedQuantity?.value ?? fallbackQuantity;
      const unit = matchedQuantity?.unit ?? (fallbackQuantity && expectedUnit ? expectedUnit : null);
      const lineDetails = stripImportedMaterialTag(segment) || null;
      const materialLabel = buildImportedLineLabel(materialType, segment);

      if (!lineDetails && !materialLabel && quantity === null) {
        return null;
      }

      return {
        materialType: cleanDisplayValue(materialType) || null,
        materialLabel,
        quantity: quantity && quantity > 0 ? Number(quantity.toFixed(2)) : null,
        unit: unit || null,
        lineScope: inferImportedLineScope(code, segment),
        lineDetails,
        includeInPacket: true,
        isPrimary: false,
      };
    })
    .filter((item): item is ImportedJobLineCandidate => Boolean(item));

  const primaryIndex = items.findIndex(
    (item) => isPrimaryImportedMaterialType(item.materialType) && (item.quantity || 0) > 0
  );
  const fallbackPrimaryIndex = primaryIndex >= 0 ? primaryIndex : items.findIndex((item) => (item.quantity || 0) > 0);
  const resolvedPrimaryIndex = fallbackPrimaryIndex >= 0 ? fallbackPrimaryIndex : 0;

  return items.map((item, index) => ({
    ...item,
    isPrimary: index === resolvedPrimaryIndex,
  }));
}

function isExplicitImportedServiceLineItem(item: ImportedJobLineCandidate) {
  return (
    cleanDisplayValue(item.materialType).toLowerCase() === "service" ||
    /^service\s*(po|for|[-:])/i.test(cleanDisplayValue(item.materialLabel)) ||
    /^service\s*(po|for|[-:])/i.test(cleanDisplayValue(item.lineDetails))
  );
}

function isOperationalImportedLineItem(item: ImportedJobLineCandidate) {
  const scope = cleanDisplayValue(item.lineScope).toLowerCase();
  const materialType = cleanDisplayValue(item.materialType).toLowerCase();

  if (!scope || scope === "service") return false;
  if (materialType === "service") return false;
  return !["add-on", "travel", "material only"].includes(scope);
}

function normalizeImportedServiceLineItemsForInvoice(items: ImportedJobLineCandidate[]) {
  const hasOperationalWork = items.some(isOperationalImportedLineItem);

  if (!hasOperationalWork) return items;

  return items.map((item) => {
    if (cleanDisplayValue(item.lineScope).toLowerCase() !== "service") return item;
    if (isExplicitImportedServiceLineItem(item)) return item;

    return {
      ...item,
      materialType: cleanDisplayValue(item.materialType).toLowerCase() === "service" ? "Labor" : item.materialType,
      lineScope: "Labor",
    };
  });
}

function getInvoiceInstallAddress(invoice: XeroInvoiceImportCandidate) {
  return (
    compactAddress([
      invoice.serviceAddress,
      invoice.serviceCity,
      invoice.serviceState,
      invoice.serviceZip,
    ]) ||
    compactAddress([
      invoice.billAddress,
      invoice.billCity,
      invoice.billState,
      invoice.billZip,
    ])
  );
}

function getImportedInstallDate(invoice: XeroInvoiceImportCandidate) {
  return invoice.invoiceDate || invoice.plannedDate || null;
}

export function isInvoicePaidInFull(invoice: XeroInvoiceImportCandidate) {
  const status = invoice.status.toLowerCase();
  if (status.includes("paid")) return invoice.total > 0 && invoice.due <= 0.01;
  return invoice.total > 0 && (invoice.due <= 0.01 || invoice.paid >= invoice.total - 0.01);
}

function getXeroInvoiceIdFromNotes(notes: string | null | undefined) {
  const match = String(notes || "").match(/\[XERO:([^\]]+)\]/);
  return match?.[1] || null;
}

function extractImportedJobNumberRefs(value: string | null | undefined) {
  const refs = new Set<number>();
  const text = cleanDisplayValue(value);

  if (!text) return [];

  for (const match of text.matchAll(/\b(\d{5,7})(?:-[A-Za-z0-9]+)?\b/g)) {
    const jobNumber = Number(match[1]);
    if (Number.isFinite(jobNumber)) refs.add(jobNumber);
  }

  return Array.from(refs);
}

export function findReferencedXeroJobMatch(
  invoice: XeroInvoiceImportCandidate,
  customerId: string,
  existingJobs: ExistingJobForImport[],
  claimedJobIds: Set<string>
) {
  const jobRefs = new Set([
    ...extractImportedJobNumberRefs(invoice.reference),
    ...extractImportedJobNumberRefs(invoice.invoiceId),
  ]);

  if (jobRefs.size === 0) return null;

  return (
    existingJobs.find(
      (job) =>
        job.customer_id === customerId &&
        !claimedJobIds.has(job.id) &&
        job.job_number !== null &&
        jobRefs.has(Number(job.job_number))
    ) || null
  );
}

function normalizeImportMatchText(value: string | null | undefined) {
  return cleanDisplayValue(value)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const IMPORT_MATCH_STOP_WORDS = new Set([
  "a",
  "and",
  "at",
  "for",
  "from",
  "in",
  "install",
  "labor",
  "line",
  "material",
  "of",
  "on",
  "only",
  "sf",
  "sy",
  "syd",
  "the",
  "to",
  "work",
]);

function getImportMatchTokens(value: string | null | undefined) {
  return normalizeImportMatchText(value)
    .split(" ")
    .filter((token) => token.length > 2 && !IMPORT_MATCH_STOP_WORDS.has(token));
}

function getImportTokenOverlapScore(a: string, b: string) {
  const aTokens = new Set(getImportMatchTokens(a));
  const bTokens = new Set(getImportMatchTokens(b));
  if (aTokens.size === 0 || bTokens.size === 0) return 0;

  let overlap = 0;
  aTokens.forEach((token) => {
    if (bTokens.has(token)) overlap += 1;
  });

  return overlap / Math.min(aTokens.size, bTokens.size);
}

function getImportedInvoiceWorkText(invoice: XeroInvoiceImportCandidate) {
  return [
    invoice.materialType,
    invoice.materialDetails,
    ...invoice.lineItems.flatMap((line) => [
      line.materialType,
      line.materialLabel,
      line.lineScope,
      line.lineDetails,
      line.quantity ? String(line.quantity) : "",
      line.unit,
    ]),
  ]
    .map(cleanDisplayValue)
    .filter(Boolean)
    .join(" ");
}

function getExistingJobWorkText(job: ExistingJobForImport, lineItems: ExistingJobLineForImport[]) {
  return [
    job.material_type,
    job.material_details,
    job.quantity ? String(job.quantity) : "",
    job.unit,
    ...lineItems.flatMap((line) => [
      line.material_type,
      line.material_label,
      line.line_scope,
      line.line_details,
      line.quantity ? String(line.quantity) : "",
      line.unit,
    ]),
  ]
    .map(cleanDisplayValue)
    .filter(Boolean)
    .join(" ");
}

function getImportedInvoiceQuantityKey(invoice: XeroInvoiceImportCandidate) {
  const quantity = Number(invoice.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0) return "";
  return `${Number(quantity.toFixed(2))}:${cleanDisplayValue(invoice.unit).toUpperCase()}`;
}

function getExistingJobQuantityKey(job: ExistingJobForImport, lineItems: ExistingJobLineForImport[]) {
  const lineWithQuantity = lineItems.find((line) => Number(line.quantity || 0) > 0 && cleanDisplayValue(line.unit));
  const quantity = Number(lineWithQuantity?.quantity ?? job.quantity);
  const unit = cleanDisplayValue(lineWithQuantity?.unit ?? job.unit).toUpperCase();
  if (!Number.isFinite(quantity) || quantity <= 0 || !unit) return "";
  return `${Number(quantity.toFixed(2))}:${unit}`;
}

function datesMatchForImport(invoice: XeroInvoiceImportCandidate, job: ExistingJobForImport) {
  const invoiceDate = getImportedInstallDate(invoice);
  if (!invoiceDate) return false;
  return invoiceDate === job.install_date || invoiceDate === job.final_install_date;
}

function addressesMatchForImport(invoice: XeroInvoiceImportCandidate, job: ExistingJobForImport) {
  const invoiceAddress = normalizeImportMatchText(getInvoiceInstallAddress(invoice));
  const jobAddress = normalizeImportMatchText(job.install_address);
  return !invoiceAddress || !jobAddress || invoiceAddress === jobAddress;
}

function isLogicalXeroJobMatch(
  invoice: XeroInvoiceImportCandidate,
  job: ExistingJobForImport,
  lineItems: ExistingJobLineForImport[]
) {
  if (getXeroInvoiceIdFromNotes(job.notes)) return false;
  if (!datesMatchForImport(invoice, job)) return false;
  if (!addressesMatchForImport(invoice, job)) return false;

  const invoiceQuantity = getImportedInvoiceQuantityKey(invoice);
  const jobQuantity = getExistingJobQuantityKey(job, lineItems);
  if (invoiceQuantity && jobQuantity && invoiceQuantity !== jobQuantity) return false;

  const invoiceText = getImportedInvoiceWorkText(invoice);
  const jobText = getExistingJobWorkText(job, lineItems);
  const normalizedInvoiceText = normalizeImportMatchText(invoiceText);
  const normalizedJobText = normalizeImportMatchText(jobText);
  if (!normalizedInvoiceText || !normalizedJobText) return false;

  return (
    normalizedInvoiceText.includes(normalizedJobText) ||
    normalizedJobText.includes(normalizedInvoiceText) ||
    getImportTokenOverlapScore(invoiceText, jobText) >= 0.6
  );
}

export function findLogicalXeroJobMatch(
  invoice: XeroInvoiceImportCandidate,
  customerId: string,
  existingJobs: ExistingJobForImport[],
  existingLineItemsByJobId: Map<string, ExistingJobLineForImport[]>,
  claimedJobIds: Set<string>
) {
  const candidates = existingJobs.filter(
    (job) => job.customer_id === customerId && !claimedJobIds.has(job.id)
  );

  return candidates
    .filter((job) =>
      isLogicalXeroJobMatch(invoice, job, existingLineItemsByJobId.get(job.id) || [])
    )
    .sort((a, b) => {
      const created = String(a.created_at || "").localeCompare(String(b.created_at || ""));
      if (created !== 0) return created;
      return Number(a.job_number || 0) - Number(b.job_number || 0);
    })[0] || null;
}

export function buildXeroInvoiceJobMatchesForPreview({
  existingJobs,
  existingLineItemsByJobId,
  preview,
}: {
  existingJobs: ExistingJobForImport[];
  existingLineItemsByJobId: Map<string, ExistingJobLineForImport[]>;
  preview: XeroImportPreview;
}): XeroInvoiceJobMatch[] {
  const matches: XeroInvoiceJobMatch[] = [];
  const claimedJobIds = new Set<string>();

  preview.matched
    .filter((group) => group.customerId)
    .forEach((group) => {
      const customerId = group.customerId as string;

      group.invoices.forEach((invoice) => {
        const referencedMatch = findReferencedXeroJobMatch(invoice, customerId, existingJobs, claimedJobIds);
        const match =
          referencedMatch ||
          findLogicalXeroJobMatch(
            invoice,
            customerId,
            existingJobs,
            existingLineItemsByJobId,
            claimedJobIds
          );

        if (!match) return;

        claimedJobIds.add(match.id);
        matches.push({
          invoiceId: invoice.invoiceId,
          jobId: match.id,
          jobNumber: match.job_number,
          matchType: referencedMatch ? "reference" : "work",
        });
      });
    });

  return matches;
}

export function getPreviewInvoices(preview: XeroImportPreview) {
  return [...preview.matched, ...preview.unmatched].flatMap((group) => group.invoices);
}

function isXeroCreditRow(row: CsvRow) {
  const text = [
    getCsvValue(row, ["Description", "LineDescription"]),
    getCsvValue(row, ["InventoryItemCode", "ItemCode", "Code"]),
    getCsvValue(row, ["Reference", "PO Reference", "POReference"]),
    getCsvValue(row, ["Status", "InvoiceStatus"]),
    getCsvValue(row, ["Type"]),
  ]
    .join(" ")
    .toLowerCase();

  if (!text) return false;

  return (
    text.includes("overpayment credit") ||
    text.includes("customer credit") ||
    text.includes("credit memo") ||
    text.includes("credit note") ||
    text.includes("credit adjustment")
  );
}

function getExistingImportedInvoiceIdSet(preview: XeroImportPreview) {
  return new Set(preview.existingImportedInvoiceIds.map(cleanDisplayValue).filter(Boolean));
}

export function getImportPreviewGaps(preview: XeroImportPreview, customers: XeroImportCustomerOption[]) {
  const customersById = new Map(customers.map((customer) => [customer.id, customer]));
  const groups = [...preview.matched, ...preview.unmatched];
  const jobMatchedInvoiceIds = new Set(preview.invoiceJobMatches.map((match) => match.invoiceId));
  const missingPhoneCustomers = groups
    .filter((group) => {
      const customer = group.customerId ? customersById.get(group.customerId) : null;
      return !normalizePhoneKey(customer?.phone) && !normalizePhoneKey(group.phone);
    })
    .map((group) => group.customerName)
    .filter(Boolean);
  const financialReviewItems = [
    ...preview.unmatched.flatMap((group) =>
      group.invoices.map((invoice) => `${invoice.invoiceId} / ${group.customerName || invoice.customerName || "Customer"} needs customer match`)
    ),
    ...preview.matched.flatMap((group) =>
      group.invoices
        .filter((invoice) => invoice.status !== "Credit" && !jobMatchedInvoiceIds.has(invoice.invoiceId))
        .map((invoice) => `${invoice.invoiceId} / ${group.customerName || invoice.customerName || "Customer"} no job match`)
    ),
  ];
  const emailConflicts = groups
    .map((group) => {
      if (!group.customerId) return "";
      const customer = customersById.get(group.customerId);
      const profileEmail = normalizeMatchKey(customer?.email);
      const importEmail = normalizeMatchKey(group.email);
      if (!profileEmail || !importEmail || profileEmail === importEmail) return "";
      return `${group.customerName || customer?.name || "Customer"} / profile: ${customer?.email} / Xero: ${group.email}`;
    })
    .filter(Boolean);

  return {
    missingPhoneCustomers: Array.from(new Set(missingPhoneCustomers)).slice(0, 10),
    missingInstallerJobs: Array.from(new Set(financialReviewItems)).slice(0, 10),
    emailConflicts: Array.from(new Set(emailConflicts)).slice(0, 10),
  };
}

export function getImportPreviewImpact(preview: XeroImportPreview): XeroImportImpact {
  const matchedInvoices = preview.matched.flatMap((group) => group.invoices);
  const unmatchedInvoices = preview.unmatched.flatMap((group) => group.invoices);
  const invoices = [...matchedInvoices, ...unmatchedInvoices];
  const existingImportedInvoiceIds = getExistingImportedInvoiceIdSet(preview);
  const matchedJobInvoiceIds = new Set(preview.invoiceJobMatches.map((match) => match.invoiceId));
  const groupedInvoices = invoices.filter((invoice) => invoice.rowCount > 1);
  const creditInvoices = invoices.filter((invoice) => roundMoney(invoice.due) < -0.01);
  const paidOrZeroInvoices = invoices.filter(
    (invoice) => isInvoicePaidInFull(invoice) || Math.abs(roundMoney(invoice.due)) <= 0.01
  );

  return {
    invoiceCount: invoices.length,
    invoicesToImport: matchedInvoices.length,
    matchedInvoiceCount: matchedInvoices.length,
    unmatchedInvoiceCount: unmatchedInvoices.length,
    matchedBalanceTotal: preview.matched.reduce((sum, group) => sum + group.balanceDue, 0),
    unmatchedBalanceTotal: preview.unmatched.reduce((sum, group) => sum + group.balanceDue, 0),
    groupedLineCount: Math.max(0, preview.sourceRows - invoices.length),
    groupedInvoiceIds: groupedInvoices
      .map((invoice) => cleanDisplayValue(invoice.invoiceId))
      .filter(Boolean)
      .slice(0, 8),
    customersToReview: preview.unmatched.length,
    matchedJobCount: preview.invoiceJobMatches.length,
    unmatchedJobCount: matchedInvoices.filter((invoice) => invoice.status !== "Credit" && !matchedJobInvoiceIds.has(invoice.invoiceId)).length,
    existingImportedJobCount: existingImportedInvoiceIds.size,
    paidOrZeroInvoiceCount: paidOrZeroInvoices.length,
    paidOrZeroInvoiceIds: paidOrZeroInvoices
      .map((invoice) => cleanDisplayValue(invoice.invoiceId))
      .filter(Boolean)
      .slice(0, 8),
    creditInvoiceCount: creditInvoices.length,
    creditInvoiceIds: creditInvoices
      .map((invoice) => cleanDisplayValue(invoice.invoiceId))
      .filter(Boolean)
      .slice(0, 8),
    creditTotal: roundMoney(creditInvoices.reduce((sum, invoice) => sum + Math.abs(roundMoney(invoice.due)), 0)),
  };
}

export function buildBalancePayload(groups: XeroImportGroup[]): CustomerFinancialImportRow[] {
  return groups
    .filter((group) => group.customerId)
    .map((group) => ({
      customer_id: group.customerId as string,
      xero_contact_id: group.email || null,
      xero_invoice_id: group.invoiceIds.slice(0, 12).join(", "),
      invoice_total: Number(group.invoiceTotal.toFixed(2)),
      amount_paid: Number(group.amountPaid.toFixed(2)),
      balance_due: Number(group.balanceDue.toFixed(2)),
      invoice_status: group.invoiceStatus,
      last_synced_at: new Date().toISOString(),
    }));
}

function buildImportedFinancialRecordNotes(
  invoice: XeroInvoiceImportCandidate,
  fileName: string,
  jobMatch: XeroInvoiceJobMatch | null | undefined
) {
  return [
    `Imported financial record from ${fileName}.`,
    invoice.reference ? `Reference: ${invoice.reference}.` : "",
    jobMatch?.jobId ? `[job:${jobMatch.jobId}]` : "",
    jobMatch?.jobNumber ? `Job #${jobMatch.jobNumber}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function buildInvoicePayload(
  groups: XeroImportGroup[],
  fileName: string,
  jobMatches: XeroInvoiceJobMatch[] = []
) {
  const lastSyncedAt = new Date().toISOString();
  const jobMatchesByInvoice = new Map(jobMatches.map((match) => [match.invoiceId, match]));

  return groups.flatMap<InvoiceImportRow>((group) => {
    if (!group.customerId) return [];

    return group.invoices.map((invoice) => {
      const invoiceNumber = cleanDisplayValue(invoice.invoiceId);
      const reference = cleanDisplayValue(invoice.reference);
      const jobMatch = jobMatchesByInvoice.get(invoice.invoiceId);

      return {
        customer_id: group.customerId as string,
        invoice_number: invoiceNumber || `XERO-${group.customerId}`,
        xero_invoice_id: invoiceNumber || null,
        invoice_status: cleanDisplayValue(invoice.status) || "Awaiting Payment",
        invoice_date: invoice.invoiceDate,
        due_date: invoice.dueDate,
        invoice_total: Number(invoice.total.toFixed(2)),
        amount_paid: Number(invoice.paid.toFixed(2)),
        balance_due: Number(invoice.due.toFixed(2)),
        xero_contact_name:
          cleanDisplayValue(invoice.customerName) ||
          cleanDisplayValue(group.customerName) ||
          null,
        xero_contact_email: cleanDisplayValue(group.email) || null,
        reference_label: reference || null,
        notes: buildImportedFinancialRecordNotes(invoice, fileName, jobMatch),
        last_synced_at: lastSyncedAt,
      };
    });
  });
}

export function buildXeroPreview(rows: CsvRow[], customers: XeroImportCustomerOption[], fileName: string): XeroImportPreview {
  const customersByPhone = new Map<string, XeroImportCustomerOption>();
  const customersByEmail = new Map<string, XeroImportCustomerOption>();
  const customersByName = new Map<string, XeroImportCustomerOption>();

  customers.forEach((customer) => {
    const phone = normalizePhoneKey(customer.phone);
    const email = normalizeMatchKey(customer.email);
    if (phone) customersByPhone.set(phone, customer);
    if (email) customersByEmail.set(email, customer);
    getNameMatchKeys(customer.name).forEach((name) => {
      if (!customersByName.has(name)) customersByName.set(name, customer);
    });
  });

  const invoices = new Map<
    string,
    XeroInvoiceImportCandidate & { lineMaterials: Set<string>; lineQuantities: Array<{ material: string; quantity: number }> }
  >();

  rows.forEach((row, index) => {
    const customerName = getCsvValue(row, ["ContactName", "*ContactName", "Customer", "Name"]);
    const email = getCsvValue(row, ["EmailAddress", "Email"]);
    const phone = getCsvValue(row, ["Phone", "PhoneNumber", "Telephone", "Mobile", "Cell"]);
    const rawInvoiceId = getCsvValue(row, ["InvoiceNumber", "Invoice Number", "InvoiceNo"]);
    const fallbackInvoiceId =
      [
        "no-invoice",
        customerName,
        getCsvValue(row, ["Reference", "PO Reference", "POReference"]),
        getCsvValue(row, ["InvoiceDate", "Invoice Date"]),
        getCsvValue(row, ["Total", "InvoiceTotal", "Invoice Total"]),
      ]
        .map(normalizeMatchKey)
        .filter(Boolean)
        .join("-") || `row-${index + 1}`;
    const invoiceId = cleanDisplayValue(rawInvoiceId) || fallbackInvoiceId;
    const key = `${normalizeMatchKey(customerName)}|${invoiceId}`;
    const inventoryCode = getCsvValue(row, ["InventoryItemCode", "ItemCode", "Code"]);
    const description = getCsvValue(row, ["Description", "LineDescription"]);
    const csvQuantity = parseQuantityValue(getCsvValue(row, ["Quantity", "Qty"]));
    const parsedLineItems = buildImportedLineItems(inventoryCode, description, csvQuantity);
    const creditRow = isXeroCreditRow(row);
    const rawTotal = parseCurrencyValue(getCsvValue(row, ["Total", "InvoiceTotal", "Invoice Total"]));
    const rawPaid = parseCurrencyValue(getCsvValue(row, ["InvoiceAmountPaid", "AmountPaid", "Paid"]));
    const rawDue = parseCurrencyValue(getCsvValue(row, ["InvoiceAmountDue", "AmountDue", "Balance", "BalanceDue"]));
    const primaryImportedLines = parsedLineItems.filter(
      (item) => isPrimaryImportedMaterialType(item.materialType) && (item.quantity || 0) > 0
    );
    const summaryImportedLines =
      primaryImportedLines.length > 0
        ? primaryImportedLines
        : parsedLineItems.filter((item) => Boolean(item.materialType) && (item.quantity || 0) > 0);
    const summaryLine =
      primaryImportedLines[0] ??
      parsedLineItems.find((item) => Boolean(item.materialType)) ??
      null;
    const lineDetails = parsedLineItems
      .map((item) => cleanDisplayValue(item.lineDetails))
      .filter(Boolean)
      .join("; ");
    const existing = invoices.get(key);

    if (existing) {
      existing.rowCount += 1;
      if (lineDetails) existing.materialDetails = [existing.materialDetails, lineDetails].filter(Boolean).join("; ");
      existing.lineItems.push(...parsedLineItems);
      summaryImportedLines.forEach((line) => {
        if (line.materialType) existing.lineMaterials.add(line.materialType);
        existing.lineQuantities.push({
          material: line.materialType || "Other",
          quantity: line.quantity || 0,
        });
      });
      return;
    }

    invoices.set(key, {
      customerName,
      email,
      phone,
      invoiceId,
      reference: getCsvValue(row, ["Reference", "PO Reference", "POReference"]),
      invoiceDate: parseXeroDate(getCsvValue(row, ["InvoiceDate", "Invoice Date"])),
      dueDate: parseXeroDate(getCsvValue(row, ["DueDate", "Due Date"])),
      plannedDate: parseXeroDate(getCsvValue(row, ["PlannedDate", "Planned Date"])),
      total: creditRow ? -Math.abs(rawTotal || rawDue) : rawTotal,
      paid: creditRow ? 0 : rawPaid,
      due: creditRow ? -Math.abs(rawDue || rawTotal) : rawDue,
      status: creditRow ? "Credit" : normalizeInvoiceStatus(getCsvValue(row, ["Status", "InvoiceStatus"])),
      billAddress: getCsvValue(row, ["POAddressLine1", "BillingAddress", "Address"]),
      billCity: getCsvValue(row, ["POCity", "BillingCity", "City"]),
      billState: getCsvValue(row, ["PORegion", "BillingState", "State"]),
      billZip: getCsvValue(row, ["POPostalCode", "POZipCode", "BillingZip", "Zip"]),
      serviceAddress: getCsvValue(row, ["SAAddressLine1", "ServiceAddress", "InstallAddress"]),
      serviceCity: getCsvValue(row, ["SACity", "ServiceCity"]),
      serviceState: getCsvValue(row, ["SARegion", "ServiceState"]),
      serviceZip: getCsvValue(row, ["SAPostalCode", "SAZipCode", "ServiceZip"]),
      materialType: summaryLine?.materialType || "Labor / Service",
      materialDetails: lineDetails,
      quantity: summaryLine?.quantity || null,
      unit: summaryLine?.unit || null,
      rowCount: 1,
      lineMaterials: new Set(summaryImportedLines.map((line) => line.materialType || "Other")),
      lineQuantities: summaryImportedLines.map((line) => ({
        material: line.materialType || "Other",
        quantity: line.quantity || 0,
      })),
      lineItems: parsedLineItems,
    });
  });

  const groups = new Map<string, XeroImportGroup>();

  invoices.forEach((invoice) => {
    invoice.lineItems = normalizeImportedServiceLineItemsForInvoice(invoice.lineItems);
    const invoicePrimaryImportedLines = invoice.lineItems.filter(
      (item) => isPrimaryImportedMaterialType(item.materialType) && (item.quantity || 0) > 0
    );
    const invoiceSummaryImportedLines =
      invoicePrimaryImportedLines.length > 0
        ? invoicePrimaryImportedLines
        : invoice.lineItems.filter((item) => Boolean(item.materialType) && (item.quantity || 0) > 0);
    invoice.lineMaterials = new Set(invoiceSummaryImportedLines.map((line) => line.materialType || "Other"));
    invoice.lineQuantities = invoiceSummaryImportedLines.map((line) => ({
      material: line.materialType || "Other",
      quantity: line.quantity || 0,
    }));
    invoice.total = roundMoney(invoice.total);
    invoice.paid = roundMoney(invoice.paid);
    invoice.due = roundMoney(invoice.due);
    invoice.status = getXeroInvoiceFinancialStatus(invoice);

    const materialTypes = Array.from(invoice.lineMaterials).filter(Boolean);
    if (materialTypes.length > 0) {
      const isMixed = materialTypes.length > 1;
      const firstUnit = getUnitForMaterial(materialTypes[0] || "");
      const sameUnit = materialTypes.every((material) => getUnitForMaterial(material) === firstUnit);
      invoice.materialType = isMixed ? "Mixed" : materialTypes[0] || invoice.materialType;
      invoice.unit = sameUnit ? firstUnit : null;
      invoice.quantity = sameUnit
        ? invoice.lineQuantities.reduce((total, line) => total + line.quantity, 0)
        : null;
    } else {
      invoice.unit = null;
      invoice.quantity = null;
    }

    const emailKey = normalizeMatchKey(invoice.email);
    const phoneKey = normalizePhoneKey(invoice.phone);
    const nameKeys = getNameMatchKeys(invoice.customerName);
    const customer =
      (phoneKey && customersByPhone.get(phoneKey)) ||
      (emailKey && customersByEmail.get(emailKey)) ||
      nameKeys.map((nameKey) => customersByName.get(nameKey)).find(Boolean) ||
      null;
    const groupKey = customer?.id || `unmatched:${nameKeys[0] || invoice.email || invoice.invoiceId}`;
    const existing = groups.get(groupKey);

    if (existing) {
      existing.invoiceIds.push(invoice.invoiceId);
      existing.invoices.push(invoice);
      existing.invoiceTotal += invoice.total;
      existing.amountPaid += invoice.paid;
      existing.balanceDue += invoice.due;
      existing.rowCount += invoice.rowCount;
      if (!existing.email && invoice.email) existing.email = invoice.email;
      if (!existing.phone && invoice.phone) existing.phone = invoice.phone;
      existing.invoiceStatus = getCustomerFinancialStatusFromInvoices(existing.invoices);
      return;
    }

    groups.set(groupKey, {
      customerId: customer?.id || null,
      customerName: customer?.name || invoice.customerName || "Unnamed Customer",
      email: customer?.email || invoice.email || "",
      phone: customer?.phone || invoice.phone || "",
      invoiceIds: [invoice.invoiceId],
      invoices: [invoice],
      invoiceTotal: invoice.total,
      amountPaid: invoice.paid,
      balanceDue: invoice.due,
      invoiceStatus: getCustomerFinancialStatusFromInvoices([invoice]),
      rowCount: invoice.rowCount,
    });
  });

  const allGroups = Array.from(groups.values()).sort((a, b) => b.balanceDue - a.balanceDue);
  allGroups.forEach((group) => {
    group.invoiceTotal = roundMoney(group.invoiceTotal);
    group.amountPaid = roundMoney(group.amountPaid);
    group.balanceDue = roundMoney(group.balanceDue);
    group.invoiceStatus = getCustomerFinancialStatusFromInvoices(group.invoices);
  });

  return {
    fileName,
    sourceRows: rows.length,
    matched: allGroups.filter((group) => group.customerId),
    unmatched: allGroups.filter((group) => !group.customerId),
    existingImportedInvoiceIds: [],
    invoiceJobMatches: [],
  };
}
