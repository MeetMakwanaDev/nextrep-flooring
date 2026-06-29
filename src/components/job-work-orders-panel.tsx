import { WorkspacePanel } from "@/components/job-workspace-panel";

export type JobWorkOrderRow = {
  installerLabel: string;
  lineCount: number;
  materialLabel: string;
  poNumber: string;
  scheduleLabel: string;
  selected?: boolean;
  status: string;
  statusClassName: string;
  tradeLabel: string;
  canDelete?: boolean;
  onAddLine: () => void;
  onDelete?: () => void;
  onOpen: () => void;
  onPreviewWorkOrder: () => void;
  onSchedule: () => void;
};

export function JobWorkOrdersPanel({
  onCreateServicePo,
  onPreviewAllWorkOrders,
  rows,
  showBatchPreviewActions,
  showServicePoAction,
  statusLegend,
  title,
}: {
  onCreateServicePo?: () => void;
  onPreviewAllWorkOrders: () => void;
  rows: JobWorkOrderRow[];
  showBatchPreviewActions: boolean;
  showServicePoAction?: boolean;
  statusLegend: Array<{ label: string; className: string }>;
  title: string;
}) {
  return (
    <WorkspacePanel
      title={title}
      action={
        <div className="flex flex-wrap gap-2">
          {showServicePoAction && onCreateServicePo ? (
            <button
              type="button"
              onClick={onCreateServicePo}
              className="ops-action-link px-3 py-2 text-xs font-semibold"
            >
              Create Activity
            </button>
          ) : null}
          {showBatchPreviewActions ? (
            <button
              type="button"
              onClick={onPreviewAllWorkOrders}
              title="Opens work order PDFs only, without packet documents or sign-off pages."
              className="ops-action-link px-3 py-2 text-xs font-semibold"
            >
              Preview All Work Orders
            </button>
          ) : null}
        </div>
      }
    >
      <div className="mb-3 flex flex-wrap gap-2">
        {statusLegend.map((status) => (
          <span key={status.label} className={`border px-2 py-1 text-xs font-semibold ${status.className}`}>
            {status.label}
          </span>
        ))}
      </div>
      <div className="table-wrap">
        <table className="ops-table text-sm">
          <thead>
            <tr>
              <th>PO / WO</th>
              <th>Trade / Description</th>
              <th>Status</th>
              <th>Schedule</th>
              <th>Installer / Crew</th>
              <th>Lines</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={`po-table-${row.poNumber}`}
                className={row.selected ? "bg-[#f4f8fb]" : undefined}
              >
                <td>
                  <button
                    type="button"
                    onClick={row.onOpen}
                    aria-current={row.selected ? "true" : undefined}
                    className="font-semibold text-[var(--accent-dark)] underline-offset-2 hover:underline"
                  >
                    {row.poNumber}
                  </button>
                </td>
                <td>
                  <div className="font-semibold text-[var(--ink-strong)]">{row.tradeLabel}</div>
                  <div className="mt-0.5 text-xs text-[var(--ink-muted)]">{row.materialLabel}</div>
                </td>
                <td>
                  <span className={`border px-2 py-0.5 text-[11px] font-semibold ${row.statusClassName}`}>
                    {row.status}
                  </span>
                </td>
                <td>{row.scheduleLabel}</td>
                <td>{row.installerLabel}</td>
                <td>{row.lineCount}</td>
                <td>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={row.onSchedule}
                      aria-label={`Schedule ${row.poNumber}`}
                      className="ops-action-link px-2.5 py-1.5 text-xs font-semibold"
                    >
                      Schedule
                    </button>
                    <button
                      type="button"
                      onClick={row.onAddLine}
                      aria-label={`Add line to ${row.poNumber}`}
                      className="ops-action-link px-2.5 py-1.5 text-xs font-semibold"
                    >
                      Add Line
                    </button>
                    <button
                      type="button"
                      onClick={row.onPreviewWorkOrder}
                      aria-label={`Preview work order PDF for ${row.poNumber}`}
                      title="Opens this PO/work order PDF only."
                      className="ops-action-link px-2.5 py-1.5 text-xs font-semibold"
                    >
                      Work Order PDF
                    </button>
                    {row.onDelete ? (
                      <button
                        type="button"
                        onClick={row.onDelete}
                        disabled={!row.canDelete}
                        aria-label={`Delete ${row.poNumber} PO`}
                        title="Delete this PO/work-order row and its linked lines."
                        className="border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        Delete PO
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </WorkspacePanel>
  );
}
