import { buildStorageFileName } from "@/lib/document-upload-policy";
import {
  formatMaterialLineQuantity,
  getDefaultUnitForMaterial,
  isLaborLineItem,
  normalizeMaterialUnit,
} from "@/lib/job-material-lines";
import {
  buildMaterialCatalogKey,
  buildEditableMaterialLine,
  hasEditableMaterialContent,
  isLaborEditableLine,
  type EditableMaterialLine,
} from "@/lib/job-material-editor";
import {
  GENERAL_PO_MATERIAL,
  SERVICE_PO_MATERIAL,
  formatLaborPoNumber,
  getLaborPoMaterialForLine,
  getLaborPoMaterialLabel,
  getLaborPoType,
  isExplicitServicePoLine,
  isPaddingPoLike,
  isServicePoLike,
  normalizeLaborPoMaterial,
} from "@/lib/job-po";
import { cleanDisplayValue, hasReadyMaterialDate } from "@/lib/job-workflow";
import { getJobDocumentStoragePrefix, isStoragePathWithinPrefix } from "@/lib/storage-path-policy";

const COMMERCIAL_LINE_DETAIL_PATTERN = /^(minimum|sell|commission)\s+\$?\d/i;

function cleanWorkspaceLineDetail(value: string | null | undefined) {
  return cleanDisplayValue(value)
    .split("/")
    .map((part) => part.trim())
    .filter((part) => part && !COMMERCIAL_LINE_DETAIL_PATTERN.test(part))
    .join(" / ");
}

export type InstallerOption = {
  id: string;
  name: string | null;
  company: string | null;
};

export type JobDocument = {
  id: string;
  job_id: string;
  file_name: string;
  file_path: string;
  document_type: string | null;
  include_on_work_order: boolean;
  created_at: string;
};

export type JobDocumentUploadInsertRow = {
  job_id: string;
  file_name: string;
  file_path: string;
  document_type: string;
  include_on_work_order: boolean;
};

export function buildJobDocumentUploadModel({
  file,
  includeInPacket,
  jobId,
  type,
}: {
  file: File;
  includeInPacket: boolean;
  jobId: string;
  type: string;
}): { filePath: string; insertRow: JobDocumentUploadInsertRow } {
  const filePath = `${getJobDocumentStoragePrefix(jobId)}${buildStorageFileName(file)}`;

  return {
    filePath,
    insertRow: {
      job_id: jobId,
      file_name: file.name,
      file_path: filePath,
      document_type: type,
      include_on_work_order: includeInPacket,
    },
  };
}

export type JobDocumentEventPayload = Record<string, unknown> & {
  file_name: string;
  document_type: string | null;
  include_on_work_order: boolean;
};

export function buildJobDocumentEventPayload({
  doc,
  eventMeta,
  includeInPacket = doc.include_on_work_order,
}: {
  doc: Pick<JobDocument, "document_type" | "file_name" | "include_on_work_order">;
  eventMeta: Record<string, unknown>;
  includeInPacket?: boolean;
}): JobDocumentEventPayload {
  return {
    ...eventMeta,
    file_name: doc.file_name,
    document_type: doc.document_type,
    include_on_work_order: includeInPacket,
  };
}

export type JobDocumentPacketStatusModel = {
  eventLabel: string;
  eventPayload: JobDocumentEventPayload;
  eventType: "document.added_to_packet" | "document.removed_from_packet";
  successMessage: string;
  updateRow: { include_on_work_order: boolean };
};

export type JobDocumentDeleteModel =
  | {
      ok: true;
      eventLabel: "Document deleted";
      eventPayload: JobDocumentEventPayload;
      eventType: "document.deleted";
      storagePath: string;
      successMessage: "Document deleted.";
    }
  | {
      ok: false;
      error: string;
    };

export function buildJobDocumentPacketStatusModel({
  doc,
  eventMeta,
  includeInPacket,
}: {
  doc: Pick<JobDocument, "document_type" | "file_name" | "include_on_work_order">;
  eventMeta: Record<string, unknown>;
  includeInPacket: boolean;
}): JobDocumentPacketStatusModel {
  return {
    eventLabel: includeInPacket ? "Document added to packet" : "Document removed from packet",
    eventPayload: buildJobDocumentEventPayload({ doc, eventMeta, includeInPacket }),
    eventType: includeInPacket ? "document.added_to_packet" : "document.removed_from_packet",
    successMessage: includeInPacket ? "Document added to packet." : "Document removed from packet.",
    updateRow: { include_on_work_order: includeInPacket },
  };
}

export function buildJobDocumentDeleteModel({
  doc,
  eventMeta,
}: {
  doc: Pick<JobDocument, "document_type" | "file_name" | "file_path" | "include_on_work_order" | "job_id">;
  eventMeta: Record<string, unknown>;
}): JobDocumentDeleteModel {
  if (!isStoragePathWithinPrefix(doc.file_path, getJobDocumentStoragePrefix(doc.job_id))) {
    return { ok: false, error: "Job document storage path needs review before it can be deleted." };
  }

  return {
    ok: true,
    eventLabel: "Document deleted",
    eventPayload: buildJobDocumentEventPayload({ doc, eventMeta }),
    eventType: "document.deleted",
    storagePath: doc.file_path,
    successMessage: "Document deleted.",
  };
}

export type JobScheduleEntry = {
  id: string;
  job_id: string;
  installer_id: string | null;
  schedule_date: string;
  arrival_window: string | null;
  route_order: number | null;
  stop_label: string | null;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type JobLineItem = {
  id: string;
  job_po_id?: string | null;
  material_catalog_id?: string | null;
  line_order: number | null;
  material_type: string | null;
  material_label: string | null;
  style_name?: string | null;
  color_name?: string | null;
  material_location?: string | null;
  received_date?: string | null;
  quantity: number | null;
  unit: string | null;
  line_scope: string | null;
  line_details: string | null;
  include_in_packet: boolean | null;
  is_primary: boolean | null;
};

export type JobPo = {
  id: string;
  job_id: string;
  po_number: string;
  po_type: string;
  material_type: string | null;
  material_label: string | null;
  status: string | null;
  installer_id: string | null;
  schedule_date: string | null;
  arrival_window: string | null;
  route_order: number | null;
  include_in_packet: boolean | null;
  packet_printed_at: string | null;
  dispatched_at: string | null;
  closed_out_at: string | null;
  notes: string | null;
};

export type JobPoVisit = {
  id: string;
  job_id: string;
  job_po_id: string;
  job_schedule_entry_id: string | null;
  visit_number: number | null;
  visit_label: string | null;
  schedule_date: string;
  installer_id: string | null;
  arrival_window: string | null;
  route_order: number | null;
  status: string | null;
  include_in_packet: boolean | null;
  production_quantity: number | null;
  production_unit: string | null;
  notes: string | null;
};

export type PoScheduleEditor = {
  poId: string | null;
  poNumber: string;
  scheduleDate: string | null;
  installerId: string | null;
  arrivalWindow: string | null;
};

export type MaterialCatalogEntry = {
  id: string;
  normalized_key: string;
  material_type: string | null;
  product_name: string | null;
  style_name: string | null;
  color_name: string | null;
  manufacturer: string | null;
  unit: string | null;
  notes: string | null;
  usage_count: number | null;
  last_used_at: string | null;
  is_active: boolean | null;
};

export type Job = {
  id: string;
  created_at: string;
  customer_id: string | null;
  installer_id: string | null;
  job_number: number | null;
  job_type: string | null;
  material_type: string | null;
  material_details: string | null;
  material_location: string | null;
  quantity: number | null;
  unit: string | null;
  install_address: string | null;
  install_date: string | null;
  final_install_date?: string | null;
  arrival_window: string | null;
  status: string | null;
  job_phase?: string | null;
  phase_updated_at?: string | null;
  notes: string | null;
  installer_instructions: string | null;
  route_order?: number | null;
  packet_printed_at?: string | null;
  dispatched_at?: string | null;
  dispatch_state?: string | null;
  closeout_state?: string | null;
  closed_out_at?: string | null;
  rip_haul_required: boolean | null;
  rip_haul_quantity: number | null;
  furniture_required: boolean | null;
  furniture_details: string | null;
  floor_prep_required: boolean | null;
  floor_prep_details: string | null;
  is_multi_day?: boolean | null;
  multi_day_count?: number | null;
  completion_date?: string | null;
  completion_waiver_signed?: boolean | null;
  completion_spoke_to_customer?: boolean | null;
  completion_no_waiver_reason?: string | null;
  material_received?: boolean | null;
  customer_not_ready_until?: string | null;
  customer_not_ready_note?: string | null;
  customers?: {
    id: string;
    name: string | null;
    phone: string | null;
    email: string | null;
    address?: string | null;
    primary_contact_name?: string | null;
  } | null;
  line_items?: JobLineItem[] | null;
};

export type SalesLeadJobSource = {
  id: string;
  lead_name: string | null;
  quoted_amount: number | null;
  sold_amount: number | null;
  created_at: string | null;
};

export type TabId =
  | "overview"
  | "workorders"
  | "dispatch"
  | "financials"
  | "schedule"
  | "materials"
  | "documents"
  | "closeout"
  | "history";

export type JobDispatchStatusReset = "packet-print" | "dispatch";
export type JobQuickEditTarget =
  | "job"
  | "install_address"
  | "install_date"
  | "arrival_window"
  | "installer"
  | "rip_haul"
  | "furniture"
  | "floor_prep"
  | "labor"
  | "installer_notes";
export type JobFieldFocus =
  | "install_address"
  | "material_received"
  | "install_date"
  | "arrival_window"
  | "installer"
  | "route_order"
  | "floor_plan_upload"
  | "floor_plan_attach"
  | "waiver_upload"
  | "scope_lines"
  | "closeout";
export type PickedJobLineItem = {
  group: string;
  jobMaterialType: string;
  materialLabel: string;
  notes: string;
  pickerQuantity?: string;
  unit: string;
};

export const UNIT_OPTIONS = ["SF", "SYD", "LF", "EA", "MI", "HR"];
export const LABOR_TYPE_OPTIONS = [
  "Install Labor",
  "Carpet Install",
  "Hard Surface Install",
  "Ceramic Install",
  "Base / Trim",
  "Stairs",
  "Custom Labor",
];
export const LABOR_UNIT_OPTIONS = ["SF", "SY", "LF", "EA", "HR"];
export const WORK_ORDER_LABOR_TYPE = "Labor";
export const WORK_ORDER_LABOR_SCOPE = "Labor";
export const SERVICE_LINE_SCOPE = "Service";
export const JOB_ACTIVITY_LINE_SCOPE = "Activity";
export const PO_SCHEDULE_NOTE_PREFIX = "PO schedule:";
export const JOB_ACTIVITY_TYPE_OPTIONS = [
  "Delivery - Office",
  "Delivery - Installer",
  "Pickup",
  "Service",
  "Measure",
  "Office Visit",
  "Install",
];
export const SERVICE_TYPE_OPTIONS = JOB_ACTIVITY_TYPE_OPTIONS;
export const ADD_PO_MATERIAL_OPTIONS = [
  "Carpet",
  "HWD",
  "LVP (GD)",
  "LVP (Click)",
  "LAM",
  "CER",
  "Sheet Vinyl",
  "Wall Base",
  "General",
];
export const MATERIAL_CATALOG_LIMIT = 80;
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
export const MATERIAL_LOCATION_OPTIONS = ["", "Onsite", "Warehouse", "Pickup Required", "Other"];

export type ManualLaborInstructionLine = {
  id: string;
  title: string;
  quantity: string;
  detail: string;
  editTarget: "instructions";
};

export type JobLaborWorkOrderLine = {
  id: string;
  jobPoId?: string | null;
  title: string;
  quantity: string;
  detail: string;
  materialType: string;
  lineScope?: string;
  editTarget: "labor" | "instructions" | "line";
  editLineId?: string;
};

export type JobLaborPoSection = {
  id?: string;
  material: string;
  label: string;
  poNumber: string;
  scheduleDate: string | null;
  installerId: string | null;
  arrivalWindow: string | null;
  notes: string | null;
  visits: JobPoVisit[];
  lines: JobLaborWorkOrderLine[];
};

export type JobMaterialPoSection = JobLaborPoSection & {
  materialLines: EditableMaterialLine[];
};

export function getPickedJobLineItemValidationError(items: PickedJobLineItem[]) {
  if (items.length === 0) return "Choose at least one line item to add.";
  if (
    items.some(
      (item) => !Number.isFinite(Number(item.pickerQuantity || "")) || Number(item.pickerQuantity || "") <= 0
    )
  ) {
    return "Line item quantities must be valid numbers.";
  }
  return "";
}

export function buildPickedJobLineItems({
  items,
  jobPoId,
  targetMaterialType,
}: {
  items: PickedJobLineItem[];
  jobPoId?: string | null;
  targetMaterialType?: string | null;
}) {
  const linkedMaterialType = cleanDisplayValue(targetMaterialType);

  return items.map((item) =>
    buildEditableMaterialLine({
      jobPoId: jobPoId ?? null,
      materialType: linkedMaterialType || item.jobMaterialType,
      materialLabel: item.materialLabel,
      quantity: item.pickerQuantity || "",
      unit: item.group === "Rip & Haul" ? "SF" : item.unit,
      lineScope: item.group,
      lineDetails: item.notes,
      isPrimary: false,
    })
  );
}

export function mergePickedJobLineItems({
  current,
  nextLines,
}: {
  current: EditableMaterialLine[];
  nextLines: EditableMaterialLine[];
}) {
  const existing = current.filter(hasEditableMaterialContent);
  const hasPrimaryMaterial = existing.some((item) => item.isPrimary && !isLaborEditableLine(item));

  return [
    ...existing,
    ...nextLines.map((item, index) => ({
      ...item,
      isPrimary: !hasPrimaryMaterial && index === 0,
    })),
  ];
}

export function getPickedJobLineItemsAddedMessage({
  count,
  poNumber,
}: {
  count: number;
  poNumber?: string | null;
}) {
  return `${count} work line${count === 1 ? "" : "s"} added${poNumber ? ` to ${poNumber}` : ""}. Save when ready.`;
}

export function normalizeEditableJobLineItems(materialLineItems: EditableMaterialLine[]): JobLineItem[] {
  const cleaned = materialLineItems
    .map((item) => {
      const parsedQuantity = item.quantity.trim() === "" ? null : Number.parseFloat(item.quantity);
      const materialType = cleanDisplayValue(item.materialType) || null;
      const materialLabel = cleanDisplayValue(item.materialLabel) || null;

      return {
        id: item.id,
        job_po_id: item.jobPoId ?? null,
        material_catalog_id: item.materialCatalogId ?? null,
        line_order: null,
        material_type: materialType,
        material_label: materialLabel && materialLabel !== materialType ? materialLabel : null,
        color_name: cleanDisplayValue(item.colorName) || null,
        material_location: cleanDisplayValue(item.materialLocation) || null,
        received_date: item.receivedDate || null,
        quantity:
          parsedQuantity !== null && Number.isFinite(parsedQuantity) && parsedQuantity > 0
            ? Number(parsedQuantity.toFixed(2))
            : null,
        unit: normalizeMaterialUnit(item.unit) || null,
        line_scope: cleanDisplayValue(item.lineScope) || null,
        line_details: cleanDisplayValue(item.lineDetails) || null,
        include_in_packet: item.includeInPacket,
        is_primary: item.isPrimary,
      };
    })
    .filter((item) => {
      return Boolean(
        item.material_type ||
          item.material_label ||
          item.color_name ||
          item.material_location ||
          item.received_date ||
          item.quantity !== null ||
          item.line_scope ||
          item.line_details
      );
    });

  if (cleaned.length === 0) return [];

  const materialLines = cleaned.filter((item) => !isLaborLineItem(item));
  const primaryId = materialLines.find((item) => item.is_primary)?.id ?? materialLines[0]?.id ?? "";

  return cleaned.map((item, index) => ({
    ...item,
    line_order: index + 1,
    is_primary: Boolean(primaryId && item.id === primaryId && !isLaborLineItem(item)),
  }));
}

export function splitJobLineItemsByLabor(lineItems: JobLineItem[]) {
  return {
    materialLineItems: lineItems.filter((item) => !isLaborLineItem(item)),
    laborLineItems: lineItems.filter((item) => isLaborLineItem(item)),
  };
}

export type JobLineItemSaveRow = {
  job_po_id?: string;
  material_catalog_id?: string | null;
  color_name?: string | null;
  material_location?: string | null;
  received_date?: string | null;
  job_id: string;
  line_order: number | null;
  material_type: string | null;
  material_label: string | null;
  quantity: number | null;
  unit: string | null;
  line_scope: string | null;
  line_details: string | null;
  include_in_packet: boolean;
  is_primary: boolean | null;
};

export function buildJobLineItemSaveRows({
  fallbackMaterialType,
  includeMaterialMeta,
  items,
  jobId,
  jobNumber,
  jobPoMap,
}: {
  fallbackMaterialType: string | null | undefined;
  includeMaterialMeta: boolean;
  items: JobLineItem[];
  jobId: string;
  jobNumber: number | null | undefined;
  jobPoMap: Map<string, string>;
}): JobLineItemSaveRow[] {
  return items.map((item) => {
    const poNumber = formatLaborPoNumber(
      jobNumber,
      getLaborPoMaterialForLine(item, fallbackMaterialType)
    );
    const jobPoId = item.job_po_id || jobPoMap.get(poNumber) || null;

    return {
      ...(jobPoId ? { job_po_id: jobPoId } : {}),
      ...(includeMaterialMeta
        ? {
            material_catalog_id: item.material_catalog_id,
            color_name: item.color_name,
            material_location: item.material_location,
            received_date: item.received_date,
          }
        : {}),
      job_id: jobId,
      line_order: item.line_order,
      material_type: item.material_type,
      material_label: item.material_label,
      quantity: item.quantity,
      unit: item.unit,
      line_scope: item.line_scope,
      line_details: item.line_details,
      include_in_packet: true,
      is_primary: item.is_primary,
    };
  });
}

export function getJobScheduleEntrySyncModel({
  entries,
  installDate,
}: {
  entries: JobScheduleEntry[];
  installDate: string | null;
}) {
  const activeEntries = entries.filter((entry) => entry.is_active);
  const matchingEntry =
    activeEntries.find((entry) => entry.schedule_date === installDate) ||
    entries.find((entry) => entry.schedule_date === installDate) ||
    null;
  const staleEntryIds = activeEntries
    .filter((entry) => entry.schedule_date !== installDate)
    .map((entry) => entry.id);

  return {
    activeEntries,
    matchingEntry,
    staleEntryIds,
  };
}

export function getPoScheduleEntrySyncModel({
  entries,
  knownPoNumbers,
  poNumber,
  scheduleDate,
  scheduleNotePrefix,
}: {
  entries: JobScheduleEntry[];
  knownPoNumbers: string[];
  poNumber: string;
  scheduleDate: string | null;
  scheduleNotePrefix: string;
}) {
  const cleanPoNumber = cleanDisplayValue(poNumber);
  const matchingEntries = entries.filter((entry) => {
    const stopLabel = cleanDisplayValue(entry.stop_label);
    const notes = cleanDisplayValue(entry.notes);
    return stopLabel === cleanPoNumber || notes === `${scheduleNotePrefix} ${cleanPoNumber}`;
  });
  const activeEntries = matchingEntries.filter((entry) => entry.is_active !== false);
  const matchingDateEntry =
    matchingEntries.find((entry) => entry.schedule_date === scheduleDate) ??
    matchingEntries[0] ??
    null;
  const staleEntryIds = activeEntries
    .filter((entry) => entry.id !== matchingDateEntry?.id && entry.schedule_date !== scheduleDate)
    .map((entry) => entry.id);
  const knownPoNumberSet = new Set(knownPoNumbers.map((value) => cleanDisplayValue(value)).filter(Boolean));
  const genericEntryIds = entries
    .filter((entry) => {
      if (entry.is_active === false) return false;
      const stopLabel = cleanDisplayValue(entry.stop_label);
      const notes = cleanDisplayValue(entry.notes);
      const isPoEntry =
        knownPoNumberSet.has(stopLabel) ||
        Array.from(knownPoNumberSet).some((knownPoNumber) => notes === `${scheduleNotePrefix} ${knownPoNumber}`);
      return !isPoEntry;
    })
    .map((entry) => entry.id);

  return {
    activeEntries,
    cleanPoNumber,
    genericEntryIds,
    matchingDateEntry,
    matchingEntries,
    staleEntryIds,
  };
}

export function getNextJobPoRouteOrder(jobPos: JobPo[]) {
  const routeOrders = jobPos
    .filter((po) => po.route_order !== null && po.route_order !== undefined)
    .map((po) => Number(po.route_order))
    .filter((value) => Number.isFinite(value));

  return routeOrders.length > 0 ? Math.max(...routeOrders) + 1 : jobPos.length + 1;
}

export function buildJobPoCreateRow({
  installerId,
  jobId,
  label,
  material,
  notes,
  poNumber,
  routeOrder,
  scheduleDate,
}: {
  installerId: string | null;
  jobId: string;
  label: string;
  material: string;
  notes: string;
  poNumber: string;
  routeOrder: number;
  scheduleDate: string | null;
}) {
  return {
    job_id: jobId,
    po_number: poNumber,
    po_type: getLaborPoType(material),
    material_type: material,
    material_label: label,
    status: "draft",
    schedule_date: scheduleDate,
    installer_id: installerId,
    route_order: routeOrder,
    include_in_packet: true,
    notes: cleanDisplayValue(notes) || null,
  };
}

export function buildJobScheduleSummaryUpdate({
  currentInstallerId,
  dates,
  primaryInstallerId,
  primaryScheduleDate,
}: {
  currentInstallerId?: string | null;
  dates: Array<string | null | undefined>;
  primaryInstallerId?: string | null;
  primaryScheduleDate?: string | null;
}) {
  const uniqueDates = Array.from(new Set(dates.filter((date): date is string => Boolean(cleanDisplayValue(date))))).sort();
  const shouldUpdateInstaller =
    currentInstallerId !== undefined ||
    primaryInstallerId !== undefined ||
    primaryScheduleDate !== undefined;

  return {
    install_date: uniqueDates[0] ?? null,
    final_install_date: uniqueDates[uniqueDates.length - 1] ?? null,
    ...(shouldUpdateInstaller
      ? {
          installer_id:
            primaryScheduleDate && uniqueDates[0] === primaryScheduleDate
              ? primaryInstallerId || null
              : currentInstallerId || primaryInstallerId || null,
        }
      : {}),
    is_multi_day: uniqueDates.length > 1,
    multi_day_count: uniqueDates.length > 1 ? uniqueDates.length : null,
  };
}

export function getNextPoVisitNumber(visits: Array<Pick<JobPoVisit, "visit_number">>) {
  const knownVisitNumbers = visits
    .map((visit) => Number(visit.visit_number))
    .filter((value) => Number.isFinite(value) && value > 0);

  return Math.max(1, ...knownVisitNumbers) + 1;
}

export function buildPoVisitScheduleRows({
  installerId,
  jobId,
  jobPoId,
  poNumber,
  scheduleDate,
  visitNumber,
}: {
  installerId: string | null;
  jobId: string;
  jobPoId: string;
  poNumber: string;
  scheduleDate: string;
  visitNumber: number;
}) {
  const visitNote = `PO visit: ${poNumber} day ${visitNumber}`;
  const baseRow = {
    job_id: jobId,
    installer_id: installerId,
    schedule_date: scheduleDate,
    arrival_window: null,
    route_order: null,
    stop_label: `${poNumber}-${visitNumber}`,
    notes: visitNote,
    is_active: true,
  };

  return {
    visitNote,
    scheduleRow: {
      ...baseRow,
      job_po_id: jobPoId,
    },
    fallbackScheduleRow: baseRow,
  };
}

export function buildPoVisitRow({
  installerId,
  jobId,
  jobPoId,
  poNumber,
  scheduleDate,
  scheduleEntryId,
  visitNumber,
}: {
  installerId: string | null;
  jobId: string;
  jobPoId: string;
  poNumber: string;
  scheduleDate: string;
  scheduleEntryId: string | null;
  visitNumber: number;
}) {
  return {
    job_id: jobId,
    job_po_id: jobPoId,
    job_schedule_entry_id: scheduleEntryId,
    visit_number: visitNumber,
    visit_label: `Day ${visitNumber}`,
    schedule_date: scheduleDate,
    installer_id: installerId,
    arrival_window: null,
    route_order: null,
    status: "ready_for_dispatch",
    include_in_packet: true,
    notes: `Continuation for ${poNumber}`,
  };
}

export type JobPoScheduledVisitDisplay = {
  key: string;
  label: string;
  scheduleDate: string;
  installerId: string | null;
  arrivalWindow: string | null;
  routeOrder: number | null;
};

export function getJobPoScheduledVisits(section: JobLaborPoSection): JobPoScheduledVisitDisplay[] {
  const visitsByKey = new Map<string, JobPoScheduledVisitDisplay>();

  function addVisit(visit: JobPoScheduledVisitDisplay) {
    const key = `${visit.scheduleDate}:${visit.label.toLowerCase()}`;
    if (visitsByKey.has(key)) return;
    visitsByKey.set(key, visit);
  }

  if (section.scheduleDate) {
    addVisit({
      key: `${section.poNumber}:primary`,
      label: "Day 1",
      scheduleDate: section.scheduleDate,
      installerId: section.installerId,
      arrivalWindow: null,
      routeOrder: null,
    });
  }

  section.visits.forEach((visit) => {
    const scheduleDate = cleanDisplayValue(visit.schedule_date);
    if (!scheduleDate) return;
    const visitNumber = Number(visit.visit_number);
    const label =
      cleanDisplayValue(visit.visit_label) ||
      (Number.isFinite(visitNumber) && visitNumber > 0 ? `Day ${visitNumber}` : "Visit");

    addVisit({
      key: visit.id,
      label,
      scheduleDate,
      installerId: cleanDisplayValue(visit.installer_id) || section.installerId,
      arrivalWindow: cleanDisplayValue(visit.arrival_window) || null,
      routeOrder: visit.route_order,
    });
  });

  return Array.from(visitsByKey.values()).sort((left, right) => {
    if (left.scheduleDate !== right.scheduleDate) {
      return left.scheduleDate.localeCompare(right.scheduleDate);
    }

    const leftRoute = left.routeOrder ?? 999999;
    const rightRoute = right.routeOrder ?? 999999;
    if (leftRoute !== rightRoute) return leftRoute - rightRoute;

    return left.label.localeCompare(right.label, undefined, { numeric: true });
  });
}

export function getJobPoScheduleSummaryLabel({
  fallbackDate,
  section,
}: {
  fallbackDate?: string | null;
  section: JobLaborPoSection;
}) {
  const visits = getJobPoScheduledVisits(section);
  if (visits.length === 0) return formatDateLabel(fallbackDate);
  if (visits.length === 1) return formatDateLabel(visits[0].scheduleDate);

  return `${formatDateLabel(visits[0].scheduleDate)} + ${visits.length - 1} visit${
    visits.length === 2 ? "" : "s"
  }`;
}

export function buildPoScheduleEditorDraft({
  arrivalWindow,
  installDate,
  installerId,
  laborPoSections,
  target,
}: {
  arrivalWindow: string | null | undefined;
  installDate: string | null | undefined;
  installerId: string | null | undefined;
  laborPoSections: JobLaborPoSection[];
  target: PoScheduleEditor;
}) {
  const isServicePo =
    target.poNumber.endsWith("-S") ||
    laborPoSections.some(
      (section) => section.poNumber === target.poNumber && section.material === SERVICE_PO_MATERIAL
    );

  return {
    arrivalWindow: target.arrivalWindow || (isServicePo ? "" : arrivalWindow || ""),
    installerId: target.installerId || (isServicePo ? "" : installerId || ""),
    scheduleDate: target.scheduleDate || (isServicePo ? "" : installDate || ""),
  };
}

export function buildAddJobPoModalDraft({
  defaultMaterial,
  jobMaterialType,
}: {
  defaultMaterial?: string | null;
  jobMaterialType?: string | null;
}) {
  const material = normalizeLaborPoMaterial(defaultMaterial || jobMaterialType || "Carpet");

  return {
    installerId: "",
    label: "",
    material: material === SERVICE_PO_MATERIAL ? "Carpet" : material,
    notes: "",
    scheduleDate: "",
  };
}

export function buildJobServicePoSelection({
  laborPoNumber,
  laborPoSections,
  serviceSourcePoNumber,
}: {
  laborPoNumber: string;
  laborPoSections: JobLaborPoSection[];
  serviceSourcePoNumber: string;
}) {
  const defaultServicePoNumber = `${laborPoNumber}-ACT`;
  const sourcePoSections = laborPoSections.filter(
    (section) =>
      section.material !== SERVICE_PO_MATERIAL &&
      !section.poNumber.endsWith("-S") &&
      !section.poNumber.endsWith("-ACT") &&
      !/-ACT\d+$/i.test(section.poNumber)
  );
  const selectedSourcePo =
    sourcePoSections.find((section) => section.poNumber === serviceSourcePoNumber) ??
    sourcePoSections[0] ??
    null;
  const baseServicePoNumber = selectedSourcePo ? `${selectedSourcePo.poNumber}-ACT` : defaultServicePoNumber;
  const existingPoNumbers = new Set(laborPoSections.map((section) => section.poNumber.toUpperCase()));
  let servicePoNumber = baseServicePoNumber;
  let suffix = 2;
  while (existingPoNumbers.has(servicePoNumber.toUpperCase())) {
    servicePoNumber = `${baseServicePoNumber}${suffix}`;
    suffix += 1;
  }

  return {
    selectedSourcePo,
    servicePoNumber,
    sourcePoSections,
  };
}

export function getInstallerOptionLabel({
  installers,
  value,
}: {
  installers: InstallerOption[];
  value: string | null | undefined;
}) {
  if (!value) return "Unassigned";
  const installer = installers.find((entry) => entry.id === value);
  return cleanDisplayValue(installer?.name) || cleanDisplayValue(installer?.company) || "Unassigned";
}

export function buildNewJobMaterialLineDraft({
  defaultQuantity,
  displayMaterialLineItems,
  laborPoSections,
  materialLocation,
  section,
}: {
  defaultQuantity: string;
  displayMaterialLineItems: EditableMaterialLine[];
  laborPoSections: JobLaborPoSection[];
  materialLocation: string;
  section?: { id?: string | null; material?: string | null } | null;
}) {
  const targetSection = section ?? laborPoSections[0] ?? null;
  const materialType = cleanDisplayValue(targetSection?.material);

  return buildEditableMaterialLine({
    jobPoId: targetSection?.id ?? null,
    materialType,
    quantity: defaultQuantity,
    unit: getDefaultUnitForMaterial(materialType) || "SF",
    materialLocation,
    isPrimary: !displayMaterialLineItems.some((item) => item.isPrimary),
  });
}

export function buildMaterialCatalogEntryApplyPatch({
  entry,
  line,
}: {
  entry: MaterialCatalogEntry;
  line: EditableMaterialLine;
}): Partial<EditableMaterialLine> {
  return {
    materialCatalogId: entry.id,
    materialType: entry.material_type ?? line.materialType,
    materialLabel: entry.product_name ?? line.materialLabel,
    colorName: entry.color_name ?? "",
    unit: normalizeMaterialUnit(entry.unit) || line.unit,
    lineDetails: entry.notes ?? line.lineDetails,
  };
}

export type MaterialCatalogSavePayload = {
  normalized_key: string;
  material_type: string;
  product_name: string;
  style_name: null;
  color_name: string | null;
  unit: string | null;
  notes: string | null;
  is_active: boolean;
  last_used_at: string;
  usage_count: number;
};

export type MaterialCatalogSaveModel = {
  existingEntryId: string | null;
  payload: MaterialCatalogSavePayload | null;
  queryLabel: "Material catalog update" | "Material catalog save" | null;
  shouldSave: boolean;
};

export function buildMaterialCatalogSaveModel({
  materialCatalogEntries,
  line,
}: {
  materialCatalogEntries: MaterialCatalogEntry[];
  line: EditableMaterialLine;
}): MaterialCatalogSaveModel {
  const materialType = cleanDisplayValue(line.materialType);
  const productName = cleanDisplayValue(line.materialLabel);
  const colorName = cleanDisplayValue(line.colorName);
  const normalizedKey = buildMaterialCatalogKey({
    materialType,
    productName,
    colorName,
  });

  if (!materialType || !productName || !normalizedKey) {
    return {
      existingEntryId: null,
      payload: null,
      queryLabel: null,
      shouldSave: false,
    };
  }

  const existingEntry = materialCatalogEntries.find((entry) => entry.normalized_key === normalizedKey) ?? null;

  return {
    existingEntryId: existingEntry?.id ?? null,
    payload: {
      normalized_key: normalizedKey,
      material_type: materialType,
      product_name: productName,
      style_name: null,
      color_name: colorName || null,
      unit: normalizeMaterialUnit(line.unit) || null,
      notes: cleanDisplayValue(line.lineDetails) || null,
      is_active: true,
      last_used_at: new Date().toISOString(),
      usage_count: existingEntry ? (existingEntry.usage_count ?? 0) + 1 : 1,
    },
    queryLabel: existingEntry ? "Material catalog update" : "Material catalog save",
    shouldSave: true,
  };
}

export function buildMaterialReceivedDateChangeModel({
  lineId,
  lines,
  receivedDate,
}: {
  lineId: string;
  lines: EditableMaterialLine[];
  receivedDate: string;
}) {
  const materialLines = lines.map((line) => (line.id === lineId ? { ...line, receivedDate } : line));

  return {
    materialLines,
    materialReceived: hasReadyMaterialDate(materialLines),
  };
}

export function getNextJobPoNumberForMaterial({
  jobNumber,
  jobPos,
  laborPoSections,
  material,
}: {
  jobNumber: number | null | undefined;
  jobPos: JobPo[];
  laborPoSections: JobLaborPoSection[];
  material: string | null | undefined;
}) {
  const basePoNumber = formatLaborPoNumber(jobNumber, material || GENERAL_PO_MATERIAL);
  const existingPoNumbers = new Set(
    [...jobPos.map((po) => po.po_number), ...laborPoSections.map((section) => section.poNumber)]
      .map((poNumber) => cleanDisplayValue(poNumber).toUpperCase())
      .filter(Boolean)
  );

  if (!existingPoNumbers.has(basePoNumber.toUpperCase())) return basePoNumber;

  for (let index = 1; index < 100; index += 1) {
    const candidate = `${basePoNumber}-${index}`;
    if (!existingPoNumbers.has(candidate.toUpperCase())) return candidate;
  }

  return `${basePoNumber}-${Date.now()}`;
}

export function getDefaultJobMaterialQuantityValue({
  jobPoId,
  jobQuantity,
  savedLaborLineItems,
}: {
  jobPoId?: string | null;
  jobQuantity: number | string | null | undefined;
  savedLaborLineItems: JobLineItem[];
}) {
  const laborQuantity =
    savedLaborLineItems.find((item) => {
      if (jobPoId && item.job_po_id !== jobPoId) return false;
      return item.quantity !== null && item.quantity !== undefined;
    })?.quantity ??
    savedLaborLineItems.find((item) => item.quantity !== null && item.quantity !== undefined)?.quantity ??
    jobQuantity ??
    null;

  if (laborQuantity === null || laborQuantity === undefined || !Number.isFinite(Number(laborQuantity))) {
    return "";
  }

  return String(laborQuantity);
}

export function poNumberMatchesMaterialBase(poNumber: string | null | undefined, expectedPoNumber: string) {
  const normalizedPoNumber = cleanDisplayValue(poNumber).toUpperCase();
  const normalizedExpected = cleanDisplayValue(expectedPoNumber).toUpperCase();
  if (!normalizedPoNumber || !normalizedExpected) return false;
  return (
    normalizedPoNumber === normalizedExpected ||
    new RegExp(`^${normalizedExpected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-\\d+$`).test(normalizedPoNumber)
  );
}

export function buildJobLaborWorkOrderLines({
  floorPrepDetails,
  floorPrepRequired,
  furnitureDetails,
  furnitureRequired,
  jobMaterialType,
  manualLaborLines,
  ripHaulQuantity,
  ripHaulRequired,
  savedLaborLineItems,
}: {
  floorPrepDetails: string;
  floorPrepRequired: boolean;
  furnitureDetails: string;
  furnitureRequired: boolean;
  jobMaterialType: string | null | undefined;
  manualLaborLines: ManualLaborInstructionLine[];
  ripHaulQuantity: string;
  ripHaulRequired: boolean;
  savedLaborLineItems: JobLineItem[];
}): JobLaborWorkOrderLine[] {
  const fallbackMaterial = cleanDisplayValue(jobMaterialType) || "General";
  const lines: JobLaborWorkOrderLine[] = [
    ...savedLaborLineItems.map((line) => ({
      id: line.id,
      jobPoId: line.job_po_id ?? null,
      title: cleanDisplayValue(line.material_label) || "Install Labor",
      quantity: formatMaterialLineQuantity(line.quantity, line.unit) || "Quantity not set",
      detail: cleanDisplayValue(line.line_details),
      materialType:
        cleanDisplayValue(line.line_scope).toLowerCase() === JOB_ACTIVITY_LINE_SCOPE.toLowerCase()
          ? JOB_ACTIVITY_LINE_SCOPE
          : cleanDisplayValue(line.line_scope).toLowerCase() === SERVICE_LINE_SCOPE.toLowerCase()
          ? SERVICE_LINE_SCOPE
          : cleanDisplayValue(line.material_type) || fallbackMaterial,
      lineScope: cleanDisplayValue(line.line_scope),
      editTarget: "line" as const,
      editLineId: line.id,
    })),
    ...manualLaborLines.map((line) => ({
      ...line,
      materialType: fallbackMaterial,
      lineScope: WORK_ORDER_LABOR_SCOPE,
    })),
  ];

  if (ripHaulRequired) {
    lines.push({
      id: "rip-haul",
      title: "Rip / Haul",
      quantity: ripHaulQuantity ? `${ripHaulQuantity} SF` : "Quantity not set",
      detail: "Remove and haul away existing material.",
      materialType: fallbackMaterial,
      lineScope: WORK_ORDER_LABOR_SCOPE,
      editTarget: "labor",
    });
  }

  if (furnitureRequired) {
    lines.push({
      id: "furniture",
      title: "Furniture Handling",
      quantity: "--",
      detail: cleanDisplayValue(furnitureDetails) || "Furniture handling required.",
      materialType: fallbackMaterial,
      lineScope: WORK_ORDER_LABOR_SCOPE,
      editTarget: "labor",
    });
  }

  if (floorPrepRequired) {
    lines.push({
      id: "floor-prep",
      title: "Floor Prep",
      quantity: "--",
      detail: cleanDisplayValue(floorPrepDetails) || "Floor prep required.",
      materialType: fallbackMaterial,
      lineScope: WORK_ORDER_LABOR_SCOPE,
      editTarget: "labor",
    });
  }

  return lines;
}

export function buildJobLaborPoSections({
  jobMaterialType,
  jobNumber,
  jobPoVisits,
  jobPos,
  laborWorkOrderLines,
}: {
  jobMaterialType: string | null | undefined;
  jobNumber: number | null | undefined;
  jobPoVisits: JobPoVisit[];
  jobPos: JobPo[];
  laborWorkOrderLines: JobLaborWorkOrderLine[];
}): JobLaborPoSection[] {
  function isServiceSectionLike(section: Pick<JobLaborPoSection, "material" | "label" | "poNumber">) {
    return isServicePoLike({
      po_number: section.poNumber,
      material_type: section.material,
      material_label: section.label,
    });
  }

  function sectionHasExplicitServiceLine(section: JobLaborPoSection) {
    if (!isServiceSectionLike(section)) return false;
    return section.lines.some((line) =>
      isExplicitServicePoLine({
        material_type: line.materialType,
        material_label: line.title,
        line_scope: line.lineScope,
        line_details: line.detail,
      })
    );
  }

  const groups = new Map<string, JobLaborPoSection>();
  const groupsById = new Map<string, JobLaborPoSection>();
  const fallbackMaterial = cleanDisplayValue(jobMaterialType) || "General";

  jobPos.forEach((po) => {
    if (isPaddingPoLike(po)) return;

    const material = normalizeLaborPoMaterial(po.material_type || po.material_label);
    const group: JobLaborPoSection = {
      id: po.id,
      material,
      label: cleanDisplayValue(po.material_label) || getLaborPoMaterialLabel(material),
      poNumber: po.po_number,
      scheduleDate: po.schedule_date,
      installerId: po.installer_id,
      arrivalWindow: po.arrival_window,
      notes: po.notes,
      visits: jobPoVisits.filter((visit) => visit.job_po_id === po.id),
      lines: [],
    };
    groups.set(po.po_number, group);
    groupsById.set(po.id, group);
  });

  function ensureGroup(materialValue: string | null | undefined) {
    const material = normalizeLaborPoMaterial(materialValue || fallbackMaterial);
    const poNumber = formatLaborPoNumber(jobNumber, material);
    const existing = groups.get(poNumber);
    if (existing) return existing;

    const nextGroup: JobLaborPoSection = {
      material,
      label: getLaborPoMaterialLabel(material),
      poNumber,
      scheduleDate: null,
      installerId: null,
      arrivalWindow: null,
      notes: null,
      visits: [],
      lines: [],
    };
    groups.set(poNumber, nextGroup);
    return nextGroup;
  }

  laborWorkOrderLines.forEach((line) => {
    const expectedMaterial = getLaborPoMaterialForLine(
      {
        material_type: line.materialType,
        material_label: line.title,
        line_scope: line.lineScope,
        line_details: line.detail,
      },
      fallbackMaterial
    );
    const expectedPoNumber = formatLaborPoNumber(jobNumber, expectedMaterial);
    const linkedGroup = line.jobPoId && groupsById.has(line.jobPoId)
      ? groupsById.get(line.jobPoId)
      : null;
    const lineIsExplicitService = isExplicitServicePoLine({
      material_type: line.materialType,
      material_label: line.title,
      line_scope: line.lineScope,
      line_details: line.detail,
    });
    const linkedGroupCanOwnLine = linkedGroup
      ? (isServiceSectionLike(linkedGroup)
        ? lineIsExplicitService
        : !lineIsExplicitService || poNumberMatchesMaterialBase(linkedGroup.poNumber, expectedPoNumber))
      : false;
    const group = linkedGroupCanOwnLine ? linkedGroup : ensureGroup(expectedMaterial);
    if (!group) return;
    group.lines.push(line);
  });

  if (
    groups.size === 0 ||
    Array.from(groups.values()).every(
      (group) => isServiceSectionLike(group) && group.lines.length === 0
    )
  ) {
    ensureGroup(fallbackMaterial);
  }

  const groupedSections = Array.from(groups.values());
  if (groupedSections.some((group) => group.lines.length > 0)) {
    return groupedSections.filter((group) =>
      isServiceSectionLike(group)
        ? sectionHasExplicitServiceLine(group)
        : group.lines.length > 0
    );
  }

  return groupedSections.filter((group) => !isServiceSectionLike(group));
}

export function buildJobMaterialPoSections({
  displayMaterialLineItems,
  jobPos,
  jobNumber,
  laborPoSections,
}: {
  displayMaterialLineItems: EditableMaterialLine[];
  jobPos: JobPo[];
  jobNumber: number | null | undefined;
  laborPoSections: JobLaborPoSection[];
}): JobMaterialPoSection[] {
  const matchedMaterialIds = new Set<string>();
  const jobPoById = new Map(jobPos.map((po) => [po.id, po]));
  const visibleJobPoIds = new Set(
    laborPoSections
      .map((section) => section.id)
      .filter((id): id is string => Boolean(id))
  );
  const sections: JobMaterialPoSection[] = laborPoSections.map((section) => {
    const materialLines = displayMaterialLineItems.filter((line) => {
      if (line.jobPoId && section.id && line.jobPoId === section.id) {
        matchedMaterialIds.add(line.id);
        return true;
      }

      if (line.jobPoId && visibleJobPoIds.has(line.jobPoId)) return false;

      const inferredPoNumber = formatLaborPoNumber(
        jobNumber,
        cleanDisplayValue(line.materialType) || section.material
      );
      const matches = inferredPoNumber === section.poNumber;
      if (matches) matchedMaterialIds.add(line.id);
      return matches;
    });

    return {
      ...section,
      materialLines,
    };
  });

  const materialOnlySections = new Map<string, JobMaterialPoSection>();

  jobPos.filter(isPaddingPoLike).forEach((po) => {
    const material = normalizeLaborPoMaterial(po.material_type || po.material_label);
    materialOnlySections.set(po.id, {
      id: po.id,
      material,
      label: cleanDisplayValue(po.material_label) || getLaborPoMaterialLabel(material),
      poNumber: cleanDisplayValue(po.po_number) || formatLaborPoNumber(jobNumber, material),
      scheduleDate: null,
      installerId: null,
      arrivalWindow: null,
      notes: po.notes,
      visits: [],
      lines: [],
      materialLines: [],
    });
  });

  const unlinkedMaterialLines = displayMaterialLineItems.filter((line) => !matchedMaterialIds.has(line.id));
  unlinkedMaterialLines.forEach((line) => {
    const linkedPo = line.jobPoId ? jobPoById.get(line.jobPoId) : null;
    if (!linkedPo) return;

    const key = linkedPo.id;
    const existingSection = materialOnlySections.get(key);
    const material = normalizeLaborPoMaterial(linkedPo.material_type || linkedPo.material_label || line.materialType);
    const section =
      existingSection ??
      {
        id: linkedPo.id,
        material,
        label: cleanDisplayValue(linkedPo.material_label) || getLaborPoMaterialLabel(material),
        poNumber: cleanDisplayValue(linkedPo.po_number) || formatLaborPoNumber(jobNumber, material),
        scheduleDate: null,
        installerId: null,
        arrivalWindow: null,
        notes: linkedPo.notes,
        visits: [],
        lines: [],
        materialLines: [],
      };

    section.materialLines.push(line);
    materialOnlySections.set(key, section);
    matchedMaterialIds.add(line.id);
  });

  displayMaterialLineItems
    .filter((line) => !matchedMaterialIds.has(line.id))
    .filter((line) => isPaddingPoLike({ material_type: line.materialType, material_label: line.materialLabel }))
    .forEach((line) => {
      const material = normalizeLaborPoMaterial(line.materialType || line.materialLabel);
      const poNumber = formatLaborPoNumber(jobNumber, material);
      const key = `inferred-material-only:${poNumber}`;
      const section =
        materialOnlySections.get(key) ??
        {
          material,
          label: getLaborPoMaterialLabel(material),
          poNumber,
          scheduleDate: null,
          installerId: null,
          arrivalWindow: null,
          notes: null,
          visits: [],
          lines: [],
          materialLines: [],
        };

      section.materialLines.push(line);
      materialOnlySections.set(key, section);
      matchedMaterialIds.add(line.id);
    });

  const needsPoMaterialLines = displayMaterialLineItems.filter((line) => !matchedMaterialIds.has(line.id));
  if (needsPoMaterialLines.length > 0) {
    sections.push({
      material: "Needs PO",
      label: "Needs PO link",
      poNumber: "Needs PO",
      scheduleDate: null,
      installerId: null,
      arrivalWindow: null,
      notes: null,
      visits: [],
      lines: [],
      materialLines: needsPoMaterialLines,
    });
  }

  return [...sections, ...Array.from(materialOnlySections.values())];
}

export const TABS: Array<{ id: TabId; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "workorders", label: "PO / Work Orders" },
  { id: "materials", label: "Work Lines & Materials" },
  { id: "schedule", label: "Schedule" },
  { id: "dispatch", label: "Dispatch & Packet" },
  { id: "documents", label: "Documents" },
  { id: "financials", label: "Financials" },
  { id: "closeout", label: "Closeout / History" },
];

export const JOB_FIELD_FOCUS_TARGETS: JobFieldFocus[] = [
  "install_address",
  "material_received",
  "install_date",
  "arrival_window",
  "installer",
  "route_order",
  "floor_plan_upload",
  "floor_plan_attach",
  "waiver_upload",
  "scope_lines",
  "closeout",
];

export function isTabId(value: string | null): value is TabId {
  return Boolean(value && TABS.some((tab) => tab.id === value));
}

export function isJobFieldFocus(value: string | null): value is JobFieldFocus {
  return Boolean(value && JOB_FIELD_FOCUS_TARGETS.includes(value as JobFieldFocus));
}

export function getTabForJobFocusTarget(target: JobFieldFocus | undefined): TabId | undefined {
  if (!target) return undefined;
  if (target === "install_address") return "overview";
  if (target === "material_received" || target === "scope_lines") return "materials";
  if (target === "floor_plan_upload" || target === "floor_plan_attach") return "documents";
  if (target === "waiver_upload" || target === "closeout") return "closeout";
  return "schedule";
}

function cleanJobWorkspaceValue(value: string | null | undefined) {
  return (value || "").trim();
}

export type JobWorkspaceReadinessItem = {
  label: string;
  ready: boolean;
  detail: string;
  status?: "ready" | "needed" | "optional";
};

export type JobWorkspaceSummaryTileModel = {
  label: string;
  value: string;
  detail: string;
  href?: string | null;
};

export function formatJobWorkspacePoRowCount(count: number) {
  return `${count} PO row${count === 1 ? "" : "s"}`;
}

export function getJobWorkspacePropertyLabel({
  installAddress,
  customerAddress,
}: {
  installAddress: string | null | undefined;
  customerAddress: string | null | undefined;
}) {
  return cleanJobWorkspaceValue(installAddress) || cleanJobWorkspaceValue(customerAddress) || "Address not set";
}

export function getJobWorkspacePrimaryJobType({
  laborLabel,
  materialType,
}: {
  laborLabel: string | null | undefined;
  materialType: string | null | undefined;
}) {
  return cleanJobWorkspaceValue(laborLabel) || cleanJobWorkspaceValue(materialType) || "Install";
}

export function getJobWorkspaceScheduleDays(startDate: string, dayCount = 7) {
  return Array.from({ length: dayCount }, (_, index) => {
    const date = new Date(`${startDate}T00:00:00`);
    date.setDate(date.getDate() + index);
    return date.toISOString().slice(0, 10);
  });
}

export function getPacketFloorPlanActionState({
  includedFloorPlanName,
  firstFloorPlanName,
}: {
  includedFloorPlanName: string | null | undefined;
  firstFloorPlanName: string | null | undefined;
}): { detail: string; status: "ready" | "needed" | "optional" } {
  const included = cleanJobWorkspaceValue(includedFloorPlanName);
  const first = cleanJobWorkspaceValue(firstFloorPlanName);

  if (included) {
    return { detail: included, status: "ready" };
  }

  if (first) {
    return { detail: `${first} not in packet`, status: "needed" };
  }

  return { detail: "Optional, add when available", status: "optional" };
}

export function buildJobWorkspacePacketItems({
  completionWaiverSigned,
  floorPlanAction,
  firstWaiverName,
  installerInstructions,
  laborPoCount,
  materialLineCount,
  visibleInstallerInstructions,
}: {
  completionWaiverSigned: string | null | undefined;
  floorPlanAction: { detail: string; status: "ready" | "needed" | "optional" };
  firstWaiverName: string | null | undefined;
  installerInstructions: string | null | undefined;
  laborPoCount: number;
  materialLineCount: number;
  visibleInstallerInstructions: string | null | undefined;
}): JobWorkspaceReadinessItem[] {
  const installerNote = cleanJobWorkspaceValue(installerInstructions);
  const visibleInstallerNote = cleanJobWorkspaceValue(visibleInstallerInstructions);

  return [
    {
      label: "Work Order / Pricing",
      ready: laborPoCount > 0,
      detail: formatJobWorkspacePoRowCount(laborPoCount),
    },
    {
      label: "Floor Plan",
      ready: floorPlanAction.status === "ready",
      detail: floorPlanAction.detail,
      status: floorPlanAction.status,
    },
    {
      label: "Material List",
      ready: materialLineCount > 0,
      detail: `${materialLineCount} material line${materialLineCount === 1 ? "" : "s"}`,
    },
    {
      label: "Installer Guidelines",
      ready: installerNote.length > 0,
      detail: visibleInstallerNote || "Use notes if needed",
    },
    {
      label: "Waiver / Closeout",
      ready: Boolean(firstWaiverName || completionWaiverSigned),
      detail: cleanJobWorkspaceValue(firstWaiverName) || cleanJobWorkspaceValue(completionWaiverSigned) || "Not set",
    },
  ];
}

export function buildJobWorkspaceDocumentGroups({
  documentCount,
  packetDocumentCount,
  floorPlanCount,
  waiverCount,
}: {
  documentCount: number;
  packetDocumentCount: number;
  floorPlanCount: number;
  waiverCount: number;
}) {
  return [
    { label: "All Documents", count: documentCount },
    { label: "Packet Docs", count: packetDocumentCount },
    { label: "Floor Plans", count: floorPlanCount },
    { label: "Waivers", count: waiverCount },
    { label: "Internal", count: Math.max(documentCount - packetDocumentCount, 0) },
  ];
}

export type JobWorkspaceDocumentRowModel = {
  addedLabel: string;
  fileName: string;
  id: string;
  includeOnPacket: boolean;
  packetLabel: string;
  typeLabel: string;
  updating: boolean;
};

export type JobWorkspaceDocumentPreviewModel = {
  fileName: string;
  packetLabel: string;
  typeLabel: string;
};

export type JobWorkspaceDocumentTileModel = {
  fileName: string;
  id: string;
  typeLabel: string;
};

export function getJobDocumentTypeLabel(doc: Pick<JobDocument, "document_type">) {
  return cleanJobWorkspaceValue(doc.document_type) || "Document";
}

export function getJobDocumentPacketLabel(
  doc: Pick<JobDocument, "include_on_work_order">,
  includedLabel: "Included" | "Packet" = "Included"
) {
  return doc.include_on_work_order ? includedLabel : "Internal";
}

export function buildJobWorkspaceDocumentRowModel({
  doc,
  updatingDocumentId,
}: {
  doc: JobDocument;
  updatingDocumentId: string;
}): JobWorkspaceDocumentRowModel {
  return {
    addedLabel: formatDateTimeLabel(doc.created_at),
    fileName: doc.file_name,
    id: doc.id,
    includeOnPacket: doc.include_on_work_order,
    packetLabel: getJobDocumentPacketLabel(doc),
    typeLabel: getJobDocumentTypeLabel(doc),
    updating: updatingDocumentId === doc.id,
  };
}

export function buildJobWorkspaceDocumentPreviewModel(
  doc: JobDocument | null | undefined
): JobWorkspaceDocumentPreviewModel | null {
  if (!doc) return null;

  return {
    fileName: doc.file_name,
    packetLabel: getJobDocumentPacketLabel(doc, "Packet"),
    typeLabel: getJobDocumentTypeLabel(doc),
  };
}

export function buildJobWorkspaceDocumentTileModel(doc: JobDocument): JobWorkspaceDocumentTileModel {
  return {
    fileName: doc.file_name,
    id: doc.id,
    typeLabel: getJobDocumentTypeLabel(doc),
  };
}

export type JobWorkspaceAuditEventRowModel = {
  dateLabel: string;
  id: string;
  label: string;
};

export type JobWorkspaceCloseoutChecklistRowModel = {
  detail: string;
  label: string;
  ready: boolean;
  status?: "ready" | "needed" | "optional";
};

export type JobWorkspaceSignatureFactModel = {
  label: string;
  value: string;
};

export type JobWorkspaceAuditEventInput = {
  id: string;
  event_label: string | null;
  event_type: string;
  event_date: string;
};

export function buildJobWorkspaceAuditEventRows(
  events: JobWorkspaceAuditEventInput[],
  limit = 6
): JobWorkspaceAuditEventRowModel[] {
  return events.slice(0, limit).map((event) => ({
    id: event.id,
    label: event.event_label || event.event_type,
    dateLabel: formatDateTimeLabel(event.event_date),
  }));
}

export function buildJobWorkspaceCloseoutChecklistRows({
  closedOut,
  completionWaiverSigned,
  computedFinalInstallDate,
  customerSurveyed,
  documentCount,
  installDate,
  installDatePassed,
}: {
  closedOut: boolean;
  completionWaiverSigned: string | null | undefined;
  computedFinalInstallDate: string | null | undefined;
  customerSurveyed: boolean;
  documentCount: number;
  installDate: string | null | undefined;
  installDatePassed: boolean;
}): JobWorkspaceCloseoutChecklistRowModel[] {
  const closeoutDate = computedFinalInstallDate || installDate;

  return [
    {
      label: "Work completed",
      detail: closedOut
        ? "Closed out"
        : installDatePassed
          ? `Install date ${formatDateLabel(closeoutDate)}`
          : closeoutDate
            ? `After ${formatDateLabel(closeoutDate)}`
            : "Install date needed",
      ready: closedOut || installDatePassed,
    },
    { label: "Customer contacted", detail: customerSurveyed ? "Complete" : "Pending", ready: customerSurveyed },
    {
      label: "Waiver status",
      detail: cleanJobWorkspaceValue(completionWaiverSigned) || "Not set",
      ready: Boolean(cleanJobWorkspaceValue(completionWaiverSigned)),
    },
    {
      label: "Documentation",
      detail: `${documentCount} document${documentCount === 1 ? "" : "s"}`,
      ready: documentCount > 0,
    },
  ];
}

export function buildJobWorkspaceSignatureFacts({
  closedOutAt,
  closedOutBy,
  completionWaiverSigned,
  customerSurveyed,
  firstWaiverName,
}: {
  closedOutAt: string | null | undefined;
  closedOutBy: string | null | undefined;
  completionWaiverSigned: string | null | undefined;
  customerSurveyed: boolean;
  firstWaiverName: string | null | undefined;
}): JobWorkspaceSignatureFactModel[] {
  return [
    { label: "Customer Contact", value: customerSurveyed ? "Completed" : "Pending" },
    {
      label: "Waiver",
      value: cleanJobWorkspaceValue(firstWaiverName) || cleanJobWorkspaceValue(completionWaiverSigned) || "Not set",
    },
    { label: "Closed Out At", value: formatDateTimeLabel(closedOutAt) },
    { label: "Closed By", value: cleanJobWorkspaceValue(closedOutBy) || "Not set" },
  ];
}

export type JobWorkspaceFactModel = {
  label: string;
  value: string;
};

export type JobWorkspaceOverviewActionModel = {
  detail: string;
  label: string;
  ready: boolean;
  status?: "ready" | "needed" | "optional";
};

export type JobWorkspaceOverviewSnapshotRowModel = {
  poNumber: string;
  scheduledLabel: string;
  status: string;
  statusClassName: string;
  typeLabel: string;
};

export type JobWorkspaceWorkOrderRowModel = {
  installerLabel: string;
  lineCount: number;
  materialLabel: string;
  poNumber: string;
  scheduleLabel: string;
  selected: boolean;
  status: string;
  statusClassName: string;
  tradeLabel: string;
};

export type JobWorkspaceFinancialWorkOrderRowModel = {
  amountLabel: string;
  contentsLabel: string;
  poNumber: string;
  scheduledLabel: string;
  status: string;
  statusClassName: string;
};

export type JobWorkspaceLaborLineDisplayModel = {
  detail: string;
  id: string;
  lineNumber: number;
  poNumber: string;
  quantityLabel: string;
  quantityNeedsEntry: boolean;
  title: string;
};

export type JobWorkspaceMaterialLineDisplayModel = {
  detail: string;
  id: string;
  label: string;
  quantityLabel: string;
};

export type JobWorkspaceMaterialsSummaryModel = {
  jobValueLabel: string;
  laborLineCount: number;
  materialLineCount: number;
  quantityLabel: string;
};

export type JobWorkspaceScheduleDayHeaderModel = {
  date: string;
  dayLabel: string;
  weekdayLabel: string;
};

export type JobWorkspaceScheduleDayItemModel = {
  arrivalLabel: string;
  installerLabel: string;
  poNumber: string;
  tradeLabel: string;
};

export type JobWorkspaceScheduleDetailRowModel = {
  arrivalLabel: string;
  installerLabel: string;
  poNumber: string;
  scheduleLabel: string;
};

export function buildJobWorkspaceOverviewSummaryRows({
  customerName,
  finalInstallDate,
  installDate,
  jobCreatedAt,
  jobNumberLabel,
  primaryJobType,
}: {
  customerName: string;
  finalInstallDate: string | null | undefined;
  installDate: string | null | undefined;
  jobCreatedAt: string | null | undefined;
  jobNumberLabel: string;
  primaryJobType: string;
}): JobWorkspaceFactModel[] {
  return [
    { label: "Job ID", value: jobNumberLabel },
    { label: "Customer", value: customerName },
    { label: "Job Type", value: primaryJobType },
    { label: "Sale Date", value: formatDateLabel(jobCreatedAt?.slice(0, 10)) },
    { label: "Target Start", value: formatDateLabel(installDate) },
    { label: "Target Complete", value: formatDateLabel(finalInstallDate) },
  ];
}

export function buildJobWorkspaceOverviewNextActions({
  closeoutLabel,
  closedOut,
  installerLabel,
  installerSelected,
  installDate,
  packetFloorPlanAction,
}: {
  closeoutLabel: string;
  closedOut: boolean;
  installerLabel: string;
  installerSelected: boolean;
  installDate: string | null | undefined;
  packetFloorPlanAction: { detail: string; status: "ready" | "needed" | "optional" };
}): JobWorkspaceOverviewActionModel[] {
  return [
    {
      label: "Schedule PO",
      detail: installDate ? formatDateLabel(installDate) : "No install date",
      ready: Boolean(installDate),
    },
    { label: "Assign installer", detail: installerLabel, ready: installerSelected },
    {
      label: "Packet floor plan",
      detail: packetFloorPlanAction.detail,
      ready: packetFloorPlanAction.status === "ready",
      status: packetFloorPlanAction.status,
    },
    { label: "Closeout", detail: closedOut ? "Closed out" : closeoutLabel, ready: closedOut },
  ];
}

export function buildJobWorkspaceOverviewSnapshotRow({
  fallbackDate,
  section,
  status,
}: {
  fallbackDate: string | null | undefined;
  section: JobLaborPoSection;
  status: string;
}): JobWorkspaceOverviewSnapshotRowModel {
  return {
    poNumber: section.poNumber,
    scheduledLabel: getJobPoScheduleSummaryLabel({ fallbackDate, section }),
    status,
    statusClassName: getWorkspacePoStatusClass(status),
    typeLabel: section.label,
  };
}

export function buildJobWorkspaceWorkOrderRow({
  activePoNumber,
  fallbackDate,
  installerLabel,
  materialSection,
  section,
  status,
}: {
  activePoNumber: string | null | undefined;
  fallbackDate: string | null | undefined;
  installerLabel: string;
  materialSection: JobMaterialPoSection | null | undefined;
  section: JobLaborPoSection;
  status: string;
}): JobWorkspaceWorkOrderRowModel {
  return {
    installerLabel,
    lineCount: section.lines.length + (materialSection?.materialLines.length ?? 0),
    materialLabel: section.material,
    poNumber: section.poNumber,
    scheduleLabel: getJobPoScheduleSummaryLabel({ fallbackDate, section }),
    selected: activePoNumber === section.poNumber,
    status,
    statusClassName: getWorkspacePoStatusClass(status),
    tradeLabel: section.label,
  };
}

export function buildJobWorkspaceFinancialWorkOrderRow({
  amountLabel,
  fallbackDate,
  section,
  status,
}: {
  amountLabel: string;
  fallbackDate: string | null | undefined;
  section: JobLaborPoSection;
  status: string;
}): JobWorkspaceFinancialWorkOrderRowModel {
  return {
    amountLabel,
    contentsLabel: section.label,
    poNumber: section.poNumber,
    scheduledLabel: getJobPoScheduleSummaryLabel({ fallbackDate, section }),
    status,
    statusClassName: getWorkspacePoStatusClass(status),
  };
}

export function getJobWorkspaceScheduledVisitsForSection({
  fallbackInstallerId,
  installDate,
  section,
}: {
  fallbackInstallerId: string | null | undefined;
  installDate: string | null | undefined;
  section: JobLaborPoSection;
}): JobPoScheduledVisitDisplay[] {
  const visits = getJobPoScheduledVisits(section);
  if (visits.length > 0 || !installDate) return visits;

  return [
    {
      key: `${section.poNumber}:fallback`,
      label: "Day 1",
      scheduleDate: installDate,
      installerId: section.installerId || fallbackInstallerId || null,
      arrivalWindow: section.arrivalWindow,
      routeOrder: null,
    },
  ];
}

export function buildJobWorkspaceScheduleDayHeader(day: string): JobWorkspaceScheduleDayHeaderModel {
  const date = new Date(`${day}T00:00:00`);

  return {
    date: day,
    weekdayLabel: date.toLocaleDateString(undefined, { weekday: "short" }),
    dayLabel: date.toLocaleDateString(undefined, { month: "numeric", day: "numeric" }),
  };
}

export function getJobWorkspaceScheduleVisitPoLabel({
  section,
  visit,
}: {
  section: Pick<JobLaborPoSection, "poNumber">;
  visit: Pick<JobPoScheduledVisitDisplay, "label">;
}) {
  return visit.label === "Day 1" ? section.poNumber : `${section.poNumber} ${visit.label}`;
}

export function buildJobWorkspaceScheduleDayItem({
  arrivalWindow,
  fallbackInstallerId,
  installers,
  section,
  visit,
}: {
  arrivalWindow: string | null | undefined;
  fallbackInstallerId: string | null | undefined;
  installers: InstallerOption[];
  section: JobLaborPoSection;
  visit: JobPoScheduledVisitDisplay;
}): JobWorkspaceScheduleDayItemModel {
  return {
    arrivalLabel: visit.arrivalWindow || section.arrivalWindow || arrivalWindow || "No window",
    installerLabel: getInstallerOptionLabel({
      installers,
      value: visit.installerId || section.installerId || fallbackInstallerId,
    }),
    poNumber: getJobWorkspaceScheduleVisitPoLabel({ section, visit }),
    tradeLabel: section.label,
  };
}

export function buildJobWorkspaceScheduleDetailRow({
  arrivalWindow,
  fallbackInstallerId,
  installers,
  section,
  visit,
}: {
  arrivalWindow: string | null | undefined;
  fallbackInstallerId: string | null | undefined;
  installers: InstallerOption[];
  section: JobLaborPoSection;
  visit: JobPoScheduledVisitDisplay;
}): JobWorkspaceScheduleDetailRowModel {
  return {
    arrivalLabel: visit.arrivalWindow || section.arrivalWindow || arrivalWindow || "No window",
    installerLabel: getInstallerOptionLabel({
      installers,
      value: visit.installerId || section.installerId || fallbackInstallerId,
    }),
    poNumber: getJobWorkspaceScheduleVisitPoLabel({ section, visit }),
    scheduleLabel: formatDateLabel(visit.scheduleDate),
  };
}

export function buildJobWorkspaceScheduleSummaryFacts({
  activeSection,
  arrivalWindow,
  fallbackDate,
  installDate,
  installerLabel,
}: {
  activeSection: JobLaborPoSection | null | undefined;
  arrivalWindow: string | null | undefined;
  fallbackDate: string | null | undefined;
  installDate: string | null | undefined;
  installerLabel: string;
}): JobWorkspaceFactModel[] {
  return [
    {
      label: "Scheduled",
      value: activeSection ? getJobPoScheduleSummaryLabel({ fallbackDate, section: activeSection }) : formatDateLabel(installDate),
    },
    { label: "Installer", value: installerLabel },
    { label: "Arrival", value: activeSection?.arrivalWindow || arrivalWindow || "No window" },
  ];
}

export function buildJobWorkspaceDispatchChecklistRows({
  dispatchStateLabel,
  hasDispatchMark,
  hasPacketPrintMark,
  installDate,
  installerLabel,
  installerSelected,
  materialLocation,
  materialReceived,
  packetPrintStateLabel,
}: {
  dispatchStateLabel: string;
  hasDispatchMark: boolean;
  hasPacketPrintMark: boolean;
  installDate: string | null | undefined;
  installerLabel: string;
  installerSelected: boolean;
  materialLocation: string | null | undefined;
  materialReceived: boolean;
  packetPrintStateLabel: string;
}): JobWorkspaceOverviewActionModel[] {
  return [
    {
      label: "Materials on hand",
      detail: cleanJobWorkspaceValue(materialLocation) || "Material location not set",
      ready: materialReceived,
    },
    { label: "Installer assigned", detail: installerLabel, ready: installerSelected },
    { label: "Schedule confirmed", detail: formatDateLabel(installDate), ready: Boolean(installDate) },
    { label: "Packet generated", detail: packetPrintStateLabel, ready: hasPacketPrintMark },
    { label: "Ready for dispatch", detail: dispatchStateLabel, ready: hasDispatchMark || hasPacketPrintMark },
  ];
}

export function buildJobWorkspaceDispatchFacts({
  activeSection,
  activeWorkOrderLabel,
  arrivalWindow,
  dispatchStateLabel,
  fallbackDate,
  fallbackInstallerId,
  installDate,
  installers,
}: {
  activeSection: JobLaborPoSection | null | undefined;
  activeWorkOrderLabel: string;
  arrivalWindow: string | null | undefined;
  dispatchStateLabel: string;
  fallbackDate: string | null | undefined;
  fallbackInstallerId: string | null | undefined;
  installDate: string | null | undefined;
  installers: InstallerOption[];
}): JobWorkspaceFactModel[] {
  return [
    { label: "PO / WO", value: activeWorkOrderLabel },
    { label: "Status", value: dispatchStateLabel },
    {
      label: "Scheduled",
      value: activeSection ? getJobPoScheduleSummaryLabel({ fallbackDate, section: activeSection }) : formatDateLabel(installDate),
    },
    {
      label: "Installer",
      value: getInstallerOptionLabel({
        installers,
        value: activeSection?.installerId || fallbackInstallerId,
      }),
    },
    { label: "Arrival", value: arrivalWindow || "Not set" },
  ];
}

export function buildJobWorkspaceLaborLineDisplayRow({
  index,
  line,
  section,
}: {
  index: number;
  line: JobLaborWorkOrderLine;
  section: Pick<JobLaborPoSection, "poNumber">;
}): JobWorkspaceLaborLineDisplayModel {
  const quantityLabel = line.quantity || "--";
  const detail = cleanWorkspaceLineDetail(line.detail);

  return {
    detail: detail || "No notes",
    id: `labor-line-${section.poNumber}-${line.id}`,
    lineNumber: index + 1,
    poNumber: section.poNumber,
    quantityLabel,
    quantityNeedsEntry: quantityLabel === "Quantity not set" || quantityLabel === "--",
    title: line.title,
  };
}

export function buildJobWorkspaceMaterialLineDisplayRow(
  line: EditableMaterialLine
): JobWorkspaceMaterialLineDisplayModel {
  const label =
    cleanDisplayValue(line.materialLabel) ||
    cleanDisplayValue(line.materialType) ||
    "Product not entered";

  return {
    detail: [line.colorName, line.materialLocation, line.receivedDate].filter(Boolean).join(" / ") || "No material details",
    id: `material-line-${line.id}`,
    label,
    quantityLabel: formatMaterialLineQuantity(line.quantity, line.unit) || "--",
  };
}

export function buildJobWorkspaceMaterialsSummary({
  jobValueLabel,
  laborLineCount,
  materialLineCount,
  quantitySummary,
}: {
  jobValueLabel: string;
  laborLineCount: number;
  materialLineCount: number;
  quantitySummary: string | null | undefined;
}): JobWorkspaceMaterialsSummaryModel {
  return {
    jobValueLabel,
    laborLineCount,
    materialLineCount,
    quantityLabel: cleanJobWorkspaceValue(quantitySummary) || "--",
  };
}

export function buildJobWorkspaceSummaryTiles({
  arrivalWindow,
  customerId,
  customerContactName,
  customerName,
  customerPhone,
  installAddress,
  installDateLabel,
  installerLabel,
  jobPropertyLabel,
  jobTotalLabel,
  laborPoCount,
  materialLocation,
  openBalanceLabel,
  primaryJobType,
}: {
  arrivalWindow: string | null | undefined;
  customerId: string | null | undefined;
  customerContactName?: string | null | undefined;
  customerName: string;
  customerPhone: string | null | undefined;
  installAddress: string | null | undefined;
  installDateLabel: string;
  installerLabel: string;
  jobPropertyLabel: string;
  jobTotalLabel: string;
  laborPoCount: number;
  materialLocation: string | null | undefined;
  openBalanceLabel: string;
  primaryJobType: string;
}): JobWorkspaceSummaryTileModel[] {
  const cleanCustomerName = cleanJobWorkspaceValue(customerName);
  const cleanCustomerContactName = cleanJobWorkspaceValue(customerContactName);
  const cleanCustomerPhone = cleanJobWorkspaceValue(customerPhone);
  const showCustomerContact =
    Boolean(cleanCustomerContactName) &&
    cleanCustomerContactName.toLowerCase() !== cleanCustomerName.toLowerCase();
  const customerDetail = showCustomerContact
    ? `Contact: ${cleanCustomerContactName}${cleanCustomerPhone ? ` / ${cleanCustomerPhone}` : ""}`
    : cleanCustomerPhone || "Phone not set";

  return [
    {
      label: "Customer",
      value: customerName,
      detail: customerDetail,
      href: customerId ? `/customers/${customerId}` : null,
    },
    {
      label: "Parent Job",
      value: primaryJobType,
      detail: formatJobWorkspacePoRowCount(laborPoCount),
    },
    {
      label: "Install Address",
      value: jobPropertyLabel,
      detail: cleanJobWorkspaceValue(installAddress) || "Address not set",
    },
    {
      label: "Scheduled",
      value: installDateLabel,
      detail: cleanJobWorkspaceValue(arrivalWindow) || "No window",
    },
    {
      label: "Installer",
      value: installerLabel,
      detail: cleanJobWorkspaceValue(materialLocation) || "Material location not set",
    },
    {
      label: "Job Value",
      value: jobTotalLabel,
      detail: openBalanceLabel,
    },
  ];
}

export function formatDateLabel(value: string | null | undefined) {
  if (!value) return "Not set";

  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatCompactDateLabel(value: string | null | undefined) {
  if (!value) return "Not set";

  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  });
}

export function formatDateTimeLabel(value: string | null | undefined) {
  if (!value) return "Not set";
  return new Date(value).toLocaleString();
}

export function getHandoffNoteValue(notes: string | null | undefined, label: string) {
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

export function isWaiverDocumentType(type: string | null | undefined) {
  const normalized = (type || "").trim().toLowerCase();
  return normalized === "waiver" || normalized === "signed completion";
}

export type WorkspacePoStatusInput = {
  po?: Pick<JobPo, "closed_out_at" | "dispatched_at" | "packet_printed_at" | "schedule_date" | "status"> | null;
  closedOut: boolean;
  hasDispatchMark: boolean;
  hasPacketPrintMark: boolean;
  scheduleDate?: string | null;
  fallbackStatus?: string | null;
};

export function getWorkspacePoStatus({
  po,
  closedOut,
  hasDispatchMark,
  hasPacketPrintMark,
  scheduleDate,
  fallbackStatus,
}: WorkspacePoStatusInput) {
  if (po?.closed_out_at || closedOut) return "Completed";
  if (po?.dispatched_at || hasDispatchMark) return "Dispatched";
  if (po?.packet_printed_at || hasPacketPrintMark) return "Packet Ready";
  if (scheduleDate || po?.schedule_date) return "Scheduled";
  const explicitStatus = cleanDisplayValue(po?.status);
  const normalizedStatus = explicitStatus.toLowerCase();
  if (normalizedStatus === "ready_for_dispatch") return "Ready";
  if (normalizedStatus === "packet_printed") return "Packet Ready";
  if (normalizedStatus === "closed_out") return "Completed";
  if (normalizedStatus === "dispatched") return "Dispatched";
  if (explicitStatus && normalizedStatus !== "draft") return explicitStatus;
  return cleanDisplayValue(fallbackStatus) || "Open";
}

export function getMaterialPoSectionForLaborSection(
  section: Pick<JobLaborPoSection, "poNumber">,
  materialPoSections: JobMaterialPoSection[]
) {
  return materialPoSections.find((materialSection) => materialSection.poNumber === section.poNumber) ?? null;
}

export function getJobPoRecordForLaborSection(
  section: Pick<JobLaborPoSection, "id" | "poNumber">,
  jobPos: JobPo[]
) {
  return jobPos.find((po) => po.id === section.id || po.po_number === section.poNumber) ?? null;
}

export function getWorkspacePoStatusForLaborSection({
  section,
  jobPos,
  closedOut,
  hasDispatchMark,
  hasPacketPrintMark,
  fallbackStatus,
}: {
  section: Pick<JobLaborPoSection, "id" | "poNumber" | "scheduleDate">;
  jobPos: JobPo[];
  closedOut: boolean;
  hasDispatchMark: boolean;
  hasPacketPrintMark: boolean;
  fallbackStatus?: string | null;
}) {
  return getWorkspacePoStatus({
    po: getJobPoRecordForLaborSection(section, jobPos),
    closedOut,
    hasDispatchMark,
    hasPacketPrintMark,
    scheduleDate: section.scheduleDate,
    fallbackStatus,
  });
}

export function getJobWorkspaceActivePoSection({
  laborPoSections,
  requestedPoToken,
}: {
  laborPoSections: JobLaborPoSection[];
  requestedPoToken?: string | null;
}) {
  const token = cleanDisplayValue(requestedPoToken).toUpperCase();
  if (!token) return laborPoSections[0] ?? null;

  return (
    laborPoSections.find((section) => {
      const poNumber = cleanDisplayValue(section.poNumber).toUpperCase();
      const poId = cleanDisplayValue(section.id).toUpperCase();
      return poNumber === token || poId === token;
    }) ??
    laborPoSections[0] ??
    null
  );
}

export function buildJobWorkspacePoSectionContext({
  section,
  materialPoSections,
  jobPos,
  closedOut,
  hasDispatchMark,
  hasPacketPrintMark,
  fallbackStatus,
}: {
  section: JobLaborPoSection;
  materialPoSections: JobMaterialPoSection[];
  jobPos: JobPo[];
  closedOut: boolean;
  hasDispatchMark: boolean;
  hasPacketPrintMark: boolean;
  fallbackStatus?: string | null;
}) {
  return {
    materialSection: getMaterialPoSectionForLaborSection(section, materialPoSections),
    status: getWorkspacePoStatusForLaborSection({
      section,
      jobPos,
      closedOut,
      hasDispatchMark,
      hasPacketPrintMark,
      fallbackStatus,
    }),
  };
}

export type JobWorkspacePoManageTarget = {
  id?: string;
  poNumber: string;
  label: string;
  material: string;
  notes: string | null;
  scheduleDate: string | null;
  installerId: string | null;
  arrivalWindow: string | null;
  lineCount: number;
  materialLineCount: number;
  sourceLineItemIds: string[];
  visits: JobPoVisit[];
};

function getSavedMaterialLineId(line: EditableMaterialLine) {
  return line.id.startsWith("line-") ? "" : line.id;
}

export function buildJobWorkspacePoManageTarget({
  materialSection,
  section,
}: {
  materialSection: JobMaterialPoSection | null | undefined;
  section: JobLaborPoSection;
}): JobWorkspacePoManageTarget {
  const sourceLineItemIds = new Set<string>();
  section.lines.forEach((line) => {
    if (line.editTarget !== "line") return;
    const lineId = cleanDisplayValue(line.editLineId || line.id);
    if (lineId && !lineId.startsWith("line-")) sourceLineItemIds.add(lineId);
  });
  (materialSection?.materialLines ?? []).forEach((line) => {
    const lineId = getSavedMaterialLineId(line);
    if (lineId) sourceLineItemIds.add(lineId);
  });

  return {
    id: section.id,
    poNumber: section.poNumber,
    label: section.label,
    material: section.material,
    notes: section.notes,
    scheduleDate: section.scheduleDate,
    installerId: section.installerId,
    arrivalWindow: section.arrivalWindow,
    lineCount: section.lines.length,
    materialLineCount: materialSection?.materialLines.length ?? 0,
    sourceLineItemIds: Array.from(sourceLineItemIds),
    visits: section.visits,
  };
}

export function buildJobWorkspacePoScheduleEditor(section: JobLaborPoSection): PoScheduleEditor {
  return {
    poId: section.id ?? null,
    poNumber: section.poNumber,
    scheduleDate: section.scheduleDate,
    installerId: section.installerId,
    arrivalWindow: section.arrivalWindow,
  };
}

export function buildJobDispatchStatusResetPatch({
  job,
  resetType,
}: {
  job: Pick<Job, "packet_printed_at">;
  resetType: JobDispatchStatusReset;
}) {
  if (resetType === "dispatch") {
    return {
      dispatched_at: null,
      dispatch_state: job.packet_printed_at ? "packet_printed" : "ready_for_dispatch",
    };
  }

  return {
    packet_printed_at: null,
    dispatch_state: "ready_for_dispatch",
  };
}

export function getJobDispatchStatusResetRequestLabel(resetType: JobDispatchStatusReset) {
  return resetType === "dispatch" ? "Job dispatch status reset" : "Job packet print status reset";
}

export function buildJobDispatchStatusResetEvent({
  eventMeta,
  installDate,
  job,
  resetType,
}: {
  eventMeta: { customerName: string; jobNumber: string; scopeLabel: string };
  installDate?: string | null;
  job: Pick<Job, "id" | "dispatch_state" | "packet_printed_at" | "dispatched_at">;
  resetType: JobDispatchStatusReset;
}) {
  return {
    jobId: job.id,
    eventType: resetType === "dispatch" ? "dispatch.reset_dispatched" : "dispatch.reset_packet_print",
    eventLabel: resetType === "dispatch" ? "Dispatch mark reset" : "Packet print mark reset",
    eventPayload: {
      customer_name: eventMeta.customerName,
      job_number: eventMeta.jobNumber,
      scope: eventMeta.scopeLabel,
      schedule_date: installDate || null,
      previous_dispatch_state: job.dispatch_state,
      previous_packet_printed_at: job.packet_printed_at,
      previous_dispatched_at: job.dispatched_at,
    },
  };
}

export function buildJobDispatchStatusResetSuccessMessage(resetType: JobDispatchStatusReset) {
  return resetType === "dispatch"
    ? "Dispatch mark cleared for this job."
    : "Packet print mark cleared for this job.";
}

export function getWorkspacePoStatusClass(status: string) {
  const normalized = status.toLowerCase();
  if (normalized.includes("complete") || normalized.includes("ready")) {
    return "border-[#bdd7c8] bg-[#f0f7f3] text-[#285640]";
  }
  if (normalized.includes("schedule") || normalized.includes("dispatch")) {
    return "border-[#b7cdf8] bg-[#eef5ff] text-[#244e8a]";
  }
  if (normalized.includes("hold") || normalized.includes("pending") || normalized.includes("awaiting")) {
    return "border-[#e7cf95] bg-[#fff8e5] text-[#6f4f14]";
  }
  return "border-[var(--line-soft)] bg-[var(--panel-alt)] text-[var(--ink-soft)]";
}

export function buildWorkspacePoStatusLegend() {
  return ["Ready", "Scheduled", "Packet Ready", "Dispatched", "Completed"].map((status) => ({
    label: status,
    className: getWorkspacePoStatusClass(status),
  }));
}

export function getJobValidationErrors({
  isMultiDay,
  multiDayCount,
  completionWaiverSigned,
  completionNoWaiverReason,
}: {
  isMultiDay: boolean;
  multiDayCount: string;
  completionWaiverSigned: string;
  completionNoWaiverReason: string;
}) {
  const errors: string[] = [];

  if (isMultiDay) {
    if (!multiDayCount) errors.push("Planned Number of Days");
    if (multiDayCount && Number(multiDayCount) < 2) {
      errors.push("Planned Number of Days must be 2 or more");
    }
  }

  if (completionWaiverSigned === "no" && !completionNoWaiverReason.trim()) {
    errors.push("No Waiver Reason");
  }

  return errors;
}

export function getCloseoutBlockerMessage({
  closeoutRequested,
  computedFinalInstallDate,
  installDate,
  installDatePassed,
  completionWaiverSigned,
  customerSurveyed,
  completionNoWaiverReason,
  hasCloseoutWaiverFile,
  waiverDocumentCount,
}: {
  closeoutRequested: boolean;
  computedFinalInstallDate: string | null;
  installDate: string | null;
  installDatePassed: boolean;
  completionWaiverSigned: string;
  customerSurveyed: boolean;
  completionNoWaiverReason: string;
  hasCloseoutWaiverFile: boolean;
  waiverDocumentCount: number;
}) {
  if (!closeoutRequested) {
    return "Mark Ready to finish closeout before completing this job.";
  }

  if (!computedFinalInstallDate && !installDate) {
    return "Add an install date before finishing closeout.";
  }

  if (!installDatePassed) {
    return "Install date has not passed yet. Finish closeout after the final install day.";
  }

  if (!completionWaiverSigned) {
    return "Choose whether a waiver was collected.";
  }

  if (!customerSurveyed) {
    return "Mark customer contact as completed before finishing closeout.";
  }

  if (completionWaiverSigned === "no" && !completionNoWaiverReason.trim()) {
    return "Add the no-waiver reason before finishing closeout.";
  }

  if (completionWaiverSigned === "yes" && !hasCloseoutWaiverFile && waiverDocumentCount === 0) {
    return "Upload the signed waiver or choose No waiver before finishing closeout.";
  }

  return "";
}
