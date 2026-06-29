"use client";

import { WorkspacePanel } from "@/components/job-workspace-panel";

export type JobFinancialTile = {
  label: string;
  value: string;
};

export type JobFinancialWorkOrderRow = {
  amountLabel: string;
  contentsLabel: string;
  poNumber: string;
  scheduledLabel: string;
  status: string;
  statusClassName: string;
};

export type JobInvoiceMiniRow = {
  balanceLabel?: string;
  badgeLabel?: string;
  detail: string;
  dueLabel?: string;
  id: string;
  sendDisabled?: boolean;
  sendTitle?: string;
  sending?: boolean;
  title: string;
  totalLabel?: string;
  onEdit?: () => void;
  onPreview?: () => void;
  onPrint?: () => void;
  onSend?: () => void;
};

export function JobFinancialsPanel({
  canAddCharge,
  canCreateInvoice,
  financialTiles,
  invoiceActionLabel,
  invoiceRows,
  onAddCharge,
  onCreateInvoice,
  workOrderRows,
}: {
  canAddCharge?: boolean;
  canCreateInvoice: boolean;
  financialTiles: JobFinancialTile[];
  invoiceActionLabel?: string;
  invoiceRows: JobInvoiceMiniRow[];
  onAddCharge?: () => void;
  onCreateInvoice: () => void;
  workOrderRows: JobFinancialWorkOrderRow[];
}) {
  return (
    <div className="grid gap-4">
      <div className="panel-section px-4 py-3">
        <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
          {financialTiles.map((item) => (
            <div key={`financial-tile-${item.label}`} className="flex items-baseline gap-2">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                {item.label}
              </dt>
              <dd className="font-semibold text-[var(--ink-strong)]">{item.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <WorkspacePanel
          title="PO / Work Order Financial Summary"
          action={
            <div className="flex flex-wrap justify-end gap-2">
              {onAddCharge ? (
                <button
                  type="button"
                  onClick={onAddCharge}
                  disabled={!canAddCharge}
                  className="ops-action-link px-3 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  Add Charge
                </button>
              ) : null}
              <button
                type="button"
                onClick={onCreateInvoice}
                disabled={!canCreateInvoice}
                className="ops-primary-action px-3 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {invoiceActionLabel || "Create Invoice"}
              </button>
            </div>
          }
        >
          <div className="table-wrap">
            <table className="ops-table text-sm">
              <thead>
                <tr>
                  <th>PO / WO</th>
                  <th>Contents</th>
                  <th>Scheduled</th>
                  <th>Status</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {workOrderRows.map((row) => (
                  <tr key={`finance-po-${row.poNumber}`}>
                    <td className="font-semibold text-[var(--ink-strong)]">{row.poNumber}</td>
                    <td>{row.contentsLabel}</td>
                    <td>{row.scheduledLabel}</td>
                    <td>
                      <span className={`border px-2 py-0.5 text-[11px] font-semibold ${row.statusClassName}`}>
                        {row.status}
                      </span>
                    </td>
                    <td>{row.amountLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </WorkspacePanel>
        <WorkspacePanel title="Invoice Records">
          {invoiceRows.length === 0 ? (
            <div className="border border-dashed border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-8 text-center text-sm text-[var(--ink-muted)]">
              No invoice records linked.
            </div>
          ) : (
            <div className="divide-y divide-[var(--line-soft)]">
              {invoiceRows.map((invoice) => (
                <div key={`invoice-mini-${invoice.id}`} className="py-2 text-sm">
                  <div className="grid gap-2 min-[420px]:grid-cols-[minmax(0,1fr)_auto] min-[420px]:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="font-semibold text-[var(--ink-strong)]">{invoice.title}</div>
                        {invoice.badgeLabel ? (
                          <span className="border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-800">
                            {invoice.badgeLabel}
                          </span>
                        ) : null}
                      </div>
                      {invoice.totalLabel || invoice.balanceLabel || invoice.dueLabel ? (
                        <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[var(--ink-muted)]">
                          {invoice.totalLabel ? (
                            <span>
                              Total <span className="font-semibold text-[var(--ink-strong)]">{invoice.totalLabel}</span>
                            </span>
                          ) : null}
                          {invoice.balanceLabel ? (
                            <span>
                              Balance <span className="font-semibold text-[var(--ink-strong)]">{invoice.balanceLabel}</span>
                            </span>
                          ) : null}
                          {invoice.dueLabel ? (
                            <span>
                              Due <span className="font-semibold text-[var(--ink-strong)]">{invoice.dueLabel}</span>
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <div className="mt-0.5 text-xs text-[var(--ink-muted)]">{invoice.detail}</div>
                      )}
                    </div>
                    {invoice.onEdit || invoice.onPreview || invoice.onPrint || invoice.onSend ? (
                      <div className="flex flex-wrap gap-1.5 justify-self-start min-[420px]:justify-self-end">
                        {invoice.onEdit ? (
                          <button
                            type="button"
                            onClick={invoice.onEdit}
                            className="ops-action-link px-2 py-1 text-xs font-semibold"
                          >
                            Edit
                          </button>
                        ) : null}
                        {invoice.onPreview ? (
                          <button
                            type="button"
                            onClick={invoice.onPreview}
                            className="ops-action-link px-2 py-1 text-xs font-semibold"
                          >
                            Preview
                          </button>
                        ) : null}
                        {invoice.onPrint ? (
                          <button
                            type="button"
                            onClick={invoice.onPrint}
                            className="ops-action-link px-2 py-1 text-xs font-semibold"
                          >
                            Print
                          </button>
                        ) : null}
                        {invoice.onSend ? (
                          <button
                            type="button"
                            onClick={invoice.onSend}
                            disabled={invoice.sendDisabled || invoice.sending}
                            title={invoice.sendTitle}
                            className="ops-action-link px-2 py-1 text-xs font-semibold disabled:opacity-50"
                          >
                            {invoice.sending ? "Sending..." : "Send"}
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </WorkspacePanel>
      </div>
    </div>
  );
}
