"use client";

import Link from "next/link";
import { EmptyPanel, FeedbackMessage } from "@/components/feedback-state";
import { formatJobNumber } from "@/lib/job-workflow";

export type JobPoRow = {
  id: string;
  job_id: string;
  po_number: string | null;
  po_type: string | null;
  material_type: string | null;
  material_label: string | null;
  status: string | null;
  installer_id: string | null;
  schedule_date: string | null;
  arrival_window: string | null;
  include_in_packet: boolean | null;
  packet_printed_at: string | null;
  dispatched_at: string | null;
  closed_out_at: string | null;
  created_at: string | null;
};

export type JobRow = {
  id: string;
  job_number: number | null;
  install_address: string | null;
  customers?: { id: string; name: string | null } | { id: string; name: string | null }[] | null;
};

export type InstallerRow = {
  id: string;
  name: string | null;
};

export type PoQuickFilter = "all" | "scheduled" | "closeout" | "dispatched";

type PurchaseOrdersWorkspaceProps = {
  message: string;
  poAvailable: boolean;
  filteredRows: JobPoRow[];
  jobMap: Map<string, JobRow>;
  installerMap: Map<string, InstallerRow>;
  statusOptions: string[];
  statusFilter: string;
  quickFilter: PoQuickFilter;
  search: string;
  summaryFilters: Array<{ id: PoQuickFilter; label: string; value: number }>;
  onStatusFilterChange: (status: string) => void;
  onQuickFilterChange: (filter: PoQuickFilter) => void;
  onSearchChange: (value: string) => void;
};

export function cleanPurchaseOrderValue(value: string | null | undefined) {
  return (value || "").trim();
}

export function formatPurchaseOrderDate(value: string | null | undefined) {
  if (!value) return "Not scheduled";
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function getPurchaseOrderCustomerName(job: JobRow | undefined) {
  const customer = Array.isArray(job?.customers) ? job?.customers[0] : job?.customers;
  return cleanPurchaseOrderValue(customer?.name) || "Customer not linked";
}

export function getPurchaseOrderCustomerId(job: JobRow | undefined) {
  const customer = Array.isArray(job?.customers) ? job?.customers[0] : job?.customers;
  return cleanPurchaseOrderValue(customer?.id);
}

export function getPurchaseOrderStatusLabel(row: JobPoRow) {
  if (row.closed_out_at) return "Closed Out";
  if (row.dispatched_at || cleanPurchaseOrderValue(row.status) === "dispatched") return "Dispatched";
  if (row.packet_printed_at || cleanPurchaseOrderValue(row.status) === "packet_printed") return "Packet Ready";
  if (row.schedule_date) return "Scheduled";
  const status = cleanPurchaseOrderValue(row.status);
  const normalized = status.toLowerCase();
  if (normalized === "ready_for_dispatch") return "Ready";
  if (normalized === "closed_out") return "Closed Out";
  if (normalized === "draft") return "Open";
  return status || "Open";
}

export function isPurchaseOrderClosed(row: JobPoRow) {
  return Boolean(row.closed_out_at) || cleanPurchaseOrderValue(row.status) === "closed_out";
}

export function isPurchaseOrderScheduled(row: JobPoRow) {
  return Boolean(row.schedule_date);
}

export function isPurchaseOrderDispatched(row: JobPoRow) {
  return Boolean(row.dispatched_at) || cleanPurchaseOrderValue(row.status) === "dispatched";
}

export function isPurchaseOrderDueForCloseout(row: JobPoRow) {
  if (!row.schedule_date || isPurchaseOrderClosed(row)) return false;
  const scheduled = new Date(`${row.schedule_date.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(scheduled.getTime())) return false;
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return scheduled <= todayStart;
}

export function getPurchaseOrderStatusClass(status: string) {
  const normalized = status.toLowerCase();
  if (normalized.includes("closed") || normalized.includes("printed")) {
    return "border-[#bdd7c8] bg-[#f0f7f3] text-[#285640]";
  }
  if (normalized.includes("dispatch") || normalized.includes("schedule")) {
    return "border-[#b7cdf8] bg-[#eef5ff] text-[#244e8a]";
  }
  if (normalized.includes("cancel")) {
    return "border-[#d9a29d] bg-[#fff0ee] text-[#8d3d34]";
  }
  return "border-[var(--line-soft)] bg-[var(--panel-alt)] text-[var(--ink-soft)]";
}

export function matchesPurchaseOrderQuickFilter(row: JobPoRow, filter: PoQuickFilter | null) {
  if (!filter) return true;
  if (filter === "all") return true;
  if (filter === "scheduled") return isPurchaseOrderScheduled(row);
  if (filter === "closeout") return isPurchaseOrderDueForCloseout(row);
  return isPurchaseOrderDispatched(row);
}

export function PurchaseOrdersWorkspace({
  message,
  poAvailable,
  filteredRows,
  jobMap,
  installerMap,
  statusOptions,
  statusFilter,
  quickFilter,
  search,
  summaryFilters,
  onStatusFilterChange,
  onQuickFilterChange,
  onSearchChange,
}: PurchaseOrdersWorkspaceProps) {
  return (
    <div className="space-y-4">
      {message ? <FeedbackMessage tone="danger">{message}</FeedbackMessage> : null}

      <section className="panel-section overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[var(--line-soft)] px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              PO / Work Orders
            </div>
            <h2 className="text-lg font-semibold tracking-tight text-[var(--ink-strong)]">
              Schedule, dispatch, and closeout by work order
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              aria-label="Search work orders"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              className="h-9 w-full border border-[var(--line-soft)] bg-white px-3 text-sm outline-none focus:border-[var(--line-strong)] sm:w-72"
              placeholder="Search work orders..."
            />
            <select
              aria-label="Filter work orders by status"
              value={statusFilter}
              onChange={(event) => onStatusFilterChange(event.target.value)}
              className="h-9 border border-[var(--line-soft)] bg-white px-3 text-sm outline-none focus:border-[var(--line-strong)]"
            >
              {statusOptions.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid gap-px bg-[var(--line-soft)] p-px sm:grid-cols-2 xl:grid-cols-4">
          {summaryFilters.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={quickFilter === item.id}
              aria-label={`${quickFilter === item.id ? "Showing" : "Show"} ${item.label}: ${item.value}`}
              onClick={() => onQuickFilterChange(item.id)}
              className={`bg-white px-3 py-2 text-left transition hover:bg-[var(--panel-alt)] ${
                quickFilter === item.id ? "shadow-[inset_0_2px_0_var(--accent)]" : ""
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                  {item.label}
                </span>
                {quickFilter === item.id ? (
                  <span className="border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                    Active
                  </span>
                ) : null}
              </div>
              <div className="mt-0.5 text-xl font-semibold text-[var(--ink-strong)]">{item.value}</div>
            </button>
          ))}
        </div>
      </section>

      {!poAvailable ? (
        <EmptyPanel label="Work-order rows are not available in this workspace yet." />
      ) : (
        <PurchaseOrdersTable filteredRows={filteredRows} jobMap={jobMap} installerMap={installerMap} />
      )}
    </div>
  );
}

function PurchaseOrdersTable({
  filteredRows,
  jobMap,
  installerMap,
}: {
  filteredRows: JobPoRow[];
  jobMap: Map<string, JobRow>;
  installerMap: Map<string, InstallerRow>;
}) {
  return (
    <section className="panel-section overflow-hidden">
      <div className="table-wrap">
        <table className="ops-table text-sm">
          <thead>
            <tr>
              <th>PO / WO</th>
              <th>Parent Job</th>
              <th>Customer</th>
              <th>Material</th>
              <th>Schedule</th>
              <th>Installer</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-[var(--ink-muted)]">
                  No PO rows match the current filters.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => (
                <PurchaseOrderTableRow
                  key={row.id}
                  row={row}
                  job={jobMap.get(row.job_id)}
                  installer={row.installer_id ? installerMap.get(row.installer_id) : undefined}
                />
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PurchaseOrderTableRow({
  row,
  job,
  installer,
}: {
  row: JobPoRow;
  job: JobRow | undefined;
  installer: InstallerRow | undefined;
}) {
  const status = getPurchaseOrderStatusLabel(row);
  const linkedCustomerId = getPurchaseOrderCustomerId(job);
  const poNumber = cleanPurchaseOrderValue(row.po_number);
  const poHref = `/jobs/${row.job_id}?tab=workorders${poNumber ? `&po=${encodeURIComponent(poNumber)}` : ""}`;

  return (
    <tr>
      <td>
        <Link href={poHref} className="font-semibold text-[var(--accent-dark)] underline-offset-2 hover:underline">
          {poNumber || "PO"}
        </Link>
        <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
          {cleanPurchaseOrderValue(row.po_type) || "install"}
        </div>
      </td>
      <td>
        {job?.id ? (
          <Link
            href={`/jobs/${job.id}`}
            aria-label={`Open parent job ${formatJobNumber(job.job_number)} from ${poNumber || "this work order"}`}
            className="font-semibold text-[var(--accent-dark)] underline-offset-2 hover:underline"
          >
            #{formatJobNumber(job.job_number)}
          </Link>
        ) : (
          "--"
        )}
      </td>
      <td>
        {linkedCustomerId ? (
          <Link
            href={`/customers/${linkedCustomerId}`}
            aria-label={`Open customer ${getPurchaseOrderCustomerName(job)} from ${poNumber || "this work order"}`}
            className="font-semibold text-[var(--ink-strong)] underline-offset-2 hover:underline"
          >
            {getPurchaseOrderCustomerName(job)}
          </Link>
        ) : (
          <div className="font-semibold text-[var(--ink-strong)]">{getPurchaseOrderCustomerName(job)}</div>
        )}
        <div className="mt-0.5 max-w-[260px] truncate text-xs text-[var(--ink-muted)]">
          {cleanPurchaseOrderValue(job?.install_address) || "--"}
        </div>
      </td>
      <td>{cleanPurchaseOrderValue(row.material_label) || cleanPurchaseOrderValue(row.material_type) || "--"}</td>
      <td>
        <div>{formatPurchaseOrderDate(row.schedule_date)}</div>
        <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
          {cleanPurchaseOrderValue(row.arrival_window) || "No window"}
        </div>
      </td>
      <td>{cleanPurchaseOrderValue(installer?.name) || "Unassigned"}</td>
      <td>
        <span className={`border px-2 py-0.5 text-[11px] font-semibold ${getPurchaseOrderStatusClass(status)}`}>
          {status}
        </span>
      </td>
    </tr>
  );
}
