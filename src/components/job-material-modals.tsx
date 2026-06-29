"use client";

import type { RefObject } from "react";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import { EmptyPanel } from "@/components/feedback-state";
import { Field } from "@/components/job-workspace-ui";
import { formatLaborPoNumber } from "@/lib/job-po";
import type { EditableMaterialLine } from "@/lib/job-material-editor";
import { cleanDisplayValue } from "@/lib/job-workflow";
import {
  MATERIAL_LOCATION_OPTIONS,
  UNIT_OPTIONS,
  type MaterialCatalogEntry,
} from "@/lib/job-detail-page-helpers";

const jobModalControlClassName =
  "w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm text-[var(--ink-strong)] outline-none focus:border-[var(--line-strong)] disabled:bg-[var(--panel-alt)]";

type JobMaterialLibraryModalProps = {
  entries: MaterialCatalogEntry[];
  supportsMaterialCatalog: boolean;
  onApply: (entry: MaterialCatalogEntry) => void;
  onClose: () => void;
};

type JobMaterialEditorPoSection = {
  id?: string;
  material: string;
  poNumber: string;
};

type JobMaterialEditorModalProps = {
  activeLine: EditableMaterialLine;
  jobNumber: number | null | undefined;
  laborPoSections: JobMaterialEditorPoSection[];
  materialLocation: string;
  readOnly: boolean;
  receivedInputRef: RefObject<HTMLInputElement | null>;
  saveToCatalog: boolean;
  saving: boolean;
  supportsMaterialCatalog: boolean;
  getDefaultMaterialQuantityValue: (jobPoId?: string | null) => string;
  onClose: () => void;
  onDoneReadOnly: () => void;
  onMaterialLocationChange: (value: string) => void;
  onOpenLibrary: () => void;
  onReceivedDateChange: (value: string) => void;
  onRemove: (lineId: string) => void;
  onSave: () => void;
  onSaveToCatalogChange: (checked: boolean) => void;
  onUnlock: () => void;
  onUpdateLine: (lineId: string, patch: Partial<EditableMaterialLine>) => void;
};

export function JobMaterialEditorModal({
  activeLine,
  jobNumber,
  laborPoSections,
  materialLocation,
  readOnly,
  receivedInputRef,
  saveToCatalog,
  saving,
  supportsMaterialCatalog,
  getDefaultMaterialQuantityValue,
  onClose,
  onDoneReadOnly,
  onMaterialLocationChange,
  onOpenLibrary,
  onReceivedDateChange,
  onRemove,
  onSave,
  onSaveToCatalogChange,
  onUnlock,
  onUpdateLine,
}: JobMaterialEditorModalProps) {
  return (
    <OperationalDrilldownModal
      eyebrow="Material"
      title="Material Line"
      body={
        <div className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm text-[var(--ink-muted)]">
              {readOnly ? "Review linked material before editing." : "Link the material to the right PO."}
            </div>
            <div className="flex flex-wrap gap-2">
              {readOnly ? (
                <button
                  type="button"
                  onClick={onUnlock}
                  className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-sm font-semibold text-white"
                >
                  Edit
                </button>
              ) : supportsMaterialCatalog ? (
                <button
                  type="button"
                  onClick={onOpenLibrary}
                  className="border border-[var(--line-soft)] bg-white px-3 py-2 text-sm font-semibold text-[var(--ink-soft)] hover:border-[var(--line-strong)]"
                >
                  Saved Materials
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => onRemove(activeLine.id)}
                disabled={saving}
                className="border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-700 hover:border-red-400 disabled:opacity-50"
              >
                Remove
              </button>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Linked PO">
              <select
                value={activeLine.jobPoId || formatLaborPoNumber(jobNumber, activeLine.materialType)}
                onChange={(event) => {
                  const selectedSection = laborPoSections.find(
                    (section) => (section.id ?? section.poNumber) === event.target.value
                  );
                  onUpdateLine(activeLine.id, {
                    jobPoId: selectedSection?.id ?? null,
                    materialType: selectedSection?.material || activeLine.materialType,
                    quantity: cleanDisplayValue(activeLine.quantity)
                      ? activeLine.quantity
                      : getDefaultMaterialQuantityValue(selectedSection?.id),
                  });
                }}
                disabled={readOnly}
                className={jobModalControlClassName}
              >
                {laborPoSections.map((section) => (
                  <option key={section.poNumber} value={section.id ?? section.poNumber}>
                    {section.poNumber}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Product Name">
              <input
                value={activeLine.materialLabel}
                onChange={(event) => onUpdateLine(activeLine.id, { materialLabel: event.target.value })}
                disabled={readOnly}
                className={jobModalControlClassName}
                placeholder="Product, brand, or material name"
              />
            </Field>
            <Field label="Color">
              <input
                value={activeLine.colorName}
                onChange={(event) => onUpdateLine(activeLine.id, { colorName: event.target.value })}
                disabled={readOnly}
                className={jobModalControlClassName}
                placeholder="Color name or number"
              />
            </Field>
            <Field label="Quantity">
              <input
                type="number"
                step="0.25"
                value={activeLine.quantity}
                onChange={(event) => onUpdateLine(activeLine.id, { quantity: event.target.value })}
                disabled={readOnly}
                className={jobModalControlClassName}
              />
            </Field>
            <Field label="Unit">
              <select
                value={activeLine.unit}
                onChange={(event) => onUpdateLine(activeLine.id, { unit: event.target.value })}
                disabled={readOnly}
                className={jobModalControlClassName}
              >
                {UNIT_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option === "SYD" ? "SY" : option}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Location">
              <select
                value={activeLine.materialLocation || materialLocation}
                onChange={(event) => {
                  onUpdateLine(activeLine.id, { materialLocation: event.target.value });
                  onMaterialLocationChange(event.target.value);
                }}
                disabled={readOnly}
                className={jobModalControlClassName}
              >
                {MATERIAL_LOCATION_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option || "Select material location"}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Received / Expected Date">
              <input
                ref={receivedInputRef}
                type="date"
                value={activeLine.receivedDate}
                onChange={(event) => onReceivedDateChange(event.target.value)}
                disabled={readOnly}
                className={jobModalControlClassName}
              />
              <div className="mt-1 text-xs text-[var(--ink-muted)]">
                Today or earlier marks the PO ready; a future date keeps it awaiting material until that date.
              </div>
            </Field>
            <div className="md:col-span-2">
              <Field label="Material Notes">
                <textarea
                  rows={4}
                  value={activeLine.lineDetails}
                  onChange={(event) => onUpdateLine(activeLine.id, { lineDetails: event.target.value })}
                  disabled={readOnly}
                  className={jobModalControlClassName}
                  placeholder="Receipt date, room, pickup note, or material-specific detail."
                />
              </Field>
            </div>
            {!readOnly && supportsMaterialCatalog ? (
              <label className="md:col-span-2 flex items-start gap-3 border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2.5 text-sm text-[var(--ink-soft)]">
                <input
                  type="checkbox"
                  checked={saveToCatalog}
                  onChange={(event) => onSaveToCatalogChange(event.target.checked)}
                  className="mt-1"
                />
                <span>
                  <span className="block font-semibold text-[var(--ink-strong)]">Save to material list</span>
                  <span className="mt-1 block text-xs text-[var(--ink-muted)]">
                    Similar product and color combinations update the saved entry instead of creating duplicates.
                  </span>
                </span>
              </label>
            ) : null}
          </div>
        </div>
      }
      confirmLabel={readOnly ? "Done" : "Save Material"}
      busyLabel="Saving..."
      busy={saving}
      tone="primary"
      onCancel={onClose}
      onConfirm={readOnly ? onDoneReadOnly : onSave}
    />
  );
}

export function JobMaterialLibraryModal({
  entries,
  supportsMaterialCatalog,
  onApply,
  onClose,
}: JobMaterialLibraryModalProps) {
  return (
    <OperationalDrilldownModal
      eyebrow="Material"
      title="Saved Materials"
      body={
        !supportsMaterialCatalog ? (
          <EmptyPanel label="Saved material list is not ready yet." />
        ) : entries.length === 0 ? (
          <EmptyPanel label="No saved materials yet." />
        ) : (
          <div className="max-h-[420px] space-y-2 overflow-auto pr-1">
            {entries.map((entry) => {
              const title = cleanDisplayValue(entry.product_name);

              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onApply(entry)}
                  className="grid w-full gap-2 border border-[var(--line-soft)] bg-white px-3 py-2.5 text-left hover:border-[var(--line-strong)] md:grid-cols-[1fr_180px_90px]"
                >
                  <span>
                    <span className="block text-sm font-semibold text-[var(--ink-strong)]">
                      {title || "Saved material"}
                    </span>
                    {entry.notes ? (
                      <span className="mt-1 block text-xs text-[var(--ink-muted)]">{entry.notes}</span>
                    ) : null}
                  </span>
                  <span className="text-sm text-[var(--ink-soft)]">
                    {cleanDisplayValue(entry.color_name) || "--"}
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                    {entry.unit || "Unit"}
                  </span>
                </button>
              );
            })}
          </div>
        )
      }
      confirmLabel="Done"
      tone="neutral"
      onCancel={onClose}
      onConfirm={onClose}
    />
  );
}
