import { isLaborLineItem, normalizeMaterialUnit } from "@/lib/job-material-lines";
import { cleanDisplayValue } from "@/lib/job-workflow";

export const MANUAL_LABOR_PREFIX = "Labor:";

export type EditableMaterialLine = {
  id: string;
  jobPoId: string | null;
  materialCatalogId: string | null;
  materialType: string;
  materialLabel: string;
  colorName: string;
  materialLocation: string;
  receivedDate: string;
  quantity: string;
  unit: string;
  lineScope: string;
  lineDetails: string;
  includeInPacket: boolean;
  isPrimary: boolean;
};

export function buildEditableMaterialLine(
  value?: Partial<EditableMaterialLine>
): EditableMaterialLine {
  return {
    id: value?.id || `line-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    jobPoId: value?.jobPoId ?? null,
    materialCatalogId: value?.materialCatalogId ?? null,
    materialType: value?.materialType || "",
    materialLabel: value?.materialLabel || "",
    colorName: value?.colorName || "",
    materialLocation: value?.materialLocation || "",
    receivedDate: value?.receivedDate || "",
    quantity: value?.quantity || "",
    unit: normalizeMaterialUnit(value?.unit) || "SF",
    lineScope: value?.lineScope || "",
    lineDetails: value?.lineDetails || "",
    includeInPacket: value?.includeInPacket ?? true,
    isPrimary: value?.isPrimary ?? false,
  };
}

export function hasEditableMaterialContent(item: EditableMaterialLine) {
  return Boolean(
    cleanDisplayValue(item.materialType) ||
      cleanDisplayValue(item.materialLabel) ||
      cleanDisplayValue(item.colorName) ||
      cleanDisplayValue(item.materialLocation) ||
      cleanDisplayValue(item.receivedDate) ||
      cleanDisplayValue(item.quantity) ||
      cleanDisplayValue(item.lineScope) ||
      cleanDisplayValue(item.lineDetails)
  );
}

export function parseManualLaborLines(value: string | null | undefined) {
  return (value || "")
    .split(/\r?\n/)
    .map((line, index) => ({ line: line.trim(), index }))
    .filter(({ line }) => line.toLowerCase().startsWith(MANUAL_LABOR_PREFIX.toLowerCase()))
    .map(({ line, index }) => {
      const content = line.slice(MANUAL_LABOR_PREFIX.length).trim();
      const [titleRaw, quantityRaw, ...detailParts] = content
        .split("/")
        .map((part) => part.trim());

      return {
        id: `manual-labor-${index}`,
        title: cleanDisplayValue(titleRaw) || "Install Labor",
        quantity: cleanDisplayValue(quantityRaw) || "Quantity not set",
        detail: cleanDisplayValue(detailParts.join(" / ")) || "",
        editTarget: "instructions" as const,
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

export function isLaborEditableLine(item: EditableMaterialLine) {
  return isLaborLineItem({
    material_type: item.materialType,
    material_label: item.materialLabel,
    line_scope: item.lineScope,
  });
}

function normalizeMaterialCatalogKeyPart(value: string | null | undefined) {
  return cleanDisplayValue(value).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function buildMaterialCatalogKey(values: {
  materialType?: string | null;
  productName?: string | null;
  colorName?: string | null;
}) {
  return [
    normalizeMaterialCatalogKeyPart(values.materialType),
    normalizeMaterialCatalogKeyPart(values.productName),
    normalizeMaterialCatalogKeyPart(values.colorName),
  ]
    .filter(Boolean)
    .join("|");
}
