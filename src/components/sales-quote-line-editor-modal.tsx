import type { FormEvent, RefObject } from "react";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import {
  LaborQuoteLineFields,
  type MaterialQuoteWorkGroupOption,
  MaterialQuoteLineFields,
  QuoteLineCommonFields,
} from "@/components/sales-quote-line-editor-sections";
import type { RateBookLineCatalogItem } from "@/lib/rate-book-line-catalog";
import {
  MATERIAL_ONLY_QUOTE_WORK_GROUP_KEY,
  type QuoteLineKind,
  type QuotePaddingMode,
  type QuoteProductSource,
} from "@/lib/sales-page-helpers";
import type { SalesQuoteUnit } from "@/lib/sales-workspace";

type MaybePromise<T> = T | Promise<T>;

export default function SalesQuoteLineEditorModal({
  catalogKey,
  commission,
  commissionInputRef,
  editing,
  kind,
  materialSelectRef,
  materialWorkGroupOptions,
  materialType,
  needsReview,
  onCatalogItemSelect,
  onClearAmounts,
  onClose,
  onCommissionChange,
  onCustomLaborNameChange,
  onHasAmountChange,
  onMaterialChange,
  onMaterialWorkGroupChange,
  onNeedsReviewChange,
  onNotesChange,
  onPaddingDetailsChange,
  onPaddingModeChange,
  onProductNameChange,
  onProductSourceChange,
  onQuantityChange,
  onScopeChange,
  onSellChange,
  onSubmit,
  onUnitChange,
  notes,
  paddingDetails,
  paddingMode,
  productInputRef,
  productName,
  productSource,
  quantity,
  saving,
  scope,
  selectedCatalogItem,
  selectedLeadCommissionRate,
  selectedMaterialWorkGroupKey,
  sell,
  sellInputRef,
  title,
  unit,
  hasAmount,
}: {
  catalogKey: string;
  commission: string;
  commissionInputRef: RefObject<HTMLInputElement | null>;
  editing: boolean;
  kind: QuoteLineKind | null;
  materialSelectRef: RefObject<HTMLSelectElement | null>;
  materialWorkGroupOptions: MaterialQuoteWorkGroupOption[];
  materialType: string;
  needsReview: boolean;
  onCatalogItemSelect: (item: RateBookLineCatalogItem | null) => void;
  onClearAmounts: () => void;
  onClose: () => void;
  onCommissionChange: (value: string) => void;
  onCustomLaborNameChange: (value: string) => void;
  onHasAmountChange: (checked: boolean) => void;
  onMaterialChange: (value: string) => void;
  onMaterialWorkGroupChange: (value: string) => void;
  onNeedsReviewChange: (checked: boolean) => void;
  onNotesChange: (value: string) => void;
  onPaddingDetailsChange: (value: string) => void;
  onPaddingModeChange: (value: QuotePaddingMode) => void;
  onProductNameChange: (value: string) => void;
  onProductSourceChange: (value: QuoteProductSource) => void;
  onQuantityChange: (value: string) => void;
  onScopeChange: (value: string) => void;
  onSellChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => MaybePromise<void>;
  onUnitChange: (value: SalesQuoteUnit) => void;
  notes: string;
  paddingDetails: string;
  paddingMode: QuotePaddingMode;
  productInputRef: RefObject<HTMLInputElement | null>;
  productName: string;
  productSource: QuoteProductSource;
  quantity: string;
  saving: boolean;
  scope: string;
  selectedCatalogItem: RateBookLineCatalogItem | null;
  selectedLeadCommissionRate: number | null;
  selectedMaterialWorkGroupKey: string;
  sell: string;
  sellInputRef: RefObject<HTMLInputElement | null>;
  title: string;
  unit: SalesQuoteUnit;
  hasAmount: boolean;
}) {
  if (!kind) return null;

  const scopeLabel =
    kind === "material" ? "Area / Room" : selectedCatalogItem ? "Work Group" : "Scope / Area";
  const showLineNote = kind === "material" || Boolean(selectedCatalogItem);
  const resolvedMaterialWorkGroupKey =
    kind === "material" && materialWorkGroupOptions.length === 0 && !selectedMaterialWorkGroupKey
      ? MATERIAL_ONLY_QUOTE_WORK_GROUP_KEY
      : selectedMaterialWorkGroupKey;

  return (
    <OperationalDrilldownModal
      eyebrow={kind === "material" ? "Material Quote Line" : "Labor Quote Line"}
      title={title}
      subtitle={
        kind === "material"
          ? "Choose whether this material belongs to an install work order or is a supply-only sale."
          : undefined
      }
      onClose={onClose}
      busy={saving}
      maxWidthClassName="max-w-2xl"
      bodyClassName="p-4"
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-[var(--ink-soft)]">
            <input
              type="checkbox"
              checked={needsReview}
              onChange={(event) => onNeedsReviewChange(event.target.checked)}
              className="h-4 w-4"
            />
            Flag for review
          </label>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="sales-quote-line-modal-form"
              disabled={saving}
              className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? "Saving..." : editing ? "Update Quote Line" : "Save Quote Line"}
            </button>
          </div>
        </div>
      }
    >
      <form id="sales-quote-line-modal-form" onSubmit={onSubmit} className="grid gap-3">
        {kind === "material" ? (
          <MaterialQuoteLineFields
            materialWorkGroupOptions={materialWorkGroupOptions}
            materialSelectRef={materialSelectRef}
            materialType={materialType}
            onMaterialChange={onMaterialChange}
            onMaterialWorkGroupChange={onMaterialWorkGroupChange}
            onPaddingDetailsChange={onPaddingDetailsChange}
            onPaddingModeChange={onPaddingModeChange}
            onProductNameChange={onProductNameChange}
            onProductSourceChange={onProductSourceChange}
            paddingDetails={paddingDetails}
            paddingMode={paddingMode}
            productInputRef={productInputRef}
            productName={productName}
            productSource={productSource}
            selectedMaterialWorkGroupKey={resolvedMaterialWorkGroupKey}
          />
        ) : (
          <LaborQuoteLineFields
            catalogKey={catalogKey}
            onCatalogItemSelect={onCatalogItemSelect}
            onCustomLaborNameChange={onCustomLaborNameChange}
            productName={productName}
            selectedCatalogItem={selectedCatalogItem}
          />
        )}

        <QuoteLineCommonFields
          commission={commission}
          commissionInputRef={commissionInputRef}
          hasAmount={hasAmount}
          notes={notes}
          onClearAmounts={onClearAmounts}
          onCommissionChange={onCommissionChange}
          onHasAmountChange={onHasAmountChange}
          onNotesChange={onNotesChange}
          onQuantityChange={onQuantityChange}
          onScopeChange={onScopeChange}
          onSellChange={onSellChange}
          onUnitChange={onUnitChange}
          quantity={quantity}
          saving={saving}
          scope={scope}
          scopeLabel={scopeLabel}
          selectedCatalogItem={selectedCatalogItem}
          selectedLeadCommissionRate={selectedLeadCommissionRate}
          sell={sell}
          sellInputRef={sellInputRef}
          showLineNote={showLineNote}
          unit={unit}
        />
      </form>
    </OperationalDrilldownModal>
  );
}
