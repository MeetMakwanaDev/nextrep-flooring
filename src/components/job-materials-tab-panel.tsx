"use client";

import { WorkspacePanel } from "@/components/job-workspace-panel";

export type JobLaborLineDisplayRow = {
  detail: string;
  id: string;
  lineNumber: number;
  poNumber: string;
  quantityLabel: string;
  quantityNeedsEntry: boolean;
  title: string;
  onEditLine: () => void;
  onEditQuantity: () => void;
};

export type JobMaterialLineDisplayRow = {
  detail: string;
  id: string;
  label: string;
  quantityLabel: string;
  onEdit: () => void;
};

export type JobMaterialGroupDisplay = {
  materialLines: JobMaterialLineDisplayRow[];
  onAddMaterial: (() => void) | null;
  poNumber: string;
};

export type JobMaterialsSummary = {
  jobValueLabel: string;
  laborLineCount: number;
  materialLineCount: number;
  quantityLabel: string;
};

export function JobMaterialsTabPanel({
  hasPendingSave,
  laborRows,
  materialGroups,
  onAddLaborLine,
  onAddMaterial,
  onDeleteActivePo,
  onEditActivePo,
  onSaveChanges,
  saving,
  summary,
}: {
  hasPendingSave?: boolean;
  laborRows: JobLaborLineDisplayRow[];
  materialGroups: JobMaterialGroupDisplay[];
  onAddLaborLine: (() => void) | null;
  onAddMaterial: (() => void) | null;
  onDeleteActivePo: (() => void) | null;
  onEditActivePo: (() => void) | null;
  onSaveChanges?: (() => void) | null;
  saving?: boolean;
  summary: JobMaterialsSummary;
}) {
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(320px,0.7fr)]">
      {hasPendingSave && onSaveChanges ? (
        <div className="flex flex-col gap-3 border border-[#d6e4f5] bg-[#f4f8fb] px-4 py-3 sm:flex-row sm:items-center sm:justify-between xl:col-span-2">
          <div>
            <div className="text-sm font-semibold text-[var(--ink-strong)]">Unsaved work-order changes</div>
            <div className="mt-0.5 text-xs text-[var(--ink-muted)]">Save the changed lines before leaving this job.</div>
          </div>
          <button
            type="button"
            onClick={onSaveChanges}
            disabled={saving}
            className="ops-primary-action w-fit px-3 py-2 text-xs font-semibold disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      ) : null}
      <WorkspacePanel
        title="Labor Lines"
        action={
          onAddLaborLine || onEditActivePo || onDeleteActivePo ? (
            <div className="flex flex-wrap gap-2">
              {onEditActivePo ? (
                <button
                  type="button"
                  onClick={onEditActivePo}
                  className="ops-action-link px-3 py-2 text-xs font-semibold"
                >
                  Edit PO
                </button>
              ) : null}
              {onDeleteActivePo ? (
                <button
                  type="button"
                  onClick={onDeleteActivePo}
                  className="border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  Delete PO
                </button>
              ) : null}
              {onAddLaborLine ? (
                <button type="button" onClick={onAddLaborLine} className="ops-primary-action px-3 py-2 text-xs font-semibold">
                  Add Line
                </button>
              ) : null}
            </div>
          ) : null
        }
      >
        <div className="table-wrap">
          <table className="ops-table text-sm">
            <thead>
              <tr>
                <th>Line</th>
                <th>Description</th>
                <th>Qty</th>
                <th>PO</th>
              </tr>
            </thead>
            <tbody>
              {laborRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-[var(--ink-muted)]">
                    No labor lines entered.
                  </td>
                </tr>
              ) : (
                laborRows.map((line) => (
                  <tr key={line.id}>
                    <td>{line.lineNumber}</td>
                    <td>
                      <button
                        type="button"
                        onClick={line.onEditLine}
                        className="text-left font-semibold text-[var(--ink-strong)] underline-offset-2 hover:underline"
                      >
                        {line.title}
                      </button>
                      <div className="mt-0.5 text-xs text-[var(--ink-muted)]">{line.detail}</div>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={line.onEditQuantity}
                        className={`text-left text-sm font-semibold underline-offset-2 hover:underline ${
                          line.quantityNeedsEntry ? "text-blue-700" : "text-[var(--ink-strong)]"
                        }`}
                        aria-label={`Set quantity for ${line.title}`}
                      >
                        {line.quantityLabel}
                      </button>
                    </td>
                    <td>{line.poNumber}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </WorkspacePanel>

      <WorkspacePanel
        title="Material Lines"
        action={
          onAddMaterial ? (
            <button type="button" onClick={onAddMaterial} className="ops-primary-action px-3 py-2 text-xs font-semibold">
              Add Material Line
            </button>
          ) : null
        }
      >
        <div className="divide-y divide-[var(--line-soft)]">
          {materialGroups.map((section) => (
            <div key={`material-group-${section.poNumber}`} className="py-2 first:pt-0 last:pb-0">
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm font-semibold text-[var(--ink-strong)]">{section.poNumber}</div>
                <div className="text-xs text-[var(--ink-muted)]">
                  {section.materialLines.length} line{section.materialLines.length === 1 ? "" : "s"}
                </div>
              </div>
              <div className="mt-1">
                {section.materialLines.length === 0 ? (
                  <div className="flex flex-col gap-2 border border-dashed border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="text-sm text-[var(--ink-muted)]">
                      No material line saved for this PO yet.
                    </div>
                    {section.onAddMaterial ? (
                      <button
                        type="button"
                        onClick={section.onAddMaterial}
                        className="w-fit border border-[var(--line-soft)] bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-strong)] hover:border-[var(--line-strong)]"
                      >
                        Add material for {section.poNumber}
                      </button>
                    ) : null}
                  </div>
                ) : (
                  section.materialLines.map((line) => (
                    <button
                      key={line.id}
                      type="button"
                      onClick={line.onEdit}
                      aria-label={`Edit material line ${line.label}: ${line.quantityLabel}`}
                      className="grid w-full grid-cols-[minmax(0,1fr)_84px_82px] items-center gap-2 py-1.5 text-left text-sm hover:bg-[var(--panel-alt)]"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-[var(--ink-strong)]">{line.label}</span>
                        <span className="block truncate text-xs text-[var(--ink-muted)]">{line.detail}</span>
                      </span>
                      <span className="text-right font-semibold text-[var(--ink-strong)]">{line.quantityLabel}</span>
                      <span className="text-right text-xs font-semibold text-[var(--accent-dark)]">Edit Material</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      </WorkspacePanel>

      <WorkspacePanel title="PO Summary" className="xl:col-span-2">
        <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <div className="flex items-baseline gap-2">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Labor Lines</dt>
            <dd className="font-semibold text-[var(--ink-strong)]">{summary.laborLineCount}</dd>
          </div>
          <div className="flex items-baseline gap-2">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Material Lines</dt>
            <dd className="font-semibold text-[var(--ink-strong)]">{summary.materialLineCount}</dd>
          </div>
          <div className="flex items-baseline gap-2">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Quantity</dt>
            <dd className="font-semibold text-[var(--ink-strong)]">{summary.quantityLabel}</dd>
          </div>
          <div className="flex items-baseline gap-2">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Job Value</dt>
            <dd className="font-semibold text-[var(--ink-strong)]">{summary.jobValueLabel}</dd>
          </div>
        </dl>
      </WorkspacePanel>
    </div>
  );
}
