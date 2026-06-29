"use client";

import type { ChangeEvent } from "react";
import {
  ImportGapList,
  ImportImpactCard,
  ImportPreviewList,
  formatInvoiceIdSummary,
} from "@/components/xero-financial-import-preview";
import { formatMoney } from "@/lib/optional-data";
import type { XeroImportPreview } from "@/lib/xero-financial-import-types";

type FinancialImportImpact = {
  invoicesToImport: number;
  invoiceCount: number;
  existingImportedJobCount: number;
  matchedBalanceTotal: number;
  unmatchedBalanceTotal: number;
  matchedJobCount: number;
  unmatchedJobCount: number;
  customersToReview: number;
  paidOrZeroInvoiceCount: number;
  paidOrZeroInvoiceIds: string[];
  creditInvoiceCount: number;
  creditTotal: number;
};

type FinancialImportGaps = {
  missingPhoneCustomers: string[];
  emailConflicts: string[];
  missingInstallerJobs: string[];
};

type FinancialImportSectionProps = {
  canImportPreview: boolean;
  canWork: boolean;
  importGaps: FinancialImportGaps | null;
  importImpact: FinancialImportImpact | null;
  importing: boolean;
  importPreview: XeroImportPreview | null;
  loading: boolean;
  recordCount: number;
  onClearPreview: () => void;
  onExportCurrentView: () => void;
  onFileSelected: (event: ChangeEvent<HTMLInputElement>) => void;
  onImportMatchedRecords: () => void;
};

export default function FinancialImportSection({
  canImportPreview,
  canWork,
  importGaps,
  importImpact,
  importing,
  importPreview,
  loading,
  recordCount,
  onClearPreview,
  onExportCurrentView,
  onFileSelected,
  onImportMatchedRecords,
}: FinancialImportSectionProps) {
  return (
    <section id="xero-sync" className="border border-[var(--line-soft)] bg-white px-4 py-3 shadow-sm">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Financial Import
          </div>
          <h3 className="text-base font-semibold tracking-tight text-[var(--ink-strong)]">
            Import Xero financial records
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          <label className="inline-flex cursor-pointer items-center justify-center border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-2 text-sm font-semibold text-white">
            Choose financial CSV
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={onFileSelected}
              disabled={!canWork || importing}
              className="hidden"
            />
          </label>
          <details className="relative text-sm text-[var(--ink-muted)]">
            <summary className="cursor-pointer border border-[var(--line-soft)] bg-white px-4 py-2 font-semibold text-[var(--ink-soft)] marker:text-[var(--ink-muted)]">
              Utilities
            </summary>
            <div className="mt-2 grid gap-2 border border-[var(--line-soft)] bg-white p-2 shadow-sm sm:absolute sm:right-0 sm:z-10 sm:w-64">
              <button
                type="button"
                onClick={onExportCurrentView}
                disabled={loading || recordCount === 0}
                className="border border-[var(--line-soft)] bg-white px-4 py-2 text-left text-sm font-semibold text-[var(--ink-strong)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Export current view
              </button>
            </div>
          </details>
        </div>
      </div>

      {importPreview && (
        <div className="mt-3 border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="font-semibold text-[var(--ink-strong)]">{importPreview.fileName}</div>
              <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
                {importPreview.sourceRows} source row(s) / {importPreview.matched.length} matched / {importPreview.unmatched.length} needs review / {importPreview.invoiceJobMatches.length} job links / {importPreview.existingImportedInvoiceIds.length} already imported
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onImportMatchedRecords}
                disabled={!canWork || importing || !canImportPreview}
                className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {importing ? "Importing..." : "Import matched records"}
              </button>
              <button
                type="button"
                onClick={onClearPreview}
                className="border border-[var(--line-soft)] bg-white px-3 py-2 text-sm font-medium text-[var(--ink-soft)]"
              >
                Clear Preview
              </button>
            </div>
          </div>

          {importImpact && (
            <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-5">
              <ImportImpactCard
                label="Records"
                value={`${importImpact.invoicesToImport} import`}
                detail={`${importImpact.invoiceCount} invoices in file / ${importImpact.existingImportedJobCount} already in records`}
              />
              <ImportImpactCard
                label="Balance Sync"
                value={formatMoney(importImpact.matchedBalanceTotal + importImpact.unmatchedBalanceTotal)}
                detail={`${formatMoney(importImpact.matchedBalanceTotal)} matched / ${formatMoney(importImpact.unmatchedBalanceTotal)} review`}
              />
              <ImportImpactCard
                label="Job Links"
                value={String(importImpact.matchedJobCount)}
                detail={`${importImpact.unmatchedJobCount} matched customer invoice${importImpact.unmatchedJobCount === 1 ? "" : "s"} without job link`}
              />
              <ImportImpactCard
                label="Review"
                value={String(importImpact.customersToReview)}
                detail="No customers or jobs are created from import"
              />
              <ImportImpactCard
                label="Paid / Credits"
                value={String(importImpact.paidOrZeroInvoiceCount + importImpact.creditInvoiceCount)}
                detail={
                  importImpact.creditInvoiceCount > 0
                    ? `${importImpact.paidOrZeroInvoiceCount} paid-clear / ${formatMoney(importImpact.creditTotal)} credit`
                    : importImpact.paidOrZeroInvoiceIds.length > 0
                      ? `${formatInvoiceIdSummary(importImpact.paidOrZeroInvoiceIds, 8)} paid-clear`
                      : "No paid, zero-due, or credit invoices in this preview"
                }
              />
            </div>
          )}

          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <ImportPreviewList title="Matched customers" rows={importPreview.matched.slice(0, 8)} />
            <ImportPreviewList title="Needs review" rows={importPreview.unmatched.slice(0, 8)} />
          </div>

          {importGaps && (
            <div className="mt-5 grid gap-4 xl:grid-cols-3">
              <ImportGapList
                title="Need phone"
                empty="Every preview customer has a phone or a matched profile phone."
                rows={importGaps.missingPhoneCustomers}
              />
              <ImportGapList
                title="Email check"
                empty="No profile email conflicts in this preview."
                rows={importGaps.emailConflicts}
              />
              <ImportGapList
                title="Review"
                empty="Every import row has a matched customer and job link."
                rows={importGaps.missingInstallerJobs}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
