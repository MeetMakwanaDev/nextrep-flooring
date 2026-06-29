import type { FormEvent } from "react";
import { Field } from "@/components/sales-page-ui";
import TableMessageRow from "@/components/table-message-row";
import { formatMoney } from "@/lib/optional-data";
import {
  SALES_QUOTE_UNITS,
  type SalesPriceRule,
  type SalesQuoteUnit,
} from "@/lib/sales-workspace";

export type SalesPriceRuleAmountCheck = {
  gap: number | null;
  belowMinimum: boolean;
  hasInvalidAmount: boolean;
};

const priceBookControlClassName =
  "w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)]";

export function SalesPricingRulesSection({
  canManage,
  editingPriceRuleId,
  onClearPriceRuleAmounts,
  onCopyRuleMinimumToSuggested,
  onResetPriceRuleDraft,
  onReviewPriceRule,
  onRuleCommissionRateChange,
  onRuleMaterialTypeChange,
  onRuleMinimumRateChange,
  onRuleNotesChange,
  onRuleProductNameChange,
  onRuleSuggestedRateChange,
  onRuleUnitChange,
  onSavePriceRule,
  priceRuleAmountCheck,
  priceRules,
  ruleCommissionRate,
  ruleMaterialType,
  ruleMinimumRate,
  ruleNotes,
  ruleProductName,
  ruleSuggestedRate,
  ruleUnit,
  savingPriceRule,
}: {
  canManage: boolean;
  editingPriceRuleId: string | null;
  onClearPriceRuleAmounts: () => void;
  onCopyRuleMinimumToSuggested: () => void;
  onResetPriceRuleDraft: () => void;
  onReviewPriceRule: (ruleId: string) => void;
  onRuleCommissionRateChange: (value: string) => void;
  onRuleMaterialTypeChange: (value: string) => void;
  onRuleMinimumRateChange: (value: string) => void;
  onRuleNotesChange: (value: string) => void;
  onRuleProductNameChange: (value: string) => void;
  onRuleSuggestedRateChange: (value: string) => void;
  onRuleUnitChange: (value: SalesQuoteUnit) => void;
  onSavePriceRule: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  priceRuleAmountCheck: SalesPriceRuleAmountCheck;
  priceRules: SalesPriceRule[];
  ruleCommissionRate: string;
  ruleMaterialType: string;
  ruleMinimumRate: string;
  ruleNotes: string;
  ruleProductName: string;
  ruleSuggestedRate: string;
  ruleUnit: SalesQuoteUnit;
  savingPriceRule: boolean;
}) {
  return (
    <section className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-4">
      <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Pricing Rules
          </div>
          <h4 className="mt-2 text-lg font-semibold text-[var(--ink-strong)]">
            Minimum and default quote values
          </h4>
          <div className="mt-1 max-w-2xl text-sm leading-6 text-[var(--ink-muted)]">
            Minimum sell is the floor. Default quote is the reusable amount pulled into new quote lines.
          </div>
        </div>
        <div className="text-sm font-semibold text-[var(--ink-soft)]">
          {priceRules.length} active rule{priceRules.length === 1 ? "" : "s"}
        </div>
      </div>

      {canManage ? (
        <form
          id="sales-price-rule-form"
          onSubmit={onSavePriceRule}
          className="mt-4 scroll-mt-28 border border-[var(--line-soft)] bg-white p-4"
        >
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                {editingPriceRuleId ? "Edit Rule" : "Add Rule"}
              </div>
              <div className="mt-1 text-sm text-[var(--ink-muted)]">
                {editingPriceRuleId
                  ? "Update the saved defaults used by future quote lines."
                  : "Save a reusable rule for material, labor, or product groups."}
              </div>
            </div>
            {editingPriceRuleId ? (
              <button
                type="button"
                onClick={onResetPriceRuleDraft}
                disabled={savingPriceRule}
                className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] disabled:opacity-50"
              >
                Cancel Edit
              </button>
            ) : null}
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Material">
              <input
                value={ruleMaterialType}
                onChange={(event) => onRuleMaterialTypeChange(event.target.value)}
                className={priceBookControlClassName}
              />
            </Field>
            <Field label="Product">
              <input
                value={ruleProductName}
                onChange={(event) => onRuleProductNameChange(event.target.value)}
                className={priceBookControlClassName}
              />
            </Field>
            <Field label="Unit">
              <select
                value={ruleUnit}
                onChange={(event) => onRuleUnitChange(event.target.value as SalesQuoteUnit)}
                className={priceBookControlClassName}
              >
                {SALES_QUOTE_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Minimum Sell">
              <input
                value={ruleMinimumRate}
                onChange={(event) => onRuleMinimumRateChange(event.target.value)}
                inputMode="decimal"
                className={priceBookControlClassName}
              />
            </Field>
            <Field label="Default Quote">
              <input
                value={ruleSuggestedRate}
                onChange={(event) => onRuleSuggestedRateChange(event.target.value)}
                inputMode="decimal"
                className={priceBookControlClassName}
              />
            </Field>
            <Field label="Commission %">
              <input
                value={ruleCommissionRate}
                onChange={(event) => onRuleCommissionRateChange(event.target.value)}
                inputMode="decimal"
                className={priceBookControlClassName}
              />
            </Field>
            <Field label="Notes" wide>
              <input
                value={ruleNotes}
                onChange={(event) => onRuleNotesChange(event.target.value)}
                className={priceBookControlClassName}
              />
            </Field>
          </div>
          <div
            className={`mt-4 border px-3 py-2 ${
              priceRuleAmountCheck.belowMinimum
                ? "border-red-200 bg-red-50 text-red-700"
                : priceRuleAmountCheck.hasInvalidAmount
                  ? "border-slate-200 bg-slate-50 text-slate-700"
                  : "border-[var(--line-soft)] bg-[var(--panel-alt)] text-[var(--ink-soft)]"
            }`}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm font-medium">
                {priceRuleAmountCheck.hasInvalidAmount
                  ? "Fix invalid pricing numbers before saving."
                  : priceRuleAmountCheck.belowMinimum
                    ? "Default quote is below minimum sell."
                    : priceRuleAmountCheck.gap === null
                      ? "Set minimum and default quote values for this rule."
                      : `Margin above minimum: ${formatMoney(priceRuleAmountCheck.gap)}`}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onCopyRuleMinimumToSuggested}
                  disabled={savingPriceRule}
                  className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] disabled:opacity-50"
                >
                  Use Minimum as Default
                </button>
                <button
                  type="button"
                  onClick={onClearPriceRuleAmounts}
                  disabled={savingPriceRule}
                  className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] disabled:opacity-50"
                >
                  Clear Amounts
                </button>
              </div>
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={savingPriceRule}
              className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {savingPriceRule ? "Saving..." : editingPriceRuleId ? "Update Rule" : "Save Rule"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="mt-4 table-wrap border border-[var(--line-soft)] bg-white">
        <table className="ops-table">
          <thead>
            <tr>
              <th>Material</th>
              <th>Product</th>
              <th>Unit</th>
              <th>Minimum Sell</th>
              <th>Default Quote</th>
              <th>Commission</th>
            </tr>
          </thead>
          <tbody>
            {priceRules.length === 0 ? (
              <TableMessageRow colSpan={6} label="No active price rules." />
            ) : (
              priceRules.map((rule) => (
                <tr
                  key={rule.id}
                  tabIndex={0}
                  role="button"
                  onClick={() => onReviewPriceRule(rule.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onReviewPriceRule(rule.id);
                    }
                  }}
                  className={`cursor-pointer outline-none transition hover:bg-[var(--panel-alt)] focus:bg-[var(--panel-alt)] ${
                    editingPriceRuleId === rule.id ? "bg-[var(--panel-alt)]" : ""
                  }`}
                >
                  <td>{rule.material_type}</td>
                  <td>
                    <div>{rule.product_name || "--"}</div>
                    {rule.notes ? <div className="mt-1 text-xs text-[var(--ink-muted)]">{rule.notes}</div> : null}
                  </td>
                  <td>{rule.unit || "--"}</td>
                  <td>{formatMoney(rule.minimum_rate)}</td>
                  <td>{formatMoney(rule.suggested_rate)}</td>
                  <td>
                    {rule.commission_rate === null || rule.commission_rate === undefined
                      ? "--"
                      : `${rule.commission_rate}%`}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
