import { isLaborLineItem, summarizeJobMaterialLines } from "@/lib/job-material-lines";
import { stripMaterialTotalTags } from "@/lib/job-workflow";

export type PacketScopeLine = {
  title: string;
  quantity: string;
  detail: string;
  isGroupHeader?: boolean;
};
export type PacketLineItem = {
  id?: string | null;
  job_po_id?: string | null;
  line_order?: number | null;
  material_type?: string | null;
  material_label?: string | null;
  quantity?: number | string | null;
  unit?: string | null;
  line_scope?: string | null;
  line_details?: string | null;
  include_in_packet?: boolean | null;
  is_primary?: boolean | null;
  color_name?: string | null;
  material_location?: string | null;
  received_date?: string | null;
};
export type PacketJobPo = {
  id: string;
  po_number?: string | null;
  po_type?: string | null;
  material_type?: string | null;
  material_label?: string | null;
  schedule_date?: string | null;
  arrival_window?: string | null;
  route_order?: number | null;
  include_in_packet?: boolean | null;
  notes?: string | null;
  installers?:
    | {
        name: string | null;
      }
    | {
        name: string | null;
      }[]
    | null;
};
export type PacketScopeJob = {
  job_type?: string | null;
  material_details?: string | null;
  material_type?: string | null;
  quantity?: number | string | null;
  unit?: string | null;
  installer_instructions?: string | null;
};
export type PacketMaterialJob = PacketScopeJob & {
  material_location?: string | null;
};
export type PacketMaterialDetails = {
  lines: string[];
  location: string;
};

const MANUAL_LABOR_PREFIX = "Labor:";
const COMMERCIAL_DETAIL_PATTERN = /^(minimum|sell|commission)\s+\$?\d/i;

export function formatPacketDate(value: string | null) {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${month}/${day}/${year}`;
}

export function safePacketValue(value: string | null | undefined) {
  if (!value) return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.toLowerCase() === "edit") return "";
  return trimmed;
}

export function parseManualLaborInstructionLines(value: string | null | undefined): PacketScopeLine[] {
  return (value || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.toLowerCase().startsWith(MANUAL_LABOR_PREFIX.toLowerCase()))
    .map((line) => {
      const content = line.slice(MANUAL_LABOR_PREFIX.length).trim();
      const [titleRaw, quantityRaw, ...detailParts] = content
        .split("/")
        .map((part) => part.trim());

      return {
        title: safePacketValue(titleRaw) || "Install Labor",
        quantity: safePacketValue(quantityRaw),
        detail: safePacketValue(detailParts.join(" / ")),
      };
    });
}

export function getVisibleInstallerInstructions(value: string | null | undefined) {
  return (value || "")
    .split(/\r?\n/)
    .filter((line) => !line.trim().toLowerCase().startsWith(MANUAL_LABOR_PREFIX.toLowerCase()))
    .join("\n")
    .trim();
}

export function normalizePacketUnit(value: string | null | undefined) {
  const unit = safePacketValue(value).toUpperCase();
  if (!unit) return "";
  return unit === "SYD" ? "SY" : unit;
}

export function formatPacketQuantity(
  quantity: number | string | null | undefined,
  unit: string | null | undefined
) {
  const value = String(quantity ?? "").trim();
  const normalizedUnit = normalizePacketUnit(unit);
  return [value, normalizedUnit].filter(Boolean).join(" ");
}

export function getPacketJobPoInstallerName(po: PacketJobPo | null | undefined) {
  const installer = Array.isArray(po?.installers) ? po?.installers[0] : po?.installers;
  return safePacketValue(installer?.name);
}

export function sortPacketLineItems<T extends PacketLineItem>(lineItems: T[]): T[] {
  return [...lineItems]
    .filter((item) => item.include_in_packet !== false)
    .sort((a, b) => {
      const primaryDiff = Number(b.is_primary) - Number(a.is_primary);
      if (primaryDiff !== 0) return primaryDiff;
      return (a.line_order ?? 0) - (b.line_order ?? 0);
    });
}

export function sortPacketJobPos<T extends PacketJobPo>(rows: T[]): T[] {
  return [...rows]
    .filter((row) => row.include_in_packet !== false)
    .sort((a, b) => {
      const routeA = a.route_order ?? Number.MAX_SAFE_INTEGER;
      const routeB = b.route_order ?? Number.MAX_SAFE_INTEGER;
      if (routeA !== routeB) return routeA - routeB;
      const dateA = safePacketValue(a.schedule_date);
      const dateB = safePacketValue(b.schedule_date);
      if (dateA !== dateB) return dateA.localeCompare(dateB);
      return safePacketValue(a.po_number).localeCompare(safePacketValue(b.po_number));
    });
}

function getUniqueMaterialLocations<T extends PacketLineItem>(
  materialItems: T[],
  fallbackLocation: string | null | undefined
) {
  const locations = new Map<string, string>();

  materialItems.forEach((item) => {
    const location = safePacketValue(item.material_location);
    if (!location) return;
    locations.set(location.toLowerCase(), location);
  });

  const fallback = safePacketValue(fallbackLocation);
  if (fallback && locations.size === 0) {
    locations.set(fallback.toLowerCase(), fallback);
  }

  return Array.from(locations.values()).join(" / ");
}

export function getPacketMaterialDetails<T extends PacketLineItem>(
  job: PacketMaterialJob,
  lineItems: T[],
  jobPoRows: PacketJobPo[] = []
): PacketMaterialDetails {
  const materialItems = sortPacketLineItems(lineItems).filter((item) => !isLaborLineItem(item));
  const poById = new Map(jobPoRows.map((po) => [po.id, po]));

  if (materialItems.length > 0) {
    return {
      lines: materialItems.map((item) => {
        const poNumber = item.job_po_id ? safePacketValue(poById.get(item.job_po_id)?.po_number) : "";
        const product = safePacketValue(item.material_label) || safePacketValue(item.material_type) || "Material";
        const color = safePacketValue(item.color_name);
        const quantity = formatPacketQuantity(item.quantity, item.unit);
        const received = item.received_date ? `Received ${formatPacketDate(item.received_date)}` : "";
        const detail = [color ? `Color ${color}` : "", quantity, received].filter(Boolean).join(" / ");
        const label = poNumber ? `${poNumber}: ${product}` : product;

        return detail ? `${label} - ${detail}` : label;
      }),
      location: getUniqueMaterialLocations(materialItems, job.material_location) || "Not specified",
    };
  }

  const materialSummary = summarizeJobMaterialLines(lineItems, {
    material_type: job.material_type ?? null,
    quantity: job.quantity ?? null,
    unit: job.unit ?? null,
    material_details: job.material_details ?? null,
  });
  const fallbackLine = [
    materialSummary.materialSummary === "--" ? "" : materialSummary.materialSummary,
    materialSummary.quantitySummary === "--" ? "" : materialSummary.quantitySummary,
  ].filter(Boolean).join(" / ");

  return {
    lines: fallbackLine ? [fallbackLine] : ["No material details provided."],
    location: safePacketValue(job.material_location) || "Not specified",
  };
}

function getJobPoTitle(po: PacketJobPo) {
  return safePacketValue(po.po_number) || "PO";
}

function getJobPoDetail(po: PacketJobPo) {
  const poType = safePacketValue(po.po_type);
  const scheduled = po.schedule_date ? `Scheduled ${formatPacketDate(po.schedule_date)}` : "";
  const installerName = getPacketJobPoInstallerName(po);
  const installer = installerName ? `Installer ${installerName}` : "";
  const notes = safePacketValue(po.notes);

  return [poType, scheduled, installer, notes].filter(Boolean).join(" / ");
}

function formatLineItemScopeLine(item: PacketLineItem): PacketScopeLine {
  const materialType = safePacketValue(item.material_type);
  const materialLabel = safePacketValue(item.material_label);
  const title = materialLabel || materialType || "Line item";
  const quantity = formatPacketQuantity(item.quantity, item.unit);
  const installerDetail = safePacketValue(item.line_details)
    .split("/")
    .map((part) => part.trim())
    .filter((part) => part && !COMMERCIAL_DETAIL_PATTERN.test(part) && part.toLowerCase() !== "needs sales review")
    .join(" / ");
  const detail =
    installerDetail ||
    (safePacketValue(item.line_scope) === "Labor" ? "" : safePacketValue(item.line_scope));

  return {
    title,
    quantity,
    detail,
  };
}

export function formatPacketScopeLines<Line extends PacketLineItem, Po extends PacketJobPo>(
  job: PacketScopeJob,
  lineItems: Line[],
  jobPoRows: Po[] = []
) {
  const manualLaborLines = parseManualLaborInstructionLines(job.installer_instructions);
  const packetItems = sortPacketLineItems(lineItems);
  const scopeItems = packetItems.filter(isLaborLineItem);

  if (scopeItems.length > 0) {
    const sortedPoRows = sortPacketJobPos(jobPoRows);
    const poById = new Map(sortedPoRows.map((po) => [po.id, po]));

    if (sortedPoRows.length > 0) {
      const linesByPoId = new Map<string, Line[]>();
      const unassignedLines: Line[] = [];

      scopeItems.forEach((item) => {
        if (item.job_po_id && poById.has(item.job_po_id)) {
          const current = linesByPoId.get(item.job_po_id) ?? [];
          current.push(item);
          linesByPoId.set(item.job_po_id, current);
          return;
        }

        unassignedLines.push(item);
      });

      const groupedLines: PacketScopeLine[] = [];

      sortedPoRows.forEach((po) => {
        const poLines = linesByPoId.get(po.id) ?? [];
        if (poLines.length === 0 && !safePacketValue(po.notes)) return;

        groupedLines.push({
          title: getJobPoTitle(po),
          quantity: "",
          detail: getJobPoDetail(po),
          isGroupHeader: true,
        });

        if (poLines.length === 0) {
          groupedLines.push({
            title: "No line items attached",
            quantity: "",
            detail: "",
          });
          return;
        }

        groupedLines.push(...poLines.map(formatLineItemScopeLine));
      });

      if (unassignedLines.length > 0) {
        groupedLines.push({
          title: "Unassigned PO",
          quantity: "",
          detail: "These lines are not linked to a job PO yet.",
          isGroupHeader: true,
        });
        groupedLines.push(...unassignedLines.map(formatLineItemScopeLine));
      }

      return [...groupedLines, ...manualLaborLines];
    }

    return [...scopeItems.map(formatLineItemScopeLine), ...manualLaborLines];
  }

  if (packetItems.length > 0) {
    return manualLaborLines.length > 0
      ? manualLaborLines
      : [
          {
            title: "No labor scope entered",
            quantity: "",
            detail: "Material is listed below.",
          },
        ];
  }

  return [
    {
      title: safePacketValue(job.material_type) || "Job scope",
      quantity: formatPacketQuantity(job.quantity, job.unit),
      detail:
        safePacketValue(stripMaterialTotalTags(job.material_details)) ||
        safePacketValue(job.job_type) ||
        "",
    },
    ...manualLaborLines,
  ];
}
