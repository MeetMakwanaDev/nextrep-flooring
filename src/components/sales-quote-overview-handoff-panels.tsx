"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import TableMessageRow from "@/components/table-message-row";
import { formatMoney } from "@/lib/optional-data";
import {
  getQuoteWorkGroupAreaSummary,
  getQuoteWorkOrderPreviewLabel,
  isMaterialOnlySaleQuoteWorkGroup,
  type QuoteWorkGroup,
} from "@/lib/sales-page-helpers";

function getQuoteWorkGroupPreviewStatus(group: QuoteWorkGroup) {
  if (group.laborLines.length > 0) {
    return {
      label: "Will create",
      type: "Install",
      className: "border-emerald-200 bg-emerald-50 text-emerald-800",
    };
  }

  if (isMaterialOnlySaleQuoteWorkGroup(group)) {
    return {
      label: "Will create",
      type: "Material",
      className: "border-blue-200 bg-blue-50 text-blue-800",
    };
  }

  return {
    label: "Needs attachment",
    type: "Unattached",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  };
}

export function QuoteMetric({
  label,
  value,
  detail,
  action,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  action?: {
    label: string;
    onClick: () => void;
  };
}) {
  const content = (
    <>
      <div className="truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
        {label}
      </div>
      <div className="mt-1 truncate text-sm font-semibold tracking-tight text-[var(--ink-strong)]">{value}</div>
      {detail ? <div className="mt-0.5 truncate text-[11px] text-[var(--ink-muted)]">{detail}</div> : null}
    </>
  );

  if (action) {
    return (
      <button
        type="button"
        onClick={action.onClick}
        aria-label={action.label}
        title={action.label}
        className="min-w-0 bg-white px-3 py-2 text-left transition hover:bg-[var(--panel-alt)] focus:outline-none focus:ring-2 focus:ring-blue-100"
      >
        {content}
      </button>
    );
  }

  return <div className="min-w-0 bg-white px-3 py-2">{content}</div>;
}

export type QuoteOverviewMetric = {
  action: {
    label: string;
    onClick: () => void;
  };
  detail: string;
  label: string;
  value: string;
};

export function QuoteOverviewTabPanel({
  metrics,
  quoteLinesPanel,
  sidebar,
  workOrderPreviewPanel,
}: {
  metrics: QuoteOverviewMetric[];
  quoteLinesPanel: ReactNode;
  sidebar: ReactNode;
  workOrderPreviewPanel: ReactNode;
}) {
  return (
    <div className="space-y-3">
      <section className="overflow-hidden border border-[var(--line-soft)] bg-white">
        <div className="grid bg-[var(--line-soft)] md:grid-cols-3">
          {metrics.map((metric) => (
            <QuoteMetric
              key={metric.label}
              label={metric.label}
              value={metric.value}
              detail={metric.detail}
              action={metric.action}
            />
          ))}
        </div>
      </section>
      {sidebar}
      {quoteLinesPanel}
      {workOrderPreviewPanel}
    </div>
  );
}

export function UnifiedWorkOrderPreviewPanel({
  linkedJobNumber,
  quoteNumber,
  workGroups,
}: {
  linkedJobNumber?: number | string | null;
  quoteNumber: string;
  workGroups: QuoteWorkGroup[];
}) {
  return (
    <section className="overflow-hidden border border-[var(--line-soft)] bg-white">
      <div className="border-b border-[var(--line-soft)] px-4 py-3">
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          Work Order Preview
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="ops-table min-w-[760px]">
          <thead>
            <tr>
              <th>Work Order #</th>
              <th>Type</th>
              <th>Description</th>
              <th>Rooms / Areas</th>
              <th className="text-right">Est. Amount</th>
            </tr>
          </thead>
          <tbody>
            {workGroups.length === 0 ? (
              <TableMessageRow colSpan={5} label="Create quote lines to preview the work orders this quote will create." />
            ) : (
              workGroups.map((group, index) => {
                const groupLines = group.materialLines.concat(group.laborLines);
                const groupTotal = groupLines.reduce((total, line) => total + Number(line.sell_price || 0), 0);
                const previewStatus = getQuoteWorkGroupPreviewStatus(group);
                return (
                  <tr key={group.key}>
                    <td className="font-semibold text-blue-700">
                      {getQuoteWorkOrderPreviewLabel({ group, index, linkedJobNumber, quoteNumber })}
                    </td>
                    <td>
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{previewStatus.type}</span>
                        <span className={`border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${previewStatus.className}`}>
                          {previewStatus.label}
                        </span>
                      </div>
                    </td>
                    <td>{group.label}</td>
                    <td className="max-w-[18rem] truncate">
                      {getQuoteWorkGroupAreaSummary(groupLines)}
                    </td>
                    <td className="text-right font-semibold">{formatMoney(groupTotal)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <div className="border-t border-blue-100 bg-blue-50 px-4 py-3 text-xs font-medium text-blue-800">
        Scheduling, dispatch, packets, installer pay, and reports will point to rows marked will create.
      </div>
    </section>
  );
}

export function QuoteHandoffWorkspacePanel({
  canCreateCustomer,
  canCreateJob,
  creatingCustomer,
  creatingJob,
  handoffMetrics,
  jobHref,
  linkedJobNumber,
  onCreateCustomer,
  onCreateJob,
  quoteNumber,
  workGroups,
}: {
  canCreateCustomer: boolean;
  canCreateJob: boolean;
  creatingCustomer: boolean;
  creatingJob: boolean;
  handoffMetrics: Array<{ label: string; value: string }>;
  jobHref?: string | null;
  linkedJobNumber?: number | string | null;
  onCreateCustomer: () => void;
  onCreateJob: () => void;
  quoteNumber: string;
  workGroups: QuoteWorkGroup[];
}) {
  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_0.7fr]">
      <section className="border border-[var(--line-soft)] bg-white p-4">
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          Handoff Preview
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {handoffMetrics.map(({ label, value }) => (
            <div key={label} className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                {label}
              </div>
              <div className="mt-1 text-sm font-semibold text-[var(--ink-strong)]">{value}</div>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {canCreateCustomer ? (
            <button
              type="button"
              onClick={onCreateCustomer}
              disabled={creatingCustomer}
              className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {creatingCustomer ? "Creating..." : "Create Customer"}
            </button>
          ) : null}
          {canCreateJob ? (
            <button
              type="button"
              onClick={onCreateJob}
              disabled={creatingJob}
              className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {creatingJob ? "Creating..." : "Approve Quote & Create Job"}
            </button>
          ) : null}
          {jobHref ? (
            <Link
              href={jobHref}
              className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-xs font-semibold text-white"
            >
              Open Job Workspace
            </Link>
          ) : null}
        </div>
      </section>
      <section className="border border-[var(--line-soft)] bg-white p-4">
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          Work Order Preview
        </div>
        <div className="mt-3 space-y-2">
          {workGroups.length === 0 ? (
            <div className="text-sm text-[var(--ink-muted)]">Add quote lines to preview work orders.</div>
          ) : (
            workGroups.map((group, index) => {
              const previewStatus = getQuoteWorkGroupPreviewStatus(group);

              return (
                <div key={group.key} className="border border-[var(--line-soft)] bg-white px-3 py-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="text-sm font-semibold text-blue-700">
                      {getQuoteWorkOrderPreviewLabel({ group, index, linkedJobNumber, quoteNumber })}
                    </div>
                    <span className={`border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${previewStatus.className}`}>
                      {previewStatus.label}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-[var(--ink-muted)]">
                    {group.label} / {group.materialLines.length} material / {group.laborLines.length} labor
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
