import { cleanDisplayValue } from "@/lib/job-workflow";

export const INSTALLER_PAY_STATUS = {
  DRAFT: "draft",
  READY: "ready",
  APPROVED: "approved",
  EXPORTED: "exported",
} as const;

export type InstallerPayStatusValue =
  (typeof INSTALLER_PAY_STATUS)[keyof typeof INSTALLER_PAY_STATUS];

export const INSTALLER_PAY_STATUS_SELECT =
  "id, job_id, installer_id, work_date, status, estimated_pay, approved_pay, review_notes, approved_at, exported_at, created_at, updated_at";

export const INSTALLER_PAY_STATUS_WITH_LINES_SELECT =
  "id, job_id, installer_id, work_date, status, estimated_pay, approved_pay, review_notes, pay_line_notes, pay_line_snapshot, approved_at, exported_at, created_at, updated_at";

export const INSTALLER_PAY_RATE_SELECT =
  "id, material_key, material_label, unit, rate_amount, is_active, sort_order, notes, created_at, updated_at";

export function isMissingInstallerPayLineColumns(error: { message?: string | null; details?: string | null } | null) {
  const text = `${error?.message ?? ""} ${error?.details ?? ""}`.toLowerCase();
  return text.includes("pay_line_notes") || text.includes("pay_line_snapshot");
}

export function stripInstallerPayLineColumns<T extends Record<string, unknown>>(payload: T) {
  const basePayload = { ...payload };
  delete basePayload.pay_line_notes;
  delete basePayload.pay_line_snapshot;
  return basePayload;
}

export type InstallerPayStarterRate = {
  materialKey: string;
  materialLabel: string;
  unit: string;
  rateAmount: number;
  sortOrder: number;
  notes: string;
  aliases: string[];
};

export const INSTALLER_PAY_STARTER_RATES: InstallerPayStarterRate[] = [
  {
    materialKey: "lam-install",
    materialLabel: "Laminate Install",
    unit: "SF",
    rateAmount: 1.1,
    sortOrder: 10,
    notes: "Starter line item; set office-approved payout.",
    aliases: ["laminate install", "lam install"],
  },
  {
    materialKey: "measure",
    materialLabel: "Measurement",
    unit: "EA",
    rateAmount: 25,
    sortOrder: 20,
    notes: "Measurement payout when assigned.",
    aliases: ["measurement", "measure"],
  },
  {
    materialKey: "restretch-warranty",
    materialLabel: "Restretch - Warranty",
    unit: "SYD",
    rateAmount: 0.4,
    sortOrder: 30,
    notes: "Warranty restretch review line.",
    aliases: ["warranty restretch", "restretch warranty", "rstrch warranty"],
  },
  {
    materialKey: "restretch-out-warranty",
    materialLabel: "Restretch - Out of Warranty",
    unit: "SYD",
    rateAmount: 0.4,
    sortOrder: 40,
    notes: "Out-of-warranty restretch review line.",
    aliases: ["out of warranty restretch", "restretch out of warranty", "rstrch out warranty"],
  },
  {
    materialKey: "pattern-addon",
    materialLabel: "Herringbone / Pattern Add-On",
    unit: "SF",
    rateAmount: 0.25,
    sortOrder: 50,
    notes: "Use for herringbone, chevron, or specialty pattern add-ons.",
    aliases: ["herringbone", "chevron", "pattern add on", "multi width pattern"],
  },
  {
    materialKey: "toilet-rr",
    materialLabel: "Toilet R/R",
    unit: "EA",
    rateAmount: 50,
    sortOrder: 60,
    notes: "Remove and reset toilet.",
    aliases: ["toilet", "toilet rr", "toilet remove replace"],
  },
  {
    materialKey: "wool-cpt-install",
    materialLabel: "Wool Carpet Install",
    unit: "SYD",
    rateAmount: 4.75,
    sortOrder: 70,
    notes: "Dedicated wool carpet install payout.",
    aliases: ["wool carpet", "wool cpt", "wool install"],
  },
  {
    materialKey: "rhaul-cpt-pad",
    materialLabel: "Rip & Haul Carpet/Pad",
    unit: "SF",
    rateAmount: 0.11,
    sortOrder: 80,
    notes: "Carpet and pad removal.",
    aliases: ["rip haul carpet pad", "remove haul carpet pad", "r h carpet pad", "carpet pad removal"],
  },
  {
    materialKey: "baseboard-rr",
    materialLabel: "Baseboard R/R",
    unit: "LF",
    rateAmount: 1.2,
    sortOrder: 90,
    notes: "Baseboard remove and reset/install.",
    aliases: [
      "baseboard",
      "baseboard rr",
      "base board",
      "remove install baseboard",
      "shoe molding",
      "shoe moulding",
    ],
  },
  {
    materialKey: "quarter-round-rr",
    materialLabel: "R&R Quarter Round",
    unit: "LF",
    rateAmount: 0.4,
    sortOrder: 95,
    notes: "Remove and replace quarter round.",
    aliases: [
      "r and r quarter round",
      "r r quarter round",
      "remove replace quarter round",
      "remove and replace quarter round",
      "quarter round",
      "quarter rounds",
      "qtr round",
      "qtr rounds",
      "1/4 round",
      "1/4 rounds",
      "1 4 round",
      "1 4 rounds",
      "qr install",
    ],
  },
  {
    materialKey: "travel-extended",
    materialLabel: "Travel - Extended",
    unit: "MI",
    rateAmount: 1.25,
    sortOrder: 100,
    notes: "Extended travel payout.",
    aliases: ["extended travel", "travel over", "travel"],
  },
  {
    materialKey: "rhaul-hwd-nail",
    materialLabel: "Rip & Haul Nail-Down HWD",
    unit: "SF",
    rateAmount: 1.45,
    sortOrder: 110,
    notes: "Nail-down hardwood removal.",
    aliases: ["rip haul nail down wood", "remove haul nail down wood", "nail down wood removal", "hwd nail removal"],
  },
  {
    materialKey: "door-trim",
    materialLabel: "Trim Interior Door",
    unit: "EA",
    rateAmount: 15,
    sortOrder: 120,
    notes: "Interior door trimming.",
    aliases: ["trim interior door", "door trim", "trimming doors"],
  },
  {
    materialKey: "rhaul-cpt-pad-glue",
    materialLabel: "Rip & Haul Glue-Down Carpet/Pad",
    unit: "SF",
    rateAmount: 0.2,
    sortOrder: 130,
    notes: "Glue-down carpet and pad removal.",
    aliases: ["rip haul glue down carpet", "remove haul glued carpet", "glue down carpet removal"],
  },
  {
    materialKey: "large-format-tile-addon",
    materialLabel: "Large Format Tile Add-On",
    unit: "SF",
    rateAmount: 1.75,
    sortOrder: 140,
    notes: "Large format tile add-on.",
    aliases: ["large format tile", "large tile"],
  },
  {
    materialKey: "rhaul-floating-floor",
    materialLabel: "Rip & Haul Floating Floor",
    unit: "SF",
    rateAmount: 0.5,
    sortOrder: 150,
    notes: "Floating wood, laminate, or plank removal.",
    aliases: ["rip haul floating floor", "remove haul floating floor", "floating floor removal"],
  },
  {
    materialKey: "rhaul-sheet-vinyl-conc",
    materialLabel: "Rip & Haul Sheet Vinyl over Concrete",
    unit: "SF",
    rateAmount: 0.5,
    sortOrder: 160,
    notes: "Sheet vinyl removal over concrete.",
    aliases: ["rip haul sheet vinyl concrete", "remove haul sheet vinyl concrete", "sheet vinyl over concrete removal"],
  },
  {
    materialKey: "vinyl-cpt-base-install",
    materialLabel: "Vinyl/CPT Base Install",
    unit: "LF",
    rateAmount: 0.55,
    sortOrder: 170,
    notes: "Vinyl or carpet base install.",
    aliases: ["vinyl base", "cpt base", "carpet base", "wall base"],
  },
  {
    materialKey: "bed-rr",
    materialLabel: "Bed R/R",
    unit: "EA",
    rateAmount: 45,
    sortOrder: 180,
    notes: "Bed disassemble and reassemble.",
    aliases: ["bed rr", "bed remove replace", "disassemble bed", "assemble bed"],
  },
  {
    materialKey: "rhaul-sheet-vinyl-wood",
    materialLabel: "Rip & Haul Sheet Vinyl over Wood",
    unit: "SF",
    rateAmount: 0.5,
    sortOrder: 190,
    notes: "Sheet vinyl removal over wood.",
    aliases: ["rip haul sheet vinyl wood", "remove haul sheet vinyl wood", "sheet vinyl over wood removal"],
  },
  {
    materialKey: "rhaul-cpt-pad-hsf",
    materialLabel: "Rip & Haul Carpet/Pad for HSF",
    unit: "SF",
    rateAmount: 0.15,
    sortOrder: 200,
    notes: "Carpet and pad removal before hard surface work.",
    aliases: ["rip haul carpet pad hsf", "remove carpet pad for hsf", "carpet pad hard surface removal"],
  },
  {
    materialKey: "custom-work",
    materialLabel: "Custom Work",
    unit: "EA",
    rateAmount: 1,
    sortOrder: 210,
    notes: "Custom work pays per reviewed quantity.",
    aliases: ["custom work", "custom labor", "misc labor"],
  },
  {
    materialKey: "cpt-tile-install",
    materialLabel: "Carpet Tile Install",
    unit: "SYD",
    rateAmount: 4,
    sortOrder: 220,
    notes: "Carpet tile install payout.",
    aliases: ["carpet tile install", "cpt tile", "carpet tile"],
  },
  {
    materialKey: "min-lam",
    materialLabel: "Minimum - Laminate",
    unit: "EA",
    rateAmount: 165,
    sortOrder: 230,
    notes: "Installer minimum charge.",
    aliases: ["minimum laminate", "laminate minimum"],
  },
  {
    materialKey: "min-prefin-hwd",
    materialLabel: "Minimum - Prefinished HWD",
    unit: "EA",
    rateAmount: 165,
    sortOrder: 240,
    notes: "Installer minimum charge.",
    aliases: ["minimum prefinished wood", "minimum hwd", "prefinished wood minimum"],
  },
  {
    materialKey: "min-restretch",
    materialLabel: "Minimum - Restretch",
    unit: "EA",
    rateAmount: 75,
    sortOrder: 250,
    notes: "Installer minimum charge.",
    aliases: ["minimum restretch", "restretch minimum"],
  },
  {
    materialKey: "min-sheet-vinyl",
    materialLabel: "Minimum - Sheet Vinyl",
    unit: "EA",
    rateAmount: 165,
    sortOrder: 260,
    notes: "Installer minimum charge.",
    aliases: ["minimum sheet vinyl", "sheet vinyl minimum"],
  },
  {
    materialKey: "min-lvp-click",
    materialLabel: "Minimum - LVP Click",
    unit: "EA",
    rateAmount: 165,
    sortOrder: 270,
    notes: "Installer minimum charge.",
    aliases: ["minimum lvp click", "lvp click minimum", "vinyl click minimum"],
  },
  {
    materialKey: "min-lvp-glue",
    materialLabel: "Minimum - LVP Glue-Down",
    unit: "EA",
    rateAmount: 165,
    sortOrder: 275,
    notes: "Installer minimum charge.",
    aliases: ["minimum lvp glue down", "lvp glue down minimum", "gluedown lvp minimum", "lvp gd minimum"],
  },
  {
    materialKey: "min-wood-click",
    materialLabel: "Minimum - Wood Click",
    unit: "EA",
    rateAmount: 165,
    sortOrder: 280,
    notes: "Installer minimum charge.",
    aliases: ["minimum wood click", "wood click minimum"],
  },
  {
    materialKey: "rhaul-adhered-hsf",
    materialLabel: "Rip & Haul Adhered HSF",
    unit: "SF",
    rateAmount: 1.5,
    sortOrder: 290,
    notes: "Adhered hard surface removal.",
    aliases: ["rip haul adhered hsf", "remove haul adhered hard surface", "adhered hard surface removal"],
  },
  {
    materialKey: "rhaul-floating-hsf",
    materialLabel: "Rip & Haul Floating HSF",
    unit: "SF",
    rateAmount: 0.5,
    sortOrder: 300,
    notes: "Floating hard surface removal.",
    aliases: ["rip haul floating hsf", "remove haul floating hard surface", "floating hard surface removal"],
  },
  {
    materialKey: "cpt-install",
    materialLabel: "Carpet Install",
    unit: "SYD",
    rateAmount: 4.25,
    sortOrder: 310,
    notes: "Basic carpet install.",
    aliases: ["carpet install", "cpt install", "basic carpet", "carpet and pad", "carpet pad install"],
  },
  {
    materialKey: "cpt-glue-install",
    materialLabel: "Carpet Glue-Down Install",
    unit: "SYD",
    rateAmount: 4,
    sortOrder: 320,
    notes: "Glue-down carpet install.",
    aliases: ["carpet glue down", "cpt glue", "glue down carpet"],
  },
  {
    materialKey: "basic-steps",
    materialLabel: "Basic Steps",
    unit: "EA",
    rateAmount: 1.25,
    sortOrder: 330,
    notes: "Basic step install.",
    aliases: ["basic step", "basic steps", "box step", "hollywood step", "waterfall step"],
  },
  {
    materialKey: "cap-a-tread",
    materialLabel: "Cap-A-Tread Step/Riser",
    unit: "EA",
    rateAmount: 15,
    sortOrder: 340,
    notes: "Cap-a-tread step or riser install.",
    aliases: ["cap a tread", "cap-a-tread", "step riser"],
  },
  {
    materialKey: "skim-coat",
    materialLabel: "Skim Coat",
    unit: "SF",
    rateAmount: 0.5,
    sortOrder: 350,
    notes: "Skim coat subfloor prep.",
    aliases: ["skim coat", "skimcoat"],
  },
  {
    materialKey: "cer-install",
    materialLabel: "Ceramic Install",
    unit: "SF",
    rateAmount: 4.12,
    sortOrder: 360,
    notes: "Ceramic tile install.",
    aliases: ["ceramic install", "cer install", "tile install"],
  },
  {
    materialKey: "furn-move-room",
    materialLabel: "Furniture Moving - Room",
    unit: "EA",
    rateAmount: 30,
    sortOrder: 370,
    notes: "Room-based furniture moving.",
    aliases: ["furniture moving room", "furn moving room", "by room furniture"],
  },
  {
    materialKey: "backer-board",
    materialLabel: "Backer Board Install",
    unit: "SF",
    rateAmount: 1.3,
    sortOrder: 380,
    notes: "Backer board install.",
    aliases: ["backer board", "backerboard"],
  },
  {
    materialKey: "backsplash",
    materialLabel: "Backsplash",
    unit: "EA",
    rateAmount: 390,
    sortOrder: 390,
    notes: "Backsplash install payout.",
    aliases: ["backsplash", "back splash"],
  },
  {
    materialKey: "furn-move-area",
    materialLabel: "Furniture Moving - Area",
    unit: "SF",
    rateAmount: 0.08,
    sortOrder: 400,
    notes: "Area-based furniture moving.",
    aliases: ["furniture moving area", "furn moving sf", "per sf furniture"],
  },
  {
    materialKey: "plywood-underlayment",
    materialLabel: "Plywood Underlayment Install",
    unit: "SF",
    rateAmount: 0.62,
    sortOrder: 410,
    notes: "Plywood underlayment install.",
    aliases: ["plywood install", "plywood underlayment", "underlayment plywood"],
  },
  {
    materialKey: "runner-stair",
    materialLabel: "Stair/Tread Runner",
    unit: "EA",
    rateAmount: 100,
    sortOrder: 420,
    notes: "Stair or tread runner install.",
    aliases: ["stair runner", "tread runner", "runner install", "carpet stairs", "stairs and landing", "specialty steps"],
  },
  {
    materialKey: "hwd-nail-install",
    materialLabel: "HWD Nail-Down Install",
    unit: "SF",
    rateAmount: 1.763636,
    sortOrder: 430,
    notes: "Prefinished nail-down hardwood install.",
    aliases: [
      "hwd nail",
      "hwd naildown",
      "naildown hwd",
      "nail down hwd",
      "hardwood nail down",
      "hardwood naildown",
      "naildown hardwood",
      "prefin nail down wood",
    ],
  },
  {
    materialKey: "hwd-glue-install",
    materialLabel: "HWD Glue-Down Install",
    unit: "SF",
    rateAmount: 1.763636,
    sortOrder: 440,
    notes: "Prefinished glue-down hardwood install.",
    aliases: [
      "hwd glue",
      "hwd gluedown",
      "gluedown hwd",
      "glue down hwd",
      "hardwood glue down",
      "hardwood gluedown",
      "gluedown hardwood",
      "prefin glue down wood",
    ],
  },
  {
    materialKey: "subfloor-heavy-prep",
    materialLabel: "Heavy Subfloor Prep",
    unit: "SF",
    rateAmount: 0.5,
    sortOrder: 450,
    notes: "Heavy subfloor prep.",
    aliases: ["heavy subfloor prep", "subfloor prep heavy"],
  },
  {
    materialKey: "subfloor-custom-prep",
    materialLabel: "Custom Subfloor Prep",
    unit: "SF",
    rateAmount: 1,
    sortOrder: 460,
    notes: "Custom subfloor prep; confirm before approval.",
    aliases: ["custom subfloor prep", "subfloor prep custom"],
  },
  {
    materialKey: "wood-click-small",
    materialLabel: "Wood Click Install - Small",
    unit: "SF",
    rateAmount: 1.05,
    sortOrder: 470,
    notes: "Wood click install size tier.",
    aliases: ["wood click small", "wood click up to", "basic wood click"],
  },
  {
    materialKey: "vinyl-tile-glue-install",
    materialLabel: "Vinyl Tile Glue-Down",
    unit: "SF",
    rateAmount: 0.7,
    sortOrder: 480,
    notes: "Vinyl tile glue-down install.",
    aliases: ["vinyl tile glue down", "vct glue", "basic vinyl tile"],
  },
  {
    materialKey: "lvp-glue-install",
    materialLabel: "LVP Glue-Down Install",
    unit: "SF",
    rateAmount: 2,
    sortOrder: 485,
    notes: "Glue-down LVP/plank install.",
    aliases: [
      "lvp glue down",
      "lvp gluedown",
      "gluedown lvp",
      "glue down lvp",
      "lvp gd",
      "lvp g d",
      "lvp (gd)",
      "glue down vinyl plank",
      "gluedown vinyl plank",
      "vinyl plank glue down",
    ],
  },
  {
    materialKey: "wood-click-mid",
    materialLabel: "Wood Click Install - Mid",
    unit: "SF",
    rateAmount: 1.05,
    sortOrder: 490,
    notes: "Wood click install size tier.",
    aliases: ["wood click mid", "wood click middle"],
  },
  {
    materialKey: "lvp-click-install",
    materialLabel: "LVP Click Install",
    unit: "SF",
    rateAmount: 0.9,
    sortOrder: 500,
    notes: "Vinyl plank click-lock install.",
    aliases: ["lvp click", "click lvp", "floating lvp", "vinyl plank click", "click lock vinyl plank"],
  },
  {
    materialKey: "appliance-rr",
    materialLabel: "Appliance R/R",
    unit: "EA",
    rateAmount: 25,
    sortOrder: 510,
    notes: "Move appliance without disconnect/reconnect.",
    aliases: ["appliance", "appliance rr", "appliance remove replace"],
  },
  {
    materialKey: "wood-click-large",
    materialLabel: "Wood Click Install - Large",
    unit: "SF",
    rateAmount: 1.05,
    sortOrder: 520,
    notes: "Wood click install size tier.",
    aliases: ["wood click large"],
  },
  {
    materialKey: "sheet-vinyl-install",
    materialLabel: "Sheet Vinyl Install",
    unit: "SYD",
    rateAmount: 6.7,
    sortOrder: 530,
    notes: "Sheet vinyl install.",
    aliases: ["sheet vinyl install", "vinyl sheet install"],
  },
  {
    materialKey: "inspection",
    materialLabel: "Inspection",
    unit: "EA",
    rateAmount: 50,
    sortOrder: 540,
    notes: "Inspection payout.",
    aliases: ["inspection", "inspect"],
  },
  {
    materialKey: "outlet-cutout",
    materialLabel: "Outlet Cutout",
    unit: "EA",
    rateAmount: 5,
    sortOrder: 550,
    notes: "Electrical outlet cutout.",
    aliases: ["outlet cutout", "electrical outlet cutout", "cutout"],
  },
];

export const INSTALLER_PAY_MINIMUM_RATE_KEY_BY_RATE_KEY: Record<string, string> = {
  "lam-install": "min-lam",
  "restretch-warranty": "min-restretch",
  "restretch-out-warranty": "min-restretch",
  "hwd-nail-install": "min-prefin-hwd",
  "hwd-glue-install": "min-prefin-hwd",
  "lvp-click-install": "min-lvp-click",
  "lvp-glue-install": "min-lvp-glue",
  "wood-click-small": "min-wood-click",
  "wood-click-mid": "min-wood-click",
  "wood-click-large": "min-wood-click",
  "sheet-vinyl-install": "min-sheet-vinyl",
};

export const INSTALLER_PAY_MATERIAL_KEY_ALIASES: Record<string, string[]> = {
  carpet: ["carpet", "cpt", "carp", "carpet tile", "cpt tile"],
  hsf: [
    "hsf",
    "hs",
    "h/s",
    "h.s.",
    "hard surface",
    "hard surfaces",
    "hard surface floor",
    "hard surface flooring",
    "hard-surface",
    "hard surf",
    "hard sf",
    "hard sfc",
    "hs floor",
    "hs floors",
    "hs flooring",
    "hsf floor",
    "hsf floors",
    "hsf flooring",
    "hardwood",
    "hwd",
    "wood",
    "engineered wood",
    "engineered hardwood",
    "lvp",
    "lvt",
    "laminate",
    "lam",
    "plank",
    "resilient",
    "sheet vinyl",
    "vct",
    "spc",
    "wpc",
    "ceramic",
    "cer",
    "tile",
    "vinyl",
  ],
  base: ["base", "trim", "wall base", "shoe", "quarter round", "qtr round", "qr"],
  custom: ["custom", "labor", "labour", "misc"],
};

const INSTALLER_PAY_RATE_KEY_ALIASES: Record<string, string[]> = INSTALLER_PAY_STARTER_RATES.reduce(
  (aliases, rate) => {
    aliases[rate.materialKey] = rate.aliases;
    return aliases;
  },
  {} as Record<string, string[]>
);

const INSTALLER_PAY_MATERIAL_KEY_DISPLAY_ALIASES: Record<string, string[]> = {
  carpet: ["cpt", "carpet"],
  hsf: ["hsf", "hs", "h/s", "hard surface"],
  base: ["base", "trim", "wall base"],
  custom: ["custom", "labor"],
};

export type InstallerPayJobStatus = {
  id: string;
  job_id: string;
  installer_id: string;
  work_date: string;
  status: InstallerPayStatusValue | string;
  estimated_pay: number | string | null;
  approved_pay: number | string | null;
  review_notes: string | null;
  pay_line_notes?: Record<string, string> | null;
  pay_line_snapshot?: InstallerPayLineSnapshot[] | null;
  approved_at: string | null;
  exported_at: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type InstallerPayLineSnapshot = {
  id: string;
  work: string;
  quantity: string;
  rate: string;
  detail: string;
  note: string;
  amount: number;
};

export type InstallerPayRate = {
  id: string;
  material_key: string | null;
  material_label: string | null;
  unit: string | null;
  rate_amount: number | string | null;
  is_active: boolean | null;
  sort_order: number | null;
  notes: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export function getInstallerPayStatusLabel(value: string | null | undefined) {
  switch (value) {
    case INSTALLER_PAY_STATUS.DRAFT:
      return "Draft";
    case INSTALLER_PAY_STATUS.READY:
      return "Ready";
    case INSTALLER_PAY_STATUS.APPROVED:
      return "Approved";
    case INSTALLER_PAY_STATUS.EXPORTED:
      return "Exported";
    default:
      return "Draft";
  }
}

export function isInstallerPayClosed(value: string | null | undefined) {
  return value === INSTALLER_PAY_STATUS.EXPORTED;
}

export function normalizeInstallerPayLineNotes(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};

  return Object.entries(value as Record<string, unknown>).reduce<Record<string, string>>((result, [key, note]) => {
    const cleanKey = cleanDisplayValue(key);
    const cleanNote = cleanDisplayValue(typeof note === "string" ? note : String(note ?? ""));
    if (cleanKey && cleanNote) result[cleanKey] = cleanNote;
    return result;
  }, {});
}

export function normalizeInstallerPayLineSnapshot(value: unknown): InstallerPayLineSnapshot[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((row, index) => {
      if (!row || typeof row !== "object") return null;
      const record = row as Record<string, unknown>;
      const id = cleanDisplayValue(typeof record.id === "string" ? record.id : `line-${index + 1}`);
      const work = cleanDisplayValue(typeof record.work === "string" ? record.work : "");
      const quantity = cleanDisplayValue(typeof record.quantity === "string" ? record.quantity : "");
      const rate = cleanDisplayValue(typeof record.rate === "string" ? record.rate : "");
      const detail = cleanDisplayValue(typeof record.detail === "string" ? record.detail : "");
      const note = cleanDisplayValue(typeof record.note === "string" ? record.note : "");
      const amount =
        typeof record.amount === "number"
          ? record.amount
          : Number.parseFloat(String(record.amount ?? "").replace(/[$,]/g, ""));

      if (!work) return null;

      return {
        id: id || `line-${index + 1}`,
        work,
        quantity,
        rate,
        detail,
        note,
        amount: Number.isFinite(amount) ? amount : 0,
      };
    })
    .filter((row): row is InstallerPayLineSnapshot => Boolean(row));
}

function isLikelyAggregatedInstallerPayLine(line: InstallerPayLineSnapshot) {
  const work = cleanDisplayValue(line.work);
  const detail = cleanDisplayValue(line.detail);
  const note = cleanDisplayValue(line.note);
  const combined = [work, detail, note].filter(Boolean).join(" ");
  if (combined.length < 96) return false;

  const hasMultipleClauses = /;\s+/.test(combined);
  const repeatsQuantity = /\b\d+(?:\.\d+)?\s*(?:SF|SY|SYD|LF|EA|ALLOW)\b/i.test(combined);
  const hasLegacyJoiners = /\s\/\s/.test(combined) && combined.split(/\s\/\s/).length > 2;
  const readsLikeBulkWorkOrderText = /\b(install|rip|haul|reset|trim|molding|plywood|appliance)\b/i.test(combined);

  return hasMultipleClauses || (repeatsQuantity && hasLegacyJoiners) || (combined.length > 160 && readsLikeBulkWorkOrderText);
}

export function getUsableInstallerPayLineSnapshot(value: unknown): InstallerPayLineSnapshot[] {
  const snapshot = normalizeInstallerPayLineSnapshot(value);
  if (snapshot.length === 0) return snapshot;

  const cleanSnapshot = snapshot.filter((line) => !isLikelyAggregatedInstallerPayLine(line));
  return cleanSnapshot.length === snapshot.length ? snapshot : cleanSnapshot;
}

function normalizeInstallerPayMaterialText(value: string | null | undefined) {
  return cleanDisplayValue(value)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function installerPayAliasMatches(text: string, alias: string) {
  const normalizedAlias = normalizeInstallerPayMaterialText(alias);
  if (!text || !normalizedAlias) return false;

  const shortAliases = ["hs", "hsf", "hwd", "cpt", "lvp", "lvt", "lam", "cer", "spc", "wpc", "vct", "qr"];
  if (shortAliases.includes(normalizedAlias)) {
    return text.split(" ").includes(normalizedAlias);
  }

  return text.includes(normalizedAlias);
}

export function normalizeInstallerPayRateKey(value: string | null | undefined) {
  const normalized = cleanDisplayValue(value)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  return normalized || "custom-work";
}

export function getInstallerPayRateMatchKey(value: string | null | undefined) {
  const text = normalizeInstallerPayMaterialText(value);
  if (!text) return "";

  for (const rate of INSTALLER_PAY_STARTER_RATES) {
    const aliases = [rate.materialLabel, ...(INSTALLER_PAY_RATE_KEY_ALIASES[rate.materialKey] ?? [])];
    if (aliases.some((alias) => installerPayAliasMatches(text, alias))) {
      return rate.materialKey;
    }
  }

  return "";
}

export function getInstallerPayMaterialKey(value: string | null | undefined) {
  const text = normalizeInstallerPayMaterialText(value);
  if (!text) return "";

  for (const [key, aliases] of Object.entries(INSTALLER_PAY_MATERIAL_KEY_ALIASES)) {
    if (aliases.some((alias) => installerPayAliasMatches(text, alias))) {
      return key;
    }
  }

  return "";
}

export function normalizeInstallerPayMaterialKey(value: string | null | undefined) {
  const matchedKey = getInstallerPayMaterialKey(value);
  if (matchedKey) return matchedKey;

  const normalized = cleanDisplayValue(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  return normalized || "custom";
}

export function getInstallerPayMaterialKeyAliases(key: string | null | undefined) {
  const rateKey = normalizeInstallerPayRateKey(key);
  if (INSTALLER_PAY_RATE_KEY_ALIASES[rateKey]) {
    return INSTALLER_PAY_RATE_KEY_ALIASES[rateKey];
  }

  const normalizedKey = normalizeInstallerPayMaterialKey(key);
  return INSTALLER_PAY_MATERIAL_KEY_ALIASES[normalizedKey] ?? [];
}

function getPrioritizedInstallerPayMaterialAliases(key: string | null | undefined) {
  const aliases = getInstallerPayMaterialKeyAliases(key);
  if (aliases.length === 0) return [];

  const rateKey = normalizeInstallerPayRateKey(key);
  const normalizedKey = normalizeInstallerPayMaterialKey(key);
  const priorityAliases =
    INSTALLER_PAY_RATE_KEY_ALIASES[rateKey]?.slice(0, 2) ??
    INSTALLER_PAY_MATERIAL_KEY_DISPLAY_ALIASES[normalizedKey] ??
    [];
  return [
    ...priorityAliases.filter((alias) => aliases.includes(alias)),
    ...aliases.filter((alias) => !priorityAliases.includes(alias)),
  ];
}

export function getInstallerPayMaterialKeyAliasItems(key: string | null | undefined, limit = 6) {
  return getPrioritizedInstallerPayMaterialAliases(key).slice(0, limit);
}

export function getInstallerPayMaterialKeyAliasLabel(key: string | null | undefined, limit = 5) {
  const prioritizedAliases = getPrioritizedInstallerPayMaterialAliases(key);
  if (prioritizedAliases.length === 0) return "";

  const visibleAliases = prioritizedAliases.slice(0, limit).join(", ");
  const remaining = prioritizedAliases.length - limit;
  return remaining > 0 ? `${visibleAliases}, +${remaining}` : visibleAliases;
}

export function getInstallerPayStatusClass(value: string | null | undefined) {
  if (value === INSTALLER_PAY_STATUS.EXPORTED) {
    return "border border-slate-200 bg-slate-50 text-slate-700";
  }

  if (value === INSTALLER_PAY_STATUS.APPROVED) {
    return "border border-blue-200 bg-blue-50 text-blue-800";
  }

  if (value === INSTALLER_PAY_STATUS.READY) {
    return "border border-slate-200 bg-slate-50 text-slate-700";
  }

  return "border border-gray-200 bg-gray-100 text-gray-700";
}

export function formatWeekEndingReference(periodEnd: string) {
  const [year, month, day] = periodEnd.split("-");
  if (!year || !month || !day) return "Week Ending";
  return `Week Ending ${month}/${day}/${year.slice(-2)}`;
}

function cleanInstallerPayNamePart(value: string | null | undefined) {
  return cleanDisplayValue(value)
    .replace(/\b[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, "")
    .replace(/\b(?:\+?1[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)\d{3}[-.\s]?\d{4}\b/g, "")
    .replace(/^[\s,/|-]+|[\s,/|-]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function getInstallerPayName(installer: {
  name?: string | null;
  company?: string | null;
} | null | undefined) {
  return cleanInstallerPayNamePart(installer?.company) || cleanInstallerPayNamePart(installer?.name) || "Unassigned";
}
