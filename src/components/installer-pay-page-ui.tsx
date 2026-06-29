"use client";

import Link from "next/link";
import TableMessageRow from "@/components/table-message-row";
import { formatWeekEndingReference } from "@/lib/installer-pay";
import { formatMoney } from "@/lib/optional-data";
import {
  type InstallerGroup,
  type InstallerGroupReviewSummary,
} from "@/lib/installer-pay-page-helpers";

export { InstallerPayGroup, InstallerPayGroupModal } from "@/components/installer-pay-group-ui";

type InstallerPayWeekSummary = {
  manualTotal: number;
  total: number;
  needsReview: number;
  needsAmount: number;
};

type InstallerPayTeamSummary = {
  teamCount: number;
  reviewableJobs: number;
  reviewedJobs: number;
  missingAmountJobs: number;
};

export function InstallerPayWorkspacePanel({
  periodStart,
  periodEnd,
  groupedJobs,
  groupSummaries,
  summary,
  weekTeamSummary,
  loading,
  payViewStatusLabel,
  paySummaryMessage,
  onReviewFirstGroup,
  onPeriodEndChange,
  onSelectGroup,
  onShiftWeek,
  onUseCurrentWeek,
}: {
  periodStart: string;
  periodEnd: string;
  groupedJobs: InstallerGroup[];
  groupSummaries: Map<string, InstallerGroupReviewSummary>;
  summary: InstallerPayWeekSummary;
  weekTeamSummary: InstallerPayTeamSummary;
  loading: boolean;
  payViewStatusLabel: string;
  paySummaryMessage: string;
  onReviewFirstGroup: () => void;
  onPeriodEndChange: (periodEnd: string) => void;
  onSelectGroup: (groupKey: string) => void;
  onShiftWeek: (dayOffset: number) => void;
  onUseCurrentWeek: () => void;
}) {
  return (
    <section className="panel-section overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-[var(--line-soft)] px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xl font-semibold tracking-tight text-[var(--ink-strong)]">
              Weekly Pay: {formatWeekEndingReference(periodEnd)}
            </h3>
            <span className="border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700">
              {payViewStatusLabel}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onShiftWeek(-7)}
              className="ops-action-link px-2.5 py-1.5 text-xs font-semibold"
            >
              Previous
            </button>
            <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
              <span>Week Ending</span>
              <input
                type="date"
                value={periodEnd}
                onChange={(event) => onPeriodEndChange(event.target.value)}
                className="border border-[var(--line-soft)] bg-white px-2.5 py-1.5 text-sm font-semibold normal-case tracking-normal text-[var(--ink-strong)]"
              />
            </label>
            <button
              type="button"
              onClick={onUseCurrentWeek}
              className="ops-action-link px-2.5 py-1.5 text-xs font-semibold"
            >
              Current
            </button>
            <button
              type="button"
              onClick={() => onShiftWeek(7)}
              className="ops-action-link px-2.5 py-1.5 text-xs font-semibold"
            >
              Next
            </button>
            <span className="text-xs text-[var(--ink-muted)]">{periodStart} - {periodEnd}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/installer-pay/rates"
            className="ops-action-link px-3 py-2 text-sm font-semibold"
            title="Open installer pay rate rules"
          >
            Rate Book
          </Link>
          <button
            type="button"
            onClick={onReviewFirstGroup}
            disabled={groupedJobs.length === 0}
            className="ops-primary-action px-3.5 py-2 text-sm font-semibold disabled:opacity-50"
          >
            Review Payroll
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 border-b border-[var(--line-soft)] md:grid-cols-4">
        <InstallerPaySummaryCell label="Total Net Pay" value={formatMoney(summary.manualTotal)} />
        <InstallerPaySummaryCell label="Jobs" value={String(summary.total)} />
        <InstallerPaySummaryCell label="Installers" value={String(weekTeamSummary.teamCount)} />
        <InstallerPaySummaryCell label="Needs Review" value={String(summary.needsReview + summary.needsAmount)} />
      </div>

      <div className="overflow-x-auto">
        <table className="ops-table min-w-[760px]">
          <thead>
            <tr>
              <th>Installer</th>
              <th>Total Jobs</th>
              <th>Gross Pay</th>
              <th>Deductions</th>
              <th>Net Pay</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <TableMessageRow colSpan={7} label="Loading installer pay..." />
            ) : groupedJobs.length === 0 ? (
              <TableMessageRow colSpan={7} label="No closed-out jobs have install dates in this pay week." />
            ) : (
              groupedJobs.map((group) => {
                const groupSummary = groupSummaries.get(group.key);
                const statusLabel = !group.installerId
                  ? "Needs assignment"
                  : groupSummary?.reviewableJobs === 0
                    ? "Exported"
                    : groupSummary?.reviewComplete
                      ? "Ready"
                      : "Review";

                return (
                  <tr
                    key={group.key}
                    onClick={() => onSelectGroup(group.key)}
                    className="cursor-pointer"
                  >
                    <td className="font-semibold text-[var(--ink-strong)]">{group.installerName}</td>
                    <td>{group.jobs.length}</td>
                    <td>{formatMoney(groupSummary?.amountTotal ?? 0)}</td>
                    <td>$0.00</td>
                    <td className="font-semibold text-[var(--ink-strong)]">
                      {formatMoney(groupSummary?.amountTotal ?? 0)}
                    </td>
                    <td>
                      <span
                        className={`inline-flex border px-2 py-1 text-[11px] font-semibold ${
                          statusLabel === "Ready"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-[var(--line-soft)] bg-[var(--panel-alt)] text-[var(--ink-muted)]"
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onSelectGroup(group.key);
                        }}
                        aria-label={`Review payroll for ${group.installerName}`}
                        className="ops-action-link px-2.5 py-1.5 text-xs font-semibold"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="border-t border-[var(--line-soft)] px-4 py-3 text-sm text-[var(--ink-muted)]">
        {paySummaryMessage} Jobs appear here after closeout and are grouped by their final install date.
      </div>
    </section>
  );
}

export function InstallerPaySummaryCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-r border-[var(--line-soft)] px-4 py-3 last:border-r-0">
      <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
        {label}
      </div>
      <div className="mt-1 text-lg font-semibold text-[var(--ink-strong)]">{value}</div>
    </div>
  );
}
