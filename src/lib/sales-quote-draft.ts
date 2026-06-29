import { getQuoteLineCatalogItem } from "@/lib/quote-line-catalog";
import {
  cleanDisplayValue,
  formatQuoteNumberInput,
  getQuoteLineKind,
  parseQuoteLineNotesForProductSource,
  type QuoteLineKind,
  type QuotePaddingMode,
  type QuoteProductSource,
} from "@/lib/sales-page-helpers";
import type { SalesQuoteLine, SalesQuoteUnit } from "@/lib/sales-workspace";

export type QuoteDraftSnapshot = {
  lineKind: QuoteLineKind;
  catalogKey: string;
  hasAmount: boolean;
  materialType: string;
  productName: string;
  productSource: QuoteProductSource;
  paddingMode: QuotePaddingMode;
  paddingDetails: string;
  scope: string;
  quantity: string;
  unit: SalesQuoteUnit;
  minimumSell: string;
  sellPrice: string;
  commission: string;
  needsReview: boolean;
  notes: string;
};

export function buildQuoteDraftSnapshot({
  catalogKey,
  commission,
  hasAmount,
  lineKind,
  materialType,
  minimumSell,
  needsReview,
  notes,
  paddingDetails,
  paddingMode,
  productName,
  productSource,
  quantity,
  scope,
  sellPrice,
  unit,
}: {
  catalogKey: string;
  commission: string;
  hasAmount: boolean;
  lineKind: QuoteLineKind;
  materialType: string;
  minimumSell: string;
  needsReview: boolean;
  notes: string;
  paddingDetails: string;
  paddingMode: QuotePaddingMode;
  productName: string;
  productSource: QuoteProductSource;
  quantity: string;
  scope: string;
  sellPrice: string;
  unit: SalesQuoteUnit;
}): QuoteDraftSnapshot {
  return {
    lineKind,
    catalogKey,
    hasAmount,
    materialType: cleanDisplayValue(materialType),
    productName: cleanDisplayValue(productName),
    productSource,
    paddingMode,
    paddingDetails: cleanDisplayValue(paddingDetails),
    scope: cleanDisplayValue(scope),
    quantity: cleanDisplayValue(quantity),
    unit,
    minimumSell: cleanDisplayValue(minimumSell),
    sellPrice: cleanDisplayValue(sellPrice),
    commission: cleanDisplayValue(commission),
    needsReview,
    notes: cleanDisplayValue(notes),
  };
}

export function getQuoteDraftHasContent(snapshot: QuoteDraftSnapshot) {
  return (
    [
      snapshot.materialType,
      snapshot.catalogKey,
      snapshot.productName,
      snapshot.paddingDetails,
      snapshot.scope,
      snapshot.quantity,
      snapshot.minimumSell,
      snapshot.sellPrice,
      snapshot.commission,
      snapshot.notes,
    ].some(Boolean) ||
    snapshot.lineKind !== "material" ||
    snapshot.hasAmount ||
    snapshot.productSource !== "unknown" ||
    snapshot.paddingMode !== "not_applicable" ||
    snapshot.needsReview
  );
}

export function getQuoteDraftHasUnsavedChanges(
  savedQuoteDraftSnapshot: QuoteDraftSnapshot | null,
  quoteDraftSnapshot: QuoteDraftSnapshot
) {
  return savedQuoteDraftSnapshot
    ? !quoteDraftSnapshotsMatch(savedQuoteDraftSnapshot, quoteDraftSnapshot)
    : getQuoteDraftHasContent(quoteDraftSnapshot);
}

export function getQuoteLineDraftSnapshot(line: SalesQuoteLine): QuoteDraftSnapshot {
  const parsedNotes = parseQuoteLineNotesForProductSource(line.notes);
  const catalogItem = getQuoteLineCatalogItem(line);
  const lineKind = getQuoteLineKind(line);
  const hasAmount = Boolean(line.minimum_sell || line.sell_price || line.commission_amount);

  return {
    lineKind,
    catalogKey: lineKind === "labor" ? catalogItem?.materialKey ?? parsedNotes.catalogKey : "",
    hasAmount,
    materialType:
      lineKind === "labor" && catalogItem
        ? catalogItem.salesMaterialType
        : cleanDisplayValue(line.material_type),
    productName:
      lineKind === "labor" && catalogItem
        ? catalogItem.materialLabel
        : cleanDisplayValue(line.product_name),
    productSource: lineKind === "labor" ? "unknown" : parsedNotes.productSource,
    paddingMode: lineKind === "labor" ? "not_applicable" : parsedNotes.paddingMode,
    paddingDetails: lineKind === "labor" ? "" : parsedNotes.paddingDetails,
    scope:
      lineKind === "labor" && catalogItem
        ? catalogItem.group
        : cleanDisplayValue(line.scope),
    quantity: formatQuoteNumberInput(line.quantity),
    unit: line.unit || "SF",
    minimumSell: formatQuoteNumberInput(line.minimum_sell),
    sellPrice: formatQuoteNumberInput(line.sell_price),
    commission: formatQuoteNumberInput(line.commission_amount),
    needsReview: Boolean(line.needs_review),
    notes: parsedNotes.notes,
  };
}

function quoteDraftSnapshotsMatch(left: QuoteDraftSnapshot, right: QuoteDraftSnapshot) {
  return (Object.keys(left) as Array<keyof QuoteDraftSnapshot>).every((key) => left[key] === right[key]);
}
