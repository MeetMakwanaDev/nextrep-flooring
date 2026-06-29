import type { RefObject } from "react";
import { Field } from "@/components/sales-page-ui";
import { RATE_BOOK_LINE_GROUPS, type RateBookLineCatalogItem } from "@/lib/rate-book-line-catalog";
import { QUOTE_LABOR_LINE_CATALOG } from "@/lib/quote-line-catalog";
import {
  MATERIAL_ONLY_QUOTE_WORK_GROUP_KEY,
  QUOTE_PADDING_OPTIONS,
  QUOTE_PRODUCT_SOURCE_OPTIONS,
  getSelectOptionsWithCurrent,
  isCarpetMaterial,
  type QuotePaddingMode,
  type QuoteProductSource,
} from "@/lib/sales-page-helpers";
import { SALES_MATERIAL_OPTIONS, SALES_QUOTE_UNITS, type SalesQuoteUnit } from "@/lib/sales-workspace";

const quoteLineControlClassName =
  "w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white";

export type MaterialQuoteWorkGroupOption = {
  detail: string;
  key: string;
  label: string;
  materialType: string;
  quoteWorkGroupId: string | null;
  quantity: string;
  scope: string;
  unit: SalesQuoteUnit;
  workOrderLabel: string;
};

export function MaterialQuoteLineFields({
  materialWorkGroupOptions,
  materialSelectRef,
  materialType,
  onMaterialChange,
  onMaterialWorkGroupChange,
  onPaddingDetailsChange,
  onPaddingModeChange,
  onProductNameChange,
  onProductSourceChange,
  paddingDetails,
  paddingMode,
  productInputRef,
  productName,
  productSource,
  selectedMaterialWorkGroupKey,
}: {
  materialWorkGroupOptions: MaterialQuoteWorkGroupOption[];
  materialSelectRef: RefObject<HTMLSelectElement | null>;
  materialType: string;
  onMaterialChange: (value: string) => void;
  onMaterialWorkGroupChange: (value: string) => void;
  onPaddingDetailsChange: (value: string) => void;
  onPaddingModeChange: (value: QuotePaddingMode) => void;
  onProductNameChange: (value: string) => void;
  onProductSourceChange: (value: QuoteProductSource) => void;
  paddingDetails: string;
  paddingMode: QuotePaddingMode;
  productInputRef: RefObject<HTMLInputElement | null>;
  productName: string;
  productSource: QuoteProductSource;
  selectedMaterialWorkGroupKey: string;
}) {
  const selectedWorkGroup = materialWorkGroupOptions.find((option) => option.key === selectedMaterialWorkGroupKey);
  const hasWorkGroupOptions = materialWorkGroupOptions.length > 0;
  const materialOnlySaleSelected = selectedMaterialWorkGroupKey === MATERIAL_ONLY_QUOTE_WORK_GROUP_KEY;
  const materialFieldsEnabled = Boolean(selectedWorkGroup) || materialOnlySaleSelected;
  const selectedProductSourceOption =
    QUOTE_PRODUCT_SOURCE_OPTIONS.find((option) => option.value === productSource) ?? QUOTE_PRODUCT_SOURCE_OPTIONS[0];

  return (
    <>
      <Field label="Attach to Work Order" wide>
        <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_minmax(240px,0.65fr)]">
          {hasWorkGroupOptions ? (
            <div>
              <select
                value={materialOnlySaleSelected ? "" : selectedMaterialWorkGroupKey}
                onChange={(event) => onMaterialWorkGroupChange(event.target.value)}
                className={quoteLineControlClassName}
              >
                <option value="">Select work order group</option>
                {materialWorkGroupOptions.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
              <div className="mt-2 text-xs leading-5 text-[var(--ink-muted)]">
                {selectedWorkGroup?.detail || "Use this when Next Step is installing the selected material."}
              </div>
            </div>
          ) : (
            <div className="border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-950">
              No labor/install work order exists yet. This line is treated as material-only unless labor is added first.
            </div>
          )}
          <button
            type="button"
            onClick={() => onMaterialWorkGroupChange(MATERIAL_ONLY_QUOTE_WORK_GROUP_KEY)}
            className={`w-full border px-3 py-2 text-left transition ${
              materialOnlySaleSelected
                ? "border-blue-300 bg-blue-50 text-[var(--ink-strong)]"
                : "border-[var(--line-soft)] bg-white text-[var(--ink-soft)] hover:border-[var(--line-strong)]"
            }`}
          >
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">Material-only / supply-only</span>
              {materialOnlySaleSelected ? (
                <span className="border border-blue-200 bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-blue-800">
                  Selected
                </span>
              ) : null}
            </span>
            <span className="mt-1 block text-xs leading-5 text-[var(--ink-muted)]">
              Use when material is sold or supplied without install labor.
            </span>
          </button>
        </div>
      </Field>
      <Field label="Material Type">
        {selectedWorkGroup ? (
          <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm font-semibold text-[var(--ink-strong)]">
            {selectedWorkGroup.materialType}
          </div>
        ) : !materialFieldsEnabled ? (
          <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm font-semibold text-[var(--ink-muted)]">
            Choose routing first
          </div>
        ) : (
          <select
            ref={materialSelectRef}
            value={materialType}
            onChange={(event) => onMaterialChange(event.target.value)}
            className={quoteLineControlClassName}
          >
            <option value="">Select material</option>
            {getSelectOptionsWithCurrent(SALES_MATERIAL_OPTIONS, materialType).map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Product / Style / Color">
        <input
          ref={productInputRef}
          value={productName}
          onChange={(event) => onProductNameChange(event.target.value)}
          disabled={!materialFieldsEnabled}
          placeholder="Product, style, color, or customer-facing selection"
          className={`${quoteLineControlClassName} disabled:cursor-not-allowed disabled:text-[var(--ink-muted)]`}
        />
      </Field>
      <Field label="Material Responsibility" wide>
        <select
          value={productSource}
          onChange={(event) => onProductSourceChange(event.target.value as QuoteProductSource)}
          disabled={!materialFieldsEnabled}
          className={`${quoteLineControlClassName} disabled:cursor-not-allowed disabled:text-[var(--ink-muted)]`}
        >
          {QUOTE_PRODUCT_SOURCE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <div className="mt-1.5 text-xs leading-5 text-[var(--ink-muted)]">
          {selectedProductSourceOption.detail}
        </div>
      </Field>
      {isCarpetMaterial(materialType) ? (
        <Field label="Padding" wide>
          <div className="grid gap-2 sm:grid-cols-2">
            {QUOTE_PADDING_OPTIONS.map((option) => {
              const active = paddingMode === option.value;

              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onPaddingModeChange(option.value)}
                  className={`border px-3 py-2 text-left text-sm font-semibold transition ${
                    active
                      ? "border-slate-300 bg-white text-[var(--ink-strong)]"
                      : "border-[var(--line-soft)] bg-[var(--panel-alt)] text-[var(--ink-soft)] hover:border-[var(--line-strong)] hover:bg-white"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          {paddingMode !== "not_applicable" ? (
            <input
              value={paddingDetails}
              onChange={(event) => onPaddingDetailsChange(event.target.value)}
              placeholder="Pad type or note"
              className={`mt-3 ${quoteLineControlClassName}`}
            />
          ) : null}
        </Field>
      ) : null}
    </>
  );
}

export function LaborQuoteLineFields({
  catalogKey,
  onCatalogItemSelect,
  onCustomLaborNameChange,
  productName,
  selectedCatalogItem,
}: {
  catalogKey: string;
  onCatalogItemSelect: (item: RateBookLineCatalogItem | null) => void;
  onCustomLaborNameChange: (value: string) => void;
  productName: string;
  selectedCatalogItem: RateBookLineCatalogItem | null;
}) {
  return (
    <>
      <Field label="Shared Line Item" wide>
        <select
          value={catalogKey}
          onChange={(event) => {
            const item =
              QUOTE_LABOR_LINE_CATALOG.find(
                (catalogItem) => catalogItem.materialKey === event.target.value
              ) ?? null;
            onCatalogItemSelect(item);
          }}
          className={quoteLineControlClassName}
        >
          <option value="">Select from shared catalog</option>
          {RATE_BOOK_LINE_GROUPS.map((group) => {
            const groupItems = QUOTE_LABOR_LINE_CATALOG.filter((item) => item.group === group);
            if (groupItems.length === 0) return null;

            return (
              <optgroup key={group} label={group}>
                {groupItems.map((item) => (
                  <option key={item.materialKey} value={item.materialKey}>
                    {item.materialLabel}
                  </option>
                ))}
              </optgroup>
            );
          })}
        </select>
      </Field>
      {selectedCatalogItem ? (
        <Field label="Line Used Across Quote / Job / Installer Pay" wide>
          <div className="border border-[var(--line-soft)] bg-white px-3 py-2 text-sm">
            <div className="font-semibold text-[var(--ink-strong)]">
              {selectedCatalogItem.materialLabel}
            </div>
            <div className="mt-1 text-xs text-[var(--ink-muted)]">
              {selectedCatalogItem.group} / {selectedCatalogItem.quoteUnit}
              {selectedCatalogItem.notes ? ` / ${selectedCatalogItem.notes}` : ""}
            </div>
          </div>
        </Field>
      ) : (
        <Field label="Custom Labor Name" wide>
          <input
            value={productName}
            onChange={(event) => onCustomLaborNameChange(event.target.value)}
            placeholder="Use Custom Work when possible"
            className={quoteLineControlClassName}
          />
        </Field>
      )}
    </>
  );
}

export function QuoteLineCommonFields({
  commission,
  commissionInputRef,
  hasAmount,
  notes,
  onClearAmounts,
  onCommissionChange,
  onHasAmountChange,
  onNotesChange,
  onQuantityChange,
  onScopeChange,
  onSellChange,
  onUnitChange,
  quantity,
  saving,
  scope,
  scopeLabel,
  selectedCatalogItem,
  selectedLeadCommissionRate,
  sell,
  sellInputRef,
  showLineNote,
  unit,
}: {
  commission: string;
  commissionInputRef: RefObject<HTMLInputElement | null>;
  hasAmount: boolean;
  notes: string;
  onClearAmounts: () => void;
  onCommissionChange: (value: string) => void;
  onHasAmountChange: (checked: boolean) => void;
  onNotesChange: (value: string) => void;
  onQuantityChange: (value: string) => void;
  onScopeChange: (value: string) => void;
  onSellChange: (value: string) => void;
  onUnitChange: (value: SalesQuoteUnit) => void;
  quantity: string;
  saving: boolean;
  scope: string;
  scopeLabel: string;
  selectedCatalogItem: RateBookLineCatalogItem | null;
  selectedLeadCommissionRate: number | null;
  sell: string;
  sellInputRef: RefObject<HTMLInputElement | null>;
  showLineNote: boolean;
  unit: SalesQuoteUnit;
}) {
  return (
    <>
      <Field label="Quantity / Unit" wide>
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
          <input
            value={quantity}
            onChange={(event) => onQuantityChange(event.target.value)}
            inputMode="decimal"
            aria-label="Quantity"
            className={quoteLineControlClassName}
          />
          <select
            value={unit}
            onChange={(event) => onUnitChange(event.target.value as SalesQuoteUnit)}
            aria-label="Unit"
            className={quoteLineControlClassName}
          >
            {SALES_QUOTE_UNITS.map((quoteUnit) => (
              <option key={quoteUnit} value={quoteUnit}>
                {quoteUnit}
              </option>
            ))}
          </select>
        </div>
      </Field>
      <Field label={scopeLabel} wide>
        {selectedCatalogItem ? (
          <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm font-semibold text-[var(--ink-strong)]">
            {selectedCatalogItem.group}
          </div>
        ) : (
          <textarea
            value={scope}
            onChange={(event) => onScopeChange(event.target.value)}
            rows={3}
            className={quoteLineControlClassName}
          />
        )}
      </Field>
      {showLineNote ? (
        <Field label="Line Note" wide>
          <textarea
            value={notes}
            onChange={(event) => onNotesChange(event.target.value)}
            rows={3}
            className={quoteLineControlClassName}
          />
        </Field>
      ) : null}
      <Field label="Customer Price" wide>
        <label className="inline-flex items-center gap-2 text-sm font-medium text-[var(--ink-soft)]">
          <input
            type="checkbox"
            checked={hasAmount}
            onChange={(event) => onHasAmountChange(event.target.checked)}
            className="h-4 w-4"
          />
          Set price on this line
        </label>
      </Field>
      {hasAmount ? (
        <>
          <Field label="Sell Price">
            <input
              ref={sellInputRef}
              value={sell}
              onChange={(event) => onSellChange(event.target.value)}
              inputMode="decimal"
              className={quoteLineControlClassName}
            />
          </Field>
          <Field label="Commission">
            <input
              ref={commissionInputRef}
              value={commission}
              onChange={(event) => onCommissionChange(event.target.value)}
              inputMode="decimal"
              placeholder={selectedLeadCommissionRate === null ? "" : `Auto ${selectedLeadCommissionRate}%`}
              className={quoteLineControlClassName}
            />
          </Field>
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={onClearAmounts}
              disabled={saving}
              className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] disabled:opacity-50"
            >
              Clear Amounts
            </button>
          </div>
        </>
      ) : null}
    </>
  );
}
