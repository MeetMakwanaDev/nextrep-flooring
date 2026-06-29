"use client";

import FinancialBalanceQueueTable from "@/components/financial-balance-queue-table";
import QueueFilterStrip, { type QueueFilterStripItem } from "@/components/queue-filter-strip";
import SearchSuggestionInput, { type SearchSuggestion } from "@/components/search-suggestion-input";
import { FinancialReadout } from "@/components/financials-page-ui";
import { formatMoney } from "@/lib/optional-data";
import {
  INVOICE_FILTER_STATUS_OPTIONS,
  type FinancialRow,
} from "@/lib/financials-page-helpers";

export { FinancialManualBalanceModal } from "@/components/financial-manual-balance-modal";

type FinancialBalanceQueueTotals = {
  balance: number;
  creditBalance: number;
  credits: number;
  open: number;
  openDueBalance: number;
  overdue: number;
  paidZero: number;
};

type FinancialBalanceQueueModalProps = {
  balanceFilter: string;
  financialSearchSuggestions: SearchSuggestion[];
  loading: boolean;
  page: number;
  records: FinancialRow[];
  search: string;
  statusFilter: string;
  totalCount: number;
  totalPages: number;
  totals: FinancialBalanceQueueTotals;
  onBalanceFilterChange: (value: string) => void;
  onClose: () => void;
  onOpenManualBalance: (row: FinancialRow) => void;
  onPageChange: (page: number | ((current: number) => number)) => void;
  onSearchChange: (value: string) => void;
  onStatusFilterChange: (value: string) => void;
};

export function FinancialBalanceQueueModal({
  balanceFilter,
  financialSearchSuggestions,
  loading,
  page,
  records,
  search,
  statusFilter,
  totalCount,
  totalPages,
  totals,
  onBalanceFilterChange,
  onClose,
  onOpenManualBalance,
  onPageChange,
  onSearchChange,
  onStatusFilterChange,
}: FinancialBalanceQueueModalProps) {
  function applyFilter(nextBalanceFilter: string, nextStatusFilter: string) {
    onBalanceFilterChange(nextBalanceFilter);
    onStatusFilterChange(nextStatusFilter);
    onPageChange(1);
  }

  const queueFilters = ([
    {
      id: "open",
      label: "Open due",
      value: totals.open,
      active: balanceFilter === "open" && statusFilter === "all",
      onClick: () => applyFilter("open", "all"),
    },
    {
      id: "overdue",
      label: "Overdue",
      value: totals.overdue,
      active: balanceFilter === "open" && statusFilter === "Overdue",
      onClick: () => applyFilter("open", "Overdue"),
    },
    {
      id: "credits",
      label: "Credits",
      value: totals.credits,
      active: balanceFilter === "credit",
      onClick: () => applyFilter("credit", "all"),
    },
    {
      id: "paid",
      label: "Paid / $0",
      value: totals.paidZero,
      active: balanceFilter === "paid",
      onClick: () => applyFilter("paid", "all"),
    },
  ] satisfies QueueFilterStripItem[]).filter(
    (item) => item.id === "open" || Number(item.value) > 0 || item.active
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 py-8"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="balance-queue-title"
        className="flex max-h-[90vh] w-full max-w-[1280px] flex-col overflow-hidden border border-[var(--line-soft)] bg-white shadow-[0_24px_80px_rgba(15,23,42,0.22)]"
      >
        <div className="flex shrink-0 flex-col gap-4 border-b border-[var(--line-soft)] bg-white px-5 py-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Customer Balances
            </div>
            <h3
              id="balance-queue-title"
              className="mt-1 text-xl font-semibold tracking-tight text-[var(--ink-strong)]"
            >
              Balance queue
            </h3>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              {records.length} visible of {totalCount}. Review open invoices, credits, and customer drilldowns.
            </p>
          </div>
          <div className="flex flex-col gap-3 xl:items-end">
            <div className="grid min-w-full gap-px overflow-hidden border border-[var(--line-soft)] bg-[var(--line-soft)] sm:min-w-[520px] sm:grid-cols-3">
              <FinancialReadout label="Open due" value={String(totals.open)} detail={formatMoney(totals.openDueBalance)} />
              <FinancialReadout label="Visible net" value={formatMoney(totals.balance)} detail={`${totals.overdue} overdue`} />
              <FinancialReadout label="Credits" value={String(totals.credits)} detail={formatMoney(totals.creditBalance)} />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="self-start border border-[var(--line-soft)] bg-white px-3 py-2 text-sm font-semibold text-[var(--ink-soft)] hover:border-[var(--line-strong)] xl:self-end"
            >
              Close
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="border border-[var(--line-soft)] bg-white p-3">
            <QueueFilterStrip className="mb-3" items={queueFilters} ariaLabel="Balance queue filters" />

            <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_170px_190px]">
              <SearchSuggestionInput
                id="financial-search"
                value={search}
                onChange={onSearchChange}
                suggestions={financialSearchSuggestions}
                placeholder="Search customer, invoice, status"
                inputClassName="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2.5 text-sm text-[var(--ink-strong)] outline-none placeholder:text-[var(--ink-muted)] focus:border-[var(--line-strong)] focus:bg-white"
              />
              <select
                value={balanceFilter}
                onChange={(event) => {
                  onBalanceFilterChange(event.target.value);
                  onPageChange(1);
                }}
                className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2.5 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
              >
                <option value="all">All Balances</option>
                <option value="open">Open Due</option>
                <option value="credit">Credits</option>
                <option value="paid">Paid / $0</option>
              </select>
              <select
                value={statusFilter}
                onChange={(event) => {
                  onStatusFilterChange(event.target.value);
                  onPageChange(1);
                }}
                className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2.5 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
              >
                <option value="all">All Statuses</option>
                {INVOICE_FILTER_STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <FinancialBalanceQueueTable
            loading={loading}
            page={page}
            records={records}
            totalPages={totalPages}
            onOpenManualBalance={onOpenManualBalance}
            onPageChange={onPageChange}
          />
        </div>
      </section>
    </div>
  );
}
