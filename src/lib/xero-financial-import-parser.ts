import { type CsvRow, type DescriptionQuantityMatch } from "@/lib/xero-financial-import-types";

function cleanImportDisplayValue(value: string | null | undefined) {
  const trimmed = (value || "").trim();
  if (!trimmed || trimmed.toLowerCase() === "edit") return "";
  return trimmed;
}

export function parseCsvText(text: string): CsvRow[] {
  const rows: string[][] = [];
  let current = "";
  let row: string[] = [];
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        index += 1;
        continue;
      }

      if (inQuotes) {
        const nextIsDelimiter =
          next === undefined ||
          next === "," ||
          next === "\n" ||
          next === "\r";

        if (nextIsDelimiter) {
          inQuotes = false;
        } else {
          current += char;
        }
        continue;
      }

      if (current.trim().length === 0) {
        current = "";
        inQuotes = true;
        continue;
      }

      current += char;
      continue;
    }

    if (char === "," && !inQuotes) {
      row.push(current);
      current = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(current);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      current = "";
      continue;
    }

    current += char;
  }

  row.push(current);
  if (row.some((cell) => cell.trim())) rows.push(row);

  const [headers = [], ...body] = rows;
  return body.map((cells) =>
    headers.reduce<CsvRow>((result, header, index) => {
      result[header.trim()] = (cells[index] || "").trim();
      return result;
    }, {})
  );
}

export function normalizeMatchKey(value: string | null | undefined) {
  return cleanImportDisplayValue(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function normalizePhoneKey(value: string | null | undefined) {
  const digits = cleanImportDisplayValue(value).replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) return digits.slice(1);
  return digits;
}

const FIRST_NAME_ALIASES: Record<string, string[]> = {
  bill: ["william"],
  bob: ["robert"],
  chris: ["christopher"],
  dave: ["david"],
  david: ["dave"],
  jim: ["james"],
  mike: ["michael"],
  rob: ["robert"],
  steve: ["steven", "stephen"],
  tom: ["thomas"],
  william: ["bill"],
};

export function getNameMatchKeys(value: string | null | undefined) {
  const normalized = normalizeMatchKey(value);
  if (!normalized) return [];

  const parts = normalized.split(" ");
  const firstName = parts[0];
  const rest = parts.slice(1);
  const aliases = FIRST_NAME_ALIASES[firstName] || [];

  return Array.from(
    new Set([
      normalized,
      ...aliases.map((alias) => [alias, ...rest].filter(Boolean).join(" ")),
    ])
  );
}

export function parseCurrencyValue(value: string | null | undefined) {
  const parsed = Number(String(value || "").replace(/[$,]/g, "").trim());
  return Number.isFinite(parsed) ? parsed : 0;
}

export function roundMoney(value: number) {
  return Number(value.toFixed(2));
}

export function normalizeInvoiceStatus(value: string | null | undefined) {
  const status = cleanImportDisplayValue(value);
  const normalized = status.toLowerCase();

  if (!status) return "Awaiting Payment";
  if (normalized.includes("credit")) return "Credit";
  if (normalized === "paid") return "Paid";
  if (normalized === "authorised" || normalized === "authorized") return "Awaiting Payment";
  if (normalized === "part paid" || normalized === "partially paid") return "Partially Paid";
  if (normalized === "overdue") return "Overdue";
  return "Awaiting Payment";
}

export function parseQuantityValue(value: string | null | undefined) {
  const parsed = Number(String(value || "").replace(/,/g, "").trim());
  return Number.isFinite(parsed) ? parsed : 0;
}

export function extractDescriptionQuantities(description: string | null | undefined): DescriptionQuantityMatch[] {
  const text = cleanImportDisplayValue(description).toLowerCase();
  if (!text) return [];

  const patterns: Array<{ unit: DescriptionQuantityMatch["unit"]; regex: RegExp }> = [
    {
      unit: "SYD",
      regex:
        /(\d+(?:\.\d+)?)\s*(?:sq\.?\s*y(?:d|ard)s?|square\s+yards?|syds?|syd|sy|yds?|yards?)\b/g,
    },
    {
      unit: "SF",
      regex:
        /(\d+(?:\.\d+)?)\s*(?:sq\.?\s*f(?:t|oot)?|square\s+feet|sqft|s\.?f\.?|sf|ft2)\b/g,
    },
    {
      unit: "LF",
      regex:
        /(\d+(?:\.\d+)?)\s*(?:l\.?f\.?|lf|linear\s+feet|linear\s+foot|lineal\s+feet|lineal\s+foot)\b/g,
    },
  ];

  const matches: DescriptionQuantityMatch[] = [];

  patterns.forEach(({ unit, regex }) => {
    for (const match of text.matchAll(regex)) {
      const value = Number(match[1]);
      if (Number.isFinite(value) && value > 0) {
        matches.push({ value, unit });
      }
    }
  });

  return matches;
}

export function getCsvValue(row: CsvRow, candidates: string[]) {
  for (const candidate of candidates) {
    if (row[candidate] !== undefined) return row[candidate];
  }
  return "";
}

export function parseXeroDate(value: string | null | undefined) {
  const trimmed = cleanImportDisplayValue(value);
  if (!trimmed) return null;

  const iso = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    const [, year, month, day] = iso;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }

  const slash = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (slash) {
    const [, month, day, rawYear] = slash;
    const year = rawYear.length === 2 ? `20${rawYear}` : rawYear;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }

  return null;
}
