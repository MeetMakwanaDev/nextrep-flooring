import { INSTALLER_PAY_STARTER_RATES, type InstallerPayStarterRate } from "@/lib/installer-pay";

export const RATE_BOOK_LINE_GROUPS = [
  "Install",
  "Access",
  "Add-On",
  "Admin",
  "Custom",
  "Furniture",
  "Minimum",
  "Prep",
  "Repair",
  "Rip & Haul",
  "Travel",
] as const;

export type RateBookLineGroup = (typeof RATE_BOOK_LINE_GROUPS)[number];

export type RateBookLineCatalogItem = InstallerPayStarterRate & {
  group: RateBookLineGroup;
  salesMaterialType: string;
  jobMaterialType: string;
  quoteUnit: "SF" | "SY" | "LF" | "EA" | "LS";
};

const GROUP_BY_KEY: Record<string, RateBookLineGroup> = {
  "lam-install": "Install",
  measure: "Admin",
  "restretch-warranty": "Repair",
  "restretch-out-warranty": "Repair",
  "pattern-addon": "Add-On",
  "toilet-rr": "Access",
  "wool-cpt-install": "Install",
  "rhaul-cpt-pad": "Rip & Haul",
  "baseboard-rr": "Access",
  "quarter-round-rr": "Access",
  "travel-extended": "Travel",
  "rhaul-hwd-nail": "Rip & Haul",
  "door-trim": "Access",
  "rhaul-cpt-pad-glue": "Rip & Haul",
  "large-format-tile-addon": "Add-On",
  "rhaul-floating-floor": "Rip & Haul",
  "rhaul-sheet-vinyl-conc": "Rip & Haul",
  "vinyl-cpt-base-install": "Install",
  "bed-rr": "Furniture",
  "rhaul-sheet-vinyl-wood": "Rip & Haul",
  "rhaul-cpt-pad-hsf": "Rip & Haul",
  "custom-work": "Custom",
  "cpt-tile-install": "Install",
  "min-lam": "Minimum",
  "min-prefin-hwd": "Minimum",
  "min-restretch": "Minimum",
  "min-sheet-vinyl": "Minimum",
  "min-lvp-click": "Minimum",
  "min-lvp-glue": "Minimum",
  "min-wood-click": "Minimum",
  "rhaul-adhered-hsf": "Rip & Haul",
  "rhaul-floating-hsf": "Rip & Haul",
  "cpt-install": "Install",
  "cpt-glue-install": "Install",
  "basic-steps": "Install",
  "cap-a-tread": "Install",
  "skim-coat": "Prep",
  "cer-install": "Install",
  "furn-move-room": "Furniture",
  "backer-board": "Prep",
  backsplash: "Install",
  "furn-move-area": "Furniture",
  "plywood-underlayment": "Prep",
  "runner-stair": "Install",
  "hwd-nail-install": "Install",
  "hwd-glue-install": "Install",
  "subfloor-heavy-prep": "Prep",
  "subfloor-custom-prep": "Prep",
  "wood-click-small": "Install",
  "vinyl-tile-glue-install": "Install",
  "lvp-glue-install": "Install",
  "wood-click-mid": "Install",
  "lvp-click-install": "Install",
  "appliance-rr": "Access",
  "wood-click-large": "Install",
  "sheet-vinyl-install": "Install",
  inspection: "Admin",
  "outlet-cutout": "Access",
};

const JOB_MATERIAL_TYPE_BY_KEY: Record<string, string> = {
  "lam-install": "LAM",
  "wool-cpt-install": "Carpet",
  "rhaul-cpt-pad": "Carpet",
  "rhaul-cpt-pad-glue": "Carpet",
  "rhaul-cpt-pad-hsf": "Carpet",
  "cpt-tile-install": "Carpet",
  "cpt-install": "Carpet",
  "cpt-glue-install": "Carpet",
  "hwd-nail-install": "HWD",
  "hwd-glue-install": "HWD",
  "rhaul-hwd-nail": "HWD",
  "wood-click-small": "HWD",
  "wood-click-mid": "HWD",
  "wood-click-large": "HWD",
  "min-prefin-hwd": "HWD",
  "min-wood-click": "HWD",
  "lvp-click-install": "LVP (Click)",
  "min-lvp-click": "LVP (Click)",
  "lvp-glue-install": "LVP (GD)",
  "min-lvp-glue": "LVP (GD)",
  "vinyl-tile-glue-install": "LVP (GD)",
  "cer-install": "CER",
  backsplash: "CER",
  "large-format-tile-addon": "CER",
  "sheet-vinyl-install": "Sheet Vinyl",
  "rhaul-sheet-vinyl-conc": "Sheet Vinyl",
  "rhaul-sheet-vinyl-wood": "Sheet Vinyl",
  "min-sheet-vinyl": "Sheet Vinyl",
  "vinyl-cpt-base-install": "Wall Base",
  "baseboard-rr": "Wall Base",
};

const SALES_MATERIAL_BY_JOB_TYPE: Record<string, string> = {
  HWD: "Hardwood",
  LAM: "Laminate",
  "LVP (GD)": "LVP Glue Down",
  "LVP (Click)": "LVP Click",
  CER: "Ceramic",
  "Sheet Vinyl": "Sheet Vinyl",
  "Wall Base": "Wall Base",
  "Rubber Base": "Wall Base",
  Carpet: "Carpet",
};

function normalizeQuoteUnit(unit: string): RateBookLineCatalogItem["quoteUnit"] {
  if (unit === "SYD" || unit === "SY") return "SY";
  if (unit === "SF" || unit === "LF" || unit === "EA") return unit;
  return "LS";
}

export const RATE_BOOK_LINE_ITEM_CATALOG: RateBookLineCatalogItem[] = INSTALLER_PAY_STARTER_RATES.map((rate) => {
  const jobMaterialType = JOB_MATERIAL_TYPE_BY_KEY[rate.materialKey] ?? "Other";

  return {
    ...rate,
    group: GROUP_BY_KEY[rate.materialKey] ?? "Custom",
    jobMaterialType,
    salesMaterialType: SALES_MATERIAL_BY_JOB_TYPE[jobMaterialType] ?? "Other",
    quoteUnit: normalizeQuoteUnit(rate.unit),
  };
});

export function getRateBookLineCatalogItem(materialKey: string) {
  return RATE_BOOK_LINE_ITEM_CATALOG.find((item) => item.materialKey === materialKey) ?? null;
}
