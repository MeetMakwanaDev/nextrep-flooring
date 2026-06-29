import Link from "next/link";
import { EmptyPanel, LoadingPanel } from "@/components/feedback-state";
import type { InstallerBillSummary } from "@/lib/installer-bill-groups";
import {
  formatDateLabel,
  formatMoney,
} from "@/lib/optional-data";
import {
  getCollectionDetail,
  getCollectionDetailSegments,
  getCollectionPriority,
  getCustomerName,
  type FinancialBalanceTotals,
  type FinancialRow,
} from "@/lib/financials-page-helpers";

type FinancialOverviewTotals = {
  invoice: number;
  paid: number;
  jobs: number;
  open: number;
};

function FinancialSimpleMetric({
  label,
  value,
  detail,
  tone = "neutral",
}: {
  label: string;
  value: string;
  detail: string;
  tone?: "neutral" | "green";
}) {
  return (
    <div className="panel-section px-4 py-3">
      <div className="text-xs font-medium text-[var(--ink-muted)]">{label}</div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">{value}</div>
      <div className={`mt-1 text-xs font-medium ${tone === "green" ? "text-green-700" : "text-[var(--ink-muted)]"}`}>
        {detail}
      </div>
    </div>
  );
}

function FinancialMiniBar({ label, value, max }: { label: string; value: number; max: number }) {
  const width = `${Math.max(4, Math.round((value / Math.max(max, 1)) * 100))}%`;

  return (
    <div className="grid gap-2 md:grid-cols-[190px_minmax(0,1fr)_100px] md:items-center">
      <div className="truncate text-sm font-medium text-[var(--ink-strong)]">{label}</div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-blue-500" style={{ width }} />
      </div>
      <div className="text-right text-sm font-semibold text-[var(--ink-strong)]">{formatMoney(value)}</div>
    </div>
  );
}

export function FinancialsOverviewSection({
  collectionQueue,
  financialBalanceTotals,
  installerBillSummary,
  totals,
  onViewOpenBalances,
}: {
  collectionQueue: FinancialRow[];
  financialBalanceTotals: FinancialBalanceTotals;
  installerBillSummary: InstallerBillSummary;
  totals: FinancialOverviewTotals;
  onViewOpenBalances: () => void;
}) {
  const topBalances = collectionQueue.slice(0, 6);
  const maxBalance = Math.max(...topBalances.map((item) => Number(item.balance_due || 0)), 1);

  return (
    <section className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <FinancialSimpleMetric
          label="Invoice Total"
          value={formatMoney(totals.invoice)}
          detail={`${totals.jobs} linked job${totals.jobs === 1 ? "" : "s"}`}
        />
        <FinancialSimpleMetric
          label="Net Owed"
          value={formatMoney(financialBalanceTotals.netOwed)}
          detail={`${totals.open} open balance${totals.open === 1 ? "" : "s"}`}
          tone="green"
        />
        <FinancialSimpleMetric
          label="Installer Bills"
          value={formatMoney(installerBillSummary.openAmount)}
          detail={`${installerBillSummary.bills} weekly bill${installerBillSummary.bills === 1 ? "" : "s"}`}
        />
        <FinancialSimpleMetric
          label="Credits"
          value={formatMoney(financialBalanceTotals.creditBalance)}
          detail="Credit balance"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.6fr)]">
        <section className="panel-section p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold tracking-tight text-[var(--ink-strong)]">Open Balance Trend</h3>
              <div className="mt-0.5 text-xs text-[var(--ink-muted)]">Largest current customer balances</div>
            </div>
            <button
              type="button"
              onClick={onViewOpenBalances}
              aria-label="View all open balance trend rows"
              className="ops-action-link px-3 py-2 text-xs font-semibold"
            >
              View All
            </button>
          </div>
          <div className="mt-5 space-y-3">
            {topBalances.map((row) => (
              <FinancialMiniBar
                key={`finance-bar-${row.id}`}
                label={getCustomerName(row)}
                value={Number(row.balance_due || 0)}
                max={maxBalance}
              />
            ))}
            {collectionQueue.length === 0 ? (
              <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-6 text-center text-sm text-[var(--ink-muted)]">
                No positive balances in this view.
              </div>
            ) : null}
          </div>
        </section>

        <section className="panel-section p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold tracking-tight text-[var(--ink-strong)]">Cash Summary</h3>
            <span className="text-xs font-semibold text-[var(--ink-muted)]">Current view</span>
          </div>
          <div className="mt-4 divide-y divide-[var(--line-soft)] text-sm">
            <div className="flex items-center justify-between py-2">
              <span className="text-[var(--ink-muted)]">Paid</span>
              <span className="font-semibold text-[var(--ink-strong)]">{formatMoney(totals.paid)}</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-[var(--ink-muted)]">Open due</span>
              <span className="font-semibold text-[var(--ink-strong)]">{formatMoney(financialBalanceTotals.openDueBalance)}</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-[var(--ink-muted)]">Ready installer bills</span>
              <span className="font-semibold text-[var(--ink-strong)]">{formatMoney(installerBillSummary.readyAmount)}</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-[var(--ink-muted)]">Net customer balance</span>
              <span className="font-semibold text-green-700">{formatMoney(financialBalanceTotals.netOwed)}</span>
            </div>
          </div>
        </section>
      </div>
    </section>
  );
}

export function CustomerReceivablesSection({
  collectionQueue,
  loading,
  onOpenManualBalance,
  onViewOpenBalances,
}: {
  collectionQueue: FinancialRow[];
  loading: boolean;
  onOpenManualBalance: (row: FinancialRow) => void;
  onViewOpenBalances: () => void;
}) {
  return (
    <section id="customer-receivables" className="border border-[var(--line-soft)] bg-white px-4 py-3 shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Customer Receivables
          </div>
          <h3 className="mt-1 text-base font-semibold tracking-tight text-[var(--ink-strong)]">
            Highest open balances
          </h3>
        </div>
        <button
          type="button"
          onClick={onViewOpenBalances}
          aria-label="View all highest open balances"
          className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] hover:border-[var(--line-strong)]"
        >
          View All
        </button>
      </div>

      <div className="mt-3 overflow-hidden border border-[var(--line-soft)] bg-white">
        {loading ? (
          <LoadingPanel label="Loading collection queue..." />
        ) : collectionQueue.length === 0 ? (
          <EmptyPanel label="No positive balances in this view." />
        ) : (
          collectionQueue.map((row) => {
            const collectionPriority = getCollectionPriority(row);
            const collectionIsOverdue = collectionPriority === "Overdue";
            const collectionDetailSegments = getCollectionDetailSegments(row);

            return (
              <div
                key={`collection-${row.id}`}
                className="grid gap-3 border-b border-[var(--line-soft)] px-3 py-2.5 last:border-b-0 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="truncate text-sm font-semibold text-[var(--ink-strong)]">
                      {getCustomerName(row)}
                    </div>
                    <span className="inline-flex items-center gap-1.5 border border-[var(--line-soft)] bg-[var(--panel-alt)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                      {collectionIsOverdue ? (
                        <span className="h-1.5 w-1.5 rounded-full bg-red-600" aria-hidden="true" />
                      ) : null}
                      {collectionPriority}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {collectionDetailSegments.length > 0 ? (
                      collectionDetailSegments.map((segment) => (
                        <span
                          key={`${row.id}-${segment.label}`}
                          className={`inline-flex border px-2 py-0.5 text-xs font-medium ${
                            segment.tone === "balance"
                              ? "border-red-100 bg-red-50 text-red-700"
                              : segment.tone === "info"
                                ? "border-blue-100 bg-blue-50 text-blue-800"
                                : "border-[var(--line-soft)] bg-[var(--panel-alt)] text-[var(--ink-muted)]"
                          }`}
                        >
                          {segment.label}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-[var(--ink-muted)]">{getCollectionDetail(row)}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 md:justify-end">
                  <div className="text-right">
                    <button
                      type="button"
                      onClick={() => onOpenManualBalance(row)}
                      className="text-right text-base font-semibold text-[var(--ink-strong)] underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-[var(--line-strong)]"
                      aria-label={`Adjust balance for ${getCustomerName(row)}`}
                    >
                      {formatMoney(row.balance_due)}
                    </button>
                    <div className="text-xs text-[var(--ink-muted)]">
                      {formatDateLabel(row.last_synced_at)}
                    </div>
                  </div>
                  <Link
                    href={`/customers/${row.customer_id}`}
                    aria-label={`Open customer account for ${getCustomerName(row)}`}
                    className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] hover:border-[var(--line-strong)]"
                  >
                    Open
                  </Link>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
