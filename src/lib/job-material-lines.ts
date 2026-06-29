import { cleanDisplayValue } from "@/lib/job-workflow";

export type JobMaterialLineLike = {
  id?: string | null;
  line_order?: number | null;
  material_type?: string | null;
  material_label?: string | null;
  quantity?: number | string | null;
  unit?: string | null;
  line_scope?: string | null;
  line_details?: string | null;
  include_in_packet?: boolean | null;
  is_primary?: boolean | null;
};

type MaterialSummaryFallback = {
  material_type?: string | null;
  quantity?: number | string | null;
  unit?: string | null;
  material_details?: string | null;
};

export type JobMaterialLineSummary = {
  materialType: string | null;
  materialSummary: string;
  quantity: number | null;
  unit: string | null;
  quantitySummary: string;
  materialDetails: string | null;
  displayLines: string[];
};

function parseNumericValue(value: number | string | null | undefined) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return 0;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function normalizeMaterialUnit(value: string | null | undefined) {
  const normalized = cleanDisplayValue(value).toUpperCase();
  if (normalized === "SY") return "SYD";
  if (normalized === "SQFT" || normalized === "SQUARE FEET") return "SF";
  if (normalized === "SQYD" || normalized === "SQUARE YARDS") return "SYD";
  if (normalized === "LINEAR FEET") return "LF";
  if (normalized === "EACH") return "EA";
  if (normalized === "MILE" || normalized === "MILES") return "MI";
  if (normalized === "HOUR" || normalized === "HOURS") return "HR";
  if (normalized === "SYD" || normalized === "SF" || normalized === "LF" || normalized === "EA" || normalized === "MI" || normalized === "HR") return normalized;
  return "";
}

export function formatNormalizedMaterialUnit(value: string | null | undefined) {
  const normalized = normalizeMaterialUnit(value);
  return normalized === "SYD" ? "SY" : normalized;
}

export function getDefaultUnitForMaterial(value: string | null | undefined) {
  const normalized = cleanDisplayValue(value).toLowerCase();
  if (!normalized) return "SF";
  if (normalized.includes("carpet") || normalized.includes("sheet vinyl")) return "SYD";
  if (
    normalized.includes("base") ||
    normalized.includes("cove") ||
    normalized.includes("transition") ||
    normalized.includes("stair nose")
  ) {
    return "LF";
  }
  return "SF";
}

export function getMaterialLineLabel(item: JobMaterialLineLike) {
  return cleanDisplayValue(item.material_label) || cleanDisplayValue(item.material_type);
}

export function isLaborLineItem(item: JobMaterialLineLike) {
  const materialType = cleanDisplayValue(item.material_type).toLowerCase();
  const lineScope = cleanDisplayValue(item.line_scope).toLowerCase();
  const label = cleanDisplayValue(item.material_label).toLowerCase();
  const details = cleanDisplayValue(item.line_details).toLowerCase();
  const laborScopes = new Set([
    "labor",
    "install",
    "rip & haul",
    "rip and haul",
    "furniture",
    "access",
    "prep",
    "add-on",
    "repair",
    "service",
    "travel",
    "custom",
  ]);
  const text = [lineScope, label, details].filter(Boolean).join(" ");

  return (
    materialType === "labor" ||
    materialType === "install labor" ||
    laborScopes.has(lineScope) ||
    /\b(install|labor|rip|haul|remove|demo|furniture|floor prep|skim|level|stairs?|tread|baseboard|shoe|trim|quarter|qtr|rounds?|toilet|appliance|restretch|repair|service|travel|custom)\b/.test(
      text
    )
  );
}

export function formatMaterialLineQuantity(
  quantity: number | string | null | undefined,
  unit: string | null | undefined
) {
  const numeric = parseNumericValue(quantity);
  if (!numeric) return "";

  const rounded =
    Math.abs(numeric - Math.round(numeric)) < 0.005
      ? String(Math.round(numeric))
      : numeric.toFixed(2).replace(/\.00$/, "");
  const normalizedUnit = formatNormalizedMaterialUnit(unit);
  return [rounded, normalizedUnit].filter(Boolean).join(" ").trim();
}

function buildDisplayLine(item: JobMaterialLineLike) {
  const label = getMaterialLineLabel(item);
  const quantity = formatMaterialLineQuantity(item.quantity, item.unit);
  const scope = cleanDisplayValue(item.line_scope);
  const details = cleanDisplayValue(item.line_details);

  return [label, quantity, scope, details].filter(Boolean).join(" / ");
}

function getMeaningfulLineItems(items: JobMaterialLineLike[]) {
  return items
    .filter((item) => !isLaborLineItem(item))
    .map((item) => ({
      ...item,
      material_type: cleanDisplayValue(item.material_type) || null,
      material_label: cleanDisplayValue(item.material_label) || null,
      line_scope: cleanDisplayValue(item.line_scope) || null,
      line_details: cleanDisplayValue(item.line_details) || null,
      unit: normalizeMaterialUnit(item.unit) || null,
    }))
    .filter((item) => {
      return Boolean(
        item.material_type ||
          item.material_label ||
          item.line_scope ||
          item.line_details ||
          parseNumericValue(item.quantity) > 0
      );
    })
    .sort((left, right) => {
      const leftOrder = left.line_order ?? Number.MAX_SAFE_INTEGER;
      const rightOrder = right.line_order ?? Number.MAX_SAFE_INTEGER;
      if (leftOrder !== rightOrder) return leftOrder - rightOrder;
      if (left.is_primary !== right.is_primary) return left.is_primary ? -1 : 1;
      return String(left.id || "").localeCompare(String(right.id || ""));
    });
}

export function summarizeJobMaterialLines(
  items: JobMaterialLineLike[],
  fallback?: MaterialSummaryFallback
): JobMaterialLineSummary {
  const normalizedItems = getMeaningfulLineItems(items);

  if (normalizedItems.length === 0) {
    return {
      materialType: cleanDisplayValue(fallback?.material_type) || null,
      materialSummary: cleanDisplayValue(fallback?.material_type) || "--",
      quantity:
        parseNumericValue(fallback?.quantity) > 0 ? parseNumericValue(fallback?.quantity) : null,
      unit: normalizeMaterialUnit(fallback?.unit) || null,
      quantitySummary: formatMaterialLineQuantity(fallback?.quantity, fallback?.unit) || "--",
      materialDetails: cleanDisplayValue(fallback?.material_details) || null,
      displayLines: cleanDisplayValue(fallback?.material_details)
        ? [cleanDisplayValue(fallback?.material_details)]
        : [],
    };
  }

  const labels = Array.from(
    new Set(normalizedItems.map((item) => getMaterialLineLabel(item)).filter(Boolean))
  );

  const primaryLine =
    normalizedItems.find((item) => item.is_primary) ??
    normalizedItems.find((item) => Boolean(getMaterialLineLabel(item))) ??
    normalizedItems[0];

  const materialSummary =
    labels.length === 0
      ? "--"
      : labels.length === 1
        ? labels[0]
        : labels.length <= 3
          ? labels.join(" / ")
          : `${labels.slice(0, 2).join(" / ")} +${labels.length - 2} more`;

  const quantityLabels = Array.from(
    new Set(
      normalizedItems
        .map((item) => formatMaterialLineQuantity(item.quantity, item.unit))
        .filter(Boolean)
    )
  );

  const quantitySummary =
    quantityLabels.length === 0
      ? "--"
      : quantityLabels.length === 1
        ? quantityLabels[0]
        : quantityLabels.length <= 3
          ? quantityLabels.join(" + ")
          : `${quantityLabels.slice(0, 2).join(" + ")} +${quantityLabels.length - 2} more`;

  const displayLines = normalizedItems.map(buildDisplayLine).filter(Boolean);

  return {
    materialType: labels.length <= 1 ? labels[0] || null : "Mixed",
    materialSummary,
    quantity: parseNumericValue(primaryLine.quantity) > 0 ? parseNumericValue(primaryLine.quantity) : null,
    unit: normalizeMaterialUnit(primaryLine.unit) || null,
    quantitySummary,
    materialDetails: displayLines.join("; ") || null,
    displayLines,
  };
}
