"use client";

import type { FormEvent } from "react";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import { SalesCommissionRulesSection } from "@/components/sales-price-book-sections";
import {
  SalesPricingRulesSection,
  type SalesPriceRuleAmountCheck,
} from "@/components/sales-price-rule-section";
import {
  type SalesPriceRule,
  type SalespersonProfile,
  type SalesQuoteUnit,
} from "@/lib/sales-workspace";

type MaybePromise<T> = T | Promise<T>;

export type { SalesPriceRuleAmountCheck } from "@/components/sales-price-rule-section";

type SalesPriceBookModalProps = {
  canManage: boolean;
  commissionNotes: string;
  commissionPerson: SalespersonProfile | null;
  commissionPersonId: string;
  commissionRateValue: string;
  editingPriceRuleId: string | null;
  message: string;
  open: boolean;
  priceRuleAmountCheck: SalesPriceRuleAmountCheck;
  priceRules: SalesPriceRule[];
  ruleCommissionRate: string;
  ruleMaterialType: string;
  ruleMinimumRate: string;
  ruleNotes: string;
  ruleProductName: string;
  ruleSuggestedRate: string;
  ruleUnit: SalesQuoteUnit;
  salespeople: SalespersonProfile[];
  savingCommission: boolean;
  savingPriceRule: boolean;
  onClearPriceRuleAmounts: () => void;
  onClose: () => void;
  onCommissionNotesChange: (value: string) => void;
  onCommissionPersonChange: (value: string) => void;
  onCommissionRateChange: (value: string) => void;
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
  onSaveCommissionRate: (event: FormEvent<HTMLFormElement>) => MaybePromise<void>;
  onSavePriceRule: (event: FormEvent<HTMLFormElement>) => MaybePromise<void>;
};

export default function SalesPriceBookModal({
  canManage,
  commissionNotes,
  commissionPerson,
  commissionPersonId,
  commissionRateValue,
  editingPriceRuleId,
  message,
  open,
  priceRuleAmountCheck,
  priceRules,
  ruleCommissionRate,
  ruleMaterialType,
  ruleMinimumRate,
  ruleNotes,
  ruleProductName,
  ruleSuggestedRate,
  ruleUnit,
  salespeople,
  savingCommission,
  savingPriceRule,
  onClearPriceRuleAmounts,
  onClose,
  onCommissionNotesChange,
  onCommissionPersonChange,
  onCommissionRateChange,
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
  onSaveCommissionRate,
  onSavePriceRule,
}: SalesPriceBookModalProps) {
  if (!open) return null;

  return (
    <OperationalDrilldownModal
      eyebrow="Price Book"
      title="Sales pricing rules"
      onClose={onClose}
      busy={savingCommission || savingPriceRule}
      maxWidthClassName="max-w-5xl"
      bodyClassName="space-y-5 p-6"
    >
      {message ? (
        <div className="border border-[var(--line-soft)] bg-white px-4 py-3 text-sm text-[var(--ink-soft)]">
          {message}
        </div>
      ) : null}

      <SalesCommissionRulesSection
        canManage={canManage}
        commissionNotes={commissionNotes}
        commissionPerson={commissionPerson}
        commissionPersonId={commissionPersonId}
        commissionRateValue={commissionRateValue}
        onCommissionNotesChange={onCommissionNotesChange}
        onCommissionPersonChange={onCommissionPersonChange}
        onCommissionRateChange={onCommissionRateChange}
        onSaveCommissionRate={onSaveCommissionRate}
        salespeople={salespeople}
        savingCommission={savingCommission}
      />

      <SalesPricingRulesSection
        canManage={canManage}
        editingPriceRuleId={editingPriceRuleId}
        onClearPriceRuleAmounts={onClearPriceRuleAmounts}
        onCopyRuleMinimumToSuggested={onCopyRuleMinimumToSuggested}
        onResetPriceRuleDraft={onResetPriceRuleDraft}
        onReviewPriceRule={onReviewPriceRule}
        onRuleCommissionRateChange={onRuleCommissionRateChange}
        onRuleMaterialTypeChange={onRuleMaterialTypeChange}
        onRuleMinimumRateChange={onRuleMinimumRateChange}
        onRuleNotesChange={onRuleNotesChange}
        onRuleProductNameChange={onRuleProductNameChange}
        onRuleSuggestedRateChange={onRuleSuggestedRateChange}
        onRuleUnitChange={onRuleUnitChange}
        onSavePriceRule={onSavePriceRule}
        priceRuleAmountCheck={priceRuleAmountCheck}
        priceRules={priceRules}
        ruleCommissionRate={ruleCommissionRate}
        ruleMaterialType={ruleMaterialType}
        ruleMinimumRate={ruleMinimumRate}
        ruleNotes={ruleNotes}
        ruleProductName={ruleProductName}
        ruleSuggestedRate={ruleSuggestedRate}
        ruleUnit={ruleUnit}
        savingPriceRule={savingPriceRule}
      />
    </OperationalDrilldownModal>
  );
}
