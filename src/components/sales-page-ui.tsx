import type { ReactNode } from "react";
import QueueFilterStrip, { type QueueFilterStripItem } from "@/components/queue-filter-strip";
import { SalesQuoteWorkspaceHeader, type SalesQuoteWorkspaceHeaderProps } from "@/components/sales-quote-workspace-header";
import {
  getQuoteLineLabel,
  type RecentLeadStatusChange,
} from "@/lib/sales-page-helpers";
import type { SalesQuoteLine } from "@/lib/sales-workspace";

export { UnifiedQuoteLinesPanel } from "@/components/sales-quote-lines-panel";
export {
  QuoteCustomerTabPanel,
  QuoteMaterialsTabPanel,
  QuoteScopeTabPanel,
} from "@/components/sales-quote-customer-scope-panels";
export {
  QuoteHandoffWorkspacePanel,
  QuoteMetric,
  QuoteOverviewTabPanel,
  UnifiedWorkOrderPreviewPanel,
  type QuoteOverviewMetric,
} from "@/components/sales-quote-overview-handoff-panels";
export {
  QuoteApprovalTabPanel,
  QuoteDocumentsTabPanel,
  QuoteHistoryTabPanel,
  QuotePricingTabPanel,
  type QuoteApprovalNotice,
  type QuoteHistoryRow,
  type QuotePricingRow,
} from "@/components/sales-quote-tab-panels";
export { SalesQuoteWorkspaceHeader } from "@/components/sales-quote-workspace-header";
export { QuoteWorkspaceSidebar } from "@/components/sales-quote-sidebar";
export { PriceRuleReviewModal, QuoteLineReviewModal } from "@/components/sales-review-modals";
export { SalesLeadReviewRepairActions } from "@/components/sales-review-actions";
export { PipelineSignalBadges, SalesPipelinePanel } from "@/components/sales-pipeline-panel";
export { Field, InfoBlock, MetricCard, ReadinessCard } from "@/components/sales-page-primitives";

export function SalesPipelineHeader({
  filterItems,
  onNewLead,
  onOpenPriceBook,
}: {
  filterItems: QueueFilterStripItem[];
  onNewLead: () => void;
  onOpenPriceBook: () => void;
}) {
  return (
    <section className="panel-shell p-3 lg:p-3.5">
      <div className="grid gap-3 xl:grid-cols-[1fr_auto] xl:items-center">
        <div className="grid min-w-0 gap-3 lg:grid-cols-[auto_1fr] lg:items-center">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              Sales Pipeline
            </div>
            <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-[var(--ink-strong)]">
              Open leads and active quotes
            </h2>
          </div>
          <div className="min-w-0">
            <QueueFilterStrip items={filterItems} ariaLabel="Sales stage filters" />
          </div>
        </div>

        <div className="flex flex-wrap gap-2 xl:justify-end">
          <button type="button" onClick={onNewLead} className="ops-primary-action px-3.5 py-2 text-sm font-semibold">
            New Lead
          </button>
          <button type="button" onClick={onOpenPriceBook} className="ops-action-link px-3.5 py-2 text-sm font-semibold">
            Price Book
          </button>
        </div>
      </div>
    </section>
  );
}

export function SalesWorkspaceUnavailablePanel() {
  return (
    <section className="panel-section p-6">
      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
        Sales
      </div>
      <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
        Sales workspace is not ready
      </h3>
      <div className="mt-4 border border-dashed border-[var(--line-strong)] bg-[var(--panel-alt)] p-5 text-sm text-[var(--ink-muted)]">
        Ask an owner or admin to finish sales access and numbering, then reopen Sales.
      </div>
    </section>
  );
}

export function SalesRecoveryPanel({
  recentLeadStatusChange,
  recentlyRemovedQuoteLine,
  recentlyUpdatedQuoteLine,
  savingStatus,
  savingQuote,
  onUndoLeadStatus,
  onRestoreQuoteLine,
  onRestoreQuoteLineUpdate,
}: {
  recentLeadStatusChange: RecentLeadStatusChange | null;
  recentlyRemovedQuoteLine: SalesQuoteLine | null;
  recentlyUpdatedQuoteLine: SalesQuoteLine | null;
  savingStatus: boolean;
  savingQuote: boolean;
  onUndoLeadStatus: () => void;
  onRestoreQuoteLine: () => void;
  onRestoreQuoteLineUpdate: () => void;
}) {
  if (!recentLeadStatusChange && !recentlyRemovedQuoteLine && !recentlyUpdatedQuoteLine) {
    return null;
  }

  return (
    <section className="mt-5 border border-[#d9bf75] bg-[#fff9e8] p-4 text-[#704f15]">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8a6419]">
            Undo Available
          </div>
          <div className="mt-2 text-xl font-semibold tracking-tight text-[#5f4210]">
            Latest reversible changes
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-3 lg:min-w-[640px]">
          {recentLeadStatusChange ? (
            <div className="border border-[#e6cf8f] bg-white p-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8a6419]">
                Stage
              </div>
              <div className="mt-1 text-sm font-semibold text-[#5f4210]">
                {recentLeadStatusChange.previousStatus} to {recentLeadStatusChange.nextStatus}
              </div>
              <button
                type="button"
                onClick={onUndoLeadStatus}
                disabled={savingStatus}
                className="mt-3 border border-[#d9bf75] bg-[#fff9e8] px-3 py-2 text-xs font-semibold text-[#704f15] disabled:opacity-50"
              >
                {savingStatus ? "Restoring..." : `Undo to ${recentLeadStatusChange.previousStatus}`}
              </button>
            </div>
          ) : null}
          {recentlyRemovedQuoteLine ? (
            <div className="border border-[#e6cf8f] bg-white p-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8a6419]">
                Deleted Line
              </div>
              <div className="mt-1 text-sm font-semibold text-[#5f4210]">
                {getQuoteLineLabel(recentlyRemovedQuoteLine)}
              </div>
              <button
                type="button"
                onClick={onRestoreQuoteLine}
                disabled={savingQuote}
                className="mt-3 border border-[#d9bf75] bg-[#fff9e8] px-3 py-2 text-xs font-semibold text-[#704f15] disabled:opacity-50"
              >
                {savingQuote ? "Restoring..." : "Restore Deleted Line"}
              </button>
            </div>
          ) : null}
          {recentlyUpdatedQuoteLine ? (
            <div className="border border-[#e6cf8f] bg-white p-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8a6419]">
                Edited Line
              </div>
              <div className="mt-1 text-sm font-semibold text-[#5f4210]">
                {getQuoteLineLabel(recentlyUpdatedQuoteLine)}
              </div>
              <button
                type="button"
                onClick={onRestoreQuoteLineUpdate}
                disabled={savingQuote}
                className="mt-3 border border-[#d9bf75] bg-[#fff9e8] px-3 py-2 text-xs font-semibold text-[#704f15] disabled:opacity-50"
              >
                {savingQuote ? "Restoring..." : "Undo Line Edit"}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function SalesQuoteWorkspacePanel({
  hasLead,
  headerProps,
  tabContent,
}: {
  hasLead: boolean;
  headerProps: SalesQuoteWorkspaceHeaderProps | null;
  tabContent: ReactNode;
}) {
  return (
    <section id="sales-quote-workspace" className="panel-section scroll-mt-28 overflow-hidden">
      {!hasLead || !headerProps ? (
        <div className="p-6 text-sm font-medium text-[var(--ink-muted)]">No lead selected.</div>
      ) : (
        <>
          <SalesQuoteWorkspaceHeader {...headerProps} />
          <div className="bg-[var(--panel-alt)] p-3">{tabContent}</div>
        </>
      )}
    </section>
  );
}
