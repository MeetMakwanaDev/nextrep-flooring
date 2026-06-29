import { cleanDisplayValue } from "@/lib/job-workflow";

export const SERVICE_PO_MATERIAL = "Service";
export const GENERAL_PO_MATERIAL = "General";
export const PADDING_PO_MATERIAL = "Padding";

const GENERIC_IMPORTED_PO_MATERIALS = new Set([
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
  "supply",
  "dep",
  "deposit",
  "floor prep",
  "floorprep",
  "freight",
  "frt",
  "lday",
  "lost day",
  "mat",
  "prep",
  "trv",
  "travel",
]);

const MATERIAL_SUFFIXES: Record<string, string> = {
  carpet: "CPT",
  hwd: "HWD",
  hardwood: "HWD",
  lam: "LAM",
  laminate: "LAM",
  "lvp (gd)": "LVPGD",
  "lvp glue down": "LVPGD",
  "lvp glue-down": "LVPGD",
  "lvp (click)": "LVPCL",
  "lvp click": "LVPCL",
  cer: "CER",
  ceramic: "CER",
  tile: "CER",
  "sheet vinyl": "SV",
  "wall base": "WB",
  "rubber base": "WB",
  padding: "P",
  pad: "P",
  service: "S",
  general: "GEN",
};

export function normalizeLaborPoMaterial(value: string | null | undefined) {
  const cleaned = cleanDisplayValue(value);
  const normalized = cleaned.toLowerCase();

  if (!normalized) return GENERAL_PO_MATERIAL;
  if (normalized === "labor" || normalized === "install labor") return GENERAL_PO_MATERIAL;
  if (normalized === "service" || normalized.startsWith("service po") || normalized.startsWith("service for")) {
    return SERVICE_PO_MATERIAL;
  }
  if (normalized.includes("pad") && !normalized.includes("ipad") && !hasRemovalPoSignal([normalized])) {
    return PADDING_PO_MATERIAL;
  }
  if (normalized.includes("carpet")) return "Carpet";
  if (normalized.includes("hardwood") || normalized === "hwd") return "HWD";
  if (normalized.includes("laminate") || normalized === "lam") return "LAM";
  if (normalized.includes("glue") || normalized.includes("gd")) return "LVP (GD)";
  if (normalized.includes("click")) return "LVP (Click)";
  if (normalized.includes("ceramic") || normalized.includes("tile") || normalized === "cer") return "CER";
  if (normalized.includes("sheet")) return "Sheet Vinyl";
  if (normalized.includes("wall") || normalized.includes("rubber base")) return "Wall Base";

  return cleaned;
}

export function isGenericImportedPoMaterial(value: string | null | undefined) {
  const normalized = cleanDisplayValue(value).toLowerCase();
  if (!normalized) return false;
  if (GENERIC_IMPORTED_PO_MATERIALS.has(normalized)) return true;
  return /^(additional|additonal|deposit|dep|floor\s*prep|floorprep|freight|frt|lost\s*day|lday|mat|material|mixed|misc|prep|travel|trv)\b/.test(normalized);
}

function hasCustomServiceSignal(text: string) {
  return (
    /\b(weave|patch|change\s*out|replace|repair|scratch|scratching|touch[-\s]*up|restretch|callback|call\s*back|return trip|warranty)\b/.test(text) ||
    /\bbed\s+was\s+removed\b/.test(text)
  );
}

export function isExplicitServicePoLine(line: JobPoLineSource) {
  const scope = cleanDisplayValue(line.line_scope).toLowerCase();
  const label = cleanDisplayValue(line.material_label).toLowerCase();
  const details = cleanDisplayValue(line.line_details).toLowerCase();
  const materialType = cleanDisplayValue(line.material_type).toLowerCase();
  const text = [label, details].filter(Boolean).join(" ");
  const serviceScoped = scope === "service" || materialType === "service";

  if (scope === "activity") return true;
  if (label.startsWith("service po") || label.startsWith("service for")) return true;
  if (!serviceScoped) return false;
  if (/\b(additional labor|travel fee|freight|delivery|material only|supply risers?|supply risers?)\b/.test(text)) return false;
  if (/\bcustom labor\b/.test(text) && hasCustomServiceSignal(text)) return true;
  if (/\b(repair|callback|call\s*back|touch[-\s]*up|restretch|warranty|courtesy|return trip|change\s*out|scratch|scratching)\b/.test(text)) {
    return true;
  }
  return /\b(service)\b/.test(text);
}

export function getLaborPoSuffix(material: string | null | undefined) {
  const normalized = normalizeLaborPoMaterial(material);
  return (
    MATERIAL_SUFFIXES[normalized.toLowerCase()] ??
    (normalized.replace(/[^a-z0-9]+/gi, "").slice(0, 6).toUpperCase() || "GEN")
  );
}

export function formatLaborPoNumber(jobNumber: number | string | null | undefined, material: string | null | undefined) {
  const base = cleanDisplayValue(String(jobNumber ?? "")) || "JOB";
  return `${base}-${getLaborPoSuffix(material)}`;
}

export function getLaborPoMaterialLabel(material: string | null | undefined) {
  const normalized = normalizeLaborPoMaterial(material);

  if (normalized === GENERAL_PO_MATERIAL) return "General Labor";
  if (normalized === PADDING_PO_MATERIAL) return "Padding";
  return normalized;
}

export function getLaborPoType(material: string | null | undefined) {
  const normalized = normalizeLaborPoMaterial(material);
  if (normalized === SERVICE_PO_MATERIAL) return "service";
  if (normalized === PADDING_PO_MATERIAL) return "padding";
  if (normalized === GENERAL_PO_MATERIAL) return "general";
  return "install";
}

export type JobPoLineSource = {
  material_type?: string | null;
  material_label?: string | null;
  line_scope?: string | null;
  line_details?: string | null;
};

export type JobPoRowSource = {
  po_number?: string | null;
  po_type?: string | null;
  material_type?: string | null;
  material_label?: string | null;
};

export function isServicePoLike(po: JobPoRowSource | null | undefined) {
  const poNumber = cleanDisplayValue(po?.po_number).toUpperCase();
  const poType = cleanDisplayValue(po?.po_type).toLowerCase();
  const materialType = normalizeLaborPoMaterial(po?.material_type);
  const materialLabel = normalizeLaborPoMaterial(po?.material_label);

  return (
    poType === "service" ||
    materialType === SERVICE_PO_MATERIAL ||
    materialLabel === SERVICE_PO_MATERIAL ||
    poNumber.endsWith("-S")
  );
}

export function isPaddingPoLike(po: JobPoRowSource | null | undefined) {
  const poNumber = cleanDisplayValue(po?.po_number).toUpperCase();
  const poType = cleanDisplayValue(po?.po_type).toLowerCase();
  const materialType = normalizeLaborPoMaterial(po?.material_type);
  const materialLabel = normalizeLaborPoMaterial(po?.material_label);

  return (
    poType === "padding" ||
    materialType === PADDING_PO_MATERIAL ||
    materialLabel === PADDING_PO_MATERIAL ||
    poNumber.endsWith("-P")
  );
}

export type JobPoCandidate = {
  material: string;
  label: string;
  poNumber: string;
  poType: string;
};

function buildLineSignalText(values: Array<string | null | undefined>) {
  return values.map((value) => cleanDisplayValue(value)).filter(Boolean).join(" ").toLowerCase();
}

export function hasRemovalPoSignal(values: Array<string | null | undefined>) {
  const text = buildLineSignalText(values);
  if (!text) return false;
  return /\b(rip|haul|remove|removal|demo|demolition|tear\s*out|tearout)\b/.test(text);
}

function isSpecificInstallMaterial(material: string | null | undefined) {
  const normalized = normalizeLaborPoMaterial(material).toLowerCase();
  return !["", "general", "service", "mixed", "other"].includes(normalized) && !isGenericImportedPoMaterial(material);
}

function isLikelyProductOrColorValue(material: string | null | undefined) {
  const normalized = cleanDisplayValue(material).toLowerCase();
  const normalizedMaterial = normalizeLaborPoMaterial(material).toLowerCase();
  if (!normalized) return false;
  if (
    [
      "carpet",
      "hwd",
      "lam",
      "lvp (gd)",
      "lvp (click)",
      "cer",
      "sheet vinyl",
      "wall base",
      "padding",
    ].includes(normalizedMaterial)
  ) {
    return false;
  }
  if (isGenericImportedPoMaterial(normalized)) return false;

  return (
    /\b(resort|traditions?|collection|series|oak|maple|walnut|gray|grey|dovetail|honey|prefinished|waterproof|coastal)\b/.test(
      normalized
    ) || /[-/]/.test(normalized)
  );
}

function hasAccessoryPoSignal(values: Array<string | null | undefined>) {
  const text = buildLineSignalText(values);
  if (!text) return false;
  return /\b(base|baseboard|shoe|shoemold|shoe\s*mold|molding|trim|quarter\s*round|transition|threshold)\b/.test(text);
}

function hasLaborPoSignal(values: Array<string | null | undefined>) {
  const text = buildLineSignalText(values);
  if (!text) return false;
  return /\b(access|add[-\s]*on|admin|custom|furniture|install|labor|minimum|prep|repair|rip|haul|service|travel)\b/.test(text);
}

function isKnownInstallPoMaterial(value: string | null | undefined) {
  return [
    "carpet",
    "hwd",
    "lam",
    "lvp (gd)",
    "lvp (click)",
    "cer",
    "sheet vinyl",
    "wall base",
  ].includes(normalizeLaborPoMaterial(value).toLowerCase());
}

export function getLaborPoMaterialForLine(
  line: JobPoLineSource,
  fallbackMaterial: string | null | undefined
) {
  const label = cleanDisplayValue(line.material_label);
  const materialType = cleanDisplayValue(line.material_type);
  const fallback = isGenericImportedPoMaterial(fallbackMaterial)
    ? GENERAL_PO_MATERIAL
    : normalizeLaborPoMaterial(fallbackMaterial);

  if (isExplicitServicePoLine(line)) {
    return SERVICE_PO_MATERIAL;
  }

  if (
    hasRemovalPoSignal([label, line.line_scope, line.line_details]) &&
    isSpecificInstallMaterial(fallback)
  ) {
    return fallback;
  }

  if (normalizeLaborPoMaterial(materialType) === "Wall Base") {
    return "Wall Base";
  }

  if (
    isKnownInstallPoMaterial(label) &&
    hasLaborPoSignal([label, line.line_scope, line.line_details])
  ) {
    return normalizeLaborPoMaterial(label);
  }

  if (
    materialType &&
    !["labor", "install labor", "general", "other", "mixed", "base"].includes(materialType.toLowerCase()) &&
    !isGenericImportedPoMaterial(materialType)
  ) {
    if (isLikelyProductOrColorValue(materialType) && isSpecificInstallMaterial(fallback)) {
      return fallback;
    }
    return normalizeLaborPoMaterial(materialType);
  }

  if (
    hasLaborPoSignal([line.line_scope]) &&
    isSpecificInstallMaterial(fallback)
  ) {
    return fallback;
  }

  if (
    hasAccessoryPoSignal([materialType, label, line.line_scope, line.line_details]) &&
    isSpecificInstallMaterial(fallback)
  ) {
    return fallback;
  }

  if (hasPaddingPoSignal([materialType, label, line.line_scope, line.line_details])) {
    return PADDING_PO_MATERIAL;
  }

  return fallback;
}

export function buildJobPoCandidates(
  jobNumber: number | string | null | undefined,
  fallbackMaterial: string | null | undefined,
  lines: JobPoLineSource[] = []
) {
  const candidates = new Map<string, JobPoCandidate>();

  function add(materialValue: string | null | undefined) {
    const material = normalizeLaborPoMaterial(materialValue || fallbackMaterial);
    const key = material.toLowerCase();
    if (candidates.has(key)) return;

    candidates.set(key, {
      material,
      label: getLaborPoMaterialLabel(material),
      poNumber: formatLaborPoNumber(jobNumber, material),
      poType: getLaborPoType(material),
    });
  }

  if (lines.length === 0) {
    add(fallbackMaterial);
  }

  lines.forEach((line) => add(getLaborPoMaterialForLine(line, fallbackMaterial)));

  if (candidates.size === 0) {
    add(fallbackMaterial);
  }

  return Array.from(candidates.values());
}

export function hasPaddingPoSignal(values: Array<string | null | undefined>) {
  const text = buildLineSignalText(values);
  if (!text) return false;
  if (hasRemovalPoSignal(values)) return false;
  if (/\b(glue|glue-down|gluedown)\b/.test(text)) return false;
  if (/\b(no|not|without)\s+(pad|padding)\b/.test(text)) return false;
  if (/\b(pad|padding)\s+(not required|not needed|not applicable)\b/.test(text)) return false;
  return /\b(tack|pad|padding)\b/.test(text);
}
