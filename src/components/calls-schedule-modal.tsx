"use client";

import { cleanDisplayValue } from "@/lib/job-workflow";
import { getOperationalRelatedName } from "@/lib/operational-workspace";
import {
  type InstallerOption,
  type ScheduleModalState,
  getScheduleCallWorkOrderNumber,
  getScheduleModalSelectedPo,
} from "@/lib/calls-page-helpers";

type CallsScheduleModalProps = {
  installers: InstallerOption[];
  modal: ScheduleModalState;
  saving: boolean;
  onCancel: () => void;
  onInstallerChange: (installerId: string) => void;
  onPoChange: (poId: string) => void;
  onSave: () => void;
  onScheduleDateChange: (scheduleDate: string) => void;
};

export function CallsScheduleModal({
  installers,
  modal,
  saving,
  onCancel,
  onInstallerChange,
  onPoChange,
  onSave,
  onScheduleDateChange,
}: CallsScheduleModalProps) {
  const selectedPo = getScheduleModalSelectedPo(modal);
  const workOrderNumber = cleanDisplayValue(selectedPo?.po_number) || getScheduleCallWorkOrderNumber(modal.job);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 py-8">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto border border-[var(--line-soft)] bg-white p-4 shadow-[0_18px_55px_rgba(15,23,42,0.2)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Schedule Work
            </div>
            <h3 className="mt-1.5 text-xl font-semibold text-[var(--ink-strong)]">
              {workOrderNumber} {getOperationalRelatedName(modal.job.customers)}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-xs font-semibold disabled:opacity-50"
          >
            Close
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {modal.poRows.length > 1 ? (
            <label className="space-y-2 sm:col-span-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Work Order
              </span>
              <select
                value={modal.selectedPoId}
                onChange={(event) => onPoChange(event.target.value)}
                className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm"
              >
                {modal.poRows.map((po) => (
                  <option key={po.id} value={po.id}>
                    {cleanDisplayValue(po.po_number) || "Service"}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 sm:col-span-2">
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Work Order
              </div>
              <div className="mt-1 text-sm font-semibold text-[var(--ink-strong)]">{workOrderNumber}</div>
            </div>
          )}

          <label className="space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Schedule Date
            </span>
            <input
              type="date"
              value={modal.scheduleDate}
              onChange={(event) => onScheduleDateChange(event.target.value)}
              autoFocus
              className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm"
            />
          </label>

          <label className="space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Installer
            </span>
            <select
              value={modal.installerId}
              onChange={(event) => onInstallerChange(event.target.value)}
              className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm"
            >
              <option value="">Unassigned</option>
              {installers.map((installer) => (
                <option key={installer.id} value={installer.id}>
                  {cleanDisplayValue(installer.name) || "Installer"}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="border border-[var(--line-soft)] bg-white px-3 py-2 text-sm font-semibold text-[var(--ink-soft)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="border border-slate-900 bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Schedule"}
          </button>
        </div>
      </div>
    </div>
  );
}
