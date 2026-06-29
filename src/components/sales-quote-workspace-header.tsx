"use client";

import Link from "next/link";
import type { QuoteWorkspaceTab, VisibleQuoteWorkspaceTab } from "@/lib/sales-page-helpers";

export type SalesQuoteWorkspaceHeaderProps = {
  quoteNumber: string;
  leadName: string;
  statusLabel: string;
  statusClassName: string;
  createdLabel: string;
  updatedLabel: string;
  expirationLabel: string;
  ownerLabel: string;
  tabs: Array<{ id: VisibleQuoteWorkspaceTab; label: string }>;
  activeTab: QuoteWorkspaceTab;
  approvalSaved: boolean;
  linkedJobId: string | null;
  hasCustomer: boolean;
  hasQuoteLines: boolean;
  customerApprovalReady: boolean;
  savingStatus: boolean;
  savingJob: boolean;
  savingConversion: boolean;
  isLost: boolean;
  lostDisabled: boolean;
  onReturnToPipeline: () => void;
  onEditQuoteLines: () => void;
  onPreviewQuote: () => void;
  onSendToCustomer: () => void;
  onLostQuote: () => void;
  onReopenQuote: () => void;
  onRecordApproval: () => void;
  onCreateJob: () => void;
  onCreateCustomerAndJob: () => void;
  onTabChange: (tab: VisibleQuoteWorkspaceTab) => void;
};

export function SalesQuoteWorkspaceHeader({
  quoteNumber,
  leadName,
  statusLabel,
  statusClassName,
  createdLabel,
  updatedLabel,
  expirationLabel,
  ownerLabel,
  tabs,
  activeTab,
  approvalSaved,
  linkedJobId,
  hasCustomer,
  hasQuoteLines,
  customerApprovalReady,
  savingStatus,
  savingJob,
  savingConversion,
  isLost,
  lostDisabled,
  onReturnToPipeline,
  onEditQuoteLines,
  onPreviewQuote,
  onSendToCustomer,
  onLostQuote,
  onReopenQuote,
  onRecordApproval,
  onCreateJob,
  onCreateCustomerAndJob,
  onTabChange,
}: SalesQuoteWorkspaceHeaderProps) {
  function isTabActive(tabId: VisibleQuoteWorkspaceTab) {
    return activeTab === tabId || (activeTab === "labor" && tabId === "pricing") || (activeTab === "notes" && tabId === "overview");
  }

  return (
    <div className="border-b border-[var(--line-soft)] bg-white px-4 py-3">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onReturnToPipeline}
              className="inline-flex min-h-8 items-center border border-[var(--line-soft)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--ink-soft)] transition hover:border-[var(--line-strong)] hover:text-[var(--ink-strong)]"
            >
              Pipeline
            </button>
            <span className="text-xs font-semibold text-[var(--ink-muted)]">Quote Workspace</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xl font-semibold tracking-tight text-[var(--ink-strong)]">{quoteNumber}</h3>
            <span className={`border px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${statusClassName}`}>
              {statusLabel}
            </span>
            <span className="min-w-0 truncate text-lg font-semibold text-[var(--ink-soft)]">- {leadName}</span>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--ink-muted)]">
            <span>Created {createdLabel}</span>
            <span>Updated {updatedLabel}</span>
            <span>{expirationLabel}</span>
            <span>{ownerLabel}</span>
          </div>
        </div>

        <aside className="w-full shrink-0 lg:w-72">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onEditQuoteLines}
              aria-label="Add or Edit Quote Lines"
              className="min-h-8 border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-1.5 text-left text-xs font-semibold text-[var(--ink-soft)] transition hover:border-[var(--line-strong)] hover:bg-white hover:text-[var(--ink-strong)]"
            >
              Add / Edit Lines
            </button>
            <button
              type="button"
              onClick={onPreviewQuote}
              className="min-h-8 border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-1.5 text-left text-xs font-semibold text-blue-700 transition hover:border-blue-200 hover:bg-blue-50"
            >
              Preview Quote
            </button>
            <button
              type="button"
              onClick={onSendToCustomer}
              disabled={!hasQuoteLines || savingStatus}
              className="min-h-8 border border-blue-200 bg-blue-50 px-3 py-1.5 text-left text-xs font-semibold text-blue-800 transition hover:border-blue-300 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Send to Customer
            </button>
            <button
              type="button"
              onClick={isLost ? onReopenQuote : onLostQuote}
              disabled={lostDisabled}
              className={
                isLost
                  ? "min-h-8 border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-left text-xs font-semibold text-emerald-800 transition hover:border-emerald-300 hover:bg-white disabled:opacity-50"
                  : "min-h-8 border border-red-100 bg-white px-3 py-1.5 text-left text-xs font-semibold text-red-700 transition hover:border-red-200 hover:bg-red-50 disabled:opacity-50"
              }
            >
              {isLost ? "Reopen Quote" : "Lost Quote"}
            </button>
          </div>
          <button
            type="button"
            onClick={onRecordApproval}
            className="mt-1.5 min-h-8 w-full border border-[var(--line-soft)] bg-white px-3 py-1.5 text-left text-xs font-semibold text-[var(--ink-soft)] transition hover:border-[var(--line-strong)] hover:text-[var(--ink-strong)]"
          >
            {approvalSaved ? "Approval Saved" : "Record Approval"}
          </button>
          {linkedJobId ? (
            <Link
              href={`/jobs/${linkedJobId}`}
              className="mt-1.5 block min-h-8 w-full border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-1.5 text-left text-xs font-semibold text-white"
            >
              Open Job Workspace
            </Link>
          ) : hasCustomer ? (
            <button
              type="button"
              onClick={onCreateJob}
              disabled={savingJob || !hasQuoteLines || !customerApprovalReady}
              className="mt-1.5 min-h-8 w-full border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-1.5 text-left text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingJob ? "Creating..." : "Approve Quote & Create Job"}
            </button>
          ) : (
            <button
              type="button"
              onClick={onCreateCustomerAndJob}
              disabled={savingConversion || !hasQuoteLines}
              className="mt-1.5 min-h-8 w-full border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-1.5 text-left text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingConversion ? "Creating..." : "Create Customer & Job"}
            </button>
          )}
        </aside>
      </div>
      <div className="mt-4 overflow-x-auto">
        <div className="flex min-w-max border-b border-[var(--line-soft)]">
          {tabs.map((tab) => {
            const active = isTabActive(tab.id);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                aria-label={`${active ? "Showing" : "Open"} Quote ${tab.label} tab`}
                aria-pressed={active}
                className={`border-b-2 px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? "border-blue-700 text-blue-700"
                    : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-strong)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
