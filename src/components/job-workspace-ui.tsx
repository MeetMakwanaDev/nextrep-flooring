"use client";

import Link from "next/link";
import { WorkspacePanel } from "@/components/job-workspace-panel";
import { ChecklistRow, FactRow } from "@/components/job-workspace-primitives";
import { cleanDisplayValue } from "@/lib/job-workflow";

export {
  JobCloseoutPanel,
  type JobAuditEventRow,
  type JobCloseoutChecklistRow,
  type JobCloseoutDocumentTile,
  type JobSignatureFact,
} from "@/components/job-closeout-panel";
export {
  JobDispatchTabPanel,
  type JobDispatchChecklistItem,
  type JobDispatchFact,
} from "@/components/job-dispatch-tab-panel";
export {
  JobDocumentsPanel,
  type JobDocumentGroup,
  type JobDocumentPreview,
  type JobDocumentRow,
} from "@/components/job-documents-panel";
export {
  JobFinancialsPanel,
  type JobFinancialTile,
  type JobFinancialWorkOrderRow,
  type JobInvoiceMiniRow,
} from "@/components/job-financials-panel";
export {
  JobMaterialsTabPanel,
  type JobLaborLineDisplayRow,
  type JobMaterialGroupDisplay,
  type JobMaterialLineDisplayRow,
  type JobMaterialsSummary,
} from "@/components/job-materials-tab-panel";
export {
  JobScheduleTabPanel,
  type JobScheduleDayColumn,
  type JobScheduleDayItem,
  type JobScheduleDetailRow,
  type JobScheduleSummaryFact,
} from "@/components/job-schedule-tab-panel";
export { ChecklistRow, FactRow, Field, InfoTile, ToggleCard } from "@/components/job-workspace-primitives";
export { JobWorkOrdersPanel, type JobWorkOrderRow } from "@/components/job-work-orders-panel";

export type JobWorkspaceSummaryTile = {
  label: string;
  value: string;
  detail: string;
  href?: string | null;
};

export type JobWorkspaceTabOption = {
  id: string;
  label: string;
};

export function JobWorkspaceHeader({
  activePoLabel,
  activeTab,
  customerContactName,
  customerName,
  jobNumber,
  jobPropertyLabel,
  onCreatePo,
  onEditJob,
  onPrintWorkOrder,
  onSelectTab,
  onSelectedPrintPoChange,
  phaseClassName,
  phaseLabel,
  printWorkOrderOptions,
  selectedPrintPoNumber,
  statusClassName,
  statusLabel,
  summaryTiles,
  tabs,
}: {
  activePoLabel: string;
  activeTab: string;
  customerContactName?: string | null;
  customerName: string;
  jobNumber: string;
  jobPropertyLabel: string;
  onCreatePo: () => void;
  onEditJob: () => void;
  onPrintWorkOrder: () => void;
  onSelectTab: (tabId: string) => void;
  onSelectedPrintPoChange: (poNumber: string) => void;
  phaseClassName: string;
  phaseLabel: string;
  printWorkOrderOptions: Array<{ label: string; value: string }>;
  selectedPrintPoNumber: string;
  statusClassName: string;
  statusLabel: string;
  summaryTiles: JobWorkspaceSummaryTile[];
  tabs: JobWorkspaceTabOption[];
}) {
  const cleanCustomerName = cleanDisplayValue(customerName);
  const cleanCustomerContactName = cleanDisplayValue(customerContactName);
  const showCustomerContact =
    Boolean(cleanCustomerContactName) &&
    cleanCustomerContactName.toLowerCase() !== cleanCustomerName.toLowerCase();
  const headerTitle = showCustomerContact
    ? `${customerName} / Contact: ${cleanCustomerContactName} / ${jobPropertyLabel}`
    : `${customerName} / ${jobPropertyLabel}`;

  return (
    <section id="job-detail-workspace" className="panel-section scroll-mt-6 overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-[var(--line-soft)] px-4 py-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Jobs / Purchase Orders / {activePoLabel}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold tracking-tight text-[var(--ink-strong)]">Parent Job {jobNumber}</h2>
            <span className={`inline-flex border px-2 py-0.5 text-[11px] font-semibold ${statusClassName}`}>
              {statusLabel}
            </span>
            <span className={`inline-flex border px-2 py-0.5 text-[11px] font-semibold ${phaseClassName}`}>
              {phaseLabel}
            </span>
          </div>
          <div className="mt-1 truncate text-sm text-[var(--ink-muted)]" title={headerTitle}>
            {customerName} / {jobPropertyLabel}
          </div>
          {showCustomerContact ? (
            <div className="mt-1 text-xs font-medium text-[var(--ink-soft)]">
              Contact: {cleanCustomerContactName}
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          {printWorkOrderOptions.length > 1 ? (
            <select
              value={selectedPrintPoNumber}
              onChange={(event) => onSelectedPrintPoChange(event.target.value)}
              aria-label="Select work order to print"
              className="h-9 border border-[var(--line-soft)] bg-white px-2 text-xs font-semibold text-[var(--ink-soft)] outline-none focus:border-[var(--line-strong)]"
            >
              {printWorkOrderOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : null}
          <button
            type="button"
            onClick={onPrintWorkOrder}
            disabled={printWorkOrderOptions.length === 0}
            className="ops-action-link px-3 py-2 text-xs font-semibold disabled:opacity-50"
          >
            Print Work Order
          </button>
          <button type="button" onClick={onEditJob} className="ops-action-link px-3 py-2 text-xs font-semibold">
            Edit Job
          </button>
          <button type="button" onClick={onCreatePo} className="ops-action-link px-3 py-2 text-xs font-semibold">
            Create PO
          </button>
        </div>
      </div>

      <div className="grid gap-px bg-[var(--line-soft)] sm:grid-cols-2 xl:grid-cols-6">
        {summaryTiles.map((tile) => (
          <WorkspaceSummaryTile key={tile.label} tile={tile} />
        ))}
      </div>

      <div className="flex gap-1 overflow-x-auto border-t border-[var(--line-soft)] bg-white px-3 py-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-label={`${activeTab === tab.id ? "Showing" : "Open"} ${tab.label} tab`}
            aria-pressed={activeTab === tab.id}
            onClick={() => onSelectTab(tab.id)}
            className={`shrink-0 border px-3 py-2 text-xs font-semibold ${
              activeTab === tab.id
                ? "border-[var(--accent-dark)] bg-[var(--accent-dark)] text-white"
                : "border-transparent text-[var(--ink-soft)] hover:border-[var(--line-soft)] hover:bg-[var(--panel-alt)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </section>
  );
}

export type WorkOrderSnapshotRow = {
  poNumber: string;
  scheduledLabel: string;
  status: string;
  statusClassName: string;
  typeLabel: string;
  onOpen: () => void;
};

export function WorkOrderSnapshotPanel({ rows }: { rows: WorkOrderSnapshotRow[] }) {
  return (
    <WorkspacePanel title="Work Order Snapshot">
      <div className="table-wrap">
        <table className="ops-table text-sm">
          <thead>
            <tr>
              <th>PO</th>
              <th>Type</th>
              <th>Status</th>
              <th>Scheduled</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`overview-${row.poNumber}`}>
                <td>
                  <button
                    type="button"
                    onClick={row.onOpen}
                    aria-label={`Open ${row.poNumber} PO details`}
                    title={`Open ${row.poNumber} PO details`}
                    className="font-semibold text-[var(--accent-dark)] underline-offset-2 hover:underline"
                  >
                    {row.poNumber}
                  </button>
                </td>
                <td>{row.typeLabel}</td>
                <td>
                  <span className={`border px-2 py-0.5 text-[11px] font-semibold ${row.statusClassName}`}>
                    {row.status}
                  </span>
                </td>
                <td>{row.scheduledLabel}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </WorkspacePanel>
  );
}

type JobOverviewFact = {
  label: string;
  value: string;
};

type JobOverviewChecklistItem = {
  label: string;
  detail: string;
  ready: boolean;
  status?: "ready" | "needed" | "optional";
};

export function JobOverviewTabPanel({
  addressLabel,
  canEditJobValue,
  financialDetailItems,
  jobSummaryRows,
  nextActionItems,
  onEditAddress,
  onEditJobValue,
  snapshotRows,
}: {
  addressLabel: string;
  canEditJobValue: boolean;
  financialDetailItems: JobOverviewFact[];
  jobSummaryRows: JobOverviewFact[];
  nextActionItems: JobOverviewChecklistItem[];
  onEditAddress: () => void;
  onEditJobValue: () => void;
  snapshotRows: WorkOrderSnapshotRow[];
}) {
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[0.92fr_1.08fr_0.82fr]">
      <WorkspacePanel title="Job Summary" className="xl:row-span-2">
        {jobSummaryRows.map((row) => (
          <FactRow key={row.label} label={row.label} value={row.value} />
        ))}
      </WorkspacePanel>

      <WorkOrderSnapshotPanel rows={snapshotRows} />

      <WorkspacePanel
        title="Install Address"
        action={
          <button
            type="button"
            onClick={onEditAddress}
            aria-label="Edit install address"
            className="ops-action-link px-3 py-1.5 text-xs font-semibold"
          >
            Edit
          </button>
        }
      >
        <div className="text-sm font-semibold text-[var(--ink-strong)]">{addressLabel}</div>
      </WorkspacePanel>

      <WorkspacePanel
        title="Job Value"
        action={
          <button
            type="button"
            onClick={onEditJobValue}
            disabled={!canEditJobValue}
            aria-label="Edit job value"
            className="ops-action-link px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
          >
            Edit
          </button>
        }
      >
        <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
          {financialDetailItems.slice(0, 3).map((item) => (
            <div key={item.label} className="flex items-baseline gap-2">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                {item.label}
              </dt>
              <dd className="font-semibold text-[var(--ink-strong)]">{item.value}</dd>
            </div>
          ))}
        </dl>
      </WorkspacePanel>

      <WorkspacePanel title="Next Actions">
        <div className="divide-y divide-[var(--line-soft)]">
          {nextActionItems.map((item) => (
            <ChecklistRow
              key={item.label}
              label={item.label}
              detail={item.detail}
              ready={item.ready}
              status={item.status}
            />
          ))}
        </div>
      </WorkspacePanel>
    </div>
  );
}

function WorkspaceSummaryTile({ tile }: { tile: JobWorkspaceSummaryTile }) {
  const content = (
    <>
      <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
        {tile.label}
      </div>
      <div className="mt-1 truncate text-sm font-semibold text-[var(--ink-strong)]">{tile.value}</div>
      <div className="mt-1 truncate text-xs text-[var(--ink-muted)]">{tile.detail}</div>
      <div className="pointer-events-none absolute left-3 top-[calc(100%-0.2rem)] z-30 hidden max-w-[24rem] border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-medium text-[var(--ink-strong)] shadow-[0_12px_28px_rgba(15,23,42,0.14)] group-hover:block">
        {tile.value}
      </div>
    </>
  );

  if (tile.href) {
    return (
      <Link
        href={tile.href}
        aria-label={`${tile.label}: ${tile.value}${tile.detail ? `. ${tile.detail}` : ""}`}
        className="group relative min-w-0 bg-white px-4 py-3 hover:bg-[var(--panel-alt)]"
        title={`${tile.label}: ${tile.value}`}
      >
        {content}
      </Link>
    );
  }

  return (
    <div className="group relative min-w-0 bg-white px-4 py-3" title={`${tile.label}: ${tile.value}`}>
      {content}
    </div>
  );
}
