"use client";

import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import { Field } from "@/components/job-workspace-ui";
import type { EditableMaterialLine } from "@/lib/job-material-editor";
import { isLaborEditableLine } from "@/lib/job-material-editor";
import {
  ARRIVAL_WINDOW_OPTIONS,
  LABOR_TYPE_OPTIONS,
  LABOR_UNIT_OPTIONS,
  UNIT_OPTIONS,
  WORK_ORDER_LABOR_SCOPE,
  WORK_ORDER_LABOR_TYPE,
  type InstallerOption,
} from "@/lib/job-detail-page-helpers";

const jobWorkOrderModalControlClassName =
  "w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm text-[var(--ink-strong)] outline-none focus:border-[var(--line-strong)] disabled:bg-[var(--panel-alt)]";

type JobWorkOrderLineEditorModalProps = {
  canRemove: boolean;
  focus: "quantity" | null;
  line: EditableMaterialLine;
  saving: boolean;
  onCancel: () => void;
  onRemove: () => void;
  onSave: () => void;
  onUpdateLine: (lineId: string, patch: Partial<EditableMaterialLine>) => void;
};

type JobPoScheduleModalProps = {
  arrivalWindow: string;
  installerId: string;
  installers: InstallerOption[];
  poNumber: string;
  saving: boolean;
  scheduleDate: string;
  onArrivalWindowChange: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
  onInstallerChange: (value: string) => void;
  onScheduleDateChange: (value: string) => void;
};

export function JobWorkOrderLineEditorModal({
  canRemove,
  focus,
  line,
  saving,
  onCancel,
  onRemove,
  onSave,
  onUpdateLine,
}: JobWorkOrderLineEditorModalProps) {
  const isLaborLine = isLaborEditableLine(line);

  return (
    <OperationalDrilldownModal
      eyebrow="Work Order"
      title={isLaborLine ? "Edit Labor Line" : "Edit Work Order Line"}
      body={
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {isLaborLine ? (
              <Field label="Labor Type">
                <select
                  value={line.materialLabel || "Install Labor"}
                  onChange={(event) =>
                    onUpdateLine(line.id, {
                      materialType: WORK_ORDER_LABOR_TYPE,
                      materialLabel: event.target.value,
                      lineScope: WORK_ORDER_LABOR_SCOPE,
                    })
                  }
                  className={jobWorkOrderModalControlClassName}
                >
                  {LABOR_TYPE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              <Field label="Product Name">
                <input
                  value={line.materialLabel}
                  onChange={(event) => onUpdateLine(line.id, { materialLabel: event.target.value })}
                  className={jobWorkOrderModalControlClassName}
                  placeholder="Specific product, color, or brand"
                />
              </Field>
            )}
            <Field label="Quantity">
              <input
                type="number"
                step="0.25"
                autoFocus={focus === "quantity"}
                value={line.quantity}
                onChange={(event) => onUpdateLine(line.id, { quantity: event.target.value })}
                className={jobWorkOrderModalControlClassName}
              />
            </Field>
            <Field label="Unit">
              <select
                value={line.unit}
                onChange={(event) => onUpdateLine(line.id, { unit: event.target.value })}
                className={jobWorkOrderModalControlClassName}
              >
                {(isLaborLine ? LABOR_UNIT_OPTIONS : UNIT_OPTIONS).map((option) => (
                  <option key={option} value={option}>
                    {option === "SYD" ? "SY" : option}
                  </option>
                ))}
              </select>
            </Field>
            <div className="md:col-span-2">
              <Field label="Notes">
                <textarea
                  rows={4}
                  value={line.lineDetails}
                  onChange={(event) => onUpdateLine(line.id, { lineDetails: event.target.value })}
                  className={jobWorkOrderModalControlClassName}
                  placeholder="Anything else the installer or office needs to know about this line."
                />
              </Field>
            </div>
          </div>
        </div>
      }
      confirmLabel="Save Line"
      busyLabel="Saving..."
      busy={saving}
      tone="primary"
      footer={
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={onRemove}
            disabled={!canRemove || saving}
            className="w-fit border border-red-200 bg-white px-3.5 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Delete Line
          </button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className="rounded-[4px] border border-[var(--line-soft)] bg-white px-3.5 py-2 text-sm font-medium text-[var(--ink-soft)] hover:bg-[var(--panel-alt)] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onSave}
              disabled={saving}
              className="rounded-[4px] border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[var(--ink-strong)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Line"}
            </button>
          </div>
        </div>
      }
      onCancel={onCancel}
      onConfirm={onSave}
    />
  );
}

export function JobPoScheduleModal({
  arrivalWindow,
  installerId,
  installers,
  poNumber,
  saving,
  scheduleDate,
  onArrivalWindowChange,
  onClose,
  onConfirm,
  onInstallerChange,
  onScheduleDateChange,
}: JobPoScheduleModalProps) {
  return (
    <OperationalDrilldownModal
      eyebrow="PO Schedule"
      title={`Schedule ${poNumber}`}
      body={
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Schedule Date">
            <input
              type="date"
              value={scheduleDate}
              onChange={(event) => onScheduleDateChange(event.target.value)}
              className={jobWorkOrderModalControlClassName}
              autoFocus
            />
          </Field>
          <Field label="Installer">
            <select
              value={installerId}
              onChange={(event) => onInstallerChange(event.target.value)}
              className={jobWorkOrderModalControlClassName}
            >
              <option value="">Unassigned</option>
              {installers.map((installer) => (
                <option key={installer.id} value={installer.id}>
                  {installer.name || "Unnamed"}
                  {installer.company ? ` - ${installer.company}` : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Arrival Window">
            <select
              value={arrivalWindow}
              onChange={(event) => onArrivalWindowChange(event.target.value)}
              className={jobWorkOrderModalControlClassName}
            >
              {ARRIVAL_WINDOW_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option || "No window"}
                </option>
              ))}
            </select>
          </Field>
        </div>
      }
      confirmLabel="Save Schedule"
      busyLabel="Saving..."
      busy={saving}
      tone="primary"
      onCancel={onClose}
      onConfirm={onConfirm}
    />
  );
}
