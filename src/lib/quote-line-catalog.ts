import { cleanDisplayValue } from "@/lib/job-workflow";
import {
  RATE_BOOK_LINE_ITEM_CATALOG,
  type RateBookLineCatalogItem,
} from "@/lib/rate-book-line-catalog";

export const QUOTE_CATALOG_KEY_NOTE_PREFIX = "Catalog key:";
export const QUOTE_CATALOG_LINE_NOTE_PREFIX = "Catalog line:";

export const QUOTE_LABOR_LINE_CATALOG = RATE_BOOK_LINE_ITEM_CATALOG.filter(
  (item) => item.group !== "Minimum"
);

type QuoteLineCatalogSource = {
  material_type?: string | null;
  product_name?: string | null;
  scope?: string | null;
  notes?: string | null;
};

export function parseQuoteLineCatalogNotes(notes: string | null | undefined) {
  const cleanNotes = cleanDisplayValue(notes);
  const remainingLines: string[] = [];
  let catalogKey = "";
  let catalogLabel = "";

  cleanNotes.split(/\r?\n/).forEach((line) => {
    const cleaned = cleanDisplayValue(line);
    if (!cleaned) return;

    if (cleaned.toLowerCase().startsWith(QUOTE_CATALOG_KEY_NOTE_PREFIX.toLowerCase())) {
      catalogKey = cleanDisplayValue(cleaned.slice(QUOTE_CATALOG_KEY_NOTE_PREFIX.length));
      return;
    }

    if (cleaned.toLowerCase().startsWith(QUOTE_CATALOG_LINE_NOTE_PREFIX.toLowerCase())) {
      catalogLabel = cleanDisplayValue(cleaned.slice(QUOTE_CATALOG_LINE_NOTE_PREFIX.length));
      return;
    }

    // Older catalog-picked quote lines used this marker before a key was saved.
    if (cleaned.toLowerCase() === "installer pay catalog line.") {
      return;
    }

    remainingLines.push(cleaned);
  });

  return {
    catalogKey,
    catalogLabel,
    notes: remainingLines.join("\n").trim(),
  };
}

export function buildQuoteLineCatalogNotes(
  notes: string | null | undefined,
  catalogItem: RateBookLineCatalogItem | null | undefined
) {
  const cleanNotes = cleanDisplayValue(notes);

  return [
    catalogItem ? `${QUOTE_CATALOG_KEY_NOTE_PREFIX} ${catalogItem.materialKey}` : "",
    catalogItem ? `${QUOTE_CATALOG_LINE_NOTE_PREFIX} ${catalogItem.materialLabel}` : "",
    cleanNotes,
  ]
    .filter(Boolean)
    .join("\n");
}

export function getQuoteLineCatalogItem(line: QuoteLineCatalogSource) {
  const parsed = parseQuoteLineCatalogNotes(line.notes);

  if (parsed.catalogKey) {
    return (
      RATE_BOOK_LINE_ITEM_CATALOG.find((item) => item.materialKey === parsed.catalogKey) ??
      null
    );
  }

  const productName = cleanDisplayValue(line.product_name).toLowerCase();
  const scope = cleanDisplayValue(line.scope).toLowerCase();
  const notes = cleanDisplayValue(line.notes).toLowerCase();
  const materialType = cleanDisplayValue(line.material_type).toLowerCase();

  if (!productName) return null;

  const exactMatch = RATE_BOOK_LINE_ITEM_CATALOG.find((item) => {
    const labelMatches = item.materialLabel.toLowerCase() === productName;
    const exactScopeMatch = item.group.toLowerCase() === scope;
    const scopeMatches = !scope || exactScopeMatch;
    const materialMatches =
      !materialType ||
      item.salesMaterialType.toLowerCase() === materialType ||
      materialType === "labor";
    const exactSharedLaborLineMatch =
      !materialMatches &&
      labelMatches &&
      /\b(install|labor|rip|haul|remove|prep|repair|service|furniture|stair|stairs)\b/.test(productName);

    return labelMatches && ((scopeMatches && (materialMatches || exactScopeMatch)) || exactSharedLaborLineMatch);
  });

  if (!exactMatch) return null;

  // Only infer prior imported rows when they look like catalog-picked work, not arbitrary text.
  if (notes.includes("installer pay catalog line") || scope === exactMatch.group.toLowerCase()) {
    return exactMatch;
  }

  return null;
}
