"use client";

import Link from "next/link";
import TableMessageRow from "@/components/table-message-row";
import { FinancialReadout } from "@/components/financials-page-ui";
import { INSTALLER_PAY_STATUS, formatWeekEndingReference } from "@/lib/installer-pay";
import {
  formatCompactDate,
  getInstallerBillRollupReviewHref,
  getInstallerBillRollupWorkOrderRefs,
  getInstallerBillStatusMixLabel,
  type InstallerBillSummary,
  type InstallerBillWeekRollup,
} from "@/lib/installer-bill-groups";
import { formatMoney } from "@/lib/optional-data";

type FinancialsInstallerBillsSectionProps = {
  installerBillSummary: InstallerBillSummary;
  installerBillWeekRollups: InstallerBillWeekRollup[];
  installerBillYearFilter: string;
  installerBillYears: string[];
  loading: boolean;
  search: string;
  statusFilter: string;
  visibleInstallerBillWeekRollups: InstallerBillWeekRollup[];
  onSearchChange: (value: string) => void;
  onStatusFilterChange: (value: string) => void;
  onYearFilterChange: (value: string) => void;
};

export default function FinancialsInstallerBillsSection({
  installerBillSummary,
  installerBillWeekRollups,
  installerBillYearFilter,
  installerBillYears,
  loading,
  search,
  statusFilter,
  visibleInstallerBillWeekRollups,
  onSearchChange,
  onStatusFilterChange,
  onYearFilterChange,
}: FinancialsInstallerBillsSectionProps) {
  return (
    <section id="installer-bills" className="border border-[var(--line-soft)] bg-white px-4 py-3 shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Installer Bills
          </div>
          <h3 className="mt-1 text-base font-semibold tracking-tight text-[var(--ink-strong)]">
            Weekly pay review
          </h3>
        </div>
        <Link
          href="/installer-pay"
          className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--ink-strong)]"
        >
          Open Pay Review
        </Link>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
        <FinancialReadout
          label="Active bills"
          value={String(installerBillSummary.activeBills)}
          detail={formatMoney(installerBillSummary.activeAmount)}
        />
        <FinancialReadout
          label="Ready"
          value={String(installerBillSummary.readyBills)}
          detail={formatMoney(installerBillSummary.readyAmount)}
        />
        <FinancialReadout
          label="Approved"
          value={String(installerBillSummary.approvedBills)}
          detail={formatMoney(installerBillSummary.approvedAmount)}
        />
        <FinancialReadout
          label="Exported"
          value={String(installerBillSummary.exportedBills)}
          detail={formatMoney(installerBillSummary.exportedAmount)}
        />
      </div>

      <div className="mt-3 grid gap-2 md:grid-cols-[minmax(0,1fr)_170px_150px]">
        <label className="block">
          <span className="sr-only">Search installer bills</span>
          <input
            type="search"
            aria-label="Search installer bills"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search installer, week, customer, or PO"
            className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm text-[var(--ink-strong)] outline-none focus:border-[var(--line-strong)]"
          />
        </label>
        <label className="block">
          <span className="sr-only">Installer bill status</span>
          <select
            aria-label="Installer bill status"
            value={statusFilter}
            onChange={(event) => onStatusFilterChange(event.target.value)}
            className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm font-semibold text-[var(--ink-soft)] outline-none focus:border-[var(--line-strong)]"
          >
            <option value="active">Active bills</option>
            <option value={INSTALLER_PAY_STATUS.DRAFT}>Needs review</option>
            <option value={INSTALLER_PAY_STATUS.READY}>Ready</option>
            <option value={INSTALLER_PAY_STATUS.APPROVED}>Approved</option>
            <option value={INSTALLER_PAY_STATUS.EXPORTED}>Exported</option>
            <option value="all">All history</option>
          </select>
        </label>
        <label className="block">
          <span className="sr-only">Installer bill year</span>
          <select
            aria-label="Installer bill year"
            value={installerBillYearFilter}
            onChange={(event) => onYearFilterChange(event.target.value)}
            className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm font-semibold text-[var(--ink-soft)] outline-none focus:border-[var(--line-strong)]"
          >
            <option value="all">All years</option>
            {installerBillYears.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-3 overflow-x-auto border border-[var(--line-soft)] bg-white">
        <table className="ops-table min-w-[760px]">
          <thead>
            <tr>
              <th>Week Ending</th>
              <th>Installer Bills</th>
              <th>POs</th>
              <th>Status Mix</th>
              <th className="text-right">Bill Total</th>
              <th className="text-right">Review</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <TableMessageRow colSpan={6} label="Loading installer bills..." />
            ) : visibleInstallerBillWeekRollups.length === 0 ? (
              <TableMessageRow colSpan={6} label="No installer weekly bills match this view." />
            ) : (
              visibleInstallerBillWeekRollups.map((week) => {
                const workOrderRefs = getInstallerBillRollupWorkOrderRefs(week);
                return (
                  <tr key={`installer-bill-week-${week.id}`}>
                    <td>
                      <div className="font-semibold text-[var(--ink-strong)]">
                        {week.weekEnd !== "unscheduled" ? formatWeekEndingReference(week.weekEnd) : "Unscheduled"}
                      </div>
                      <div className="text-xs text-[var(--ink-muted)]">
                        {week.weekStart && week.weekEnd !== "unscheduled"
                          ? `${formatCompactDate(week.weekStart)} - ${formatCompactDate(week.weekEnd)}`
                          : "Needs work date"}
                      </div>
                    </td>
                    <td>
                      <div className="font-semibold text-[var(--ink-strong)]">
                        {week.billCount} installer bill{week.billCount === 1 ? "" : "s"}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {week.groups.slice(0, 4).map((group) => (
                          <span
                            key={group.id}
                            className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-soft)]"
                          >
                            {group.installerName}
                          </span>
                        ))}
                        {week.groups.length > 4 ? (
                          <span className="text-xs text-[var(--ink-muted)]">+{week.groups.length - 4}</span>
                        ) : null}
                      </div>
                    </td>
                    <td>
                      <div className="font-semibold text-[var(--ink-strong)]">
                        {workOrderRefs.length || week.rowCount}
                      </div>
                      <div className="text-xs text-[var(--ink-muted)]">
                        {workOrderRefs.slice(0, 4).join(", ")}
                        {workOrderRefs.length > 4 ? ` +${workOrderRefs.length - 4}` : ""}
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)]">
                        {week.rowCount} pay line{week.rowCount === 1 ? "" : "s"}
                      </div>
                    </td>
                    <td>
                      <span className="inline-flex border border-[var(--line-soft)] bg-[var(--panel-alt)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                        {getInstallerBillStatusMixLabel(week) || "No status"}
                      </span>
                    </td>
                    <td className="text-right font-semibold text-[var(--ink-strong)]">
                      {formatMoney(week.totalAmount)}
                    </td>
                    <td className="text-right">
                      <Link
                        href={getInstallerBillRollupReviewHref(week)}
                        className="border border-[var(--line-soft)] bg-white px-2 py-1 text-xs font-semibold text-[var(--ink-soft)] hover:border-[var(--line-strong)]"
                      >
                        Open week
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {!loading && installerBillWeekRollups.length > visibleInstallerBillWeekRollups.length ? (
        <div className="mt-2 text-xs text-[var(--ink-muted)]">
          Showing {visibleInstallerBillWeekRollups.length} of {installerBillWeekRollups.length} weeks. Use search, year, or status to narrow weekly bills.
        </div>
      ) : null}
    </section>
  );
}
