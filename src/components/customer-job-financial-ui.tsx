import type { ReactNode } from "react";
import Link from "next/link";
import { EmptyPanel } from "@/components/feedback-state";
import QueueFilterStrip, { type QueueFilterStripItem } from "@/components/queue-filter-strip";
import {
  formatCurrency,
  getAmountPaid,
  getBalanceDue,
  getInvoiceTotal,
  normalizeInvoiceStatus,
  summarizeInvoiceCollection,
  type InvoiceRow,
} from "@/lib/customer-financials";
import {
  formatCustomerDateLabel,
  getCustomerInvoiceFocusTitle,
  getCustomerInvoiceSourceDisplayLabel,
  getCustomerJobWorkflowBadges,
  getCustomerWorkOrderRows,
  type CustomerInvoiceFocus,
  type CustomerJobWithDerived,
} from "@/lib/customer-detail-page-helpers";
import { formatOperationalQty } from "@/lib/operational-workspace";
import { cleanDisplayValue, formatJobNumber } from "@/lib/job-workflow";

export function CustomerJobSection({
  title,
  helper,
  jobs,
  emptyLabel,
  canEmailDocuments,
  hasCustomerEmail,
  emailingJobId,
  onEmailDocuments,
  action,
}: {
  title: string;
  helper: string;
  jobs: CustomerJobWithDerived[];
  emptyLabel: string;
  canEmailDocuments: boolean;
  hasCustomerEmail: boolean;
  emailingJobId: string | null;
  onEmailDocuments: (job: CustomerJobWithDerived) => void;
  action?: ReactNode;
}) {
  const visibleJobs = jobs.slice(0, 10);
  const hiddenJobCount = Math.max(jobs.length - visibleJobs.length, 0);

  return (
    <section
      id="customer-jobs"
      aria-label={`${title}: ${helper}`}
      className="panel-section flex h-full flex-col scroll-mt-28 border-l-4 border-l-[#245c63] bg-white p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Jobs
          </div>
          <h3 className="mt-2 text-[1.5rem] font-semibold tracking-tight text-[var(--ink-strong)]">
            {title}
          </h3>
        </div>
        {action}
      </div>

      <div className="mt-5 min-h-0 flex-1">
        {jobs.length === 0 ? (
          <EmptyPanel label={emptyLabel} />
        ) : (
          <div className="h-full overflow-y-auto pr-1">
            <div className="grid gap-2">
              {visibleJobs.map((job) => {
                const workOrders = getCustomerWorkOrderRows(job);
                const needsPoSetup = workOrders.some((workOrder) => workOrder.needsPoSetup);
                return (
                  <div
                    key={job.id}
                    className="border border-[#c8d8da] bg-white px-3 py-2.5 text-[13px] text-[var(--ink-soft)]"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <Link
                          href={`/jobs/${job.id}`}
                          className="font-semibold text-[var(--ink-strong)] underline-offset-2 hover:underline"
                        >
                          Parent Job #{formatJobNumber(job.job_number)}
                        </Link>
                        <div className="mt-1 text-xs text-[var(--ink-muted)]">
                          {needsPoSetup
                            ? `PO setup needed / ${formatOperationalQty(job)}`
                            : `${workOrders.length} work order${workOrders.length === 1 ? "" : "s"} / ${formatOperationalQty(job)}`}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onEmailDocuments(job)}
                        disabled={!canEmailDocuments || !hasCustomerEmail || emailingJobId === job.id}
                        aria-label={`Email customer documents for parent job ${formatJobNumber(job.job_number)}`}
                        title={hasCustomerEmail ? "Email customer-facing documents" : "Add customer email first"}
                        className="w-fit border border-[var(--line-soft)] bg-white px-2.5 py-1.5 text-xs font-medium text-[var(--ink-soft)] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {emailingJobId === job.id ? "Emailing..." : "Email Docs"}
                      </button>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {getCustomerJobWorkflowBadges(job).map((badge) => (
                        <div
                          key={`${job.id}-${badge.label}`}
                          className={`inline-flex items-center px-2.5 py-1 text-[11px] font-medium ${badge.className}`}
                        >
                          {badge.label}
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 overflow-hidden border border-[var(--line-soft)]">
                      <div className="grid grid-cols-[minmax(92px,0.9fr)_minmax(130px,1.2fr)_86px] gap-px bg-[var(--line-soft)] text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)] sm:grid-cols-[minmax(112px,0.9fr)_minmax(150px,1.2fr)_90px_110px_98px]">
                        <div className="bg-[var(--panel-alt)] px-2 py-1.5">PO / WO</div>
                        <div className="bg-[var(--panel-alt)] px-2 py-1.5">Work</div>
                        <div className="bg-[var(--panel-alt)] px-2 py-1.5">Qty</div>
                        <div className="hidden bg-[var(--panel-alt)] px-2 py-1.5 sm:block">Schedule</div>
                        <div className="hidden bg-[var(--panel-alt)] px-2 py-1.5 sm:block">Status</div>
                      </div>
                      <div className="divide-y divide-[var(--line-soft)]">
                        {workOrders.map((workOrder) => (
                          <Link
                            key={workOrder.id}
                            href={workOrder.openHref}
                            aria-label={`${workOrder.poNumber}: ${workOrder.materialLabel}. ${workOrder.quantityLabel}. ${workOrder.scheduleLabel}. ${workOrder.statusLabel}`}
                            className="grid grid-cols-[minmax(92px,0.9fr)_minmax(130px,1.2fr)_86px] gap-2 px-2 py-2 text-xs hover:bg-[var(--panel-alt)] sm:grid-cols-[minmax(112px,0.9fr)_minmax(150px,1.2fr)_90px_110px_98px]"
                          >
                            <div
                              className={
                                workOrder.needsPoSetup
                                  ? "font-semibold text-[#6f4f14]"
                                  : "font-semibold text-[var(--accent-dark)]"
                              }
                            >
                              {workOrder.poNumber}
                            </div>
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-[var(--ink-strong)]" title={workOrder.materialLabel}>
                                {workOrder.materialLabel}
                              </div>
                              <div className="mt-0.5 truncate text-[var(--ink-muted)]" title={workOrder.installerLabel}>
                                {workOrder.installerLabel}
                              </div>
                            </div>
                            <div className="font-semibold text-[var(--ink-strong)]">{workOrder.quantityLabel}</div>
                            <div className="hidden text-[var(--ink-strong)] sm:block">{workOrder.scheduleLabel}</div>
                            <div className="hidden sm:block">
                              <span className={`inline-flex border px-2 py-0.5 text-[11px] font-semibold ${workOrder.statusClassName}`}>
                                {workOrder.statusLabel}
                              </span>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      {hiddenJobCount > 0 ? (
        <div className="mt-3 border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-medium text-[var(--ink-muted)]">
          Showing 10 of {jobs.length}. Use the filters above to narrow the list.
        </div>
      ) : null}
    </section>
  );
}

export function CustomerInvoiceSection({
  invoices,
  summary,
  activeFilter,
  paidInvoiceCount,
  onChangeFilter,
  billingContext,
}: {
  invoices: InvoiceRow[];
  summary: ReturnType<typeof summarizeInvoiceCollection>;
  activeFilter: CustomerInvoiceFocus;
  paidInvoiceCount: number;
  onChangeFilter: (value: CustomerInvoiceFocus) => void;
  billingContext: ReactNode;
}) {
  const visibleInvoices = invoices.slice(0, 10);
  const hiddenInvoiceCount = Math.max(invoices.length - visibleInvoices.length, 0);
  const invoiceFilterItems: QueueFilterStripItem[] = [
    {
      id: "all",
      label: "All",
      value: summary.invoiceCount,
      active: activeFilter === "all",
      onClick: () => onChangeFilter("all"),
    },
    {
      id: "open",
      label: "Open",
      value: summary.openInvoiceCount,
      active: activeFilter === "open",
      onClick: () => onChangeFilter("open"),
    },
    {
      id: "overdue",
      label: "Overdue",
      value: summary.overdueInvoiceCount,
      active: activeFilter === "overdue",
      onClick: () => onChangeFilter("overdue"),
    },
    {
      id: "paid",
      label: "Paid / $0",
      value: paidInvoiceCount,
      active: activeFilter === "paid",
      onClick: () => onChangeFilter("paid"),
    },
    {
      id: "credit",
      label: "Credits",
      value: summary.creditInvoiceCount,
      active: activeFilter === "credit",
      onClick: () => onChangeFilter("credit"),
    },
  ].filter((item) => item.id === "all" || Number(item.value) > 0 || item.active);

  return (
    <section id="customer-invoices" className="panel-section flex flex-col scroll-mt-28 border-l-4 border-l-slate-500 bg-white p-5">
      <div className="flex flex-col gap-5">
        <div>
          <div className="grid gap-4 2xl:grid-cols-[minmax(0,0.7fr)_minmax(500px,1fr)] 2xl:items-start">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Billing
              </div>
              <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
                {getCustomerInvoiceFocusTitle(activeFilter)}
              </h3>
            </div>
            {billingContext}
          </div>
        </div>

        <QueueFilterStrip items={invoiceFilterItems} ariaLabel="Customer invoice filters" />
      </div>

      <div className="mt-5 min-h-0 flex-1">
        {invoices.length === 0 ? (
          <EmptyPanel label="No invoice data is attached to this customer yet." />
        ) : (
          <div className="h-full overflow-y-auto pr-1">
            <div className="grid gap-2">
              {visibleInvoices.map((invoice) => {
                const sourceDisplay = getCustomerInvoiceSourceDisplayLabel(invoice);

                return (
                  <div
                    key={invoice.id}
                    className="border border-[#e2d4bf] bg-white px-3 py-2.5 text-sm text-[var(--ink-soft)]"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="font-semibold text-[var(--ink-strong)]">
                          {cleanDisplayValue(invoice.invoice_number) || "--"}
                        </div>
                        <div className="mt-1 text-xs text-[var(--ink-muted)]">
                          {formatCustomerDateLabel(invoice.invoice_date)}
                        </div>
                      </div>
                      <span className={`w-fit border px-2.5 py-1 text-xs font-semibold ${sourceDisplay.className}`}>
                        {sourceDisplay.label}
                      </span>
                    </div>

                    <div className="mt-2 grid gap-2 text-xs sm:grid-cols-3">
                      <div>
                        <div className="font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Status</div>
                        <div className="mt-1 text-[var(--ink-strong)]">
                          {normalizeInvoiceStatus(invoice.invoice_status)}
                        </div>
                      </div>
                      <div>
                        <div className="font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Total</div>
                        <div className="mt-1 text-[var(--ink-strong)]">{formatCurrency(getInvoiceTotal(invoice))}</div>
                      </div>
                      <div>
                        <div className="font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Balance</div>
                        <div className="mt-1 text-[var(--ink-strong)]">{formatCurrency(getBalanceDue(invoice))}</div>
                      </div>
                    </div>

                    <div className="mt-2 text-xs text-[var(--ink-muted)]">
                      Paid {formatCurrency(getAmountPaid(invoice))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      {hiddenInvoiceCount > 0 ? (
        <div className="mt-3 border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-medium text-[var(--ink-muted)]">
          Showing 10 of {invoices.length}. Use the counters above to narrow the list.
        </div>
      ) : null}
    </section>
  );
}
