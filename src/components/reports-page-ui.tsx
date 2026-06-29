import Link from "next/link";
import type { ReactNode } from "react";
import TableMessageRow from "@/components/table-message-row";
import { JOB_STATUS, cleanDisplayValue } from "@/lib/job-workflow";
import {
  getOperationalInstallerName,
  getOperationalRelatedName,
  getOperationalSummaryDate,
} from "@/lib/operational-workspace";
import {
  REPORT_MODES,
  type CustomerSummaryReportRow,
  formatMoney,
  formatReportDate,
  formatTotal,
  getFinancialCustomerName,
  getFinancialInvoiceLabel,
  getReportParentJobNumber,
  getReportProductionQty,
  getReportMaterialTypeName,
  getReportWorkOrderHref,
  getReportWorkOrderLabel,
  getReportHref,
  type DerivedReportJob,
  type FinancialReportStatusFilter,
  type FinancialReportRow,
  type ReportFilters,
  type ReportMode,
  type ReportSort,
  type ReportStatusFilter,
} from "@/lib/reports-page-helpers";

type ReportsWorkspaceProps = {
  reportMode: ReportMode;
  activeReportLabel: string;
  loading: boolean;
  financialSummary: {
    total: number;
    paid: number;
    open: number;
    credits: number;
  };
  customerSummaryRows: CustomerSummaryReportRow[];
  filteredFinancialRows: FinancialReportRow[];
  filters: ReportFilters;
  reportJobRows: DerivedReportJob[];
  closedInRange: DerivedReportJob[];
  productionTotals: {
    carpet: number;
    hsf: number;
  };
  installerOptions: string[];
  installerCount: number;
  materialOptions: string[];
  onFilterChange: (updates: Partial<ReportFilters>) => void;
  onRefresh: () => void;
  onResetFilters: () => void;
  onSortChange: (sort: ReportSort) => void;
  onExportPdf: () => void;
  onExportCsv: (label: "Excel" | "CSV") => void;
};

export function ReportsWorkspace({
  reportMode,
  activeReportLabel,
  loading,
  financialSummary,
  customerSummaryRows,
  filteredFinancialRows,
  filters,
  reportJobRows,
  closedInRange,
  productionTotals,
  installerOptions,
  installerCount,
  materialOptions,
  onFilterChange,
  onRefresh,
  onResetFilters,
  onSortChange,
  onExportPdf,
  onExportCsv,
}: ReportsWorkspaceProps) {
  return (
    <section className="grid gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
      <ReportLibraryPanel activeReportId={reportMode} />

      <section className="panel-section overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[var(--line-soft)] px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              {activeReportLabel} Preview
            </div>
            <h3 className="mt-1 text-lg font-semibold tracking-tight text-[var(--ink-strong)]">
              {reportMode === "financial"
                ? "Financial summary"
                : reportMode === "customer"
                  ? "Customer summary"
                : reportMode === "production"
                  ? "Production summary"
                  : "Work order summary"}
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onRefresh}
              className="ops-action-link px-3 py-2 text-sm font-semibold"
            >
              Refresh
            </button>
          </div>
        </div>

        <ReportFilterBar
          filters={filters}
          installerOptions={installerOptions}
          materialOptions={materialOptions}
          reportMode={reportMode}
          onFilterChange={onFilterChange}
          onResetFilters={onResetFilters}
        />

        <ReportMetricGrid
          reportMode={reportMode}
          financialSummary={financialSummary}
          reportJobRows={reportJobRows}
          closedInRange={closedInRange}
          productionTotals={productionTotals}
          installerCount={installerCount}
          customerSummaryRows={customerSummaryRows}
        />

        <div className="p-4">
          {reportMode === "financial" ? (
            <FinancialReportPreviewTable
              loading={loading}
              rows={filteredFinancialRows}
              sort={filters.sort}
              onSortChange={onSortChange}
            />
          ) : reportMode === "customer" ? (
            <CustomerSummaryReportPreviewTable
              rows={customerSummaryRows}
              sort={filters.sort}
              onSortChange={onSortChange}
            />
          ) : (
            <WorkOrderReportPreviewTable
              rows={reportMode === "production" ? closedInRange : reportJobRows}
              sort={filters.sort}
              onSortChange={onSortChange}
            />
          )}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-[var(--line-soft)] px-4 py-3">
          <button
            type="button"
            onClick={() => onExportCsv("Excel")}
            className="ops-action-link px-3 py-2 text-sm font-semibold"
          >
            Excel
          </button>
          <button
            type="button"
            onClick={onExportPdf}
            className="ops-action-link px-3 py-2 text-sm font-semibold"
          >
            PDF
          </button>
          <button
            type="button"
            onClick={() => onExportCsv("CSV")}
            className="ops-action-link px-3 py-2 text-sm font-semibold"
          >
            CSV
          </button>
        </div>
      </section>
    </section>
  );
}

const REPORT_INPUT_CLASS =
  "w-full min-w-0 rounded-[6px] border border-[var(--line-soft)] bg-white px-3 py-2 text-sm text-[var(--ink-strong)] outline-none focus:border-[var(--line-strong)]";

function ReportFilterBar({
  filters,
  installerOptions,
  materialOptions,
  reportMode,
  onFilterChange,
  onResetFilters,
}: {
  filters: ReportFilters;
  installerOptions: string[];
  materialOptions: string[];
  reportMode: ReportMode;
  onFilterChange: (updates: Partial<ReportFilters>) => void;
  onResetFilters: () => void;
}) {
  const isFinancial = reportMode === "financial";
  const isCustomer = reportMode === "customer";
  const showInstallerFilter = reportMode === "jobs" || reportMode === "production";
  const showTypeFilter = !isFinancial;

  return (
    <div className="border-b border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <label className="min-w-0 space-y-1 xl:col-span-2">
          <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
            Search
          </span>
          <input
            type="search"
            value={filters.search}
            onChange={(event) => onFilterChange({ search: event.target.value })}
            className={REPORT_INPUT_CLASS}
            placeholder={
              isFinancial
                ? "Customer or invoice"
                : isCustomer
                  ? "Customer, phone, location"
                  : "Customer, work order, installer"
            }
          />
        </label>

        <label className="min-w-0 space-y-1">
          <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
            Start
          </span>
          <input
            type="date"
            value={filters.startDate}
            onChange={(event) => onFilterChange({ startDate: event.target.value })}
            className={REPORT_INPUT_CLASS}
          />
        </label>

        <label className="min-w-0 space-y-1">
          <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
            End
          </span>
          <input
            type="date"
            value={filters.endDate}
            onChange={(event) => onFilterChange({ endDate: event.target.value })}
            className={REPORT_INPUT_CLASS}
          />
        </label>

        {showInstallerFilter ? (
          <label className="min-w-0 space-y-1">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
              Installer
            </span>
            <select
              value={filters.installer}
              onChange={(event) => onFilterChange({ installer: event.target.value })}
              className={REPORT_INPUT_CLASS}
            >
              <option value="all">All installers</option>
              {installerOptions.map((installer) => (
                <option key={installer} value={installer}>
                  {installer}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {showTypeFilter ? (
          <label className="min-w-0 space-y-1">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
              Type
            </span>
            <select
              value={filters.material}
              onChange={(event) => onFilterChange({ material: event.target.value })}
              className={REPORT_INPUT_CLASS}
            >
              <option value="all">All types</option>
              {materialOptions.map((material) => (
                <option key={material} value={material}>
                  {material}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {reportMode === "jobs" ? (
          <label className="min-w-0 space-y-1">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
              Status
            </span>
            <select
              value={filters.status}
              onChange={(event) => onFilterChange({ status: event.target.value as ReportStatusFilter })}
              className={REPORT_INPUT_CLASS}
            >
              <option value="all">All work orders</option>
              <option value="open">Open only</option>
              <option value="complete">Completed only</option>
            </select>
          </label>
        ) : null}

        {isFinancial ? (
          <label className="min-w-0 space-y-1">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
              Status
            </span>
            <select
              value={filters.financialStatus}
              onChange={(event) =>
                onFilterChange({ financialStatus: event.target.value as FinancialReportStatusFilter })
              }
              className={REPORT_INPUT_CLASS}
            >
              <option value="all">All balances</option>
              <option value="open">Open due</option>
              <option value="paid">Paid</option>
              <option value="credits">Credits</option>
            </select>
          </label>
        ) : null}
      </div>

      <div className="mt-3 flex justify-end">
        <button type="button" onClick={onResetFilters} className="ops-action-link px-3 py-2 text-xs font-semibold">
          Reset Filters
        </button>
      </div>
    </div>
  );
}

function ReportMetricGrid({
  reportMode,
  financialSummary,
  reportJobRows,
  closedInRange,
  productionTotals,
  installerCount,
  customerSummaryRows,
}: Pick<
  ReportsWorkspaceProps,
  | "reportMode"
  | "financialSummary"
  | "reportJobRows"
  | "closedInRange"
  | "productionTotals"
  | "installerCount"
  | "customerSummaryRows"
>) {
  return (
    <div className="grid grid-cols-2 border-b border-[var(--line-soft)] md:grid-cols-4">
      {reportMode === "financial" ? (
        <>
          <ReportPreviewMetric label="Invoice Total" value={formatMoney(financialSummary.total)} />
          <ReportPreviewMetric label="Paid" value={formatMoney(financialSummary.paid)} />
          <ReportPreviewMetric label="Open Due" value={formatMoney(financialSummary.open)} />
          <ReportPreviewMetric label="Credits" value={formatMoney(financialSummary.credits)} />
        </>
      ) : reportMode === "customer" ? (
        <>
          <ReportPreviewMetric label="Customers" value={String(customerSummaryRows.length)} />
          <ReportPreviewMetric
            label="Work Orders"
            value={String(customerSummaryRows.reduce((total, row) => total + row.workOrderCount, 0))}
          />
          <ReportPreviewMetric
            label="Open Due"
            value={formatMoney(customerSummaryRows.reduce((total, row) => total + row.openDue, 0))}
          />
          <ReportPreviewMetric
            label="Production"
            value={[
              formatTotal(customerSummaryRows.reduce((total, row) => total + row.hsf, 0), "SF"),
              formatTotal(customerSummaryRows.reduce((total, row) => total + row.carpet, 0), "SY"),
            ].join(" / ")}
          />
        </>
      ) : reportMode === "production" ? (
        <>
          <ReportPreviewMetric label="Closed Work Orders" value={String(closedInRange.length)} />
          <ReportPreviewMetric label="Carpet" value={formatTotal(productionTotals.carpet, "SY")} />
          <ReportPreviewMetric label="Hard Surface" value={formatTotal(productionTotals.hsf, "SF")} />
          <ReportPreviewMetric label="Installers" value={String(installerCount)} />
        </>
      ) : (
        <>
          <ReportPreviewMetric label="Work Orders" value={String(reportJobRows.length)} />
          <ReportPreviewMetric
            label="Open Work Orders"
            value={String(reportJobRows.filter((job) => job.derivedStatus !== JOB_STATUS.COMPLETE).length)}
          />
          <ReportPreviewMetric
            label="Completed Work Orders"
            value={String(reportJobRows.filter((job) => job.derivedStatus === JOB_STATUS.COMPLETE).length)}
          />
          <ReportPreviewMetric label="Installers" value={String(installerCount)} />
        </>
      )}
    </div>
  );
}

function SortableReportHeader({
  activeSort,
  children,
  sort,
  toggleSort,
  onSortChange,
}: {
  activeSort: ReportSort;
  children: ReactNode;
  sort: ReportSort;
  toggleSort?: ReportSort;
  onSortChange: (sort: ReportSort) => void;
}) {
  const active = activeSort === sort || Boolean(toggleSort && activeSort === toggleSort);
  const nextSort = toggleSort && activeSort === sort ? toggleSort : sort;

  return (
    <button
      type="button"
      onClick={() => onSortChange(nextSort)}
      className={`inline-flex max-w-full items-center gap-1 text-left font-semibold uppercase tracking-[0.12em] ${
        active ? "text-[var(--accent-dark)]" : "text-[var(--ink-muted)]"
      }`}
    >
      <span className="truncate">{children}</span>
    </button>
  );
}

function FinancialReportPreviewTable({
  loading,
  rows,
  sort,
  onSortChange,
}: {
  loading: boolean;
  rows: FinancialReportRow[];
  sort: ReportSort;
  onSortChange: (sort: ReportSort) => void;
}) {
  return (
    <div className="table-wrap">
      <table className="ops-table min-w-[680px]">
        <thead>
          <tr>
            <th>
              <SortableReportHeader activeSort={sort} sort="customer_asc" onSortChange={onSortChange}>
                Customer
              </SortableReportHeader>
            </th>
            <th>Invoice</th>
            <th>Status</th>
            <th>Total</th>
            <th>
              <SortableReportHeader
                activeSort={sort}
                sort="balance_desc"
                toggleSort="balance_asc"
                onSortChange={onSortChange}
              >
                Balance
              </SortableReportHeader>
            </th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <TableMessageRow colSpan={5} label="Loading financial records..." />
          ) : rows.length === 0 ? (
            <TableMessageRow colSpan={5} label="No financial records match this report." />
          ) : (
            rows.slice(0, 7).map((row) => (
              <tr key={row.id}>
                <td>{getFinancialCustomerName(row)}</td>
                <td>{getFinancialInvoiceLabel(row)}</td>
                <td>{cleanDisplayValue(row.invoice_status) || "--"}</td>
                <td>{formatMoney(row.invoice_total)}</td>
                <td className="font-semibold text-[var(--ink-strong)]">{formatMoney(row.balance_due)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function CustomerSummaryReportPreviewTable({
  rows,
  sort,
  onSortChange,
}: {
  rows: CustomerSummaryReportRow[];
  sort: ReportSort;
  onSortChange: (sort: ReportSort) => void;
}) {
  return (
    <div className="table-wrap">
      <table className="ops-table min-w-[920px]">
        <thead>
          <tr>
            <th>
              <SortableReportHeader activeSort={sort} sort="customer_asc" onSortChange={onSortChange}>
                Customer
              </SortableReportHeader>
            </th>
            <th>Jobs</th>
            <th>Work Orders</th>
            <th>Production</th>
            <th>Invoice Total</th>
            <th>
              <SortableReportHeader
                activeSort={sort}
                sort="balance_desc"
                toggleSort="balance_asc"
                onSortChange={onSortChange}
              >
                Open Due
              </SortableReportHeader>
            </th>
            <th>
              <SortableReportHeader
                activeSort={sort}
                sort="date_desc"
                toggleSort="date_asc"
                onSortChange={onSortChange}
              >
                Latest
              </SortableReportHeader>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <TableMessageRow colSpan={7} label="No customers match this report." />
          ) : (
            rows.slice(0, 7).map((row) => (
              <tr key={row.customerId}>
                <td>
                  <div className="font-semibold text-[var(--ink-strong)]">{row.customerName}</div>
                  <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    {[row.phone, row.location].filter((value) => value && value !== "--").join(" / ") || "--"}
                  </div>
                </td>
                <td>{row.jobCount}</td>
                <td>
                  {row.workOrderCount}
                  <span className="ml-1 text-xs text-[var(--ink-muted)]">
                    ({row.openWorkOrders} open)
                  </span>
                </td>
                <td>
                  {[row.carpet > 0 ? formatTotal(row.carpet, "SY") : "", row.hsf > 0 ? formatTotal(row.hsf, "SF") : ""]
                    .filter(Boolean)
                    .join(" / ") || "--"}
                </td>
                <td>{formatMoney(row.invoiceTotal)}</td>
                <td className="font-semibold text-[var(--ink-strong)]">{formatMoney(row.openDue)}</td>
                <td>{row.latestDate ? formatReportDate(row.latestDate) : "--"}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function WorkOrderReportPreviewTable({
  rows,
  sort,
  onSortChange,
}: {
  rows: DerivedReportJob[];
  sort: ReportSort;
  onSortChange: (sort: ReportSort) => void;
}) {
  return (
    <div className="table-wrap">
      <table className="ops-table min-w-[760px]">
        <thead>
          <tr>
            <th>
              <SortableReportHeader activeSort={sort} sort="work_order_asc" onSortChange={onSortChange}>
                Work Order
              </SortableReportHeader>
            </th>
            <th>Parent Job</th>
            <th>
              <SortableReportHeader activeSort={sort} sort="customer_asc" onSortChange={onSortChange}>
                Customer
              </SortableReportHeader>
            </th>
            <th>
              <SortableReportHeader activeSort={sort} sort="installer_asc" onSortChange={onSortChange}>
                Installer
              </SortableReportHeader>
            </th>
            <th>
              <SortableReportHeader activeSort={sort} sort="material_asc" onSortChange={onSortChange}>
                Type
              </SortableReportHeader>
            </th>
            <th>Qty</th>
            <th>
              <SortableReportHeader
                activeSort={sort}
                sort="date_desc"
                toggleSort="date_asc"
                onSortChange={onSortChange}
              >
                Date
              </SortableReportHeader>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <TableMessageRow colSpan={7} label="No work orders match this report." />
          ) : (
            rows.slice(0, 7).map((job, index) => (
              <tr key={job.reportRowKey}>
                <td>
                  <Link
                    href={getReportWorkOrderHref(job)}
                    aria-label={`Open ${getReportWorkOrderLabel(job)} work order row ${index + 1}`}
                    className="font-semibold text-[var(--accent-dark)] underline-offset-2 hover:underline"
                  >
                    {getReportWorkOrderLabel(job)}
                  </Link>
                </td>
                <td>
                  <Link
                    href={`/jobs/${job.id}`}
                    aria-label={`Open parent job ${getReportParentJobNumber(job)} for ${getReportWorkOrderLabel(job)} row ${index + 1}`}
                    className="font-semibold text-[var(--accent-dark)] underline-offset-2 hover:underline"
                  >
                    {getReportParentJobNumber(job)}
                  </Link>
                </td>
                <td>{getOperationalRelatedName(job.customers)}</td>
                <td>{getOperationalInstallerName(job)}</td>
                <td>{getReportMaterialTypeName(job)}</td>
                <td>{getReportProductionQty(job)}</td>
                <td>{formatReportDate(job.reportDate || getOperationalSummaryDate(job) || "")}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export function ReportPreviewMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-r border-[var(--line-soft)] px-4 py-3 last:border-r-0">
      <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
        {label}
      </div>
      <div className="mt-1 text-lg font-semibold text-[var(--ink-strong)]">{value}</div>
    </div>
  );
}

export function ReportLibraryPanel({ activeReportId }: { activeReportId: ReportMode }) {
  return (
    <section className="panel-section overflow-hidden">
      <div className="border-b border-[var(--line-soft)] px-4 py-3">
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          Report Library
        </div>
        <h3 className="mt-1 text-lg font-semibold tracking-tight text-[var(--ink-strong)]">
          Saved operational views
        </h3>
      </div>
      <div className="divide-y divide-[var(--line-soft)]">
        {REPORT_MODES.map((report) => {
          const active = activeReportId === report.id;
          const reportDetail = report.description;
          return (
            <Link
              key={report.id}
              href={getReportHref(report.id)}
              aria-current={active ? "page" : undefined}
              aria-label={`${active ? "Showing" : "Open"} ${report.label}: ${reportDetail}`}
              className={`flex items-center justify-between gap-4 px-4 py-3 text-sm transition ${
                active ? "bg-[var(--panel-alt)]" : "hover:bg-[var(--panel-alt)]"
              }`}
            >
              <span>
                <span className="block font-semibold text-[var(--ink-strong)]">{report.label}</span>
                <span className="mt-0.5 block text-xs text-[var(--ink-muted)]">
                  {reportDetail}
                </span>
              </span>
              <span className="text-lg text-[var(--ink-muted)]">&gt;</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
